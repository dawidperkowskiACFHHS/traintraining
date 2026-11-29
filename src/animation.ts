import type { Actor, State } from './types';
import type { CharacterPose } from './art';

export function actorPose(s: State, actor: Actor, moving: boolean): CharacterPose {
  if (
    ['results', 'finished'].includes(s.phase) &&
    actor.id === s.hider &&
    s.results.at(-1)?.reason.startsWith('Tagged')
  )
    return 'caught';
  const recent = s.events.slice(-16);
  const event = [...recent]
    .reverse()
    .find((e) => e.actor === actor.id && s.time >= e.time && s.time - e.time < 0.85);
  if (event?.type === 'escape-route' && /window/i.test(event.text)) return 'squeeze';
  if (actor.inspection && !moving) return 'inspect';
  if (!moving && event?.type === 'salvage') return 'rummage';
  if (!moving && event?.type === 'craft') return 'interact';
  if (event?.type === 'hide-enter' && !s.settings.reducedMotion) return 'rummage';
  if (actor.hiding) {
    const entered = [...recent].reverse().find((e) => e.type === 'cover' && e.actor === actor.id);
    if (
      !actor.hidingPlace &&
      !s.settings.reducedMotion &&
      (!entered || s.time - entered.time > 2) &&
      Math.floor(s.time / 3) % 3 === 1
    )
      return 'peek';
    return !s.settings.reducedMotion &&
      recent.some((e) => e.type === 'cover' && e.actor === actor.id && s.time - e.time < 0.2)
      ? 'crouch'
      : 'hide';
  }
  if (
    recent.some(
      (e) =>
        ['interact', 'card', 'environment', 'decoy'].includes(e.type) &&
        e.actor === actor.id &&
        s.time - e.time < 0.45,
    )
  )
    return 'interact';
  if (moving) return actor.sprinting ? 'run' : 'walk';
  return actor.journey.length || (actor.id === s.hider && s.phase === 'search') ? 'wait' : 'idle';
}
export function poseFrame(pose: CharacterPose, time: number, reducedMotion: boolean) {
  if (reducedMotion) return 0;
  if (pose === 'walk' || pose === 'run') return 1 + (Math.floor(time / (pose === 'run' ? 0.085 : 0.14)) % 2);
  if (['inspect', 'rummage', 'squeeze', 'interact'].includes(pose)) return Math.floor(time * 4) % 2;
  return ['idle', 'wait', 'peek'].includes(pose) ? Math.floor(time / 2) % 2 : 0;
}
