import type { Actor, State } from './types';
const sprintedAt = new WeakMap<Actor, number>();
export const sprintAllowed = (s: State, actor: Actor) => !s.training || !actor.winded;

export function spendSprintStamina(s: State, actor: Actor, movingSeconds: number) {
  if (!s.training || !actor.sprinting || movingSeconds <= 0) return;
  actor.stamina = Math.max(0, (actor.stamina ?? 1) - movingSeconds * 0.09);
  sprintedAt.set(actor, s.time);
  if (actor.stamina === 0) {
    actor.winded = true;
    actor.sprinting = false;
  }
}

/** Shared by all crew; resting against a wall never spends stamina. */
export function recoverStamina(s: State, dt: number) {
  if (!s.training) return;
  for (const actor of s.actors) {
    actor.stamina ??= 1;
    if (sprintedAt.get(actor) !== s.time) actor.stamina = Math.min(1, actor.stamina + dt * 0.11);
    if (actor.winded && actor.stamina >= 0.25) actor.winded = false;
  }
}
