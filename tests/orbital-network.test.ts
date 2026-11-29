import { describe, it, expect } from 'vitest';
import { generateWorld } from '../src/world';
import {
  networkPoint,
  networkLayout,
  networkHeight,
  NETWORK_WIDTH,
  networkRoutePosition,
  networkServicePath,
} from '../src/orbital-geometry';

describe('orbital atlas geometry', () => {
  it('opens space around geographically scattered stations without changing the world', () => {
    for (const size of [20, 40]) {
      const world = generateWorld('atlas-labels', size);
      const geography = world.stations.map(({ x, y }) => ({ x, y }));
      const points = networkLayout(world);
      expect(new Set(points.map((p) => Math.round(p.x))).size).toBeGreaterThan(15);
      expect(new Set(points.map((p) => Math.round(p.y))).size).toBeGreaterThan(15);
      for (let i = 0; i < points.length; i++) {
        expect(points[i].x).toBeGreaterThan(60);
        expect(points[i].x).toBeLessThan(NETWORK_WIDTH - 60);
        expect(points[i].y).toBeLessThan(networkHeight({ world }) - 70);
        for (let j = i + 1; j < points.length; j++)
          expect(
            Math.abs(points[i].x - points[j].x) >= 125 || Math.abs(points[i].y - points[j].y) >= 83,
          ).toBe(true);
      }
      expect(world.stations.map(({ x, y }) => ({ x, y }))).toEqual(geography);
      expect(networkLayout(world)).toBe(points);
    }
  });
  it('routes real flight services around unrelated station symbols', () => {
    const world = generateWorld('atlas-routes', 20);
    for (const edge of world.edges) {
      const points = networkServicePath(world, edge.a, edge.b, edge.line);
      expect(points[0]).toEqual(networkPoint(edge.a, world));
      expect(points.at(-1)).toEqual(networkPoint(edge.b, world));
      for (let stop = 0; stop < world.stations.length; stop++) {
        if (stop === edge.a || stop === edge.b) continue;
        const p = networkPoint(stop, world);
        for (let i = 1; i < points.length; i++) {
          const a = points[i - 1],
            b = points[i],
            dx = b.x - a.x,
            dy = b.y - a.y;
          const t = Math.max(
            0,
            Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)),
          );
          expect(Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy)).toBeGreaterThan(15);
        }
      }
    }
  });
  it('keeps a shuttle on its displayed flight arc in either direction', () => {
    const world = generateWorld('atlas-markers', 20);
    const path = networkServicePath(world, 0, 12, 2);
    expect(networkRoutePosition(path, 0)).toEqual(networkPoint(0, world));
    expect(networkRoutePosition(path, 1)).toEqual(networkPoint(12, world));
    for (const t of [0.1, 0.25, 0.5, 0.75, 0.9]) {
      const p = networkRoutePosition(path, t);
      expect(
        path.slice(1).some((end, i) => {
          const start = path[i],
            dx = end.x - start.x,
            dy = end.y - start.y;
          const f = Math.max(
            0,
            Math.min(1, ((p.x - start.x) * dx + (p.y - start.y) * dy) / (dx * dx + dy * dy || 1)),
          );
          return Math.hypot(p.x - start.x - f * dx, p.y - start.y - f * dy) < 0.001;
        }),
      ).toBe(true);
    }
  });
});
