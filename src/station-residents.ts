import type { Point, Station } from './types';
import { ORRBI_ROLES } from './orrbi-roles';
import { walkable, reachableTiles, insideBuilding } from './local';

export const isStationResident = (st: Station) =>
  !!st.local.features?.some((f) => f.id === 'space-workbench');
export const stationRoleIndex = (st: Station, index: number) => (index + st.id * 3) % ORRBI_ROLES.length;
export const stationRole = (st: Station, index: number) => ORRBI_ROLES[stationRoleIndex(st, index)];

const routines = new WeakMap<Station['local'], ReturnType<typeof makeRoutines>>();
function makeRoutines(st: Station) {
  const t = st.local,
    reachable = reachableTiles(t, t.platform);
  const occupied = new Set<string>();
  const safe = (point: Point, unique = false): Point => {
    const room = insideBuilding(t, point);
    for (let radius = 0; radius < 5; radius++)
      for (let dy = -radius; dy <= radius; dy++)
        for (let dx = -radius; dx <= radius; dx++) {
          const p = { x: Math.floor(point.x + dx) + 0.5, y: Math.floor(point.y + dy) + 0.5 };
          if (
            insideBuilding(t, p) === room &&
            walkable(t, p.x, p.y) &&
            reachable[Math.floor(p.y) * t.width + Math.floor(p.x)] &&
            !(t.features ?? []).some((f) => Math.hypot(f.x - p.x, f.y - p.y) < 0.9) &&
            (!unique || !occupied.has(`${p.x}:${p.y}`))
          ) {
            if (unique) occupied.add(`${p.x}:${p.y}`);
            return p;
          }
        }
    return { ...t.platform };
  };
  const dock = { x: t.platform.x - 2, y: t.platform.y - 1 };
  const room = (index: number, x = 0.5, y = 0.5) => ({
    x: t.buildings[index].x + 1 + (t.buildings[index].w - 2) * x,
    y: t.buildings[index].y + 1 + (t.buildings[index].h - 2) * y,
  });
  const equipment = (id: string) => ({ ...t.features!.find((f) => f.id === id)! });
  const locations = [
    [dock, room(3)],
    [room(2, 0.7), equipment('space-galley')],
    [room(1, 0.8), room(4, 0.8)],
    [room(3, 0.2), { ...t.bridge }],
    [equipment('space-fabricator'), equipment('space-repair')],
    [room(2, 0.7, 0.75), { x: t.platform.x - 1, y: t.platform.y }],
    [room(0, 0.3), { ...t.scenic }],
    [equipment('space-alloy'), { x: t.platform.x - 3, y: t.platform.y }],
  ];
  return ORRBI_ROLES.map((role, i) => [
    { id: 'work', label: role.work, point: safe(locations[i][0], true), hold: 22 + i * 2, line: role.line },
    { id: 'errand', label: role.errand, point: safe(locations[i][1]), hold: 15 + i, line: role.line },
    {
      id: 'break',
      label: 'Taking a concourse break',
      point: safe({ x: t.bridge.x + (i % 3) - 1, y: t.bridge.y + Math.floor(i / 3) }),
      hold: 18,
      line: 'A short break, then back to my station. The concourse is a good place to check your next connection.',
    },
    {
      id: 'lunch',
      label: 'Visiting the Crew galley',
      point: safe(room(2, 0.3 + (i % 3) * 0.15, 0.6)),
      hold: 24,
      line: 'I am having a galley break. Everyone uses the same dispenser, so let it recharge between servings.',
    },
  ]);
}
export function stationResidentActivities(st: Station, index: number) {
  let list = routines.get(st.local);
  if (!list) {
    list = makeRoutines(st);
    routines.set(st.local, list);
  }
  return list[stationRoleIndex(st, index)];
}
