import type { State } from './types';
import { onGameEvent } from './game-events';
const watching = new WeakSet<State>();
const moments = new WeakMap<State, number>();
// Presentation starts only for a newly completed timeout, after scoring has settled.
export function watchReveals(s: State, now = () => performance.now()) {
  if (watching.has(s)) return;
  watching.add(s);
  onGameEvent(s, (event) => {
    if (event.type === 'result' && s.results.at(-1)?.reason === 'Search time limit reached')
      moments.set(s, now() + 6500);
  });
}
export function revealMoment(s: State, now = performance.now()) {
  return (moments.get(s) ?? 0) > now;
}
export function dismissReveal(s: State) {
  moments.delete(s);
}
