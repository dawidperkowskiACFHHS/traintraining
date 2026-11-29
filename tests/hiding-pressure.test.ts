import { describe, expect, it } from 'vitest';
import { newGame, serialize, tag, walkTo } from '../src/simulation';
import { emitNoise, useFeature, updateFieldcraft } from '../src/fieldcraft';
import { hidingPressure, hidingOptions } from '../src/hiding-pressure';
import { watchCaptures, captureMoment } from '../src/capture-presentation';

function arena() {
  const s = newGame('hiding-decisions', 20, 'hider'),
    t = s.world.stations[0].local;
  t.tiles.fill(1);
  t.buildings = [];
  t.props = [];
  t.features = [{ id: 'wardrobe', kind: 'wardrobe', label: 'Wardrobe', x: 14.5, y: 10.5 }];
  t.cover = [8.5, 14.5, 20.5].map((x) => ({ kind: 'bush', x, y: 10.5, hide: { x, y: 10.5 } }));
  t.spots = t.cover.map((c) => c.hide);
  s.phase = 'search';
  s.time = s.searchAt = 130;
  s.committed = 0;
  s.actors.forEach((a) =>
    Object.assign(a, {
      station: a.id ? 1 : 0,
      x: 14.5,
      y: 10.5,
      path: [],
      journey: [],
      inside: null,
      nextThink: 1e9,
    }),
  );
  s.actors[0].hiding = true;
  s.actors[0].hidingPlace = 'wardrobe';
  return s;
}

describe('hiding pressure follows information the player can perceive', () => {
  it('distinguishes announced arrival, audible motion, inspection, witnessed entry and spotting', () => {
    const s = arena();
    expect(hidingPressure(s).level).toBe('quiet');
    s.locked = true;
    expect(hidingPressure(s).level).toBe('district');
    Object.assign(s.actors[1], { station: 0, x: 12.5 });
    emitNoise(s, 1, 'Footsteps', 5);
    expect(hidingPressure(s).level).toBe('audible');
    s.actors[1].x = 13.5;
    expect(useFeature(s, 'wardrobe', 1)).toBeNull();
    expect(hidingPressure(s).level).toBe('checking');
    s.actors[1].pursuit = {
      x: 14.5,
      y: 10.5,
      station: 0,
      seenAt: s.time,
      until: 150,
      witnessed: true,
      feature: 'wardrobe',
    };
    expect(hidingPressure(s).level).toBe('tracked');
    s.actors[0].hiding = false;
    s.actors[0].hidingPlace = undefined;
    expect(hidingPressure(s).level).toBe('spotted');
  });
  it('never infers warnings or safe routes from an unseen seeker', () => {
    const s = arena();
    s.locked = true;
    const before = hidingPressure(s),
      options = hidingOptions(s),
      raw = serialize(s);
    Object.assign(s.actors[1], {
      station: 0,
      x: 40,
      y: 30,
      inspection: { feature: 'wardrobe', progress: 1 },
    });
    expect(hidingPressure(s)).toEqual(before);
    expect(hidingOptions(s)).toEqual(options);
    expect(options.routes).toHaveLength(2);
    expect(options.routes.every((r) => r.seconds > 0)).toBe(true);
    expect(serialize(s)).not.toBe(raw); // Only the explicit seeker move changed state.
    const afterMove = serialize(s);
    hidingOptions(s);
    hidingPressure(s);
    expect(serialize(s)).toBe(afterMove);
  });
  it('ignores expired sounds and player distractions; respects walls when hearing', () => {
    const s = arena();
    s.locked = true;
    emitNoise(s, 0, 'Distraction', 10, undefined, true);
    expect(hidingPressure(s).level).toBe('district');
    Object.assign(s.actors[1], { station: 0, x: 9.5 });
    const t = s.world.stations[0].local;
    t.tiles[10 * t.width + 12] = 3;
    emitNoise(s, 1, 'Footsteps', 6);
    expect(hidingPressure(s).level).toBe('district');
    t.tiles[10 * t.width + 12] = 1;
    expect(hidingPressure(s).level).toBe('audible');
    s.time += 7;
    expect(hidingPressure(s).level).toBe('district');
  });
  it('routes through actual movement and leaves concealment', () => {
    const s = arena(),
      route = hidingOptions(s).routes[0];
    expect(walkTo(s, 0, route)).toBe(true);
    expect(s.actors[0].hiding).toBe(false);
    expect(s.actors[0].hidingPlace).toBeUndefined();
    expect(s.actors[0].path.at(-1)).toEqual({ x: route.x, y: route.y });
  });
  it('preserves the actual inspection cause through the capture moment and results', () => {
    const s = arena();
    Object.assign(s.actors[1], { station: 0, x: 13.5 });
    watchCaptures(s, () => 10);
    expect(useFeature(s, 'wardrobe', 1)).toBeNull();
    updateFieldcraft(s, 2.7);
    expect(tag(s, 1)).toBeNull();
    expect(captureMoment(s, 10)?.explanation).toMatch(/Mira inspected your hiding place.*wardrobe/);
    expect(s.results.at(-1)?.events.at(-1)?.text).toMatch(/inspected your hiding place/);
  });
  it('explains capture during movement differently from inspecting cover', () => {
    const s = arena();
    Object.assign(s.actors[0], { hiding: false, hidingPlace: undefined, movingUntil: 131 });
    Object.assign(s.actors[1], { station: 0, x: 13.5 });
    expect(tag(s, 1)).toBeNull();
    expect(s.results.at(-1)?.events.at(-1)?.text).toBe('Mira spotted you while you were moving.');
  });
});
