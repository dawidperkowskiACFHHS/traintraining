import type { State } from './types';
import { inTransit } from './transit';

/** A cabin never reveals a hidden opponent or shows a companion on a different flight. */
export function shuttleManifest(s: State) {
  const leg = s.actors[0].journey[0];
  if (!leg || !inTransit(s.actors[0], s.time)) return [];
  return s.actors.filter((a) => {
    if (a.id === 0) return true;
    if (s.hider === 0 || a.id === s.hider || !inTransit(a, s.time)) return false;
    const other = a.journey[0];
    return (
      other?.from === leg.from &&
      other.to === leg.to &&
      other.depart === leg.depart &&
      other.arrive === leg.arrive &&
      other.line === leg.line &&
      other.kind === leg.kind
    );
  });
}

export function shuttleStage(s: State) {
  const leg = s.actors[0].journey[0];
  if (!leg) return 'docked';
  const transition = Math.min(2.4, (leg.arrive - leg.depart) * 0.15);
  return s.time - leg.depart < transition
    ? 'boarding'
    : leg.arrive - s.time < transition
      ? 'arriving'
      : 'riding';
}
