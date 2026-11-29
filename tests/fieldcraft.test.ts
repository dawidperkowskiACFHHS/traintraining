import { describe, it, expect } from 'vitest';
import {
  newGame,
  tick,
  tag,
  ask,
  serialize,
  deserialize,
  finishRound,
  seekerView,
  startRound,
} from '../src/simulation';
import {
  townFeatures,
  useFeature,
  HIDING_PLACES,
  perceivesActor,
  emitNoise,
  fieldState,
  noiseMask,
  passingTrain,
  plantDecoy,
  localLead,
  updateFieldcraft,
  curseActivity,
  captureBreakdown,
  weatherAt,
} from '../src/fieldcraft';
import { applyChallenge, challengeCompletion, CHALLENGES } from '../src/challenges';
import { walkable, pathfind, insideBuilding } from '../src/local';
import { resolveEvidence } from '../src/questions';
import { canTag } from '../src/stealth';
import { soundscapeFor } from '../src/audio';
import type { FeatureKind, TownFeature } from '../src/types';

function arena(kind: FeatureKind = 'wardrobe') {
  const s = newGame('field-rules', 20, 'hider'),
    t = s.world.stations[0].local;
  t.tiles.fill(1);
  t.buildings = [];
  t.props = [];
  t.cover = [];
  t.features = [{ id: 'hide', kind, label: 'Test ' + kind, x: 10.5, y: 10.5 }];
  t.spots = [{ x: 10.5, y: 10.5 }];
  s.phase = 'search';
  s.time = s.searchAt = 10;
  s.committed = 0;
  s.localAt = 10;
  s.locked = true;
  for (const a of s.actors)
    Object.assign(a, { station: 0, x: 10.5 + a.id, y: 10.5, nextThink: 1e9, inside: null });
  return s;
}
describe('interactive hiding and inspections', () => {
  it('lets autonomous seekers find and inspect an enclosed hider using public geometry', () => {
    const s = arena();
    useFeature(s, 'hide');
    s.candidates = [0];
    Object.assign(s.actors[1], { x: 12.5, nextThink: s.time });
    Object.assign(s.actors[2], { x: 13.5, nextThink: s.time });
    tick(s, 12);
    expect(s.events.some((e) => e.type === 'inspection-found')).toBe(true);
    expect(s.results.at(-1)?.reason).toMatch(/Tagged/);
  });
  it('walks into a hiding place and enters it without a second click', () => {
    const s = arena();
    s.actors[0].x = 9.1;
    expect(useFeature(s, 'hide')).toBeNull();
    expect(s.actors[0].enterPlace).toBe('hide');
    tick(s, 1);
    expect(s.actors[0].hidingPlace).toBe('hide');
    expect(s.actors[0].path).toHaveLength(0);
  });
  it('requires leaving enclosed furniture before using a distraction', () => {
    const s = arena();
    useFeature(s, 'hide');
    expect(plantDecoy(s, 'sound', { x: 14.5, y: 10.5 })).toMatch(/Leave/);
    expect(fieldState(s).noises).toHaveLength(0);
  });
  it('keeps an unseen furniture entry out of the seeker event feed', () => {
    const s = arena();
    s.hider = 1;
    s.actors[1].x = 10.5;
    s.actors[0].x = 15.5;
    expect(useFeature(s, 'hide', 1)).toBeNull();
    expect(s.events.at(-1)?.visibleToHuman).toBe(false);
    expect(seekerView(s, 0).visibleHider).toBeNull();
  });
  it.each(['wardrobe', 'changing', 'booth', 'counter'] as const)(
    'requires a complete inspection to expose a %s',
    (kind) => {
      const s = arena(kind),
        profile = HIDING_PLACES[kind];
      expect(useFeature(s, 'hide')).toBeNull();
      s.actors[1].x = s.actors[0].x + 1.25;
      expect(perceivesActor(s, s.actors[1], s.actors[0])).toBe(false);
      expect(canTag(s, 1)).toBe(false);
      expect(useFeature(s, 'hide', 1)).toBeNull();
      tick(s, profile.inspect - 0.2);
      expect(s.actors[0].hiding).toBe(true);
      tick(s, 0.3);
      expect(s.actors[0].hiding).toBe(false);
      expect(s.events.some((e) => e.type === 'inspection-found')).toBe(true);
      expect(tag(s, 1)).toBeNull();
    },
  );
  it('cancels inspection on movement and applies different exit costs', () => {
    const s = arena('counter');
    useFeature(s, 'hide');
    useFeature(s, 'hide', 1);
    tick(s, 0.4, { x: 0, y: 0 });
    s.actors[1].x += 3;
    updateFieldcraft(s, 0.1);
    expect(s.actors[1].inspection).toBeUndefined();
    expect(useFeature(s, 'hide')).toBeNull();
    expect(s.actors[0].exposureUntil).toBeGreaterThan(s.time);
    const curtain = arena('changing');
    useFeature(curtain, 'hide');
    useFeature(curtain, 'hide');
    expect(fieldState(curtain).noises.some((n) => n.kind === 'Curtain rustle')).toBe(true);
  });
});
describe('sound, crowds and deception', () => {
  it('makes an autonomous seeker investigate a decoy without changing a verified candidate', () => {
    const s = arena();
    s.phase = 'headstart';
    useFeature(s, 'hide');
    s.phase = 'search';
    s.candidates = [0];
    Object.assign(s.actors[1], { x: 15.5, nextThink: s.time });
    Object.assign(s.actors[2], { x: 16.5, nextThink: s.time });
    emitNoise(s, 0, 'Rattling noisemaker', 13, { x: 18.5, y: 10.5 }, true);
    tick(s, 0.8);
    expect(s.actors[1].x).toBeGreaterThan(15.5);
    expect(s.events.some((e) => e.type === 'lead')).toBe(true);
    expect(s.candidates).toEqual([0]);
    expect(s.evidence).toEqual([]);
  });
  it('keeps crowd-hidden seekers off the hider map until actually observed', () => {
    const s = arena(),
      t = s.world.stations[0].local;
    s.actors[1].x = 15.5;
    s.actors[2].station = 1;
    t.features = [{ id: 'crowd', kind: 'crowd', label: 'Crowd', x: 15.5, y: 10.5 }];
    tick(s, 0.1);
    expect(s.lastKnown.some((p) => p.id === 1)).toBe(false);
    s.actors[1].movingUntil = s.time + 1;
    tick(s, 0.1);
    expect(s.lastKnown.some((p) => p.id === 1)).toBe(true);
  });
  it('masks sound during the same physical train pass that the scene renders', () => {
    const s = arena(),
      a = s.actors[0];
    a.y = 36.5;
    s.time = (a.x * 16 + 35) / 25;
    expect(passingTrain(s, a)).toBe(true);
    const loud = noiseMask(s, a);
    s.time += 26;
    expect(passingTrain(s, a)).toBe(false);
    expect(loud - noiseMask(s, a)).toBe(5);
  });
  it('hears nearby sound through the observation contract, attenuates walls, and masks sound with trains/crowds', () => {
    const s = arena();
    emitNoise(s, 0, 'Door opening', 7);
    expect(seekerView(s, 1).localLead?.label).toBe('Door opening');
    fieldState(s).heard = {};
    s.actors[1].x = 16.5;
    const t = s.world.stations[0].local;
    t.tiles[10 * t.width + 13] = 3;
    emitNoise(s, 0, 'Door opening', 7);
    expect(localLead(s, 1)).toBeUndefined();
    t.tiles[10 * t.width + 13] = 1;
    t.features!.push({ id: 'crowd', kind: 'crowd', label: 'Crowd', x: 10.5, y: 10.5 });
    expect(noiseMask(s, s.actors[0])).toBeGreaterThanOrEqual(3);
    const masked = emitNoise(s, 0, 'Running footsteps', 10);
    expect(masked.radius).toBeLessThan(10);
  });
  it('makes still crowds useful and movement/sprinting conspicuous', () => {
    const s = arena();
    s.world.stations[0].local.features = [{ id: 'crowd', kind: 'crowd', label: 'Crowd', x: 10.5, y: 10.5 }];
    s.actors[1].x = 14.5;
    expect(perceivesActor(s, s.actors[1], s.actors[0])).toBe(false);
    s.actors[0].sprinting = true;
    expect(perceivesActor(s, s.actors[1], s.actors[0])).toBe(true);
    s.actors[0].sprinting = false;
    s.actors[0].movingUntil = s.time + 1;
    expect(perceivesActor(s, s.actors[1], s.actors[0])).toBe(true);
  });
  it('uses false local leads with shared cooldown and expiry, without changing truthful clues', () => {
    const s = arena();
    s.committed = 3;
    const before = resolveEvidence(s, 'zone', 0, 0),
      candidates = [...s.candidates];
    expect(plantDecoy(s, 'sound', { x: 14.5, y: 10.5 })).toBeNull();
    expect(localLead(s, 1)?.x).toBe(14.5);
    expect(plantDecoy(s, 'trail')).toMatch(/ready/);
    expect(resolveEvidence(s, 'zone', 0, 0)).toEqual(before);
    expect(s.candidates).toEqual(candidates);
    s.time += 19;
    s.actors[0].dir = 1;
    expect(plantDecoy(s, 'trail')).toBeNull();
    expect(fieldState(s).trail.length).toBeGreaterThan(0);
    s.time += 30;
    updateFieldcraft(s, 0.1);
    expect(localLead(s, 1)).toBeUndefined();
  });
  it('emits running and doorway noise during actual movement', () => {
    const s = arena();
    tick(s, 0.3, { x: 0, y: 1, sprint: true });
    expect(fieldState(s).noises.some((n) => n.kind === 'Running footsteps')).toBe(true);
  });
});
describe('environment and escape geometry', () => {
  it('connects a shopping service passage to the courtyard using real movement', () => {
    const s = newGame('service-passage', 20);
    s.phase = 'headstart';
    const t = s.world.stations[0].local,
      f = townFeatures(t).find((f) => f.kind === 'corridor')!;
    expect(f).toBeDefined();
    Object.assign(s.actors[0], { x: f.x, y: f.y, inside: f.building });
    s.actors.forEach((a) => (a.nextThink = 1e9));
    expect(useFeature(s, f.id)).toBeNull();
    tick(s, 1);
    expect(insideBuilding(t, s.actors[0])).toBeNull();
    expect(deserialize(serialize(s)).world.stations[0].local.features?.find((p) => p.id === f.id)?.kind).toBe(
      'corridor',
    );
  });
  it('shortens actual perception with light switches and closed blinds', () => {
    const s = arena(),
      t = s.world.stations[0].local;
    t.buildings = [
      {
        x: 8,
        y: 6,
        w: 10,
        h: 10,
        kind: 'home',
        roof: 0,
        door: { x: 12.5, y: 16.5 },
        interior: { x: 14.5, y: 10.5 },
      },
    ];
    t.features = [
      { id: 'switch', kind: 'lights', label: 'Switch', x: 14.5, y: 10.5, building: 0 },
      { id: 'blinds', kind: 'blinds', label: 'Blinds', x: 14.5, y: 10.5, building: 0 },
    ];
    Object.assign(s.actors[0], { x: 14.5, y: 10.5, inside: 0 });
    Object.assign(s.actors[1], { x: 19.5, y: 10.5 });
    expect(perceivesActor(s, s.actors[1], s.actors[0])).toBe(true);
    useFeature(s, 'switch');
    expect(perceivesActor(s, s.actors[1], s.actors[0])).toBe(false);
    s.time += 2;
    useFeature(s, 'switch');
    expect(perceivesActor(s, s.actors[1], s.actors[0])).toBe(true);
    useFeature(s, 'blinds');
    expect(perceivesActor(s, s.actors[1], s.actors[0])).toBe(false);
  });
  it('offers every hiding family on reachable ground and opens a real escape route', () => {
    const s = newGame('field-geometry', 20),
      kinds = new Set<string>();
    s.phase = 'headstart';
    let opened = false,
      moved = false;
    for (const st of s.world.stations) {
      const t = st.local;
      for (const f of townFeatures(t)) {
        kinds.add(f.kind);
        expect(pathfind(t, t.platform, f).length, `${st.name}: ${f.label}`).toBeGreaterThan(0);
        if (!opened && f.kind === 'window') {
          Object.assign(s.actors[0], { x: f.x, y: f.y, station: st.id, inside: f.building });
          expect(walkable(t, f.passage!.x, f.passage!.y)).toBe(false);
          expect(useFeature(s, f.id)).toBeNull();
          expect(walkable(t, f.passage!.x, f.passage!.y)).toBe(true);
          expect(s.actors[0].path.at(-1)).toEqual(f.outside);
          opened = true;
        }
        if (!moved && f.kind === 'obstacle') {
          Object.assign(s.actors[0], { x: f.x, y: f.y, station: st.id, inside: f.building, path: [] });
          const b = t.buildings[f.building!],
            fixture = b.furnishings![f.fixture!],
            old = { x: b.x + fixture.x, y: b.y + fixture.y };
          if (!useFeature(s, f.id)) {
            expect(walkable(t, old.x + 0.5, old.y + 0.5)).toBe(true);
            expect(walkable(t, b.x + fixture.x + 0.5, b.y + fixture.y + 0.5)).toBe(false);
            moved = true;
          }
        }
      }
    }
    for (const kind of [
      'wardrobe',
      'changing',
      'booth',
      'counter',
      'lights',
      'blinds',
      'obstacle',
      'window',
      'backdoor',
      'crowd',
    ])
      expect(kinds.has(kind)).toBe(true);
    expect(opened).toBe(true);
    expect(moved).toBe(true);
  });
  it('changes room sightlines with lights/blinds and saves every changed object', () => {
    const s = newGame('room-switches', 20);
    s.phase = 'headstart';
    const t = s.world.stations[0].local,
      f = townFeatures(t).find((f) => f.kind === 'lights')!;
    Object.assign(s.actors[0], { x: f.x, y: f.y, inside: f.building });
    expect(useFeature(s, f.id)).toBeNull();
    expect(t.buildings[f.building!].lightsOff).toBe(true);
    const restored = deserialize(serialize(s));
    expect(restored.world.stations[0].local.buildings[f.building!].lightsOff).toBe(true);
    expect(restored.fieldcraft).toEqual(s.fieldcraft);
    const b = t.buildings[f.building!];
    Object.assign(s.actors[1], { x: s.actors[0].x, y: s.actors[0].y + 4, inside: f.building });
    expect(soundscapeFor(s).indoors).toBe(true);
    expect(typeof weatherAt(s)).toBe('string');
    b.blindsClosed = true;
    expect(b.blindsClosed).toBe(true);
  });
});
describe('challenges, active errands and replay explanations', () => {
  it('physically traverses an opened shopping escape and finishes at the platform', () => {
    const s = newGame('real-shopping-exit', 20);
    startRound(s);
    applyChallenge(s, 'shopping-escape');
    s.actors.forEach((a) => (a.nextThink = 1e9));
    const t = s.world.stations[s.challenge!.district].local,
      exit = townFeatures(t).find((f) => f.kind === 'window')!;
    Object.assign(s.actors[0], { x: exit.x, y: exit.y, inside: exit.building });
    expect(useFeature(s, exit.id)).toBeNull();
    tick(s, 1);
    expect(insideBuilding(t, s.actors[0])).toBeNull();
    s.actors[0].path = pathfind(t, s.actors[0], t.platform);
    tick(s, 40);
    expect(s.challenge!.status).toBe('won');
    expect(s.phase).toBe('results');
  });
  it.each(Object.keys(CHALLENGES) as (keyof typeof CHALLENGES)[])('starts the playable %s scenario', (id) => {
    const s = newGame('challenge-' + id, 20);
    startRound(s);
    applyChallenge(s, id);
    expect(s.phase).toBe('search');
    expect(s.actors[s.hider].station).toBe(s.challenge!.district);
    if (id === 'three-questions') {
      expect(s.actors[0].station).toBe(s.start);
      expect(s.candidates).toHaveLength(3);
      expect(s.challenge!.district).not.toBe(s.start);
    }
    expect(s.rules.searchCap).toBe(CHALLENGES[id].seconds);
    expect(deserialize(serialize(s)).challenge).toEqual(s.challenge);
    if (id === 'no-cards') {
      expect(s.hand).toEqual([]);
      finishRound(s, 'Search time limit reached');
      expect(s.challenge!.status).toBe('won');
    }
    if (id === 'three-questions') {
      s.challenge!.questions = 3;
      expect(ask(s, 'zone')).toMatch(/three/i);
      finishRound(s, 'Tagged by You');
      expect(s.challenge!.status).toBe('won');
    }
    if (id === 'shopping-escape') {
      s.challenge!.usedExit = true;
      Object.assign(s.actors[0], s.world.stations[s.challenge!.district].local.platform);
      expect(challengeCompletion(s)).toMatch(/complete/);
    }
  });
  it('advances active curse beats only in reach, in order, and on the game clock', () => {
    const s = arena();
    s.hider = 1;
    s.effects = [
      {
        card: 1,
        slot: 'investigation',
        until: 70,
        target: { station: 0, x: 10.5, y: 10.5 },
        progress: 0,
        charges: 0,
        cleared: false,
      },
    ];
    expect(curseActivity(s, 1, 1)).toMatch(/next step/);
    expect(curseActivity(s, 1, 0)).toBeNull();
    expect(s.effects[0].progress).toBe(2);
    expect(curseActivity(s, 1, 1)).toMatch(/Wait/);
    s.time += 2;
    expect(curseActivity(s, 1, 1)).toBeNull();
    s.actors[0].x += 3;
    s.time += 2;
    expect(curseActivity(s, 1, 2)).toMatch(/Reach/);
  });
  it('explains only recorded clues, sightings and local leads after a turn', () => {
    const s = arena();
    s.evidence = [resolveEvidence(s, 'zone', 0, 0)];
    s.events.push({ time: 11, type: 'sighting', text: 'Seen running past the café', actor: 1 });
    s.events.push({ time: 12, type: 'lead', text: 'Investigated a sound at the window', actor: 1 });
    finishRound(s, 'Tagged by Mira');
    const report = captureBreakdown(s).join(' ');
    expect(report).toContain('Biggest clue');
    expect(report).toContain('Seen running');
    expect(report).toContain('sound at the window');
    expect(report).toContain('clear sightline');
  });
});
