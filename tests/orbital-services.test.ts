import { describe, it, expect } from 'vitest';
import { generateWorld, route, validateWorld } from '../src/world';
import { buildOrbitalServices } from '../src/orbital-services';
import { newGame, serialize, deserialize } from '../src/simulation';
import { prepareSpaceTraining } from '../src/space-training';
import { distance } from '../src/random';

describe('seeded orbital service corridors', () => {
  it('builds connected, varied networks with genuine hub detours between nearby stations', () => {
    const signatures = new Set<string>();
    for (const seed of ['orion', 'lyra', 'draco', 'vela', 'carina']) {
      const world = generateWorld(seed, 20);
      buildOrbitalServices(world);
      expect(validateWorld(world)).toEqual([]);
      signatures.add(JSON.stringify(world.edges.map(({ a, b, line, kind }) => ({ a, b, line, kind }))));
      let detours = 0;
      for (let a = 1; a < 20; a++)
        for (let b = a + 1; b < 20; b++) {
          const direct = distance(world.stations[a], world.stations[b]);
          if (direct > 30) continue;
          const trip = route(world, a, b, 0);
          const flown = trip.reduce(
            (sum, l) => sum + distance(world.stations[l.from], world.stations[l.to]),
            0,
          );
          if (trip.length >= 3 && flown > direct * 1.8) detours++;
        }
      expect(detours, seed).toBeGreaterThan(0);
      expect(world.terminals?.length).toBeGreaterThan(2);
      const duplicate = generateWorld(seed, 20);
      buildOrbitalServices(duplicate);
      expect(duplicate.edges).toEqual(world.edges);
    }
    expect(signatures.size).toBe(5);
  });
  it('retains the exact saved network, service offsets and journeys on load', () => {
    const s = newGame('network-save', 20, 'seeker');
    prepareSpaceTraining(s, 'free', 'seeker', 0);
    s.actors[0].journey = route(s.world, 0, 12, 10);
    const loaded = deserialize(serialize(s));
    expect(loaded.world.edges).toEqual(s.world.edges);
    expect(loaded.world.terminals).toEqual(s.world.terminals);
    expect(loaded.actors[0].journey).toEqual(s.actors[0].journey);
    loaded.world.terminals = [999];
    expect(() => deserialize(serialize(loaded))).toThrow();
  });
});
