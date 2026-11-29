import { describe, it, expect } from 'vitest';
import {
  sampleOrrbiMotion,
  orrbiStrideFrame,
  deckRoomName,
  deckFeatureBounds,
} from '../src/orbital-presentation';
import { deckMapMarkup } from '../src/space-hud';
import { deckMapSvg } from '../src/deck-map';
import { orbitalDeck } from '../src/orbital-deck';
import { newGame, startRound, move, serialize, deserialize } from '../src/simulation';
import { prepareSpaceTraining } from '../src/space-training';

describe('orbital movement and public navigation', () => {
  it('stops the stride against a wall and during rest, preserving paused frames', () => {
    let motion = sampleOrrbiMotion(undefined, { x: 1, y: 1 }, 0, 'deck');
    motion = sampleOrrbiMotion(motion, { x: 1.2, y: 1 }, 0.1, 'deck');
    expect(orrbiStrideFrame(motion)).toBe(1);
    expect(sampleOrrbiMotion(motion, motion, motion.time, 'deck')).toBe(motion);
    expect(orrbiStrideFrame(motion, true)).toBe(0);
    motion = sampleOrrbiMotion(motion, motion, 0.2, 'deck');
    expect(motion.moving).toBe(false);
    expect(orrbiStrideFrame(motion)).toBe(0);
  });
  it('uses the same foot contact for equal distances regardless of movement speed', () => {
    const initial = sampleOrrbiMotion(undefined, { x: 1, y: 1 }, 0, 'deck');
    const walk = sampleOrrbiMotion(initial, { x: 1.36, y: 1 }, 0.3, 'deck');
    const sprint = sampleOrrbiMotion(initial, { x: 1.36, y: 1 }, 0.1, 'deck');
    expect(orrbiStrideFrame(walk)).toBe(orrbiStrideFrame(sprint));
    expect(sampleOrrbiMotion(walk, { x: 20, y: 20 }, 0.4, 'deck').moving).toBe(false);
    expect(sampleOrrbiMotion(walk, walk, 0.4, 'new-deck').distance).toBe(0);
  });
  it('names rooms from physical position rather than the old separate-building state', () => {
    const t = orbitalDeck();
    expect(deckRoomName(t, { x: 35, y: 25 })).toBe('Workshop');
    expect(deckRoomName(t, { x: 35, y: 9 })).toBe('Operations');
    expect(deckRoomName(t, t.platform)).toBe('Shuttle dock');
  });
  it('targets the real furnishing footprint instead of highlighting its approach point', () => {
    const t = orbitalDeck();
    const feature = t.features!.find((f) => f.id === 'space-workbench')!;
    const bounds = deckFeatureBounds(t, feature);
    expect(bounds).toEqual({ x: 33, y: 23, w: 4, h: 2 });
    expect(bounds.y).not.toBe(feature.y);
  });
  it('normalizes diagonal input and preserves last facing when stopping', () => {
    const s = newGame('orbital-motion', 20, 'seeker');
    prepareSpaceTraining(s, 'free', 'seeker', 0);
    startRound(s);
    const a = s.actors[0];
    s.phase = 'search';
    Object.assign(a, { x: 27.5, y: 18.5 });
    move(s, 0, 0, -1, 0.1);
    const axial = 18.5 - a.y;
    expect(a.dir).toBe(0);
    move(s, 0, 0, 0, 0.1);
    expect(a.dir).toBe(0);
    Object.assign(a, { x: 27.5, y: 18.5 });
    move(s, 0, 1, -1, 0.1);
    expect(Math.hypot(a.x - 27.5, a.y - 18.5)).toBeCloseTo(axial, 7);
  });
  it('never leaks hidden opponents or occupied cover through the minimap', () => {
    const s = newGame('orbital-map', 20, 'seeker');
    prepareSpaceTraining(s, 'free', 'seeker', 0);
    startRound(s);
    const before = deckMapMarkup(s, String);
    Object.assign(s.actors[s.hider], { x: 12.5, y: 29.5, hiding: true, hidingPlace: 'space-berth' });
    expect(deckMapMarkup(s, String)).toBe(before);
    s.actors[0].inspectedPlaces = { [`${s.actors[0].station}:space-berth`]: s.time };
    expect(deckMapMarkup(s, String)).toBe(before);
    expect(deckMapSvg(s, String, true)).toContain('✓');
  });
  it('retains pixel-aligned camera views and rejects unsupported imported zoom values', () => {
    const s = newGame('orbital-view', 20, 'seeker');
    prepareSpaceTraining(s, 'free', 'seeker', 0);
    s.settings.stationZoom = 6;
    expect(deserialize(serialize(s)).settings.stationZoom).toBe(6);
    s.settings.stationZoom = 3;
    expect(() => deserialize(serialize(s))).toThrow();
  });
});
