import { describe, expect, it } from 'vitest';
import { ENCOUNTERS, PILOT, encounter, scenario, type EncounterId } from '../src/academy-adventure-content';
import {
  advanceTravel,
  beginTravel,
  currentEvidence,
  decide,
  displayLesson,
  freshAdventure,
  nextEncounter,
  nudgeEligible,
  observe,
  openRecord,
  readAdventure,
  requestHint,
  roomOpen,
  startAttempt,
  workFor,
  type AdventureState,
} from '../src/academy-adventure-state';
import {
  adventureDeck,
  HUB_OBJECTS,
  ICCM_OBJECTS,
  moveAlong,
  parkingPoint,
  route,
  syncDoors,
  settleFlightControlPosition,
} from '../src/academy-adventure-world';
import { journeyFrame } from '../src/academy-adventure-travel';
import { walkable } from '../src/local';
import { expandPracticeVariant, validatePracticeVariant } from '../src/academy-adventure-variants';

describe('flight-control presentation compatibility', () => {
  it('resumes each saved journey leg in either direction without changing mission evidence', () => {
    for (const from of ['hub', 'iccm'] as const) {
      const s = freshAdventure();
      s.location = from;
      if (from === 'iccm') {
        s.player = { x: 17.5, y: 21.5, facing: 0 };
        s.pet = { x: 19, y: 21.5, facing: 3 };
      }
      decide(s, 'H01', 'choice', 'iccm');
      beginTravel(s);
      const evidence = JSON.stringify(s.completed);
      for (const [elapsed, phase] of [
        [0.8, 'boarding'],
        [2, 'departing'],
        [4, 'flight'],
        [5.8, 'arriving'],
        [7, 'disembarking'],
      ] as const) {
        s.travel!.elapsed = elapsed;
        const resumed = readAdventure(JSON.stringify(s));
        expect(journeyFrame(resumed.travel!).phase).toBe(phase);
        expect(journeyFrame(resumed.travel!).location).toBe(elapsed >= 5.1 ? resumed.travel!.to : from);
        expect(JSON.stringify(resumed.completed)).toBe(evidence);
      }
    }
  });
  it('moves only legacy actors caught in added furniture to reachable floor', () => {
    const s = freshAdventure();
    delete s.layoutVersion;
    s.player = { x: 4.5, y: 6.5, facing: 2 };
    s.pet = { x: 15.5, y: 5.5, facing: 3 };
    settleFlightControlPosition(s);
    const t = adventureDeck('hub');
    for (const p of [s.player, s.pet]) {
      expect(walkable(t, p.x, p.y)).toBe(true);
      expect(route(t, t.platform, p).length).toBeGreaterThan(0);
    }
    s.player = { x: 0.5, y: 0.5, facing: 2 };
    delete s.layoutVersion;
    expect(() => settleFlightControlPosition(s)).toThrow('wall');
  });
  it('relocates valid legacy ICCM positions within their earned room and preserves work', () => {
    for (const [player, room] of [
      [{ x: 2.5, y: 5.5, facing: 1 }, 'records'],
      [{ x: 2.5, y: 17.5, facing: 1 }, 'practice'],
      [{ x: 33.5, y: 17.5, facing: 1 }, 'dispatch'],
    ] as const) {
      const s = guided();
      s.location = 'iccm';
      delete s.layoutVersion;
      s.player = { ...player };
      s.pet = { x: 17.5, y: 21.5, facing: 0 };
      const evidence = JSON.stringify([s.completed, s.guided, s.journal]);
      settleFlightControlPosition(s);
      const deck = adventureDeck('iccm');
      syncDoors(deck, s, 1);
      expect(walkable(deck, s.player.x, s.player.y)).toBe(true);
      expect(route(deck, deck.platform, s.player).length).toBeGreaterThan(0);
      expect(
        room === 'dispatch'
          ? s.player.x > 20
          : s.player.x < 15 && (room === 'practice' ? s.player.y > 11 : s.player.y < 11),
      ).toBe(true);
      expect(JSON.stringify([s.completed, s.guided, s.journal])).toBe(evidence);
      expect(s.layoutVersion).toBe(2);
    }
    const locked = freshAdventure();
    locked.location = 'iccm';
    delete locked.layoutVersion;
    locked.player = { x: 2.5, y: 17.5, facing: 0 };
    locked.pet = { x: 17.5, y: 21.5, facing: 0 };
    expect(() => settleFlightControlPosition(locked)).toThrow('unearned');
  });
});

