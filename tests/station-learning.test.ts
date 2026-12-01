import { describe, expect, it } from 'vitest';
import { orbitalDeck, trainingTerminal, deckHullContains } from '../src/orbital-deck';
import { reachableTiles, walkable } from '../src/local';
import { newGame, startRound, serialize, deserialize } from '../src/simulation';
import { prepareSpaceTraining } from '../src/space-training';
import { fieldLesson } from '../src/field-lesson';
import {
  beginStationAssignment,
  stationAssignmentStatus,
  verifyStationAssignment,
} from '../src/station-assignment';
import { deckFeatureBounds } from '../src/orbital-presentation';

describe('seeded Academy stations', () => {
  it('changes dimensions, hulls and rooms reproducibly while keeping every interaction reachable', () => {
    const shapes = new Set<string>(),
      dimensions = new Set<string>();
    for (let i = 0; i < 40; i++) {
      const t = orbitalDeck(i, 'layout-regression');
      expect(t).toEqual(orbitalDeck(i, 'layout-regression'));
      shapes.add(JSON.stringify(t.hull));
      dimensions.add(`${t.width}x${t.height}`);
      const reached = reachableTiles(t, t.platform);
      for (let y = 0; y < t.height; y++)
        for (let x = 0; x < t.width; x++)
          if (walkable(t, x + 0.5, y + 0.5))
            expect(reached[y * t.width + x], `station ${i}: disconnected ${x},${y}`).toBe(1);
      for (const p of [...(t.features ?? []), trainingTerminal(t), ...t.spots]) {
        expect(walkable(t, p.x, p.y), `station ${i}: ${JSON.stringify(p)}`).toBe(true);
        expect(
          reached[Math.floor(p.y) * t.width + Math.floor(p.x)],
          `station ${i}: unreachable ${JSON.stringify(p)}`,
        ).toBe(1);
      }
      for (const f of t.features!.filter((f) => f.kind === 'lights')) {
        const b = deckFeatureBounds(t, f);
        expect(t.tiles[Math.floor(b.y) * t.width + Math.floor(b.x)]).toBe(7);
        expect(deckHullContains(t, Math.floor(b.x), Math.floor(b.y))).toBe(true);
      }
    }
    expect(shapes.size).toBeGreaterThan(30);
    expect(dimensions.size).toBeGreaterThan(15);
    expect(orbitalDeck(2, 'different-seed')).not.toEqual(orbitalDeck(2, 'layout-regression'));
  });
});

describe('ORRbit field orientation', () => {
  it('teaches, gives a relevant brief, requires sending and checking, and resumes saved work', () => {
    let s = newGame('learning-regression', 20, 'seeker');
    prepareSpaceTraining(s, 'story', 'seeker', 0);
    startRound(s);
    beginStationAssignment(s);
    Object.assign(s.actors[0], trainingTerminal(s.world.stations[s.actors[0].station].local));
    expect(verifyStationAssignment(s)).not.toBeNull();
    fieldLesson(s, 'introduce');
    for (let i = 0; i < 3; i++) fieldLesson(s, 'demo-next');
    fieldLesson(s, 'demo-reset');
    expect(stationAssignmentStatus(s).steps[1].done).toBe(true);
    expect(fieldLesson(s, 'send').sent).toBe(false);
    fieldLesson(s, 'read-brief');
    fieldLesson(s, 'save');
    expect(fieldLesson(s, 'check').checked).toBe(false);
    expect(stationAssignmentStatus(s).steps.filter((step) => step.done)).toHaveLength(3);
    s = deserialize(serialize(s));
    expect(fieldLesson(s).evidence).toBe(true);
    expect(fieldLesson(s).sent).toBe(false);
    fieldLesson(s, 'send');
    fieldLesson(s, 'check');
    expect(fieldLesson(s, 'save').feedback).toContain('remains Pending');
    expect(verifyStationAssignment(s)).toBeNull();
    expect(stationAssignmentStatus(s).steps.every((step) => step.done)).toBe(true);
    expect(deserialize(serialize(s)).training!.lesson!.checked).toBe(true);
  });
});
