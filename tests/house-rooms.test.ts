import { describe, expect, it } from 'vitest';
import { newGame, move, tick, walkTo, serialize, deserialize } from '../src/simulation';
import {
  insideBuilding,
  lineOfSight,
  pathfind,
  reachableTiles,
  walkable,
  walkingDistances,
} from '../src/local';
import { roomBuilding, doorLinks } from '../src/room-space';
import { makeTown } from '../src/local';
import { townFeatures, useFeature } from '../src/fieldcraft';
import { updateResidents } from '../src/residents';
import type { Archetype } from '../src/types';

function house() {
  const s = newGame('roomy-homes', 20, 'hider');
  const st = s.world.stations.find((st) => st.local.buildings.some((b) => b.room))!;
  const t = st.local,
    b = t.buildings.find((b) => b.room)!,
    index = t.buildings.indexOf(b);
  s.phase = 'headstart';
  s.rules.headStart = 1000;
  s.time = 10;
  s.hand = [];
  s.actors.forEach((a) =>
    Object.assign(a, {
      station: st.id,
      ...b.door,
      inside: null,
      path: [],
      journey: [],
      destination: null,
      nextThink: 1e9,
    }),
  );
  return { s, t, b, index, a: s.actors[0] };
}
function step(s: ReturnType<typeof newGame>, dx: number, dy: number, count = 12) {
  for (let i = 0; i < count; i++) move(s, 0, dx, dy, 0.05);
}

