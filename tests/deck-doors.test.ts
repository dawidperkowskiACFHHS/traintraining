import { describe, expect, it } from 'vitest';
import { orbitalDeck } from '../src/orbital-deck';
import { pathfind, walkable, lineOfSight, reachableTiles } from '../src/local';
import { updateDeckDoors } from '../src/deck-doors';
import { newGame, startRound, tick, walkTo, serialize, deserialize } from '../src/simulation';
import { prepareSpaceTraining } from '../src/space-training';

function game(station = 0) {
  const s = newGame('pressure-door-test', 20, 'hider');
  prepareSpaceTraining(s, 'free', 'hider', 0);
  startRound(s);
  s.actors.forEach((a) => {
    a.nextThink = 1e9;
    a.station = station;
  });
  return s;
}

describe('pressure doors and station routes', () => {
  it('opens for a human seeker exploring during the head start', () => {
    const s = newGame('seeker-headstart-doors', 20, 'seeker');
    prepareSpaceTraining(s, 'free', 'seeker', 0);
    startRound(s);
    s.actors.forEach((a) => (a.nextThink = 1e9));
    s.actors[1].station = 9;
    const room = s.world.stations[0].local.buildings[0];
    Object.assign(s.actors[0], room.door);
    expect(s.phase).toBe('headstart');
    expect(walkTo(s, 0, room.interior)).toBe(true);
    for (let i = 0; i < 60; i++) tick(s, 0.05);
    expect(s.actors[0].x).toBeCloseTo(room.interior.x);
  });
  it('plans through an operable closed threshold while collision and sight remain sealed', () => {
    const t = orbitalDeck();
    expect(pathfind(t, { x: 25.5, y: 9.5 }, { x: 22.5, y: 9.5 }).length).toBeGreaterThan(0);
    expect(walkable(t, 24.5, 9.5)).toBe(false);
    expect(lineOfSight(t, { x: 25.5, y: 9.5 }, { x: 22.5, y: 9.5 })).toBe(false);
    t.doors![0].locked = true;
    expect(pathfind(t, t.platform, t.buildings[0].interior)).toEqual([]);
  });
  it('lets the player walk through after opening, holds for occupants, then seals', () => {
    const s = game();
    const t = s.world.stations[0].local;
    const a = s.actors[0];
    Object.assign(a, t.buildings[0].door, { inside: null });
    expect(walkTo(s, 0, t.buildings[0].interior)).toBe(true);
    for (let i = 0; i < 80; i++) tick(s, 0.05);
    expect(a.x).toBeCloseTo(t.buildings[0].interior.x);
    const d = t.doors![0];
    Object.assign(a, { x: d.x + 0.5, y: d.y + 0.5 });
    d.locked = true;
    updateDeckDoors(s, 3, () => {});
    expect(d.openness).toBeGreaterThanOrEqual(0.92);
    Object.assign(a, t.platform);
    updateDeckDoors(s, 3, () => {});
    expect(d.openness).toBe(0);
    expect(deserialize(serialize(s)).world.stations[0].local.doors![0].locked).toBe(true);
  });
  it('keeps all activities reachable in each different station graph', () => {
    const signatures = new Set<string>();
    for (let variant = 0; variant < 4; variant++) {
      const t = orbitalDeck(variant);
      const reached = reachableTiles(t, t.platform);
      signatures.add(JSON.stringify([t.platform, t.tiles]));
      for (const p of [...t.spots, ...t.features!, ...t.buildings.map((b) => b.interior)])
        expect(reached[Math.floor(p.y) * t.width + Math.floor(p.x)], `${variant}: ${JSON.stringify(p)}`).toBe(
          1,
        );
      expect(t.doors!.some((d) => d.axis === 'x')).toBe(true);
      expect(t.doors!.some((d) => d.axis === 'y')).toBe(true);
    }
    expect(signatures.size).toBe(4);
  });
  it('rejects malformed door state and preserves a saved partial opening', () => {
    const s = game();
    s.world.stations[0].local.doors![0].openness = 0.45;
    expect(deserialize(serialize(s)).world.stations[0].local.doors![0].openness).toBe(0.45);
    s.world.stations[0].local.doors![0].openness = 3;
    expect(() => deserialize(serialize(s))).toThrow();
  });
  it('never opens a restricted sealed door for someone standing just outside the safety margin', () => {
    for (const status of ['locked', 'powered', 'blockedUntil'] as const) {
      const s = game();
      const t = s.world.stations[0].local;
      const door = t.doors![0];
      if (status === 'locked') door.locked = true;
      if (status === 'powered') door.powered = false;
      if (status === 'blockedUntil') door.blockedUntil = s.time + 100;
      Object.assign(s.actors[0], { x: 25.2, y: door.y + 0.5 });
      updateDeckDoors(s, 0.5, () => {});
      expect(door.openness, status).toBe(0);
      expect(walkable(t, door.x + 0.5, door.y + 0.5)).toBe(false);
    }
  });
});
