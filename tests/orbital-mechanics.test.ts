import { describe, it, expect } from 'vitest';
import {
  newGame,
  startRound,
  ask,
  answer,
  tick,
  serialize,
  deserialize,
  stopForLead,
  teammate,
} from '../src/simulation';
import { prepareSpaceTraining, upgradeOrbitalMechanics, grantFieldTool } from '../src/space-training';
import {
  fieldInvestigation,
  investigationSites,
  startResearch,
  updateInvestigation,
  searchHint,
} from '../src/investigation';
import { questionLegal, QUESTIONS, valueAt } from '../src/questions';
import { applyChallenge, challengeSpec } from '../src/challenges';
import { walkable, pathfind } from '../src/local';
import { route } from '../src/world';

function orbital() {
  const s = newGame('orbital-parity', 20, 'seeker');
  prepareSpaceTraining(s, 'story', 'seeker', 3);
  startRound(s);
  s.phase = 'search';
  s.time = s.searchAt = s.phaseAt = 130;
  s.committed = 9;
  s.actors[1].station = 9;
  Object.assign(s.actors[1], s.world.stations[9].local.platform);
  s.actors.forEach((a) => (a.nextThink = 1e9));
  return s;
}
describe('orbital parity with shared gameplay', () => {
  it('uses the same two-call budget, legality, truthful answers and spending across seekers', () => {
    const s = orbital();
    expect(fieldInvestigation(s)).toBe(true);
    expect(ask(s, 'zone')).toBeNull();
    expect(s.investigation!.radio).toBe(1);
    expect(ask(s, 'kind', 2)).toBeTruthy();
    expect(s.investigation!.radio).toBe(1);
    answer(s);
    s.questionReady = 0;
    expect(ask(s, 'kind', 2)).toBeNull();
    answer(s);
    s.questionReady = 0;
    expect(questionLegal(s, 'name', 0)).toContain('No calls left');
    expect(s.investigation!.radio).toBe(0);
    expect(s.candidates).toContain(s.committed);
  });
  it('checks a physical deck site, records truthful evidence and refills calls once per station', () => {
    const s = orbital();
    s.investigation!.radio = 0;
    s.actors[0].station = 2;
    Object.assign(s.actors[0], s.world.stations[2].local.platform);
    const sites = investigationSites(s);
    expect(sites.map((p) => p.label)).toEqual(['Dock manifest', 'Shuttle liaison', 'Observation array']);
    for (const site of sites)
      expect(pathfind(s.world.stations[2].local, s.actors[0], site).length).toBeGreaterThan(0);
    const site = sites.find((p) => p.available && p.useful)!;
    expect(startResearch(s, site.id)).toBeNull();
    tick(s, 20);
    expect(s.investigation!.radio).toBe(2);
    expect(s.investigation!.visited).toEqual([2]);
    expect(s.evidence.at(-1)!.answer).toBe(
      valueAt(s.world, QUESTIONS.find((q) => q.id === site.question)!, 2, 2, 9),
    );
    expect(startResearch(s, 'board')).toContain('already collected');
    expect(deserialize(serialize(s)).investigation!.visited).toEqual([2]);
  });
  it('migrates old orbital mechanics once without resetting the match, workshop or learning state', () => {
    const s = orbital();
    delete s.training!.mechanicsVersion;
    s.rules.fieldInvestigation = false;
    delete s.investigation;
    s.training!.workshop = { round: s.round, alloy: 1, wire: 1, kits: 2, searched: [] };
    const hand = [...s.hand],
      time = s.time,
      chapter = s.training!.chapter;
    expect(upgradeOrbitalMechanics(s)).toBe(true);
    expect(fieldInvestigation(s)).toBe(true);
    expect(s.hand).toEqual(hand);
    expect(s.time).toBe(time);
    expect(s.training!.chapter).toBe(chapter);
    expect(s.training!.workshop.kits).toBe(2);
    expect(s.candidates).not.toContain(s.start);
    s.investigation!.radio = 0;
    expect(upgradeOrbitalMechanics(s)).toBe(false);
    expect(s.investigation!.radio).toBe(0);
    const bad = JSON.parse(serialize(s));
    bad.training.mechanicsVersion = 2;
    expect(() => deserialize(JSON.stringify(bad))).toThrow();
  });
  it('shows timestamped compartment sound areas only to nearby seekers and warns the hider', () => {
    const s = orbital();
    s.actors[0].station = 9;
    s.actors[1].inside = 4;
    Object.assign(s.actors[1], s.world.stations[9].local.buildings[4].interior);
    s.time = s.searchAt + s.rules.searchCap - 59;
    updateInvestigation(s, 0, () => {});
    const hint = { ...searchHint(s)! };
    expect(hint.label).toContain('Workshop');
    s.actors[1].x += 3;
    expect(searchHint(s)).toEqual(hint);
    expect(searchHint(s, 1)).toBeNull();
    s.actors[0].station = 3;
    expect(searchHint(s)).toBeNull();
  });
  it('directs the partner to a real concourse target and keeps party stopovers together', () => {
    const s = orbital();
    s.actors[2].nextThink = s.time;
    teammate(s, 'Check the courtyard');
    tick(s, 0.2);
    const end = s.actors[2].path.at(-1);
    expect(end).toEqual(s.world.stations[0].local.bridge);
    s.teamCommand = 'Follow me';
    const trip = s.world.stations.map((st) => route(s.world, 0, st.id, s.time)).find((p) => p.length > 1)!;
    expect(trip).toBeTruthy();
    for (const actor of s.actors.filter((a) => a.id !== s.hider)) {
      actor.journey = structuredClone(trip);
      actor.destination = trip.at(-1)!.to;
    }
    expect(stopForLead(s)).toBeNull();
    expect(s.investigation!.onward).toBe(trip.at(-1)!.to);
    expect(s.actors[0].journey).toHaveLength(1);
    expect(s.actors[2].journey).toHaveLength(1);
  });
  it('keeps all short challenge variants on the station and does not issue bonus equipment', () => {
    for (const id of ['shopping-escape', 'three-questions', 'no-cards'] as const) {
      const s = orbital();
      applyChallenge(s, id);
      expect(s.training).toBeTruthy();
      expect(fieldInvestigation(s)).toBe(false);
      expect(walkable(s.world.stations[s.actors[0].station].local, s.actors[0].x, s.actors[0].y)).toBe(true);
      const hand = [...s.hand];
      grantFieldTool(s);
      expect(s.hand).toEqual(hand);
    }
    expect(challengeSpec('shopping-escape', true).description).toContain('maintenance hatch');
  });
});
