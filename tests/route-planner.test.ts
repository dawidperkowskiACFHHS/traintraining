import { setPlaybackSpeed } from '../src/playback';
import { describe, it, expect } from 'vitest';
import { plannedRoute, routeForecast } from '../src/route-planner';
import { departureCancelled, nextService } from '../src/service-conditions';
import { newGame, travel, serialize, deserialize, tick } from '../src/simulation';
import type { World, Edge } from '../src/types';

const edge = (a: number, b: number, line: number, offset = 0, kind: Edge['kind'] = 'local'): Edge => ({
  a,
  b,
  line,
  offset,
  kind,
  every: 20,
  duration: 8,
});
const world = (edges: Edge[]): World => ({
  seed: 'planner',
  stations: Array(4).fill({}),
  landmarks: [],
  edges,
});
describe('player route planning', () => {
  it('honours a chosen first service without restricting later connections', () => {
    const w = world([edge(0, 1, 0, 0, 'bus'), edge(1, 2, 1, 10), edge(0, 2, 2, 0, 'express')]);
    const bus = plannedRoute(w, 0, 2, 0, { strategy: 'fastest', notBefore: 0, firstKind: 'bus' }, true);
    expect(bus.map((leg) => leg.kind)).toEqual(['bus', 'local']);
    const express = plannedRoute(
      w,
      0,
      2,
      0,
      { strategy: 'fastest', notBefore: 0, firstKind: 'express' },
      true,
    );
    expect(express.map((leg) => leg.kind)).toEqual(['express']);
    expect(plannedRoute(w, 0, 2, 0, { strategy: 'fastest', notBefore: 0, firstKind: 'ferry' }, true)).toEqual(
      [],
    );
  });
  it('supports half speed and preserves it in saves', () => {
    const s = newGame('slow-planning');
    setPlaybackSpeed(s, 0.5);
    expect(deserialize(serialize(s)).speed).toBe(0.5);
    setPlaybackSpeed(s);
    expect(s.speed).toBe(1);
    setPlaybackSpeed(s, 8);
    setPlaybackSpeed(s);
    expect(s.speed).toBe(0.5);
  });
  it('trades a tight change for a later connection and honours the chosen departure', () => {
    const w = world([edge(0, 1, 0), edge(1, 2, 1, 10)]);
    const fast = plannedRoute(w, 0, 2, 0, { strategy: 'fastest', notBefore: 0 }, true);
    const buffered = plannedRoute(w, 0, 2, 0, { strategy: 'buffered', notBefore: 0 }, true);
    expect(fast.at(-1)!.arrive).toBe(18);
    expect(buffered.at(-1)!.arrive).toBe(38);
    expect(routeForecast(w, fast).buffer).toBe(2);
    expect(plannedRoute(w, 0, 2, 0, { strategy: 'fastest', notBefore: 21 }, true)[0].depart).toBe(40);
  });
  it('keeps bus avoidance real and does not impose a change on same-line stops', () => {
    const w = world([edge(0, 1, 0), edge(1, 2, 0, 8), edge(0, 2, 4, 0, 'bus')]);
    const rail = plannedRoute(w, 0, 2, 0, { strategy: 'rail', notBefore: 0 }, true);
    expect(rail.map((l) => l.kind)).toEqual(['local', 'local']);
    expect(rail.at(-1)!.arrive).toBe(16);
    expect(routeForecast(w, rail).buffer).toBeNull();
    expect(
      plannedRoute(world([edge(0, 2, 4, 0, 'bus')]), 0, 2, 0, { strategy: 'rail', notBefore: 0 }),
    ).toEqual([]);
  });
  it('actually skips cancelled departures reproducibly', () => {
    const w = world([edge(0, 1, 0)]),
      e = w.edges[0];
    const cancelled = Array.from({ length: 500 }, (_, i) => i * 20).find((t) => departureCancelled(w, e, t));
    expect(cancelled).toBeDefined();
    const leg = nextService(w, e, 0, 1, cancelled!);
    expect(leg.service?.scheduled ?? leg.depart).not.toBe(cancelled);
    expect(leg).toEqual(nextService(w, e, 0, 1, cancelled!));
  });
  it('persists the booked choice, waits until the selected time and keeps companions together', () => {
    const s = newGame('booked-route', 20, 'seeker');
    s.phase = 'search';
    s.time = s.searchAt = 130;
    const platform = s.world.stations[s.actors[0].station].local.platform;
    s.actors
      .filter((a) => a.id !== s.hider)
      .forEach((a) => {
        Object.assign(a, platform);
        a.nextThink = 1e9;
      });
    const target = s.world.stations.find((st) => st.id !== s.actors[0].station)!.id;
    expect(travel(s, 0, target, true, { strategy: 'buffered', notBefore: 180 })).toBeNull();
    const loaded = deserialize(serialize(s));
    expect(loaded.actors[0].travelPlan).toEqual({ strategy: 'buffered', notBefore: 180 });
    for (let i = 0; i < 20 && !loaded.actors[0].journey.length; i++) tick(loaded, 0.25);
    const seekers = loaded.actors.filter((a) => a.id !== loaded.hider);
    expect(seekers[0].journey[0].depart).toBeGreaterThanOrEqual(180);
    expect(seekers[0].journey).toEqual(seekers[1].journey);
    const invalid = JSON.parse(serialize(s));
    invalid.actors[0].travelPlan.notBefore = -5;
    expect(() => deserialize(JSON.stringify(invalid))).toThrow();
  });
});
