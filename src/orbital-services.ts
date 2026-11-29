import type { Edge, World } from './types';
import { hash, random, distance, shuffle } from './random';
import { TRANSPORT } from './transport';

/** New assignments get seeded radial corridors, not a nearest-neighbour mesh.
 * Neighbouring places on different arms often require returning to an interchange.
 * This runs only at creation: a saved network and its journeys are never regenerated.
 */
export function buildOrbitalServices(world: World) {
  const rng = { rng: hash(world.seed + ':flight-corridors:1') };
  const hub = world.stations[0],
    rotation = random(rng) * Math.PI * 2;
  const branches: number[][] = Array.from({ length: 4 }, () => []);
  for (const station of world.stations.slice(1)) {
    const angle = (Math.atan2(station.y - hub.y, station.x - hub.x) - rotation + Math.PI * 4) % (Math.PI * 2);
    branches[Math.floor(angle / (Math.PI / 2))].push(station.id);
  }
  const edges: Edge[] = [];
  const add = (a: number, b: number, kind: Edge['kind'], line: number) => {
    if (
      a === b ||
      edges.some((e) => e.kind === kind && ((e.a === a && e.b === b) || (e.a === b && e.b === a)))
    )
      return;
    const first = world.stations[a],
      last = world.stations[b],
      mode = TRANSPORT[kind];
    const curve = (random(rng) - 0.5) * 0.5;
    edges.push({
      a,
      b,
      kind,
      line,
      duration: Math.round(mode.base + distance(first, last) * mode.perKm),
      every: mode.every,
      offset: Math.floor(random(rng) * mode.every),
      bend: {
        x: (first.x + last.x) / 2 - (last.y - first.y) * curve,
        y: (first.y + last.y) / 2 + (last.x - first.x) * curve,
      },
    });
  };
  branches.forEach((branch, line) => {
    branch.sort((a, b) => distance(hub, world.stations[a]) - distance(hub, world.stations[b]));
    let previous = 0;
    for (const id of branch) {
      add(previous, id, line < 2 ? 'local' : 'express', line);
      world.stations[id].line = line;
      previous = id;
    }
  });
  hub.line = Math.max(
    0,
    branches.findIndex((branch) => branch.length > 0),
  );
  // A few seeded cross-links create useful alternatives, without erasing radial detours.
  const links: { a: number; b: number; distance: number }[] = [];
  for (let i = 0; i < 4; i++)
    for (let j = i + 1; j < 4; j++)
      for (const a of branches[i].slice(1))
        for (const b of branches[j].slice(1))
          links.push({ a, b, distance: distance(world.stations[a], world.stations[b]) });
  const near = links
    .sort((a, b) => a.distance - b.distance)
    .slice(0, Math.max(4, Math.floor(world.stations.length / 2)));
  for (const [index, link] of shuffle(rng, near)
    .slice(0, 1 + Math.floor(random(rng) * 3))
    .entries())
    add(link.a, link.b, index % 2 ? 'ferry' : 'bus', index % 2 ? 5 : 6);
  // Each corridor endpoint is public geography for the nearest-terminus question.
  world.terminals = [0, ...branches.flatMap((branch) => (branch.length ? [branch.at(-1)!] : []))];
  world.edges = edges;
}
