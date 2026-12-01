import { describe, expect, it } from 'vitest';
import { adventureCameraView } from '../src/academy-adventure-camera';
import {
  adventureDeck,
  adventureTemplates,
  auditAdventureLayout,
  syncDoors,
} from '../src/academy-adventure-world';
import { freshAdventure, readAdventure } from '../src/academy-adventure-state';
import { adventureMapGeometry } from '../src/academy-adventure-map';
import { advanceAdventureStride } from '../src/academy-adventure-animation';
import { newGame, serialize, deserialize } from '../src/simulation';
import { prepareSpaceTraining, upgradeOrbitalDecks } from '../src/space-training';

describe('authored Academy room contracts', () => {
  it('keeps every available objective and dock reachable in both directions at each earned gate', () => {
    for (const stage of [0, 4, 6, 9])
      for (const location of ['hub', 'iccm'] as const) {
        const s = freshAdventure();
        s.location = location;
        s.completed = ['H01', 'R01', 'R02', 'R03', 'P01', 'P02', 'F01', 'F02', 'F03'].slice(
          0,
          stage,
        ) as typeof s.completed;
        const t = adventureDeck(location);
        syncDoors(t, s, 1);
        expect(auditAdventureLayout(t, s), `${location}, stage ${stage}`).toEqual([]);
        for (const template of adventureTemplates(location))
          for (const approach of template.approaches)
            expect(template.residents.some((p) => p.x === approach.x && p.y === approach.y)).toBe(false);
      }
  });
  it('fits only actual hull geometry into both map sizes, excluding exterior wall-valued cells', () => {
    const t = adventureDeck('iccm');
    expect(t.tiles[0]).toBe(7);
    expect(t.hull![0]).toBe(0);
    for (const [w, h] of [
      [180, 120],
      [576, 384],
    ]) {
      const m = adventureMapGeometry(t, w, h);
      expect(m.cells).toHaveLength(t.hull!.filter(Boolean).length);
      expect(m.cells.some((p) => p.x === 0 && p.y === 0)).toBe(false);
      for (const p of m.cells) {
        expect(m.x + p.x * m.scale).toBeGreaterThanOrEqual(0);
        expect(m.x + (p.x + 1) * m.scale).toBeLessThanOrEqual(w);
        expect(m.y + (p.y + 1) * m.scale).toBeLessThanOrEqual(h);
      }
    }
  });
  it('does not regenerate authored Academy geometry from a save seed', () => {
    const s = freshAdventure(),
      before = adventureDeck(s.location);
    s.seed = 'another-visit';
    const resumed = readAdventure(JSON.stringify(s));
    expect(adventureDeck(resumed.location)).toEqual(before);
    expect(resumed.player).toEqual(s.player);
    expect(resumed.layoutVersion).toBe(2);
  });
  it('keeps two existing seeded exploration variations distinct and preserves their full serialized geometry', () => {
    const states = ['verdant-run', 'glacier-run'].map((seed) => {
      const s = newGame(seed, 20, 'hider');
      prepareSpaceTraining(s, 'free', 'hider', 0);
      return s;
    });
    expect(states[0].world.stations[2].local).not.toEqual(states[1].world.stations[2].local);
    for (const s of states) {
      const resumed = deserialize(serialize(s));
      expect(upgradeOrbitalDecks(resumed)).toBe(false);
      expect(resumed.world.stations.map((st) => st.local)).toEqual(s.world.stations.map((st) => st.local));
      expect(resumed.actors.map((a) => [a.x, a.y])).toEqual(s.actors.map((a) => [a.x, a.y]));
    }
  });
});

describe('planted animation', () => {
  it('has the same foot contact after equal travel at different frame rates, and rests when blocked', () => {
    let fast = 0,
      slow = 0;
    for (let i = 0; i < 60; i++) fast = advanceAdventureStride(fast, 1 / 60).phase;
    for (let i = 0; i < 20; i++) slow = advanceAdventureStride(slow, 1 / 20).phase;
    expect(fast).toBeCloseTo(slow, 8);
    const blocked = advanceAdventureStride(fast, 0);
    expect(blocked.phase).toBe(fast);
    expect(blocked.frame).toBe(0);
    expect(advanceAdventureStride(fast, -1)).toEqual(blocked);
  });
});

describe('player framing', () => {
  it('uses the complete screen and integer source pixels without fitting the hull or reserving blank bands', () => {
    for (const [width, height] of [
      [1440, 1000],
      [1874, 1018],
      [880, 700],
      [480, 800],
    ]) {
      for (const player of [
        { x: 8.5, y: 11.5 },
        { x: 10.5, y: 6.5 },
        { x: 27.5, y: 14.5 },
      ]) {
        const v = adventureCameraView(width, height, player);
        expect([v.x, v.y, v.width, v.height]).toEqual([0, 0, width, height]);
        expect(Number.isInteger(v.zoom / 2)).toBe(true);
        expect(v.zoom).toBe(width < 650 ? 2 : 4);
        expect(v.centerX).toBe(player.x * 16);
        expect(v.centerY).toBe(player.y * 16 - 6);
      }
    }
  });
});