describe('houses larger on the inside', () => {
  it('lets a resident traverse the same doorway graph without walking across the void', () => {
    const { s, a, b, t, index } = house();
    Object.assign(a, t.platform);
    s.residents = [
      {
        station: a.station,
        index: 0,
        ...b.door,
        dir: 0,
        path: pathfind(t, b.door, b.interior),
        activity: 'home',
        step: 0,
        until: 1000,
        updated: s.time,
        indoors: false,
      },
    ];
    for (let i = 0; i < 60; i++) {
      s.time += 0.1;
      updateResidents(s, 0.1);
    }
    const person = s.residents[0];
    expect(insideBuilding(t, person)).toBe(index);
    expect(person.path).toHaveLength(0);
    person.indoors = false;
    person.path = pathfind(t, person, b.door);
    for (let i = 0; i < 60; i++) {
      s.time += 0.1;
      updateResidents(s, 0.1);
    }
    expect(insideBuilding(t, person)).toBeNull();
    expect(person.x).toBeCloseTo(b.door.x);
    expect(person.y).toBeCloseTo(b.door.y);
  });
  it('connects every expanded room and furniture aisle without enlarging street footprints', () => {
    for (const seed of ['room-one', 'room-two', 'room-three'])
      for (const kind of [
        'city',
        'market',
        'coast',
        'lake',
        'forest',
        'hill',
        'rail',
        'rural',
      ] as Archetype[]) {
        const t = makeTown(seed, kind, 0, 0),
          reachable = reachableTiles(t, t.platform);
        for (const b of t.buildings.filter((b) => b.room)) {
          const r = roomBuilding(b);
          expect(r.w * r.h).toBeGreaterThan(b.w * b.h * 3);
          expect(b.y + b.h).toBeLessThan(40);
          expect(insideBuilding(t, b.interior)).toBe(t.buildings.indexOf(b));
          expect(insideBuilding(t, b.door)).toBeNull();
          expect(pathfind(t, b.door, b.interior).length).toBeLessThan(8);
          expect(
            walkingDistances(t, b.door)[Math.floor(b.interior.y) * t.width + Math.floor(b.interior.x)],
          ).toBeGreaterThan(0);
          expect(lineOfSight(t, b.door, b.interior)).toBe(false);
          for (let y = r.y + 1; y < r.y + r.h; y++)
            for (let x = r.x + 1; x < r.x + r.w; x++)
              if (walkable(t, x + 0.5, y + 0.5))
                expect(reachable[y * t.width + x], `${seed}/${kind}/${x},${y}`).toBe(1);
          for (const f of b.furnishings!)
            for (let dy = 0; dy < f.h; dy++)
              for (let dx = 0; dx < f.w; dx++)
                expect(walkable(t, r.x + f.x + dx + 0.5, r.y + f.y + dy + 0.5)).toBe(false);
        }
      }
  });

  it('walks through the old front door and back out without bouncing or inflating movement metrics', () => {
    const { s, a, b, index } = house();
    step(s, 0, -1, 5);
    expect(a.inside).toBe(index);
    expect(a.y).toBeGreaterThan(44);
    step(s, 0, -1, 4);
    expect(a.inside).toBe(index);
    step(s, 0, 1, 23);
    expect(a.inside).toBeNull();
    expect(a.y).toBeLessThan(44);
    expect(Math.abs(a.x - b.door.x)).toBeLessThan(0.01);
    expect(Object.values(s.movementMetrics!)[0].distance).toBeLessThan(7);
  });

  it('follows click routes through doors in both directions instead of crossing the void', () => {
    const { s, a, b, t, index } = house();
    const target = { x: b.room!.x + 7.5, y: b.room!.y + 5.5 };
    expect(walkTo(s, 0, target)).toBe(true);
    tick(s, 12);
    expect(a.inside).toBe(index);
    expect(a.x).toBeCloseTo(target.x);
    expect(a.y).toBeCloseTo(target.y);
    expect(walkTo(s, 0, b.door)).toBe(true);
    tick(s, 12);
    expect(a.inside).toBeNull();
    expect(walkable(t, a.x, a.y)).toBe(true);
  });

  it('lets the companion follow a human seeker through the doorway', () => {
    const { s, a, b, index } = house();
    s.phase = 'search';
    s.searchAt = s.localAt = s.time;
    s.hider = 1;
    s.questionReady = 1e9;
    Object.assign(s.actors[1], { station: (a.station + 1) % s.world.stations.length });
    Object.assign(s.actors[2], { y: b.door.y + 1.2, followAt: 0 });
    expect(walkTo(s, 0, { x: b.interior.x, y: b.interior.y - 1 })).toBe(true);
    tick(s, 7);
    expect(a.inside).toBe(index);
    expect(s.actors[2].inside).toBe(index);
  });

  it('preserves a witnessed chase through the entrance and does not ask a new question', () => {
    const { s, a, b, index } = house();
    s.phase = 'search';
    s.searchAt = s.localAt = s.time;
    s.locked = true;
    s.committed = a.station;
    Object.assign(s.actors[1], { y: b.door.y + 2, nextThink: s.time });
    Object.assign(s.actors[2], { y: b.door.y + 3, nextThink: s.time });
    step(s, 0, -1, 5);
    expect(a.inside).toBe(index);
    expect(s.actors[1].pursuit?.y).toBeGreaterThan(44);
    tick(s, 6);
    expect(s.events.some((e) => e.type === 'question')).toBe(false);
    expect(s.results.at(-1)?.reason).toMatch(/Tagged/);
  });

  it('opens a real shortcut from the larger room to the matching street window and back', () => {
    const { s, t, a, index } = house();
    const f = townFeatures(t).find((f) => f.building === index && f.kind === 'window')!;
    expect(f).toBeDefined();
    Object.assign(a, { x: f.x, y: f.y, inside: index });
    expect(useFeature(s, f.id)).toBeNull();
    expect(doorLinks(t).some((d) => d.from.x === f.passage!.x)).toBe(true);
    tick(s, 3);
    expect(a.inside).toBeNull();
    expect(a.x).toBeCloseTo(f.outside!.x);
    expect(a.y).toBeCloseTo(f.outside!.y);
    expect(walkTo(s, 0, { x: f.x, y: f.y })).toBe(true);
    tick(s, 3);
    expect(a.inside).toBe(index);
  });

  it('saves an occupied room with its furniture states and rejects invalid room geometry', () => {
    const { s, a, b, t, index } = house();
    Object.assign(a, b.interior, { inside: index });
    const f = townFeatures(t).find((f) => f.building === index && f.kind === 'lights')!;
    expect(useFeature(s, f.id)).toBeNull();
    const loaded = deserialize(serialize(s));
    expect(loaded.actors[0].inside).toBe(index);
    expect(loaded.world.stations[a.station].local.buildings[index].lightsOff).toBe(true);
    expect(walkTo(loaded, 0, b.door)).toBe(true);
    tick(loaded, 4);
    expect(loaded.actors[0].inside).toBeNull();
    b.room!.w = 200;
    expect(() => deserialize(serialize(s))).toThrow();
  });
});
