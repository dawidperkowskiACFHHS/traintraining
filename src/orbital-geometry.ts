import type { Point, State, World } from './types';

export const NETWORK_WIDTH = 1000;
export const networkHeight = (s: Pick<State, 'world'>) => (s.world.stations.length > 30 ? 820 : 660);
const layouts = new WeakMap<World, Point[]>();
const services = new WeakMap<World, Map<string, Point[]>>();

/** Preserve the geographical arrangement, opening space around readable station labels. */
export function networkLayout(world: World) {
  const cached = layouts.get(world);
  if (cached) return cached;
  const height = networkHeight({ world });
  const origins = world.stations.map((s) => ({ x: 80 + s.x * 8.4, y: 65 + (s.y * (height - 165)) / 100 }));
  const points = origins.map((p) => ({ ...p }));
  for (let iteration = 0; iteration < 300; iteration++) {
    for (let i = 0; i < points.length; i++) {
      const a = points[i];
      if (iteration < 180) {
        a.x += (origins[i].x - a.x) * 0.008;
        a.y += (origins[i].y - a.y) * 0.008;
      }
      for (let j = i + 1; j < points.length; j++) {
        const b = points[j],
          dx = b.x - a.x,
          dy = b.y - a.y;
        if (Math.abs(dx) >= 132 || Math.abs(dy) >= 91) continue;
        if ((132 - Math.abs(dx)) / 132 < (91 - Math.abs(dy)) / 91) {
          const push = ((132 - Math.abs(dx) + 0.2) / 2) * (dx >= 0 ? 1 : -1);
          a.x -= push;
          b.x += push;
        } else {
          const push = ((91 - Math.abs(dy) + 0.2) / 2) * (dy >= 0 ? 1 : -1);
          a.y -= push;
          b.y += push;
        }
      }
      a.x = Math.max(76, Math.min(924, a.x));
      a.y = Math.max(56, Math.min(height - 86, a.y));
    }
  }
  layouts.set(world, points);
  return points;
}

export const networkPoint = (id: number, world: World): Point => networkLayout(world)[id];

/** Smooth sampled flight arcs, with detours around unrelated station symbols. */
export function networkRoutePoints(a: Point, b: Point, lane: number, obstacles: Point[] = []) {
  const dx = b.x - a.x,
    dy = b.y - a.y,
    length = Math.hypot(dx, dy) || 1;
  const nx = -dy / length,
    ny = dx / length;
  const bend = (lane % 2 ? -1 : 1) * (18 + lane * 5);
  const control = { x: (a.x + b.x) / 2 + nx * bend, y: (a.y + b.y) / 2 + ny * bend };
  const points = Array.from({ length: 17 }, (_, i) => {
    const t = i / 16,
      u = 1 - t;
    return {
      x: u * u * a.x + 2 * u * t * control.x + t * t * b.x,
      y: u * u * a.y + 2 * u * t * control.y + t * t * b.y,
    };
  });
  for (let pass = 0; pass < 80; pass++) {
    let changed = false;
    for (const obstacle of obstacles) {
      if (
        obstacle === a ||
        obstacle === b ||
        Math.hypot(obstacle.x - a.x, obstacle.y - a.y) < 1 ||
        Math.hypot(obstacle.x - b.x, obstacle.y - b.y) < 1
      )
        continue;
      // Move sampled vertices out first; inserting a detour cannot repair an endpoint
      // that remains inside another station's symbol.
      for (let i = 1; i < points.length - 1; i++) {
        const vx = points[i].x - obstacle.x,
          vy = points[i].y - obstacle.y;
        const distance = Math.hypot(vx, vy);
        if (distance < 32) {
          points[i] = {
            x: obstacle.x + (distance > 0.1 ? vx / distance : nx) * 38,
            y: obstacle.y + (distance > 0.1 ? vy / distance : ny) * 38,
          };
        }
      }
      for (let i = 1; i < points.length; i++) {
        const from = points[i - 1],
          to = points[i];
        const sx = to.x - from.x,
          sy = to.y - from.y;
        const t = Math.max(
          0,
          Math.min(1, ((obstacle.x - from.x) * sx + (obstacle.y - from.y) * sy) / (sx * sx + sy * sy || 1)),
        );
        const closest = { x: from.x + sx * t, y: from.y + sy * t };
        const awayX = closest.x - obstacle.x,
          awayY = closest.y - obstacle.y;
        const distance = Math.hypot(awayX, awayY);
        if (distance >= 28) continue;
        const detour = distance > 0.1 ? { x: awayX / distance, y: awayY / distance } : { x: nx, y: ny };
        points.splice(i, 0, { x: obstacle.x + detour.x * 38, y: obstacle.y + detour.y * 38 });
        changed = true;
        break;
      }
      if (changed) break;
    }
    if (!changed) break;
  }
  return points;
}

export function networkServicePath(world: World, from: number, to: number, line: number) {
  let cache = services.get(world);
  if (!cache) {
    cache = new Map();
    services.set(world, cache);
  }
  const key = `${from}:${to}:${line}`;
  if (!cache.has(key))
    cache.set(
      key,
      networkRoutePoints(networkPoint(from, world), networkPoint(to, world), line, networkLayout(world)),
    );
  return cache.get(key)!;
}

export function networkRoutePosition(points: Point[], progress: number) {
  const lengths = points.slice(1).map((p, i) => Math.hypot(p.x - points[i].x, p.y - points[i].y));
  let remaining = lengths.reduce((a, b) => a + b, 0) * Math.max(0, Math.min(1, progress));
  for (let i = 0; i < lengths.length; i++) {
    if (remaining <= lengths[i] && lengths[i] > 0) {
      const t = remaining / lengths[i];
      return {
        x: points[i].x + (points[i + 1].x - points[i].x) * t,
        y: points[i].y + (points[i + 1].y - points[i].y) * t,
      };
    }
    remaining -= lengths[i];
  }
  return points.at(-1)!;
}
