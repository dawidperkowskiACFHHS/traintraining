import { describe, it, expect } from 'vitest';
import { newGame, serialize, deserialize } from '../src/simulation';
import { generateWorld, validateWorld, route } from '../src/world';
import { TRANSPORT } from '../src/transport';
import { nextService, serviceStop, journeyProgress, serviceNote } from '../src/service-conditions';

describe('distinct transport roles', () => {
  it('keeps local connectivity, bullet services at major stations, and bus links off direct railway pairs', () => {
    for (const seed of ['sunlit', 'station-gallery', 'metro'])
      for (const size of [20, 40]) {
        const w = generateWorld(seed, size);
        expect(validateWorld(w)).toEqual([]);
        expect(w.edges.some((e) => e.kind === 'express')).toBe(true);
        expect(w.edges.some((e) => e.kind === 'bus')).toBe(true);
        for (const e of w.edges) {
          expect(e.every).toBe(TRANSPORT[e.kind].every);
          if (e.kind === 'express')
            expect([e.a, e.b].every((id) => ['city', 'market', 'rail'].includes(w.stations[id].kind))).toBe(
              true,
            );
          if (e.kind === 'bus')
            expect(
              w.edges.some(
                (other) =>
                  ['local', 'express'].includes(other.kind) &&
                  ((other.a === e.a && other.b === e.b) || (other.a === e.b && other.b === e.a)),
              ),
            ).toBe(false);
        }
        for (const st of w.stations)
          if (st.id !== 0)
            expect(
              route({ ...w, edges: w.edges.filter((e) => e.kind === 'local') }, 0, st.id, 0).at(-1)?.to,
            ).toBe(st.id);
      }
  }, 15000);
  it('gives bullet services the fastest ride and locals the shortest departure interval', () => {
    const distance = 40;
    const time = (kind: 'local' | 'express' | 'bus') =>
      TRANSPORT[kind].base + TRANSPORT[kind].perKm * distance;
    expect(time('express')).toBeLessThan(time('local'));
    expect(time('local')).toBeLessThan(time('bus'));
    expect(TRANSPORT.local.every).toBeLessThan(TRANSPORT.express.every);
    expect(TRANSPORT.bus.every).toBeLessThan(TRANSPORT.express.every);
  });
  it('traffic delays are deterministic, stop the bus, preserve progress, and survive saves', () => {
    const s = newGame('bus-traffic', 20);
    const e = s.world.edges.find((e) => e.kind === 'bus')!;
    let traffic: ReturnType<typeof nextService> | undefined;
    for (let i = 0; i < 100; i++) {
      const leg = nextService(s.world, e, e.a, e.b, i * e.every);
      expect(leg).toEqual(nextService(s.world, e, e.a, e.b, i * e.every));
      if (leg.service?.mode === 'traffic') {
        traffic = leg;
        break;
      }
    }
    expect(traffic).toBeDefined();
    const leg = traffic!;
    const stopAt = leg.depart + (leg.arrive - leg.depart - leg.service!.seconds) * 0.45;
    expect(serviceStop(leg, stopAt + 1)).not.toBeNull();
    expect(journeyProgress(leg, stopAt + 1)).toBeCloseTo(journeyProgress(leg, stopAt + 3));
    expect(serviceNote(leg)).toContain('traffic');
    s.actors[0].journey = [leg];
    s.actors[0].station = e.a;
    s.time = stopAt + 1;
    expect(deserialize(serialize(s)).actors[0].journey[0].service?.mode).toBe('traffic');
  });
});
