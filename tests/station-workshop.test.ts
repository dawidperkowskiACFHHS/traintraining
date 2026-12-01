import { describe, it, expect } from 'vitest';
import { newGame, startRound, serialize, deserialize } from '../src/simulation';
import { prepareSpaceTraining, upgradeOrbitalDecks } from '../src/space-training';
import { useFeature, stationWorkshop, nearbyFeatures } from '../src/fieldcraft';
import { pathfind, walkable } from '../src/local';
import { deckHullContains } from '../src/orbital-deck';
import type { State } from '../src/types';

function game() {
  const s = newGame('station-workshop', 20, 'seeker');
  prepareSpaceTraining(s, 'free', 'seeker', 0);
  startRound(s);
  s.phase = 'search';
  s.time = s.searchAt = s.phaseAt = 130;
  return s;
}
function approach(s: State, id: string) {
  const f = s.world.stations[s.actors[0].station].local.features!.find((f) => f.id === id)!;
  Object.assign(s.actors[0], { x: f.x, y: f.y, inside: f.building ?? null, path: [] });
  s.time += 2;
  return f;
}

describe('orbital workshop and shared shortcuts', () => {
  it('collects each supply once, pays both ingredients, and opens a shorter real route for everyone', () => {
    const s = game(),
      t = s.world.stations[s.actors[0].station].local;
    const hatch = approach(s, 'space-hatch-cargo');
    const before = pathfind(t, hatch, hatch.outside!).length;
    expect(useFeature(s, hatch.id)).toContain('Needs a bypass kit');
    expect(walkable(t, hatch.passage!.x, hatch.passage!.y)).toBe(false);
    for (const id of ['space-alloy', 'space-wire']) {
      approach(s, id);
      expect(useFeature(s, id)).toBeNull();
      expect(useFeature(s, id)).toBeTruthy();
    }
    expect(stationWorkshop(s)).toMatchObject({ alloy: 1, wire: 1, kits: 0 });
    approach(s, 'space-workbench');
    expect(useFeature(s, 'space-workbench')).toBeNull();
    expect(stationWorkshop(s)).toMatchObject({ alloy: 0, wire: 0, kits: 1 });
    approach(s, hatch.id);
    expect(useFeature(s, hatch.id)).toBeNull();
    expect(stationWorkshop(s)!.kits).toBe(0);
    expect(walkable(t, hatch.passage!.x, hatch.passage!.y)).toBe(true);
    expect(pathfind(t, hatch, hatch.outside!).length).toBeLessThan(before);
    expect(t.features!.filter((f) => f.id.startsWith('space-hatch')).every((f) => f.open)).toBe(true);
    approach(s, 'space-hatch-crew');
    expect(useFeature(s, 'space-hatch-crew')).toBeNull();
    expect(stationWorkshop(s)!.kits).toBe(0);
    expect(s.fieldcraft!.noises.some((n) => n.kind === 'Door opening')).toBe(true);
    const restored = deserialize(serialize(s));
    expect(restored.training!.workshop).toEqual(s.training!.workshop);
    expect(walkable(restored.world.stations[0].local, hatch.passage!.x, hatch.passage!.y)).toBe(true);
  });
  it('does not collect or consume parts from a distance, while paused, or with an incomplete recipe', () => {
    const s = game();
    expect(useFeature(s, 'space-alloy')).toContain('closer');
    approach(s, 'space-alloy');
    s.paused = true;
    expect(useFeature(s, 'space-alloy')).toBeTruthy();
    expect(stationWorkshop(s)!.alloy).toBe(0);
    s.paused = false;
    expect(useFeature(s, 'space-alloy')).toBeNull();
    approach(s, 'space-workbench');
    expect(useFeature(s, 'space-workbench')).toContain('Need 1 alloy');
    expect(stationWorkshop(s)).toMatchObject({ alloy: 1, wire: 0, kits: 0 });
    s.round++;
    expect(stationWorkshop(s)).toMatchObject({ alloy: 0, wire: 0, kits: 0, searched: [] });
  });
  it('keeps parts per station and presents the closest usable supply ahead of its light switch', () => {
    const s = game();
    approach(s, 'space-wire');
    expect(nearbyFeatures(s)[0].id).toBe('space-wire');
    useFeature(s, 'space-wire');
    s.actors[0].station = 1;
    approach(s, 'space-wire');
    expect(useFeature(s, 'space-wire')).toBeNull();
    expect(stationWorkshop(s)!.wire).toBe(2);
  });
  it('rejects damaged workshop saves and migrates the larger deck without resetting progress', () => {
    const s = game();
    stationWorkshop(s);
    const bad = JSON.parse(serialize(s));
    bad.training.workshop.kits = -1;
    expect(() => deserialize(JSON.stringify(bad))).toThrow();
    s.training!.deckVersion = 2;
    const time = s.time,
      hand = [...s.hand];
    Object.assign(s.actors[0], { x: 49.5, y: 38.5 });
    expect(upgradeOrbitalDecks(s)).toBe(true);
    expect(s.time).toBe(time);
    expect(s.hand).toEqual(hand);
    expect(walkable(s.world.stations[0].local, s.actors[0].x, s.actors[0].y)).toBe(true);
  });
  it('encloses the generated deck and keeps full-size fixtures off the outer hull and thresholds', () => {
    const s = game(),
      t = s.world.stations[0].local;
    let area = 0;
    for (let y = 0; y < t.height; y++)
      for (let x = 0; x < t.width; x++) if (deckHullContains(t, x, y)) area++;
    expect(area).toBeLessThan(t.width * t.height * 0.85);
    for (const p of t.props)
      for (let y = p.y; y < p.y + (p.h ?? 1); y++)
        for (let x = p.x; x < p.x + (p.w ?? 1); x++) {
          expect(deckHullContains(t, x, y), p.kind).toBe(true);
          expect(
            [
              [0, -1],
              [1, 0],
              [0, 1],
              [-1, 0],
            ].every(([dx, dy]) => deckHullContains(t, x + dx, y + dy)),
            p.kind + ' at ' + x + ',' + y,
          ).toBe(true);
          expect(walkable(t, x, y), p.kind).toBe(false);
        }
  });
});
