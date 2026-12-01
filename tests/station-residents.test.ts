import { describe, it, expect } from 'vitest';
import { newGame, startRound, serialize, deserialize, interact, talkToResident } from '../src/simulation';
import { prepareSpaceTraining } from '../src/space-training';
import { ORRBI_ROLES } from '../src/orrbi-roles';
import { stationRole, stationResidentActivities } from '../src/station-residents';
import {
  updateResidents,
  residentCount,
  residentIdentity,
  residentView,
  nearbyResident,
} from '../src/residents';
import { insideBuilding, reachableTiles, walkable, lineOfSight } from '../src/local';
import { updateDeckDoors, doorContains } from '../src/deck-doors';

function game() {
  const s = newGame('station-occupations', 20, 'hider');
  prepareSpaceTraining(s, 'free', 'hider', 0);
  startRound(s);
  s.actors.forEach((a) => (a.nextThink = 1e9));
  updateResidents(s, 0.1);
  return s;
}

describe('working station residents', () => {
  it('keeps a closer workbench usable when an engineer is working nearby', () => {
    const s = game(),
      f = s.world.stations[0].local.features!.find((f) => f.id === 'space-workbench')!;
    Object.assign(s.actors[0], { x: f.x, y: f.y, inside: f.building });
    expect(nearbyResident(s)).toBeNull();
    expect(interact(s)).toBe('field');
  });
  it('gives every deck eight distinct jobs with reachable work, errand and break locations', () => {
    const s = game();
    for (const st of s.world.stations.slice(0, 4)) {
      const reached = reachableTiles(st.local, st.local.platform);
      expect(new Set(Array.from({ length: residentCount(s) }, (_, i) => stationRole(st, i).id)).size).toBe(8);
      const spawns = [];
      for (let i = 0; i < 8; i++) {
        expect(residentIdentity(st, i).job).toBe(stationRole(st, i).label);
        const routine = stationResidentActivities(st, i);
        spawns.push(JSON.stringify(routine[0].point));
        for (const { point } of routine) {
          expect(walkable(st.local, point.x, point.y)).toBe(true);
          expect(reached[Math.floor(point.y) * st.local.width + Math.floor(point.x)]).toBe(1);
        }
      }
      expect(new Set(spawns).size).toBe(8);
    }
  });

  it('walks real routes through sensed doors and keeps station shifts active after town closing time', () => {
    const s = game(),
      st = s.world.stations[0];
    Object.assign(s.actors[0], st.local.platform);
    s.time = 1200;
    const positions = new Set<string>(),
      jobs = new Set<string>();
    for (let n = 0; n < 800; n++) {
      s.time += 0.25;
      updateDeckDoors(s, 0.25, () => {});
      updateResidents(s, 0.25);
      for (const p of s.residents!) {
        expect(walkable(st.local, p.x, p.y), `${p.index}: ${p.x},${p.y}`).toBe(true);
        positions.add(`${p.index}:${p.x.toFixed(1)}:${p.y.toFixed(1)}`);
        jobs.add(p.activity);
        expect(p.indoors).toBe(false);
      }
    }
    expect(positions.size).toBeGreaterThan(100);
    expect(jobs.has('errand')).toBe(true);
    expect(jobs.has('break')).toBe(true);
    expect(deserialize(serialize(s)).residents).toEqual(JSON.parse(serialize(s)).residents);
  });

  it('names a nearby job in conversation and saves the eighth resident and speech correctly', () => {
    const s = game(),
      person = s.residents![7];
    const t = s.world.stations[0].local;
    const stance = [
      [0.8, 0],
      [-0.8, 0],
      [0, 0.8],
      [0, -0.8],
    ]
      .map(([x, y]) => ({ x: person.x + x, y: person.y + y }))
      .find(
        (p) =>
          walkable(t, p.x, p.y) &&
          lineOfSight(t, person, p) &&
          insideBuilding(t, p) === insideBuilding(t, person),
      )!;
    expect(stance).toBeDefined();
    Object.assign(s.actors[0], stance);
    s.actors[0].inside = insideBuilding(s.world.stations[0].local, s.actors[0]);
    expect(talkToResident(s, 7)).toContain('Dockworker:');
    expect(s.events.at(-1)?.speaker).toBe(10);
    const loaded = deserialize(serialize(s));
    expect(loaded.residentChat?.index).toBe(7);
    expect(loaded.residents).toHaveLength(8);
    const bad = JSON.parse(serialize(s));
    bad.residents[7].index = ORRBI_ROLES.length;
    expect(() => deserialize(JSON.stringify(bad))).toThrow();
  });

  it('adds jobs to an earlier three-resident save without replacing existing dialogue or records', () => {
    const s = game();
    s.residents = s.residents!.slice(0, 3);
    s.residents[1].memory = ['A quiet galley break.'];
    const old = structuredClone(s.residents[1]);
    const loaded = deserialize(serialize(s));
    updateResidents(loaded, 0);
    expect(loaded.residents).toHaveLength(8);
    expect(loaded.residents![1]).toEqual(old);
    const classic = newGame('classic-residents');
    updateResidents(classic, 0.1);
    expect(classic.residents).toHaveLength(3);
    expect(residentIdentity(classic.world.stations[0], 0).job).toBe('station porter');
  });

  it('makes security a local working resident without revealing hidden match information', () => {
    const s = game();
    s.actors[1].station = 9;
    s.actors[2].station = 10;
    const view = residentView(s, 3)!;
    expect(view.context.job).toBe('Security');
    s.committed = 11;
    s.hideSpot = { x: 40.5, y: 26.5 };
    s.candidates = [11];
    expect(residentView(s, 3)).toEqual(view);
    expect(JSON.stringify(view)).not.toMatch(/committed|hideSpot|candidates|correctAnswer/);
  });

  it('waits outside a sealed door and walks through only after its sensor opens it', () => {
    const s = game(),
      t = s.world.stations[0].local,
      person = s.residents![4],
      door = t.doors![0];
    s.residents!.forEach((p) => (p.until = 1e9));
    const outside = t.buildings[0].door,
      target = { x: door.x + 0.5, y: door.y + 0.5 };
    Object.assign(person, outside, { path: [target] });
    door.locked = true;
    for (let i = 0; i < 40; i++) {
      s.time += 0.05;
      updateDeckDoors(s, 0.05, () => {});
      updateResidents(s, 0.05);
    }
    expect(doorContains(door, person)).toBe(false);
    expect(door.openness).toBe(0);
    door.locked = false;
    for (let i = 0; i < 80; i++) {
      s.time += 0.05;
      updateDeckDoors(s, 0.05, () => {});
      updateResidents(s, 0.05);
    }
    expect(person.x).toBeCloseTo(target.x);
    expect(person.path).toHaveLength(0);
  });
});
