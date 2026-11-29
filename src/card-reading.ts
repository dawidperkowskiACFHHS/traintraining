import type { Card } from './types';

// Keep the complete rules; separate clearance conditions from the card's immediate effect.
const clearance = [
  'At the attraction: 20s uninterrupted progress. Correct ticket checks add 2s. Leaving resets progress.',
  'At the bridge: 15s uninterrupted progress. Correct checks add 2s. Leaving resets progress.',
  'Match three stamps and submit after 10s; simplified resolution is available.',
  'Wait for expiry; other travel and questions remain available.',
  'Wait for expiry; straight and right turns remain available. Turn around at dead ends.',
  'Answer two questions in other categories, or wait for expiry.',
  'Wait for expiry; pending replies and movement continue.',
  'Wait for expiry; questions continue, physical errands stop.',
  'At the scenic waypoint: 20s uninterrupted progress. Correct photo steps add 2s. Leaving resets progress.',
  'One seeker stays at the bench for 20 uninterrupted seconds.',
  'Answer two questions, or wait for unused charges to expire.',
  'Retrieve the marked suitcase, or wait for expiry.',
];
export function cardReading(c: Card) {
  return {
    affects:
      c.type === 'curse'
        ? 'Both seekers'
        : c.type === 'bonus'
          ? 'Your hiding score'
          : c.reaction
            ? 'The pending radio question'
            : c.id === 18
              ? 'You and both seekers'
              : 'You, the hider',
    clear:
      c.type === 'curse'
        ? clearance[c.id]
        : c.type === 'bonus'
          ? 'Retain until the turn ends; discarded cards score nothing.'
          : 'Consumed when played.',
    duration:
      c.type === 'bonus'
        ? 'Until turn end · best two bonuses count · +120s combined cap'
        : c.id === 15
          ? 'Until turn end'
          : c.id === 16
            ? 'Until your next answered question · this turn'
            : c.id === 12
              ? 'Cancel now · this exact question is locked for 60s'
              : c.id === 13
                ? 'Before replying · one change per question'
                : c.id === 19
                  ? '6s speed burst · route at most 15s · once per turn'
                  : c.duration
                    ? `${c.duration}s maximum on the game clock`
                    : c.reaction
                      ? 'Before sending the pending reply'
                      : 'Immediate',
    cost:
      c.type === 'bonus'
        ? 'One hand space while retained'
        : `Play this card${c.cost ? ` + discard ${c.cost} additional card${c.cost === 1 ? '' : 's'}` : ' · no additional discard'}`,
  };
}
