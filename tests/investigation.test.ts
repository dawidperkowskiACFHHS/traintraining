import { describe, expect, it } from 'vitest';
import {
  newGame,
  ask,
  answer,
  tick,
  move,
  serialize,
  deserialize,
  finishRound,
  nextRound,
  stopForLead,
  teammate,
} from '../src/simulation';
import { configureSession } from '../src/session';
import {
  investigationSites,
  startResearch,
  updateInvestigation,
  researchError,
  investigationTrip,
  searchHint,
  questionAlternatives,
} from '../src/investigation';
import { QUESTIONS, questionLegal, valueAt } from '../src/questions';
import { route } from '../src/world';
import { watchReveals, revealMoment, dismissReveal } from '../src/round-reveal';
import { watchCaptures, captureMoment } from '../src/capture-presentation';
import { seekerPlan } from '../src/ai';
import { seekerView } from '../src/simulation';

function seeking() {
  const s = newGame('field-journeys', 20, 'seeker');
  configureSession(s, 'quick', 'standard');
  s.phase = 'search';
  s.searchAt = s.time = 130;
  s.committed = 9;
  s.actors[1].station = 9;
  Object.assign(s.actors[1], s.world.stations[9].local.platform);
  for (const a of s.actors) a.nextThink = 1e9;
  s.cardReady = 1e9;
  s.hand = [];
  s.effects = [];
  return s;
}
describe('field investigation', () => {
  it('shares two radio calls between seekers and charges only a legal sent request', () => {
    const s = seeking();
    expect(ask(s, 'zone')).toBeNull();
    expect(s.investigation!.radio).toBe(1);
    expect(ask(s, 'kind', 2)).toContain('waiting');
    expect(s.investigation!.radio).toBe(1);
    answer(s);
    s.questionReady = 0;
    expect(ask(s, 'kind', 2)).toBeNull();
    answer(s);
    s.questionReady = 0;
    expect(ask(s, 'name')).toContain('No calls left');
    expect(s.investigation!.radio).toBe(0);
  });
  it('requires a field anchor for powerful regional bearings', () => {
    const s = seeking();
    expect(questionLegal(s, 'terminals', 0)).toContain('another district');
    s.investigation!.visited.push(0);
    expect(questionLegal(s, 'photo-station', 0)).toContain('another district');
    s.actors[0].station = 2;
    s.investigation!.visited.push(2);
    expect(questionLegal(s, 'terminals', 0)).toBeNull();
  });
  it('walks to a real lead, spends game time, and records truthful exclusions once', () => {
    const s = seeking();
    s.investigation!.radio = 0;
    const station = 2;
    for (const a of s.actors.filter((a) => a.id !== s.hider)) {
      a.station = station;
      Object.assign(a, s.world.stations[station].local.platform);
    }
    const site = investigationSites(s).find((p) => p.available && p.useful)!;
    expect(site).toBeDefined();
    expect(startResearch(s, site.id)).toBeNull();
    const before = s.time;
    tick(s, 20);
    expect(s.investigation!.active).toBeUndefined();
    expect(s.time - before).toBeGreaterThanOrEqual(site.seconds);
    expect(s.investigation!.radio).toBe(2);
    expect(s.investigation!.visited).toEqual([station]);
    expect(s.candidates).toContain(s.committed);
    expect(s.evidence.at(-1)!.answer).toBe(
      valueAt(s.world, QUESTIONS.find((q) => q.id === site.question)!, station, station, s.committed!),
    );
    expect(startResearch(s, 'viewpoint')).toContain('already collected');
  });
  it('does not refill calls at the start or allow canceling and reloading to farm clues', () => {
    const s = seeking();
    s.investigation!.radio = 0;
    expect(startResearch(s, 'board')).toBeNull();
    tick(s, 3);
    const restored = deserialize(serialize(s));
    expect(restored.investigation!.active!.progress).toBeGreaterThan(0);
    tick(restored, 5);
    expect(restored.investigation!.radio).toBe(0);
    expect(restored.investigation!.visited).toEqual([0]);
    expect(startResearch(restored, 'board')).toContain('already collected');
  });
  it('cancels a field check on manual movement', () => {
    const s = seeking();
    startResearch(s, 'board');
    move(s, 0, 0, 1, 0.1);
    expect(s.investigation!.active).toBeUndefined();
    expect(s.investigation!.visited).toEqual([]);
  });
  it('gives the NPC planner public field work instead of free calls or secret locations', () => {
    const s = seeking();
    s.investigation!.radio = 0;
    const view = seekerView(s, 0);
    expect(seekerPlan(view).kind).toBe('investigate');
    const other = structuredClone(s);
    other.committed = 8;
    other.actors[1].station = 8;
    expect(seekerView(other, 0)).toEqual(view);
  });
  it('offers genuinely distinct, legal question approaches from public candidates', () => {
    const s = seeking();
    const options = questionAlternatives(
      s,
      0,
      QUESTIONS.filter((q) => !questionLegal(s, q.id, 0)),
    );
    expect(options).toHaveLength(2);
    expect(options[0].q.id).not.toBe(options[1].q.id);
    for (const option of options) expect(option.worst).toBeLessThan(s.candidates.length);
  });
  it('forecasts the actual clue walk, dwell, return and next departure', () => {
    const s = seeking();
    const trip = investigationTrip(s, 12, 'viewpoint')!;
    expect(trip).not.toBeNull();
    expect(trip.after[0].depart).toBeGreaterThanOrEqual(trip.ready);
    expect(trip.after.at(-1)!.arrive).toBeGreaterThanOrEqual(trip.direct.at(-1)!.arrive);
    expect(trip.missed).toBe(trip.direct[0].depart !== trip.after[0].depart);
  });
  it('lets the whole party get off at an intermediate clue stop and remembers the onward destination', () => {
    const s = seeking();
    const legs = route(s.world, 0, 19, s.time);
    expect(legs.length).toBeGreaterThan(1);
    for (const a of s.actors.filter((a) => a.id !== s.hider)) a.journey = structuredClone(legs);
    expect(stopForLead(s)).toBeNull();
    expect(s.investigation!.onward).toBe(19);
    expect(s.actors[0].journey).toEqual(s.actors[2].journey);
    expect(s.actors[0].journey).toHaveLength(1);
  });
  it('keeps late clues coarse, temporary, local, and fixed while the hider moves', () => {
    const s = seeking();
    s.time = s.searchAt + s.rules.searchCap - 59;
    for (const a of s.actors) {
      a.station = 9;
      Object.assign(a, s.world.stations[9].local.platform);
    }
    updateInvestigation(s, 0.1, () => {});
    const first = structuredClone(searchHint(s)!);
    expect(first.radius).toBe(12);
    s.actors[1].x += 10;
    updateInvestigation(s, 0.1, () => {});
    expect(searchHint(s)).toEqual(first);
    expect(searchHint(s, 1)).toBeNull();
    s.actors[0].station = 0;
    expect(searchHint(s)).toBeNull();
    s.actors[0].station = 9;
    s.time += 19;
    expect(searchHint(s)).toBeNull();
  });
  it('does not disclose a late sound in a district where neither seeker heard it', () => {
    const s = seeking();
    s.time = s.searchAt + s.rules.searchCap - 59;
    updateInvestigation(s, 0.1, () => {});
    expect(s.investigation!.hint).toBeUndefined();
    s.actors[0].station = 9;
    expect(searchHint(s)).toBeNull();
  });
  it('lets the companion independently check the courtyard instead of being pulled back into follow', () => {
    const s = seeking();
    s.actors[2].nextThink = s.time;
    teammate(s, 'Check the courtyard');
    tick(s, 12);
    expect(s.actors[2].goal).toBe('checking-courtyard');
    expect(Math.hypot(s.actors[2].x - s.actors[0].x, s.actors[2].y - s.actors[0].y)).toBeGreaterThan(3);
  });
  it('rejects a witness check that cannot finish before the advertised departure', () => {
    const s = seeking();
    const site = investigationSites(s).find((p) => p.id === 'witness')!;
    site.available = true;
    site.useful = true;
    site.closes = s.time + 2;
    expect(researchError(s, site)).toContain('leaves before');
  });
  it('settles timeout score before a skippable reveal and never fabricates a capture', () => {
    const s = seeking();
    let now = 100;
    watchReveals(s, () => now);
    watchCaptures(s, () => now);
    s.time = s.searchAt + s.rules.searchCap;
    finishRound(s, 'Search time limit reached');
    const scored = serialize(s);
    expect(revealMoment(s, now)).toBe(true);
    expect(captureMoment(s, now)).toBeNull();
    expect(s.results[0].hidingPlace!.x).toBe(s.actors[1].x);
    dismissReveal(s);
    expect(revealMoment(s, now)).toBe(false);
    expect(serialize(s)).toBe(scored);
    const loaded = deserialize(scored);
    watchReveals(loaded, () => now);
    expect(revealMoment(loaded, now)).toBe(false);
  });
  it('resets field work on the next full-match hiding turn and preserves legacy saves', () => {
    const s = seeking();
    s.mode = 'match';
    s.investigation!.radio = 0;
    finishRound(s, 'Tagged by You');
    nextRound(s);
    expect(s.investigation!.radio).toBe(2);
    expect(s.investigation!.visited).toEqual([]);
    const legacy = newGame('older-match', 20);
    expect(deserialize(serialize(legacy)).investigation).toBeUndefined();
  });
  it('rejects damaged budgets and active field actions in imported saves', () => {
    const s = seeking();
    s.investigation!.radio = -1;
    expect(() => deserialize(serialize(s))).toThrow();
  });
});