export function identify(s: AdventureState, id: EncounterId) {
  const w = workFor(s, id)!;
  openRecord(s, id, scenario(w.scenarioId).targetRecordId);
  observe(s, id, ['subjectId', 'sponsorId', 'existingReferral']);
  decide(s, id, 'confirm');
}
describe('case-file recovery from the recorded playtest', () => {
  function ready() {
    const s = freshAdventure();
    decide(s, 'H01', 'choice', 'iccm');
    decide(s, 'R01', 'choice', 'referral-guide');
    identify(s, 'R02');
    s.guided.briefViewed = true;
    return s;
  }
  it('points a correct report to the missing observation without changing its answers', () => {
    const s = ready();
    const out = decide(s, 'R03', 'evidence', ['not-sent', 'handoff-missing']);
    expect(out.recovery).toBe('status');
    expect(out.text).toContain('current status');
    expect(s.completed).not.toContain('R03');
    observe(s, 'R03', ['status']);
    decide(s, 'R03', 'evidence', ['not-sent', 'handoff-missing']);
    expect(s.completed).toContain('R03');
  });
  it('does not blame an unselected saved icon for a missing evidence item', () => {
    const s = ready();
    observe(s, 'R03', ['status']);
    const statusOnly = decide(s, 'R03', 'evidence', ['not-sent']);
    expect(statusOnly.recovery).toBe('brief');
    expect(statusOnly.text).not.toContain('saved icon');
    const briefOnly = decide(s, 'R03', 'evidence', ['handoff-missing']);
    expect(briefOnly.recovery).toBe('status');
    expect(briefOnly.text).not.toContain('saved icon');
    expect(decide(s, 'R03', 'evidence', ['saved-icon']).text).toContain('saved icon');
  });
  it('keeps earned confirmation while directing a comparison-file report back to its target', () => {
    const s = ready(),
      target = s.guided.confirmed!;
    openRecord(s, 'R03', s.guided.candidateOrder.find((id) => id !== target)!);
    const out = decide(s, 'R03', 'evidence', ['not-sent', 'handoff-missing']);
    expect(out.recovery).toBe('target');
    expect(s.guided.confirmed).toBe(target);
    openRecord(s, 'R03', target);
    observe(s, 'R03', ['status']);
    decide(s, 'R03', 'evidence', ['not-sent', 'handoff-missing']);
    expect(s.completed).toContain('R03');
  });
});
export function guided() {
  const s = freshAdventure();
  decide(s, 'H01', 'choice', 'iccm');
  decide(s, 'R01', 'choice', 'referral-guide');
  identify(s, 'R02');
  s.guided.briefViewed = true;
  observe(s, 'R03', ['status']);
  decide(s, 'R03', 'evidence', ['not-sent', 'handoff-missing']);
  decide(s, 'P01', 'sequence', ['check-records', 'save', 'send', 'verify']);
  decide(s, 'P02', 'send');
  observe(s, 'P02', ['status', 'notifications']);
  decide(s, 'P02', 'verify');
  return s;
}
function finishAttempt(s: AdventureState) {
  identify(s, 'F01');
  decide(s, 'F02', 'send', undefined, ['status']);
  observe(s, 'F03', ['notifications']);
  decide(s, 'F03', 'evidence', ['current-pending', 'current-notifications']);
}
describe('prepared-referral adventure', () => {
  it('rejects actions from another challenge template without changing a record', () => {
    const s = freshAdventure();
    decide(s, 'H01', 'choice', 'iccm');
    identify(s, 'R02');
    const before = JSON.stringify(s.guided);
    decide(s, 'R03', 'send');
    expect(JSON.stringify(s.guided)).toBe(before);
    expect(s.completed).not.toContain('P02');
  });
  it('records all nine encounters with narrow independent evidence and idempotent rewards', () => {
    const s = guided();
    expect(roomOpen(s, 'dispatch')).toBe(true);
    startAttempt(s);
    finishAttempt(s);
    expect(s.completed).toEqual(ENCOUNTERS);
    expect(s.history[0].result).toBe('independent');
    const before = JSON.stringify(s.history);
    decide(s, 'F03', 'evidence', ['current-pending', 'current-notifications']);
    expect(JSON.stringify(s.history)).toBe(before);
    expect(readAdventure(JSON.stringify(s))).toEqual(s);
  });
  it('never awards a gate for guessed labels, unviewed fields, or another record', () => {
    const s = freshAdventure();
    decide(s, 'H01', 'choice', 'iccm');
    openRecord(s, 'R02', scenario('A-104').targetRecordId);
    decide(s, 'R02', 'confirm');
    expect(s.completed).not.toContain('R02');
    expect(roomOpen(s, 'practice')).toBe(false);
    identify(s, 'R02');
    decide(s, 'R03', 'evidence', ['not-sent', 'handoff-missing']);
    expect(s.completed).not.toContain('R03');
    s.guided.briefViewed = true;
    observe(s, 'R03', ['status']);
    decide(s, 'R03', 'evidence', ['not-sent', 'handoff-missing']);
    expect(roomOpen(s, 'practice')).toBe(false);
    decide(s, 'R01', 'choice', 'referral-guide');
    expect(roomOpen(s, 'practice')).toBe(true);
  });
  it('allows comparisons, early inspection, Save, and missing viewed fields without assessment penalty', () => {
    const s = guided();
    startAttempt(s);
    const w = s.attempt!.work;
    for (const candidate of w.candidateOrder) {
      openRecord(s, 'F01', candidate);
      observe(s, 'F01', ['status', 'notifications']);
      decide(s, 'F01', 'confirm');
    }
    expect(s.attempt!.eligibility).toBe('independent');
    identify(s, 'F01');
    decide(s, 'F02', 'save');
    expect(s.attempt!.eligibility).toBe('independent');
    expect(w.records[w.selected!].status).toBe('Not sent');
  });
  it('invalidates early inspections, counts an updated visible status, and dispatches only once', () => {
    const s = guided();
    startAttempt(s);
    identify(s, 'F01');
    const w = s.attempt!.work,
      r = w.records[w.selected!];
    observe(s, 'F02', ['status', 'notifications']);
    decide(s, 'F02', 'send', undefined, ['status']);
    expect(r.revision).toBe(1);
    expect(r.viewed.status).toBe(1);
    expect(r.viewed.notifications).toBeUndefined();
    decide(s, 'F03', 'evidence', ['current-pending', 'current-notifications']);
    expect(s.attempt!.eligibility).toBe('independent');
    expect(s.completed).not.toContain('F03');
    const events = s.events.filter((e) => e.action === 'send').length;
    decide(s, 'F02', 'send');
    decide(s, 'F02', 'save');
    expect(r.revision).toBe(1);
    expect(r.status).toBe('Pending');
    expect(s.events.filter((e) => e.action === 'send')).toHaveLength(events);
    observe(s, 'F03', ['notifications']);
    expect(currentEvidence(w)).toBe(true);
  });
  it('retains work after a substantive mistake, offers fresh C, then labels exposed replays practice', () => {
    const s = guided();
    startAttempt(s);
    const w = s.attempt!.work;
    openRecord(s, 'F01', w.candidateOrder[0]);
    observe(s, 'F01', ['subjectId', 'sponsorId', 'existingReferral']);
    decide(s, 'F01', 'confirm');
    expect(s.attempt!.eligibility).toBe('supported');
    finishAttempt(s);
    expect(s.history[0].result).toBe('supported');
    startAttempt(s);
    expect(s.attempt!.work.scenarioId).toBe('C-318');
    expect(s.completed).toContain('P02');
    expect(encounter('F01', 'C-318').prompt).toContain('C-318');
    expect(encounter('F01', 'C-318').success[0].equals).toBe(scenario('C-318').targetRecordId);
    expect(s.attempt!.work.candidateOrder[0]).toBe(scenario('C-318').targetRecordId);
    expect(s.attempt!.work.evidenceOrder).toEqual(PILOT.assessment.evidenceOrders['C-318']);
    finishAttempt(s);
    expect(s.history[1].result).toBe('independent');
    startAttempt(s);
    expect(s.attempt!.eligibility).toBe('exposed');
    finishAttempt(s);
    expect(s.history[2].result).toBe('exposed');
    expect(s.history[1].result).toBe('independent');
  });
  it.each([
    'Help',
    'journal',
    'resource card',
    'response shortcut',
    'media replay',
    'text fallback',
    'external procedure link',
  ])('tracks worked content via %s and preserves assistance across reload', (entry) => {
    let s = guided();
    startAttempt(s);
    displayLesson(s, 'suite-text', entry);
    displayLesson(s, 'source-text', entry);
    expect(s.attempt!.eligibility).toBe('independent');
    displayLesson(s, 'referral-text', entry);
    s = readAdventure(JSON.stringify(s));
    expect(s.attempt!.eligibility).toBe('supported');
    finishAttempt(s);
    expect(s.history[0].result).toBe('supported');
  });
  it('applies visible worked material on acceptance and classifies hints by authored impact', () => {
    const s = guided();
    startAttempt(s, false, ['identity-text']);
    expect(s.attempt!.eligibility).toBe('supported');
    finishAttempt(s);
    startAttempt(s);
    requestHint(s, 'F01');
    expect(s.attempt!.eligibility).toBe('independent');
    requestHint(s, 'F01');
    expect(s.attempt!.eligibility).toBe('supported');
  });
  it('rejects unsupported claims and duplicate creation without creating records', () => {
    const s = guided();
    startAttempt(s);
    identify(s, 'F01');
    const w = s.attempt!.work,
      before = Object.keys(w.records);
    decide(s, 'F02', 'duplicate');
    expect(Object.keys(w.records)).toEqual(before);
    expect(s.attempt!.eligibility).toBe('supported');
    decide(s, 'F02', 'verify');
    expect(s.completed).not.toContain('F02');
  });
  it('restores after collection, sending, and before final evidence selection', () => {
    let s = guided();
    expect(readAdventure(JSON.stringify(s)).journal.sources).toEqual(['home']);
    startAttempt(s);
    identify(s, 'F01');
    decide(s, 'F02', 'send');
    s = readAdventure(JSON.stringify(s));
    expect(s.attempt!.work.records[s.attempt!.work.selected!].viewed.status).toBeUndefined();
    observe(s, 'F03', ['status', 'notifications']);
    s.view = { ...s.view, panel: 'task', task: 'F03', detail: 'result', notifications: true };
    s = readAdventure(JSON.stringify(s));
    expect(s.view.task).toBe('F03');
    expect(s.attempt!.eligibility).toBe('independent');
    decide(s, 'F03', 'evidence', ['current-pending', 'current-notifications']);
    expect(s.history).toHaveLength(1);
  });
  it('rejects stale, damaged, incompatible, role-confused and prerequisite-bypassing imports', () => {
    const live = guided(),
      snapshot = JSON.stringify(live);
    for (const change of [
      (s: AdventureState) => (s.contentVersion = 'future'),
      (s: AdventureState) => (s.role = 'seeker' as never),
      (s: AdventureState) => (s.completed = ['P02']),
      (s: AdventureState) => (s.guided.records[scenario('A-104').targetRecordId].viewed.notifications = 0),
    ]) {
      const invalid = structuredClone(live);
      change(invalid);
      expect(() => readAdventure(JSON.stringify(invalid))).toThrow();
      expect(JSON.stringify(live)).toBe(snapshot);
    }
    expect(() => readAdventure('{')).toThrow();
  });
  it('offers one eligible nudge and suppresses protected reading, idle sessions, and declined rooms', () => {
    const s = freshAdventure();
    expect(nudgeEligible(s, 'hub', false, true, 300)).toBe(false);
    expect(s.nudge.seconds).toBe(0);
    expect(nudgeEligible(s, 'hub', true, false, 300)).toBe(false);
    expect(nudgeEligible(s, 'hub', true, true, 90)).toBe(true);
    expect(nudgeEligible(s, 'hub', true, true, 90)).toBe(false);
    s.nudge.declined.push('records');
    decide(s, 'H01', 'choice', 'iccm');
    expect(nudgeEligible(s, 'records', true, true, 90)).toBe(false);
    const other = freshAdventure();
    decide(other, 'H01', 'choice', 'library');
    decide(other, 'H01', 'choice', 'library');
    expect(nudgeEligible(other, 'hub', true, true, 0.1)).toBe(true);
    expect(other.hints).toEqual({});
  });
  it('uses authoritative identical arrival for natural and skipped travel, keeping Pip together', () => {
    const a = freshAdventure();
    expect(beginTravel(a).changed).toBeUndefined();
    decide(a, 'H01', 'choice', 'iccm');
    beginTravel(a);
    const b = structuredClone(a);
    for (let i = 0; i < 80; i++) advanceTravel(a, 0.1);
    advanceTravel(a, 0.01);
    advanceTravel(b, 8);
    expect(a.location).toBe('iccm');
    expect(a.player).toEqual(b.player);
    expect(a.pet).toEqual(b.pet);
    expect(a.travel).toBeNull();
    beginTravel(a);
    advanceTravel(a, 8);
    expect(a.location).toBe('hub');
  });
});
describe('fixed adventure geometry', () => {
  it('makes earned doors routable before an animation frame advances', () => {
    const s = guided(),
      t = adventureDeck('iccm');
    expect(t.doors!.find((d) => d.id === 'dispatch')!.locked).toBe(true);
    syncDoors(t, s, 0);
    expect(t.doors!.find((d) => d.id === 'dispatch')!.openness).toBe(0);
    expect(
      route(t, { x: 8.5, y: 18.5 }, ICCM_OBJECTS.find((o) => o.id === 'assignment')!).length,
    ).toBeGreaterThan(0);
  });
  it('connects every authored approach, keeps fixtures out of doorways, and opens from evidence', () => {
    const s = guided();
    for (const [location, list] of [
      ['hub', HUB_OBJECTS],
      ['iccm', ICCM_OBJECTS],
    ] as const) {
      s.location = location;
      const t = adventureDeck(location);
      syncDoors(t, s, 1);
      for (const o of list) {
        expect(walkable(t, o.x, o.y), o.id).toBe(true);
        expect(route(t, t.platform, o).length, o.id).toBeGreaterThan(0);
      }
      for (const d of t.doors ?? [])
        for (let dy = 0; dy < 2; dy++) expect(t.tiles[(d.y + dy) * t.width + d.x]).toBe(4);
    }
    const t = adventureDeck('iccm'),
      fresh = freshAdventure();
    syncDoors(t, fresh, 1);
    expect(route(t, t.platform, ICCM_OBJECTS.find((o) => o.id === 'practice')!)).toHaveLength(0);
  });
  it('routes Pip across doorways without wall clipping and parks outside approaches', () => {
    const s = guided();
    s.location = 'iccm';
    s.player = { x: 8.5, y: 18.5, facing: 0 };
    s.pet = { x: 17.5, y: 21.5, facing: 0 };
    const t = adventureDeck('iccm');
    syncDoors(t, s, 1);
    const parked = parkingPoint(t, s),
      path = route(t, s.pet, parked);
    expect(path.length).toBeGreaterThan(0);
    for (let i = 0; i < 1000 && path.length; i++) {
      syncDoors(t, s, 0.02);
      moveAlong(t, s.pet, path, 0.05);
      expect(walkable(t, s.pet.x, s.pet.y)).toBe(true);
    }
    expect(path).toHaveLength(0);
    expect(Math.hypot(s.pet.x - s.player.x, s.pet.y - s.player.y)).toBeGreaterThan(1);
  });
});
describe('bounded practice authoring', () => {
  it.each(PILOT.variants.map((v) => v.id))(
    'expands %s deterministically without assessment leakage',
    (id) => {
      const live = guided(),
        before = JSON.stringify(live),
        a = expandPracticeVariant(id, 'stable-seed'),
        b = expandPracticeVariant(id, 'stable-seed');
      expect(a).toEqual(b);
      expect(a.work.scenarioId).toBe('A-104');
      expect(a.assessment).toBe('practice');
      expect(a.completionEffect).toBe('practice-only');
      expect(JSON.parse(JSON.stringify(a))).toEqual(a);
      expect(JSON.stringify(live)).toBe(before);
      if (id === 'P1-V3') {
        const r = a.work.records[scenario('A-104').targetRecordId];
        expect(r.sent).toBe(true);
        expect(r.status).toBe('Pending');
        expect(r.viewed).toEqual({});
      }
    },
  );
  it('rejects a protected record or independent reward in a generated copy', () => {
    const a = expandPracticeVariant('I1-V1');
    a.work.scenarioId = 'B-207';
    expect(() => validatePracticeVariant(a)).toThrow();
    const b = expandPracticeVariant('V1-V1');
    b.challenge.result.worldEffect = 'acknowledge-dispatch-and-complete-pilot';
    expect(() => validatePracticeVariant(b)).toThrow();
  });
});
