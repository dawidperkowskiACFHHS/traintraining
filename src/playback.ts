import type { State } from './types';
export const PLAYBACK_SPEEDS = [0.5, 1, 2, 4, 8] as const;
export function setPlaybackSpeed(s: State, requested?: number) {
  s.speed = PLAYBACK_SPEEDS.includes(requested as (typeof PLAYBACK_SPEEDS)[number])
    ? requested!
    : PLAYBACK_SPEEDS[
        (PLAYBACK_SPEEDS.indexOf(s.speed as (typeof PLAYBACK_SPEEDS)[number]) + 1) % PLAYBACK_SPEEDS.length
      ];
}
