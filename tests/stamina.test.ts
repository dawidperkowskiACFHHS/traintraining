import { describe, expect, it } from 'vitest';
import { newGame, startRound, tick, serialize, deserialize } from '../src/simulation';
import { prepareSpaceTraining } from '../src/space-training';
import { spendSprintStamina, recoverStamina, sprintAllowed } from '../src/stamina';

const game = () => {
  const s = newGame('crew-stamina', 20, 'hider');
  prepareSpaceTraining(s, 'free', 'hider', 0);
  startRound(s);
  Object.assign(s.actors[0], s.world.stations[0].local.bridge);
  s.actors.forEach((a) => (a.nextThink = 1e9));
  return s;
};
describe('Academy sprint stamina', () => {
  it('spends only on movement, recovers at rest, and preserves old saves', () => {
    const s = game(),
      a = s.actors[0];
    tick(s, 0.2, { x: 0, y: -1, sprint: true });
    expect(a.stamina).toBeLessThan(1);
    const used = a.stamina!;
    tick(s, 0.1);
    expect(a.stamina).toBeGreaterThan(used);
    expect(deserialize(serialize(s)).actors[0].stamina).toBe(a.stamina);
    Object.assign(a, { x: 27.5, y: 4.2, stamina: 1 });
    tick(s, 0.2, { x: 0, y: -1, sprint: true });
    expect(a.stamina).toBe(1);
  });
  it('requires a clear recovery threshold before sprinting again for every crew member', () => {
    const s = game();
    for (const a of s.actors) {
      a.sprinting = true;
      spendSprintStamina(s, a, 12);
      expect(sprintAllowed(s, a)).toBe(false);
    }
    s.time++;
    recoverStamina(s, 1);
    expect(s.actors.every((a) => !sprintAllowed(s, a))).toBe(true);
    s.time++;
    recoverStamina(s, 2);
    expect(s.actors.every((a) => sprintAllowed(s, a))).toBe(true);
    delete s.training;
    s.actors[0].winded = true;
    expect(sprintAllowed(s, s.actors[0])).toBe(true);
  });
});
