/** Foot contacts advance only with actual displacement, including slow route walking. */
export function advanceAdventureStride(phase: number, distance: number) {
  const next = (phase + Math.max(0, distance)) % 1.4;
  return { phase: next, frame: distance > 0.001 ? [0, 1, 0, 2][Math.floor(next / 0.35)] : 0 };
}
