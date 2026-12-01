import { describe, it, expect } from 'vitest';
import { newGame, startRound, serialize, deserialize, talkToResident, walkTo } from '../src/simulation';
import { prepareSpaceTraining } from '../src/space-training';
import { useFeature, updateFieldcraft, stationWorkshop } from '../src/fieldcraft';
import {
  stationTargets,
  focusedStationTarget,
  cycleStationTarget,
  selectStationTarget,
  stationTargetAtPoint,
  stationTargetBounds,
} from '../src/station-interactions';
import { fieldAction } from '../src/field-ui';
import { updateResidents } from '../src/residents';
import { trainingTerminal } from '../src/orbital-deck';
import type { State } from '../src/types';

function game() {
  const s = newGame('physical-interactions', 20, 'seeker');
  prepareSpaceTraining(s, 'free', 'seeker', 0);
  startRound(s);
  s.phase = 'search';
  s.time = s.phaseAt = s.searchAt = 130;
  s.actors[1].station = 9;
  updateResidents(s, 0);
  return s;
}
function approach(s: State, id: string) {
  const f = s.world.stations[0].local.features!.find((f) => f.id === id)!;
  Object.assign(s.actors[0], { x: f.x, y: f.y, inside: f.building ?? null, path: [] });
  s.time += 2;
  return f;
}
describe('direct station interactions', () => {
  it('cycles reachable targets in both directions and hits their visible footprint', () => {
    const s = game();
    approach(s, 'space-wire');
    const list = stationTargets(s);
    expect(list.length).toBeGreaterThan(1);
    const first = focusedStationTarget(s)!;
    expect(cycleStationTarget(s)?.key).not.toBe(first.key);
    expect(cycleStationTarget(s, -1)?.key).toBe(first.key);
    const bounds = stationTargetBounds(s, first);
    expect(stationTargetAtPoint(s, { x: bounds.x + bounds.w / 2, y: bounds.y + bounds.h / 2 })?.key).toBe(
      first.key,
    );
    expect(list.some((t) => t.key === 'actor:1')).toBe(false);
    const terminal = trainingTerminal(s.world.stations[0].local);
    Object.assign(s.actors[0], terminal, { inside: null });
    expect(stationTargetAtPoint(s, { x: terminal.x, y: terminal.y - 1.4 })?.kind).toBe('terminal');
  });
  it('removes used supplies from focus and records an exact, validated source without spending again on load', () => {
    const s = game();
    approach(s, 'space-alloy');
    selectStationTarget(s, 'object:space-alloy');
    expect(useFeature(s, 'space-alloy')).toBeNull();
    expect(s.events.at(-1)).toMatchObject({ type: 'salvage', actor: 0, feature: 'space-alloy' });
    expect(stationTargets(s).some((t) => t.key === 'object:space-alloy')).toBe(false);
    const count = s.events.length;
    expect(useFeature(s, 'space-alloy')).toBeTruthy();
    expect(s.events.length).toBe(count);
    const restored = deserialize(serialize(s));
    expect(stationWorkshop(restored)!.alloy).toBe(1);
    expect(restored.events.at(-1)?.feature).toBe('space-alloy');
    const bad = JSON.parse(serialize(s));
    bad.events.at(-1).feature = {};
    expect(() => deserialize(JSON.stringify(bad))).toThrow();
  });
  it('toggles a search off, cancels it on another action or movement, and preserves completion time', () => {
    const s = game();
    const locker = approach(s, 'space-locker');
    expect(useFeature(s, locker.id)).toBeNull();
    expect(fieldAction(s, locker)).toBe('Cancel search');
    expect(useFeature(s, locker.id)).toBeNull();
    expect(s.actors[0].inspection).toBeUndefined();
    expect(fieldAction(s, locker)).toBe('Inspect');
    useFeature(s, locker.id);
    updateFieldcraft(s, 0.5);
    expect(s.actors[0].inspection?.progress).toBe(0.5);
    const other = approach(s, 'space-alloy');
    expect(useFeature(s, other.id)).toBeNull();
    expect(s.actors[0].inspection).toBeUndefined();
    approach(s, locker.id);
    useFeature(s, locker.id);
    expect(walkTo(s, 0, s.world.stations[0].local.platform)).toBe(true);
    expect(s.actors[0].inspection).toBeUndefined();
    approach(s, locker.id);
    useFeature(s, locker.id);
    updateFieldcraft(s, 20);
    expect(s.events.some((e) => e.type === 'inspection-clear' && e.feature === locker.id)).toBe(true);
  });
  it('turns both conversation partners toward each other and stops a search without leaking the hider', () => {
    const s = game(),
      a = s.actors[0];
    const f = approach(s, 'space-wire');
    const r = s.residents!.find((r) => r.station === 0 && r.index === 0)!;
    Object.assign(r, { x: f.x + 1, y: f.y, indoors: false, path: [] });
    a.inspection = { feature: 'space-locker', progress: 0.5 };
    a.path = [{ x: a.x + 1, y: a.y }];
    const text = talkToResident(s, 0);
    expect(s.events.at(-1)).toMatchObject({ type: 'speech', actor: 0, speaker: 3, text });
    expect(a.dir).toBe(1);
    expect(r.dir).toBe(3);
    expect(a.inspection).toBeUndefined();
    expect(a.path).toEqual([]);
    expect(r.talkUntil).toBe(s.time + 5);
    const n = s.events.length;
    a.x += 8;
    talkToResident(s, 0);
    expect(s.events.length).toBe(n);
  });
  it('does not add station targets to classic play', () => {
    const s = newGame('classic-interactions', 20, 'seeker');
    startRound(s);
    expect(stationTargets(s)).toEqual([]);
  });
});
