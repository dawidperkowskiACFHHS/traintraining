import { describe, expect, it } from 'vitest';
import { newGame, tick, ask, toggleHide, seekerView, serialize, deserialize } from '../src/simulation';
import { questionLegal } from '../src/questions';
import { perceivesActor, townFeatures, useFeature } from '../src/fieldcraft';
import { offerNpcAdvice, seekerMenu } from '../src/npc-advice';
import { random } from '../src/random';

function arena() {
  const s = newGame('pursuit-rules', 20, 'hider'),
    t = s.world.stations[0].local;
  t.tiles.fill(1);
  t.buildings = [];
  t.cover = [];
  t.props = [];
  t.features = [];
  t.spots = [
    { x: 8.5, y: 10.5 },
    { x: 16.5, y: 10.5 },
  ];
  s.phase = 'search';
  s.time = s.searchAt = 130;
  s.localAt = 130;
  s.locked = true;
  s.committed = 0;
  s.hand = [];
  s.rules.searchCap = 1000;
  s.actors.forEach((a) =>
    Object.assign(a, {
      station: 0,
      x: 10.5 - a.id,
      y: 10.5,
      path: [],
      journey: [],
      destination: null,
      inside: null,
      nextThink: 1e9,
    }),
  );
  s.actors[0].x = 14.5;
  return s;
}

describe('sight and chase priorities', () => {
  it('lets the companion close on a visible hider while the human leader chooses their movement', () => {
    const s = arena();
    s.hider = 1;
    Object.assign(s.actors[0], { x: 10.5 });
    Object.assign(s.actors[1], { x: 16.5 });
    Object.assign(s.actors[2], { x: 11.5, nextThink: s.time });
    tick(s, 0.5);
    expect(s.actors[2].goal).toBe('pursuing');
    expect(s.actors[2].x).toBeGreaterThan(11.5);
    expect(s.actors[0].x).toBe(10.5);
    expect(s.pending).toBeNull();
  });
  it('blocks team questions immediately when either seeker sees the hider', () => {
    const s = arena();
    s.actors[2].station = 1;
    const before = serialize(s);
    expect(questionLegal(s, 'zone', 2)).toMatch(/chase|sight/i);
    expect(ask(s, 'zone', 2)).toMatch(/chase|sight/i);
    expect(s.pending).toBeNull();
    expect(serialize(s)).toBe(before);
  });
  it('rejects a queued model question and makes both NPC seekers chase', () => {
    const s = arena();
    s.actors[1].nextThink = s.actors[2].nextThink = s.time;
    offerNpcAdvice(s, 2, { kind: 'question', question: 'zone' }, 'Ask another question.');
    tick(s, 0.2);
    expect(s.pending).toBeNull();
    expect(s.events.some((e) => e.type === 'question')).toBe(false);
    expect(s.actors.slice(1).every((a) => a.goal === 'pursuing')).toBe(true);
    expect(seekerMenu(seekerView(s, 2)).choices.some((c) => c.plan.kind === 'question')).toBe(false);
  });
  it('does not let ordinary cover erase a witnessed hiding attempt', () => {
    const s = arena(),
      t = s.world.stations[0].local;
    t.cover = [{ kind: 'bush', x: 14.5, y: 10.5, hide: { x: 14.5, y: 10.5 } }];
    expect(toggleHide(s)).toBeNull();
    expect(perceivesActor(s, s.actors[1], s.actors[0])).toBe(true);
    tick(s, 1);
    expect(perceivesActor(s, s.actors[1], s.actors[0])).toBe(true);
    expect(s.events.some((e) => e.type === 'hide-witnessed')).toBe(true);
  });
  it('lets a hider break sight and hide elsewhere without revealing the new position', () => {
    const s = arena(),
      t = s.world.stations[0].local;
    tick(s, 0.1);
    t.tiles[10 * t.width + 12] = 3;
    Object.assign(s.actors[0], { x: 14.5, y: 10.5 });
    t.cover = [{ kind: 'hedge', x: 14.5, y: 10.5, hide: { x: 14.5, y: 10.5 } }];
    expect(toggleHide(s)).toBeNull();
    expect(perceivesActor(s, s.actors[1], s.actors[0])).toBe(false);
    const before = seekerView(s, 1);
    s.actors[0].x = 15.5;
    expect(seekerView(s, 1).visibleHider).toBeNull();
    expect(seekerView(s, 1).self).toEqual(before.self);
    tick(s, 9);
    expect(questionLegal(s, 'zone', 1)).toBeNull();
  });
  it('remembers an observed wardrobe entry and inspects it instead of asking questions', () => {
    const s = arena(),
      t = s.world.stations[0].local;
    t.features = [{ id: 'wardrobe', kind: 'wardrobe', label: 'Wardrobe', x: 14.5, y: 10.5 }];
    s.actors[1].nextThink = s.actors[2].nextThink = s.time;
    expect(useFeature(s, 'wardrobe')).toBeNull();
    expect(perceivesActor(s, s.actors[1], s.actors[0])).toBe(false);
    tick(s, 8);
    expect(s.events.some((e) => e.type === 'inspection-found')).toBe(true);
    expect(s.events.some((e) => e.type === 'question')).toBe(false);
    expect(s.results.at(-1)?.reason).toMatch(/Tagged/);
  });
});

