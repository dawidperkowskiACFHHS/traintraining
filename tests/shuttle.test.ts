import { describe, it, expect } from 'vitest';
import { newGame, startRound } from '../src/simulation';
import { prepareSpaceTraining } from '../src/space-training';
import { nextService } from '../src/service-conditions';
import { shuttleManifest, shuttleStage } from '../src/shuttle';

function flight(hider = false) {
  const s = newGame('shuttle-cabin', 20, hider ? 'hider' : 'seeker');
  prepareSpaceTraining(s, 'free', hider ? 'hider' : 'seeker', 0);
  startRound(s);
  const edge = s.world.edges.find((e) => (e.a === 0 || e.b === 0) && e.kind !== 'walk')!,
    to = edge.a === 0 ? edge.b : edge.a;
  const leg = nextService(s.world, edge, 0, to, 130);
  s.actors[0].journey = [{ ...leg }];
  s.actors[2].journey = [{ ...leg }];
  s.time = leg.depart + 3;
  return { s, leg };
}
describe('shuttle passenger presentation', () => {
  it('boards only the actual seeker party on the current flight', () => {
    const { s, leg } = flight();
    s.actors[1].journey = [{ ...leg }];
    expect(shuttleManifest(s).map((a) => a.id)).toEqual([0, 2]);
    s.actors[2].journey[0].depart += 10;
    expect(shuttleManifest(s).map((a) => a.id)).toEqual([0]);
  });
  it('lets a hider travel alone without displaying other actors', () => {
    const { s, leg } = flight(true);
    s.actors[1].journey = [{ ...leg }];
    expect(shuttleManifest(s).map((a) => a.id)).toEqual([0]);
  });
  it('uses real travel time for boarding, seating and the return to the airlock', () => {
    const { s, leg } = flight();
    s.time = leg.depart + 0.1;
    expect(shuttleStage(s)).toBe('boarding');
    s.time = (leg.depart + leg.arrive) / 2;
    expect(shuttleStage(s)).toBe('riding');
    s.time = leg.arrive - 0.1;
    expect(shuttleStage(s)).toBe('arriving');
    s.time = leg.depart - 1;
    expect(shuttleManifest(s)).toEqual([]);
    s.time = leg.arrive;
    expect(shuttleManifest(s)).toEqual([]);
  });
});
