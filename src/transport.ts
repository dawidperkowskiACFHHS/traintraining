import type { Edge, Station, World } from './types';
export const TRANSPORT = {
  local: {
    name: 'Local train',
    code: 'L',
    every: 12,
    base: 8,
    perKm: 0.66,
    description: 'All local stops · frequent departures',
  },
  express: {
    name: 'Bullet train',
    code: 'H',
    every: 32,
    base: 5,
    perKm: 0.22,
    description: 'Major stations only · fastest ride',
  },
  bus: {
    name: 'Bus',
    code: 'B',
    every: 18,
    base: 9,
    perKm: 0.88,
    description: 'Neighbourhood links · traffic possible',
  },
  ferry: {
    name: 'Ferry',
    code: 'F',
    every: 24,
    base: 12,
    perKm: 0.65,
    description: 'Coastal stops · less frequent',
  },
  walk: {
    name: 'Footpath',
    code: 'W',
    every: 1,
    base: 18,
    perKm: 1.2,
    description: 'Leave at any time · no vehicle',
  },
} satisfies Record<
  Edge['kind'],
  { name: string; code: string; every: number; base: number; perKm: number; description: string }
>;
export function stationType(station: Station) {
  if (station.kind === 'city') return 'City terminal';
  if (station.kind === 'rail') return 'Railway junction';
  if (station.kind === 'market') return 'Town station';
  if (station.kind === 'coast') return 'Seaside station';
  if (station.kind === 'lake') return 'Lakeside station';
  return 'Rural halt';
}
export function stationServices(world: World, id: number) {
  return [...new Set(world.edges.filter((e) => e.a === id || e.b === id).map((e) => e.kind))];
}
