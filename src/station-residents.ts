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
  const safe = (point: Point): Point => {
    const room = insideBuilding(t, point);
    for (let radius = 0; radius < 5; radius++)
      for (let dy = -radius; dy <= radius; dy++)
        for (let dx = -radius; dx <= radius; dx++) {
          const p = { x: Math.floor(point.x + dx) + 0.5, y: Math.floor(point.y + dy) + 0.5 };
          if (
            insideBuilding(t, p) === room &&
            walkable(t, p.x, p.y) &&
            reachable[Math.floor(p.y) * t.width + Math.floor(p.x)]
          )
            return p;
        }
    return { ...t.platform };
  };
  const dock = { x: t.platform.x - 2, y: t.platform.y - 1 };
  const locations = [
    [dock, { x: 38.5, y: 8.5 }],
    [
      { x: 19.5, y: 24.5 },
      { x: 17.5, y: 25.5 },
    ],
    [
      { x: 21.5, y: 18.5 },
      { x: 40.5, y: 21.5 },
    ],
    [
      { x: 32.5, y: 7.5 },
      { x: 28.5, y: 25.5 },
    ],
    [
      { x: 34.5, y: 21.5 },
      { x: 39.5, y: 25.5 },
    ],
    [
      { x: 21.5, y: 26.5 },
      { x: t.platform.x - 1, y: 29.5 },
    ],
    [
      { x: 16.5, y: 9.5 },
      { x: 28.5, y: 26.5 },
    ],
    [
      { x: 14.5, y: 18.5 },
      { x: t.platform.x - 3, y: 29.5 },
    ],
  ];
  return ORRBI_ROLES.map((role, i) => [
    { id: 'work', label: role.work, point: safe(locations[i][0]), hold: 22 + i * 2, line: role.line },
    { id: 'errand', label: role.errand, point: safe(locations[i][1]), hold: 15 + i, line: role.line },
    {
      id: 'break',
      label: 'Taking a concourse break',
      point: safe({ x: 26.5 + (i % 3), y: 9.5 + Math.floor(i / 3) * 3 }),
      hold: 18,
      line: 'A short break, then back to my station. The concourse is a good place to check your next connection.',
    },
    {
      id: 'lunch',
      label: 'Visiting the Crew galley',
      point: safe({ x: 17.5 + (i % 3), y: 24.5 + Math.floor(i / 3) }),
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
