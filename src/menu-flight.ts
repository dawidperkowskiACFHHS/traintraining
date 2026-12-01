export interface FlightState {
  position: number;
  velocity: number;
}
export interface MenuCamera {
  x: number;
  y: number;
  zoom: number;
}
const smooth = (from: number, to: number, value: number) => {
  const t = Math.max(0, Math.min(1, (value - from) / (to - from)));
  return t * t * t * (t * (t * 6 - 15) + 10);
};

/** Critically damped travel: -1 is orbit, 0 the shared vista, +1 the railway. */
export function advanceMenuFlight(state: FlightState, target: number, seconds: number): FlightState {
  const dt = Math.max(0, Math.min(0.05, seconds));
  const omega = 4.8;
  const offset = state.position - target;
  const impulse = state.velocity + omega * offset;
  const decay = Math.exp(-omega * dt);
  const position = target + (offset + impulse * dt) * decay;
  const velocity = (state.velocity - omega * impulse * dt) * decay;
  if (Math.abs(position - target) < 0.001 && Math.abs(velocity) < 0.008)
    return { position: target, velocity: 0 };
  if (position < -1 || position > 1) return { position: Math.max(-1, Math.min(1, position)), velocity: 0 };
  return { position, velocity };
}

export function menuFlightView(position: number) {
  const distance = Math.abs(position);
  const approach = smooth(0, 1, distance);
  const orbit = position < 0;
  const anchor = orbit ? { x: 790, y: 73 } : { x: 760, y: 480 };
  const zoom = 1 + (orbit ? 3.2 : 2.2) * approach;
  // Keep the chosen landmark moving towards screen centre throughout the zoom.
  const hybrid: MenuCamera = {
    x: anchor.x - ((anchor.x - 480) * (1 - approach)) / zoom,
    y: anchor.y - ((anchor.y - 300) * (1 - approach)) / zoom,
    zoom,
  };
  const destination: MenuCamera = {
    x: 480,
    y: 300 + (orbit ? 1 : -1) * 24 * (1 - approach),
    zoom: 1 + 0.12 * approach,
  };
  return { hybrid, destination, scene: orbit ? 1 : 2, blend: smooth(0.4, 0.92, distance) };
}
