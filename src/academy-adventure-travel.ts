import type { AdventureState } from './academy-adventure-state';

export type JourneyPhase = 'boarding' | 'departing' | 'flight' | 'arriving' | 'disembarking';
/** Presentation is derived only from the saved clock; reloading never replays a completed leg. */
export function journeyFrame(travel: NonNullable<AdventureState['travel']>) {
  const t = Math.max(0, Math.min(8, travel.elapsed));
  const phase: JourneyPhase =
    t < 1.6 ? 'boarding' : t < 2.8 ? 'departing' : t < 5.1 ? 'flight' : t < 6.4 ? 'arriving' : 'disembarking';
  const bounds = {
    boarding: [0, 1.6],
    departing: [1.6, 2.8],
    flight: [2.8, 5.1],
    arriving: [5.1, 6.4],
    disembarking: [6.4, 8],
  }[phase];
  return {
    phase,
    progress: (t - bounds[0]) / (bounds[1] - bounds[0]),
    location: t >= 5.1 ? travel.to : travel.from,
    label:
      phase === 'boarding'
        ? 'Boarding with Pip'
        : phase === 'departing'
          ? 'Pressure hatch sealed'
          : phase === 'flight'
            ? 'Shuttle in flight'
            : phase === 'arriving'
              ? 'Docking clearance received'
              : 'Welcome aboard the station',
  };
}