describe('exceptional cover and persistent pursuit', () => {
  it('remembers a witnessed wardrobe entry through a movement curse', () => {
    const s = arena(),
      t = s.world.stations[0].local;
    t.features = [{ id: 'wardrobe', kind: 'wardrobe', label: 'Wardrobe', x: 14.5, y: 10.5 }];
    s.actors[1].nextThink = s.actors[2].nextThink = s.time;
    useFeature(s, 'wardrobe');
    s.effects = [{ card: 7, slot: 'movement', until: s.time + 25, progress: 0, charges: 0, cleared: false }];
    tick(s, 35);
    expect(s.events.some((e) => e.type === 'inspection-found')).toBe(true);
    expect(s.events.some((e) => e.type === 'question')).toBe(false);
    expect(s.results.at(-1)?.reason).toMatch(/Tagged/);
  });
  function exceptional() {
    const s = arena(),
      t = s.world.stations[0].local;
    t.cover = [{ kind: 'hedge', x: 14.5, y: 10.5, hide: { x: 14.5, y: 10.5 } }];
    t.tiles[9 * t.width + 14] = t.tiles[11 * t.width + 14] = 3;
    return s;
  }
  function rollSeed(roll: number) {
    for (let rng = 1; rng < 10000; rng++) if (1 + Math.floor(random({ rng }) * 20) === roll) return rng;
    throw new Error('No deterministic roll found');
  }
  it('allows one natural-20 break in exceptional cover, without repeated hide-key rolls', () => {
    const s = exceptional();
    s.rng = rollSeed(20);
    expect(toggleHide(s)).toBeNull();
    expect(s.events.filter((e) => e.type === 'lucky-hide')).toHaveLength(1);
    expect(perceivesActor(s, s.actors[1], s.actors[0])).toBe(false);
    const rng = s.rng;
    toggleHide(s);
    toggleHide(s);
    expect(s.rng).toBe(rng);
    expect(s.events.filter((e) => e.type === 'lucky-hide')).toHaveLength(1);
    expect(perceivesActor(s, s.actors[1], s.actors[0])).toBe(true);
  });
  it('never gives ordinary cover or close-range hiding a lucky escape', () => {
    for (const close of [false, true]) {
      const s = exceptional();
      s.rng = rollSeed(20);
      if (close) s.actors[1].x = 12.5;
      else s.world.stations[0].local.cover![0].kind = 'bush';
      const rng = s.rng;
      toggleHide(s);
      expect(s.rng).toBe(rng);
      expect(s.events.some((e) => e.type === 'lucky-hide')).toBe(false);
      expect(perceivesActor(s, s.actors[1], s.actors[0])).toBe(true);
    }
  });
  it('keeps failed rolls, witnesses and the cooldown through saves without rerolling', () => {
    const s = exceptional();
    s.rng = rollSeed(19);
    const before = serialize(s),
      copy = deserialize(before);
    toggleHide(s);
    toggleHide(copy);
    expect(copy.rng).toBe(s.rng);
    expect(copy.actors[1].pursuit).toEqual(s.actors[1].pursuit);
    const loaded = deserialize(serialize(s)),
      rng = loaded.rng;
    expect(loaded.actors[0].hideLuckUntil).toBe(s.time + 30);
    toggleHide(loaded);
    toggleHide(loaded);
    expect(loaded.rng).toBe(rng);
    expect(loaded.actors[1].pursuit?.witnessed).toBe(true);
  });
  it('freezes the last sighting behind a wall and clears stale question recommendations', () => {
    const s = arena();
    s.questionSuggestion = { id: 'zone', actor: 2, origin: 0, previous: 0 };
    tick(s, 0.1);
    expect(s.questionSuggestion).toBeNull();
    const last = { ...s.actors[1].pursuit! };
    s.world.stations[0].local.tiles[10 * s.world.stations[0].local.width + 12] = 3;
    s.actors[0].x = 20.5;
    tick(s, 0.1);
    expect(s.actors[1].pursuit).toEqual(last);
    expect(seekerView(s, 1).visibleHider).toBeNull();
  });
  it('accepts legacy saves without chase fields and rejects damaged pursuit state', () => {
    const s = arena();
    expect(() => deserialize(serialize(s))).not.toThrow();
    tick(s, 0.1);
    const bad = JSON.parse(serialize(s));
    bad.actors[1].pursuit.until = 'forever';
    expect(() => deserialize(JSON.stringify(bad))).toThrow('damaged');
  });
});
