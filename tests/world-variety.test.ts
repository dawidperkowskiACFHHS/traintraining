import { describe, expect, it } from 'vitest';
import { generateWorld } from '../src/world';
import { pathfind, walkable } from '../src/local';
import { landscape } from '../src/map-art';
import { roomBuilding } from '../src/room-space';

describe('explorable buildings and regional variety', () => {
  it.each(['arcade-walk', 'coffee-lane', 'homeward'])(
    'keeps every front door and interior reachable: %s',
    (seed) => {
      const world = generateWorld(seed, 20);
      const kinds = new Set<string>();
      for (const station of world.stations) {
        const town = station.local;
        for (const stored of town.buildings) {
          const b = roomBuilding(stored);
          kinds.add(b.kind);
          expect(
            pathfind(town, town.platform, b.door).length,
            `${station.name}: ${b.kind} door`,
          ).toBeGreaterThan(0);
          expect(
            pathfind(town, town.platform, b.interior).length,
            `${station.name}: ${b.kind} interior`,
          ).toBeGreaterThan(0);
          if (b.kind === 'mall')
            expect(
              pathfind(town, b.interior, { x: b.x - 0.5, y: b.y + Math.floor(b.h / 2) + 0.5 }).length,
              `${station.name}: shopping arcade side entrance`,
            ).toBeGreaterThan(0);
          for (const f of b.furnishings ?? [])
            for (let dy = 0; dy < f.h; dy++)
              for (let dx = 0; dx < f.w; dx++)
                expect(walkable(town, b.x + f.x + dx + 0.5, b.y + f.y + dy + 0.5)).toBe(false);
        }
      }
      expect([...kinds].sort()).toEqual(['cafe', 'home', 'library', 'mall']);
    },
  );
  it('reproduces the full landscape by seed and changes it for a fresh region', () => {
    const a = generateWorld('atlas-one', 20);
    expect(landscape(a)).toBe(landscape(generateWorld('atlas-one', 20)));
    expect(landscape(a)).not.toBe(landscape(generateWorld('atlas-two', 20)));
    expect(landscape(a)).not.toMatch(/NaN|undefined/);
  });
});
