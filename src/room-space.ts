import type { Building, Point, Town, TownFeature } from './types';

/** Indoor coordinates are separate from the unchanged street footprint. */
export function roomBuilding(b: Building): Building {
  return b.room ? { ...b, ...b.room } : b;
}

export function streetPassage(b: Building, f: TownFeature): Point {
  return f.kind === 'window'
    ? { x: b.x + b.w - 0.5, y: b.y + Math.floor(b.h / 2) + 0.5 }
    : { x: b.x + Math.floor(b.w / 2) + 0.5, y: b.y + 0.5 };
}

export function doorLinks(t: Town): { from: Point; to: Point }[] {
  return t.buildings.flatMap((b) => {
    if (!b.room) return [];
    const r = b.room;
    const links = [
      { from: { x: b.door.x, y: b.y + b.h - 0.5 }, to: b.interior },
      { from: { x: r.x + Math.floor(r.w / 2) + 0.5, y: r.y + r.h - 0.5 }, to: b.door },
    ];
    for (const f of t.features ?? []) {
      if (f.building !== t.buildings.indexOf(b) || !f.open || !f.passage || !f.outside) continue;
      links.push({ from: f.passage, to: f.outside });
      // Opened escape routes can be used by everyone, in either direction.
      links.push({ from: streetPassage(b, f), to: { x: f.x, y: f.y } });
    }
    return links;
  });
}

export function doorwayAt(t: Town, p: Point) {
  return doorLinks(t).find(
    (link) => Math.floor(link.from.x) === Math.floor(p.x) && Math.floor(link.from.y) === Math.floor(p.y),
  );
}

/** Extra graph edges keep residents, patrols, distance checks and actors on the same routes. */
export function doorEdges(t: Town) {
  const edges = new Map<number, number[]>();
  for (const { from, to } of doorLinks(t)) {
    const start = Math.floor(from.y) * t.width + Math.floor(from.x);
    const end = Math.floor(to.y) * t.width + Math.floor(to.x);
    edges.set(start, [...(edges.get(start) ?? []), end]);
  }
  return edges;
}
