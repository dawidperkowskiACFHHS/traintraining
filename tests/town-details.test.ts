import { describe, expect, it } from 'vitest';
import { generateWorld } from '../src/world';
import { makeTown, reachableTiles, walkable, lineOfSight } from '../src/local';
import { newGame, serialize, deserialize } from '../src/simulation';
import { townFeatures, useFeature } from '../src/fieldcraft';
import { fieldObjectState } from '../src/field-art';
import { actorPose, poseFrame } from '../src/animation';
import { roomBuilding } from '../src/room-space';

describe('purposeful towns and readable actions', () => {
  it('keeps every room connected and every doorway clear across district seeds', () => {
    for (const seed of ['arcade-walk', 'coffee-lane', 'homeward', 'town-details'])
      for (const st of generateWorld(seed, 20).stations) {
        const t = st.local,
          reachable = reachableTiles(t, t.platform);
        for (const stored of t.buildings) {
          const b = roomBuilding(stored);
          const label = `${seed}/${st.name}/${st.kind}/${b.kind}`;
          expect(
            walkable(t, b.door.x, b.door.y),
            `${label} door ${JSON.stringify(b.door)} tile=${t.tiles[Math.floor(b.door.y) * t.width + Math.floor(b.door.x)]}`,
          ).toBe(true);
          expect(
            reachable[Math.floor(b.door.y) * t.width + Math.floor(b.door.x)],
            `${label} door connection`,
          ).toBe(1);
          for (let y = b.y + 1; y < b.y + b.h - 1; y++)
            for (let x = b.x + 1; x < b.x + b.w - 1; x++)
              if (walkable(t, x + 0.5, y + 0.5))
                expect(reachable[y * t.width + x], `${label} isolated room tile ${x},${y}`).toBe(1);
        }
      }
  });
  it('makes partitions and shelf aisles block actual sightlines', () => {
    const t = makeTown('room-decisions', 'rail', 0, 0);
    for (const stored of t.buildings) {
      const b = roomBuilding(stored);
      for (const f of b.furnishings ?? []) {
        if (!['wall', 'shelf'].includes(f.kind)) continue;
        const p = { x: b.x + f.x + 0.5, y: b.y + f.y + 0.5 };
        expect(walkable(t, p.x, p.y)).toBe(false);
        expect(lineOfSight(t, { x: p.x - 0.9, y: p.y }, { x: p.x + 0.9, y: p.y })).toBe(false);
      }
    }
  });
  it('shows the real blind, switch, and passage states after interaction and save reload', () => {
    const s = newGame('visible-objects', 20, 'hider');
    s.phase = 'headstart';
    for (const kind of ['blinds', 'lights', 'window', 'gate'] as const) {
      const st = s.world.stations.find((st) => townFeatures(st.local).some((f) => f.kind === kind))!;
      const t = st.local;
      const f = townFeatures(t).find((f) => f.kind === kind);
      expect(f, kind).toBeDefined();
      Object.assign(s.actors[0], { station: st.id, x: f!.x, y: f!.y, inside: f!.building ?? null, path: [] });
      expect(useFeature(s, f!.id), kind).toBeNull();
      expect(fieldObjectState(t, f!)).toBe(kind === 'blinds' ? 'closed' : kind === 'lights' ? 'off' : 'open');
    }
    const loaded = deserialize(serialize(s));
    for (const st of s.world.stations) {
      const copy = loaded.world.stations[st.id].local;
      for (const f of st.local.features ?? [])
        expect(fieldObjectState(copy, copy.features!.find((other) => other.id === f.id)!)).toBe(
          fieldObjectState(st.local, f),
        );
    }
  });
  it('selects action poses from actual inspection, hiding, and window events without moving actors', () => {
    const s = newGame('action-signals', 20, 'hider'),
      a = s.actors[0];
    s.phase = 'search';
    s.time = 20;
    a.inspection = { feature: 'wardrobe', progress: 0.5 };
    expect(actorPose(s, a, false)).toBe('inspect');
    a.inspection = undefined;
    s.events.push({ actor: 0, type: 'escape-route', time: s.time, text: 'Opened escape window.' });
    expect(actorPose(s, a, true)).toBe('squeeze');
    s.events.push({ actor: 0, type: 'hide-enter', time: s.time, text: 'Hiding in wardrobe.' });
    a.hiding = true;
    a.hidingPlace = 'wardrobe';
    expect(actorPose(s, a, false)).toBe('rummage');
    s.time += 1;
    expect(actorPose(s, a, false)).toBe('hide');
    for (const pose of ['peek', 'inspect', 'rummage', 'squeeze', 'wait'] as const) {
      expect(poseFrame(pose, 30, true)).toBe(0);
      expect(poseFrame(pose, 30.25, true)).toBe(0);
    }
  });
});
