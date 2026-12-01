import { describe, expect, it } from 'vitest';
import { advanceMenuFlight, menuFlightView, type FlightState } from '../src/menu-flight';

const travel = (state: FlightState, target: number, seconds: number, rate = 60) => {
  for (let frame = 0; frame < seconds * rate; frame++) state = advanceMenuFlight(state, target, 1 / rate);
  return state;
};
describe('menu camera travel', () => {
  it.each([-1, 1])('settles at destination %s without overshoot at either refresh rate', (target) => {
    for (const rate of [30, 60]) {
      let state: FlightState = { position: 0, velocity: 0 };
      for (let frame = 0; frame < 3 * rate; frame++) {
        const next = advanceMenuFlight(state, target, 1 / rate);
        expect(Math.abs(next.position)).toBeLessThanOrEqual(1);
        expect(Math.abs(next.position - target)).toBeLessThanOrEqual(Math.abs(state.position - target));
        state = next;
      }
      expect(state).toEqual({ position: target, velocity: 0 });
    }
  });
  it('reverses in flight without jumping or queuing an earlier choice', () => {
    let state = travel({ position: 0, velocity: 0 }, -1, 0.3);
    for (const target of [1, -1, 1, -1, 1]) {
      const before = state;
      state = advanceMenuFlight(state, target, 1 / 60);
      expect(Math.abs(state.position - before.position)).toBeLessThan(0.08);
      state = travel(state, target, 0.08);
    }
    expect(travel(state, 1, 3)).toEqual({ position: 1, velocity: 0 });
  });
  it('passes back through the shared vista between the two worlds', () => {
    let state: FlightState = { position: -1, velocity: 0 };
    let crossedHybrid = false;
    for (let i = 0; i < 180; i++) {
      state = advanceMenuFlight(state, 1, 1 / 60);
      if (Math.abs(state.position) < 0.35) {
        crossedHybrid = true;
        expect(menuFlightView(state.position).blend).toBe(0);
      }
    }
    expect(crossedHybrid).toBe(true);
    expect(state.position).toBe(1);
  });
  it.each([-1, 1])('returns gently from world %s to the shared hybrid view', (position) => {
    let state = { position, velocity: 0 };
    const midway = travel(state, 0, 0.4);
    expect(Math.abs(midway.position)).toBeGreaterThan(0.35);
    expect(Math.abs(midway.position)).toBeLessThan(0.65);
    for (let frame = 0; frame < 180; frame++) {
      state = advanceMenuFlight(state, 0, 1 / 60);
      expect(state.position * position).toBeGreaterThanOrEqual(0);
    }
    expect(state).toEqual({ position: 0, velocity: 0 });
    expect(menuFlightView(state.position).hybrid).toEqual({ x: 480, y: 300, zoom: 1 });
  });
  it.each([-1, 1])('flies toward the chosen landmark and zooms in (%s)', (direction) => {
    const landmark = direction < 0 ? { x: 790, y: 73 } : { x: 760, y: 480 };
    let lastY = 300,
      lastZoom = 1,
      lastDistance = Infinity;
    for (let i = 0; i <= 20; i++) {
      const view = menuFlightView((direction * i) / 20);
      expect(view.hybrid.zoom).toBeGreaterThanOrEqual(lastZoom);
      if (direction < 0) expect(view.hybrid.y).toBeLessThanOrEqual(lastY);
      else expect(view.hybrid.y).toBeGreaterThanOrEqual(lastY);
      const x = 480 + (landmark.x - view.hybrid.x) * view.hybrid.zoom;
      const y = 300 + (landmark.y - view.hybrid.y) * view.hybrid.zoom;
      const distance = Math.hypot(x - 480, y - 300);
      expect(distance).toBeLessThanOrEqual(lastDistance + 0.0001);
      // The camera must always cover the viewport, with no empty travel edges.
      expect(view.hybrid.x - 480 / view.hybrid.zoom).toBeGreaterThanOrEqual(-0.0001);
      expect(view.hybrid.x + 480 / view.hybrid.zoom).toBeLessThanOrEqual(960.0001);
      expect(view.hybrid.y - 300 / view.hybrid.zoom).toBeGreaterThanOrEqual(-0.0001);
      expect(view.hybrid.y + 300 / view.hybrid.zoom).toBeLessThanOrEqual(600.0001);
      lastY = view.hybrid.y;
      lastZoom = view.hybrid.zoom;
      lastDistance = distance;
    }
    expect(lastDistance).toBe(0);
    expect(lastZoom).toBeGreaterThan(3);
    expect(menuFlightView(direction).blend).toBe(1);
  });
  it('limits the first step after a background-tab pause', () => {
    const state = { position: 0, velocity: 0 };
    expect(advanceMenuFlight(state, -1, 30)).toEqual(advanceMenuFlight(state, -1, 0.05));
  });
});
