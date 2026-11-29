import { it, expect } from 'vitest';
import { newGame, serialize, deserialize } from '../src/simulation';
import { townMinimapView, townMinimapVisible } from '../src/town-minimap';
import { readPreferences, PREFERENCES_KEY } from '../src/storage';

it('shows public street geometry and the player path without tracking other actors', () => {
  const s = newGame('town-minimap', 20, 'seeker');
  s.phase = 'search';
  s.actors[0].path = [
    { x: 20, y: 20 },
    { x: 20, y: 80 },
  ];
  const before = townMinimapView(s);
  expect(before.bounds.h).toBe(44);
  expect(before.path).toEqual([{ x: 20, y: 20 }, null]);
  s.actors[1].station = 8;
  s.actors[2].x = 40;
  s.actors[2].hiding = true;
  expect(townMinimapView(s)).toEqual(before);
  expect(Object.keys(before)).not.toContain('actors');
});
it('switches to the occupied floor and locates the exit for expanded and legacy rooms', () => {
  const s = newGame('town-minimap-rooms', 20, 'seeker');
  const station = s.world.stations.find((st) => st.local.buildings.some((b) => b.room))!;
  const inside = station.local.buildings.findIndex((b) => b.room);
  const b = station.local.buildings[inside],
    room = b.room!;
  Object.assign(s.actors[0], { station: station.id, inside, x: b.interior.x, y: b.interior.y });
  const view = townMinimapView(s);
  expect(view.caption).toBe('Indoors');
  expect(view.bounds).toEqual({ x: room.x - 1, y: room.y - 1, w: room.w + 2, h: room.h + 2 });
  expect(view.platform.y).toBe(room.y + room.h - 0.5);
  delete b.room;
  expect(townMinimapView(s).bounds).toEqual({ x: b.x - 1, y: b.y - 1, w: b.w + 2, h: b.h + 2 });
  expect(townMinimapView(s).platform).toEqual(b.door);
});
it('hides during panels and transit and honours old saves and the persisted preference', () => {
  const s = newGame('town-minimap-preferences', 20, 'seeker');
  s.phase = 'search';
  s.time = 130;
  delete s.settings.townMinimap;
  expect(townMinimapVisible(s, true)).toBe(true);
  expect(townMinimapVisible(s, false)).toBe(false);
  s.settings.townMinimap = false;
  expect(townMinimapVisible(deserialize(serialize(s)), true)).toBe(false);
  const values = new Map([[PREFERENCES_KEY, JSON.stringify({townMinimap:false})]]);
  const store: Storage = {
    get length(){return values.size;},
    getItem:key=>values.get(key)??null,
    setItem:(key,value)=>{values.set(key,value);},
    removeItem:key=>{values.delete(key);},
    clear:()=>values.clear(),
    key:index=>[...values.keys()][index]??null,
  };
  expect(readPreferences(store, s.settings).townMinimap).toBe(false);
  s.settings.townMinimap = true;
  s.actors[0].journey = [{ from: 0, to: 1, line: 0, kind: 'local', depart: 100, arrive: 200 }];
  expect(townMinimapVisible(s, true)).toBe(false);
  s.actors[0].journey = [];
  s.phase = 'results';
  expect(townMinimapVisible(s, true)).toBe(false);
});
