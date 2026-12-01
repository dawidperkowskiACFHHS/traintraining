import { describe, it, expect } from 'vitest';
import { newGame, startRound, tick, serialize, deserialize } from '../src/simulation';
import { prepareSpaceTraining, grantFieldTool, upgradeOrbitalDecks } from '../src/space-training';
import {
  beginStationAssignment,
  stationAssignmentStatus,
  verifyStationAssignment,
} from '../src/station-assignment';
import { useFeature, noiseMask } from '../src/fieldcraft';
import { trainingTerminal, orbitalDeck } from '../src/orbital-deck';
import { insideBuilding, walkable, reachableTiles } from '../src/local';
import { freshProgress, readProgress, campaignObjective } from '../src/academy-engine';

function session() {
  const s = newGame('station-field-practice', 20, 'hider');
  prepareSpaceTraining(s, 'story', 'hider', 0);
  startRound(s);
  s.actors.forEach((a) => (a.nextThink = 1e9));
  beginStationAssignment(s);
  // Preserve verification coverage for an assignment saved before orientation was introduced.
  s.training!.fieldPractice!.lesson = false;
  return s;
}
function use(s: ReturnType<typeof session>, id: string) {
  const target = s.world.stations[0].local.features!.find((f) => f.id === id)!;
  Object.assign(s.actors[0], { x: target.x, y: target.y, inside: target.building ?? null });
  return useFeature(s, id);
}

