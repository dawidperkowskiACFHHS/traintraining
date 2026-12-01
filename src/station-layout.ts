import type { Town, Point } from './types';
import { hash, random } from './random';

/** Seeded module spans preserve furnished rooms and their connected pressure-door routes. */
export function varyStationLayout(t: Town, station: number, seed: string): Town {
  if (!seed && station === 0) return t;
  const rng = { rng: hash(`${seed}:deck:${station}`) };
  const columns = [23, 28, 40].map((candidate) => {
    let at = candidate;
    while (t.doors?.some((d) => d.axis === 'x' && at > d.x && at <= d.x + d.length)) at++;
    return { at, extra: Math.floor(random(rng) * 5) };
  });
  const rows = [7, 15, 23].map((at) => ({ at, extra: Math.floor(random(rng) * 4) }));
  const map = (n: number, spans: typeof columns) =>
    n + spans.reduce((sum, s) => sum + (n >= s.at ? s.extra : 0), 0);
  const mx = (x: number) => map(x, columns),
    my = (y: number) => map(y, rows);
  const width = mx(t.width),
    height = my(t.height);
  const tiles = Array<number>(width * height).fill(7),
    hull = Array<number>(width * height).fill(0);
  for (let y = 0; y < t.height; y++)
    for (let x = 0; x < t.width; x++) {
      const value = t.tiles[y * t.width + x];
      for (let yy = my(y); yy < my(y + 1); yy++)
        for (let xx = mx(x); xx < mx(x + 1); xx++) {
          tiles[yy * width + xx] = value === 3 || value === 10 ? 0 : value;
          hull[yy * width + xx] = t.hull![y * t.width + x];
        }
    }
  const mapped = new Set<Point>();
  const point = (p: Point) => {
    if (mapped.has(p)) return;
    mapped.add(p);
    p.x = mx(p.x);
    p.y = my(p.y);
  };
  for (const b of t.buildings) {
    b.w = mx(b.x + b.w) - mx(b.x);
    b.h = my(b.y + b.h) - my(b.y);
    point(b);
    point(b.door);
    point(b.interior);
  }
  for (const d of t.doors ?? []) {
    d.length = d.axis === 'x' ? mx(d.x + d.length) - mx(d.x) : my(d.y + d.length) - my(d.y);
    point(d);
  }
  // Props keep their native footprint and texel density when a room gains floor area.
  for (const p of t.props) {
    point(p);
    for (let y = p.y; y < p.y + (p.h ?? 1); y++)
      for (let x = p.x; x < p.x + (p.w ?? 1); x++) tiles[y * width + x] = 3;
  }
  for (const f of t.features ?? []) {
    point(f);
    if (f.passage) point(f.passage);
    if (f.outside) point(f.outside);
  }
  for (const c of t.cover ?? []) {
    point(c);
    point(c.hide);
    tiles[Math.floor(c.y) * width + Math.floor(c.x)] = 10;
  }
  for (const p of [...t.spots, t.platform, t.attraction, t.bridge, t.bench, t.scenic]) point(p);
  // Platform can also occur in spots; callers share that reference in the authored plan.
  t.spots[0] = { ...t.platform };
  Object.assign(t, { width, height, tiles, hull });
  // A side observation module changes the hull silhouette and offers a quiet learning alcove.
  const side = [0, 1, 3, 4][Math.floor(random(rng) * 4)],
    room = t.buildings[side];
  const left = side < 3;
  const edge = left ? room.x : room.x + room.w;
  const depth = 2 + Math.floor(random(rng) * 4);
  const top = Math.floor(room.y + room.h / 2) - 2;
  for (let y = top; y <= top + 5; y++)
    for (let x = left ? edge - depth : edge; x <= (left ? edge : edge + depth); x++) {
      const i = y * width + x;
      hull[i] = 1;
      tiles[i] = y === top || y === top + 5 || x === (left ? edge - depth : edge + depth) ? 7 : 0;
    }
  if (random(rng) < 0.5) {
    const flipped = new Set<Point>();
    const flip = (p: Point) => {
      if (flipped.has(p)) return;
      flipped.add(p);
      p.x = width - p.x;
    };
    const mirror = (values: number[]) =>
      values.map((_, i) => values[Math.floor(i / width) * width + width - 1 - (i % width)]);
    t.tiles = mirror(tiles);
    t.hull = mirror(hull);
    for (const b of t.buildings) {
      b.x = width - b.x - b.w;
      flip(b.door);
      flip(b.interior);
    }
    for (const p of t.props) {
      p.x = width - p.x - (p.w ?? 1);
      if (p.facing === 1) p.facing = 3;
      else if (p.facing === 3) p.facing = 1;
    }
    for (const d of t.doors ?? []) d.x = width - d.x - (d.axis === 'x' ? d.length : 1);
    for (const f of t.features ?? []) {
      flip(f);
      if (f.passage) flip(f.passage);
      if (f.outside) flip(f.outside);
    }
    for (const c of t.cover ?? []) {
      flip(c);
      flip(c.hide);
    }
    for (const p of [...t.spots, t.platform, t.attraction, t.bridge, t.bench, t.scenic]) flip(p);
  }
  return t;
}
