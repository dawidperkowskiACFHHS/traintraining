import { describe, expect, it } from 'vitest';
import { newGame } from '../src/simulation';
import { metroRoute, metroPosition, mapX, mapY } from '../src/map-art';

const points = (path: string) =>
  [...path.matchAll(/[ML]([\d.-]+) ([\d.-]+)/g)].map((m) => ({ x: Number(m[1]), y: Number(m[2]) }));
describe('metro diagram', () => {
  it('keeps every connection anchored to the stored stations and uses horizontal, vertical or 45-degree segments', () => {
    for (const size of [20, 30, 40]) {
      const s = newGame('metro-geometry', size);
      const original = JSON.stringify(s.world);
      for (const edge of s.world.edges) {
        const path = points(metroRoute(s.world, edge));
        expect(path[0].x).toBeCloseTo(mapX(s.world.stations[edge.a].x), 1);
        expect(path[0].y).toBeCloseTo(mapY(s.world.stations[edge.a].y), 1);
        expect(path.at(-1)!.x).toBeCloseTo(mapX(s.world.stations[edge.b].x), 1);
        expect(path.at(-1)!.y).toBeCloseTo(mapY(s.world.stations[edge.b].y), 1);
        for (let i = 1; i < path.length; i++) {
          const dx = Math.abs(path[i].x - path[i - 1].x),
            dy = Math.abs(path[i].y - path[i - 1].y);
          expect(dx < 0.02 || dy < 0.02 || Math.abs(dx - dy) < 0.02).toBe(true);
        }
      }
      expect(JSON.stringify(s.world)).toBe(original);
    }
  });
  it('keeps a moving traveler on the drawn service in either direction, including departures and arrivals', () => {
    const s = newGame('metro-traveler', 20),
      edge = s.world.edges[0];
    const path = points(metroRoute(s.world, edge));
    const actor = s.actors[0];
    for (const [from, to] of [
      [edge.a, edge.b],
      [edge.b, edge.a],
    ]) {
      actor.station = from;
      actor.journey = [{ from, to, depart: 10, arrive: 30, line: edge.line, kind: edge.kind }];
      expect(metroPosition(s.world, actor, 9)).toMatchObject({
        x: s.world.stations[from].x,
        y: s.world.stations[from].y,
      });
      for (const time of [10, 15, 20, 25, 30]) {
        const p = metroPosition(s.world, actor, time),
          x = mapX(p.x),
          y = mapY(p.y);
        const onSegment = path.slice(1).some((end, i) => {
          const a = path[i],
            dx = end.x - a.x,
            dy = end.y - a.y;
          const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy)));
          return Math.hypot(x - a.x - dx * t, y - a.y - dy * t) < 0.03;
        });
        expect(onSegment).toBe(true);
      }
      const end = metroPosition(s.world, actor, 30);
      expect(end.x).toBeCloseTo(s.world.stations[to].x, 3);
      expect(end.y).toBeCloseTo(s.world.stations[to].y, 3);
    }
  });
});