describe('station field practice', () => {
  it('keeps all walkable floor cells connected in each compact deck layout', () => {
    for (let variant = 0; variant < 4; variant++) {
      const town = orbitalDeck(variant),
        reached = reachableTiles(town, town.platform);
      for (let y = 0; y < town.height; y++)
        for (let x = 0; x < town.width; x++)
          if (walkable(town, x + 0.5, y + 0.5))
            expect(reached[y * town.width + x], `${variant}: ${x},${y}`).toBe(1);
    }
  });
  it('permits real movement without using the scored turn head start', () => {
    const s = session();
    Object.assign(s.actors[0], s.world.stations[0].local.bridge);
    const before = s.actors[0].y;
    tick(s, 1, { x: 0, y: -1 });
    expect(s.actors[0].y).toBeLessThan(before);
    tick(s, 150);
    expect(s.phase).toBe('headstart');
    expect(s.time - s.phaseAt).toBeCloseTo(0);
    expect(s.results).toHaveLength(0);
  });

  it('requires actual collection, assembly, a shared passage and verification at the terminal; resumes halfway', () => {
    let s = session();
    Object.assign(s.actors[0], trainingTerminal(s.world.stations[0].local));
    expect(verifyStationAssignment(s)).toMatch(/Collect/);
    expect(use(s, 'space-workbench')).toMatch(/Need 1 alloy/);
    expect(use(s, 'space-alloy')).toBeNull();
    expect(use(s, 'space-wire')).toBeNull();
    s = deserialize(serialize(s));
    expect(stationAssignmentStatus(s).steps.filter((step) => step.done)).toHaveLength(2);
    expect(use(s, 'space-workbench')).toBeNull();
    expect(use(s, 'space-hatch-cargo')).toBeNull();
    expect(verifyStationAssignment(s)).toMatch(/Return/);
    const town = s.world.stations[0].local;
    expect(town.features!.filter((f) => f.id.startsWith('space-hatch')).every((f) => f.open)).toBe(true);
    Object.assign(s.actors[0], trainingTerminal(town));
    expect(verifyStationAssignment(s)).toBeNull();
    expect(stationAssignmentStatus(s).steps.every((step) => step.done)).toBe(true);
    tick(s, 1);
    expect(s.time - s.phaseAt).toBeCloseTo(1);
    expect(deserialize(serialize(s)).training!.fieldPractice!.verified).toBe(true);
  });

  it('gives equipment real saved consequences and enforces the dispenser cooldown', () => {
    const s = session();
    const machine = s.world.stations[0].local.features!.find((f) => f.id === 'space-fabricator')!;
    Object.assign(s.actors[0], { x: machine.x, y: machine.y, inside: machine.building });
    const base = noiseMask(s, s.actors[0]);
    expect(use(s, 'space-fabricator')).toBeNull();
    expect(noiseMask(s, s.actors[0])).toBeGreaterThanOrEqual(base + 3);
    expect(use(s, 'space-repair')).toBeNull();
    expect(use(s, 'space-repair')).toMatch(/already repaired/);
    s.actors[0].stamina = 0.1;
    s.actors[0].winded = true;
    expect(use(s, 'space-galley')).toBeNull();
    expect(s.actors[0].stamina).toBe(1);
    expect(s.actors[0].winded).toBe(false);
    expect(use(s, 'space-galley')).toMatch(/moment/);
    const restored = deserialize(serialize(s));
    expect(restored.world.stations[0].local.features!.find((f) => f.id === 'space-repair')!.open).toBe(true);
    expect(restored.world.stations[0].local.features!.find((f) => f.id === 'space-fabricator')!.open).toBe(
      true,
    );
  });

  it('preserves saved pressure-door state and a reachable room position when the deck is upgraded', () => {
    const s = session(),
      town = s.world.stations[0].local;
    s.training!.deckVersion = 5;
    Object.assign(town.doors![0], { locked: true, powered: false, openness: 0.4, holdUntil: 20 });
    const work = town.features!.find((f) => f.id === 'space-workbench')!;
    Object.assign(s.actors[0], { x: work.x, y: work.y, inside: 4 });
    s.effects.push({
      card: 0,
      slot: 'movement',
      until: 200,
      progress: 0,
      charges: 0,
      cleared: false,
      target: { station: 0, x: work.x, y: work.y },
    });
    s.teamPoint = { x: work.x, y: work.y };
    const cards = [...s.hand],
      time = s.time;
    expect(upgradeOrbitalDecks(s)).toBe(true);
    const next = s.world.stations[0].local;
    expect(next.doors![0]).toMatchObject({ locked: true, powered: false, openness: 0.4, holdUntil: 20 });
    expect(insideBuilding(next, s.actors[0])).toBe(4);
    expect(walkable(next, s.actors[0].x, s.actors[0].y)).toBe(true);
    expect(walkable(next, s.effects[0].target!.x, s.effects[0].target!.y)).toBe(true);
    expect(walkable(next, s.teamPoint!.x, s.teamPoint!.y)).toBe(true);
    expect(s.hand).toEqual(cards);
    expect(s.time).toBe(time);
  });

  it('reports equipment actually issued, keeps card conservation and allows retry after a full hand', () => {
    const s = session();
    s.handLimit = s.hand.length;
    expect(grantFieldTool(s).status).toBe('hand-full');
    expect(s.training!.rewards).toHaveLength(0);
    s.handLimit += 1;
    const count = s.deck.length + s.hand.length;
    expect(grantFieldTool(s).status).toBe('issued');
    expect(s.deck.length + s.hand.length).toBe(count);
    expect(grantFieldTool(s).status).toBe('already-issued');
  });

  it('keeps new campaign field completion separate by role and preserves older academic achievements', () => {
    const fresh = freshProgress();
    fresh.completed.seeker[0] = { at: '2026-11-29T12:00:00Z', attempts: 1 };
    expect(campaignObjective(readProgress(JSON.stringify(fresh)), 'seeker')).toBe(0);
    const legacy = { ...fresh, fieldVersion: undefined, fieldPractice: undefined };
    const loaded = readProgress(JSON.stringify(legacy));
    expect(loaded.completed.seeker[0]).toEqual(fresh.completed.seeker[0]);
    expect(loaded.fieldPractice!.seeker!.legacy).toBe(true);
    expect(loaded.fieldPractice!.hider).toBeUndefined();
    expect(campaignObjective(loaded, 'seeker')).toBe(1);
  });
});
