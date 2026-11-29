import { it, expect } from 'vitest';
import { newGame } from '../src/simulation';
import { mapTravelers, placeMapTravelers } from '../src/map-markers';

it('preserves character identity away from the starting station and tracks real journeys', () => {
  const s = newGame('marker-route', 20, 'seeker');
  s.hider = 2;
  s.time = 130;
  const a = s.actors[0];
  a.station = 7;
  expect(mapTravelers(s).find((m) => m.id === 0)?.station).toBe(7);
  expect(mapTravelers(s).map((m) => m.id)).toEqual([0, 1]);
  const e = s.world.edges.find((e) => e.a === 7 || e.b === 7)!;
  a.journey = [{ from: 7, to: e.a === 7 ? e.b : e.a, line: e.line, kind: e.kind, depart: 100, arrive: 200 }];
  const before = mapTravelers(s).find((m) => m.id === 0)!;
  s.time = 180;
  const after = mapTravelers(s).find((m) => m.id === 0)!;
  expect([before.x, before.y]).not.toEqual([after.x, after.y]);
  expect(after.id).toBe(0);
});

it('freezes old sightings and never exposes an unseen opponent or their live pose', () => {
  const s = newGame('marker-privacy', 20, 'hider');
  s.hider = 0;
  s.lastKnown = [{ id: 1, station: 3, time: 17 }];
  const before = mapTravelers(s);
  Object.assign(s.actors[1], { station: 9, dir: 1, path: [{ x: 1, y: 1 }], sprinting: true });
  Object.assign(s.actors[2], { station: 11, dir: 3 });
  expect(mapTravelers(s)).toEqual(before);
  expect(before.map((m) => m.id)).toEqual([0, 1]);
  expect(before[1]).toMatchObject({ station: 3, time: 17, stale: true, pose: 'idle', frame: 0 });
});

it('uses game-time animation and respects reduced motion', () => {
  const s = newGame('marker-animation', 20, 'seeker');
  s.hider = 2;
  s.actors[0].path = [{ x: 10, y: 10 }];
  s.time = 1;
  const first = mapTravelers(s)[0];
  s.time = 1.15;
  const next = mapTravelers(s)[0];
  expect(first.pose).toBe('walk');
  expect(first.frame).not.toBe(next.frame);
  s.settings.reducedMotion = true;
  expect(mapTravelers(s)[0].frame).toBe(0);
});

it('separates shared-station sprites and names while retaining their exact anchors', () => {
  const s = newGame('marker-group', 20, 'hider');
  s.hider = 0;
  s.lastKnown = [
    { id: 1, station: 0, time: 0 },
    { id: 2, station: 0, time: 0 },
  ];
  const placed = placeMapTravelers(s, mapTravelers(s));
  expect(placed).toHaveLength(3);
  for (let i = 0; i < placed.length; i++)
    for (let j = i + 1; j < placed.length; j++) {
      expect(Math.abs(placed[i].dx - placed[j].dx)).toBeGreaterThanOrEqual(32);
      expect([placed[i].x, placed[i].y]).toEqual([placed[j].x, placed[j].y]);
    }
  for (const m of placed) {
    expect(Math.hypot(m.dx, m.dy)).toBeLessThanOrEqual(65);
    expect(m.y * 5.1 + 24 + m.dy - 35).toBeGreaterThanOrEqual(48);
    expect(m.y * 5.1 + 24 + m.dy + 2).toBeLessThanOrEqual(508);
  }
});
