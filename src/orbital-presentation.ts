import type { Point, Town, TownFeature } from './types';

/** Shared room identities for the world, location plaque and deck map. */
export const DECK_ROOMS = [
  { name: 'Archive garden', short: 'ARCHIVE', floor: '#303c36', light: '#bbd783', accent: '#a4cb81' },
  { name: 'Cargo bay', short: 'CARGO', floor: '#363b43', light: '#e8b77b', accent: '#d4af72' },
  { name: 'Crew quarters', short: 'CREW', floor: '#3d3b40', light: '#f4c28d', accent: '#d6ad92' },
  { name: 'Operations', short: 'OPS', floor: '#243c48', light: '#68d9e0', accent: '#68d9e0' },
  { name: 'Workshop', short: 'WORKSHOP', floor: '#3e3b39', light: '#ffd17c', accent: '#edba65' },
] as const;

export function deckRoomIndex(town: Town, p: Point) {
  return town.buildings.findIndex((b) => p.x > b.x && p.x < b.x + b.w && p.y > b.y && p.y < b.y + b.h);
}

export function deckRoomName(town: Town, p: Point) {
  return (
    DECK_ROOMS[deckRoomIndex(town, p)]?.name ?? (p.y > town.platform.y - 2 ? 'Shuttle dock' : 'Concourse')
  );
}

/** Feature coordinates are approach points. Highlight the furnishing, not the player's feet. */
export function deckFeatureBounds(town: Town, feature: TownFeature) {
  if (feature.kind === 'lights') {
    const room = town.buildings[feature.building!];
    const wallX =
      town.doors?.find((d) => d.id === `compartment-${feature.building}`)?.x ??
      (room.door.x > room.interior.x ? room.x + room.w : room.x);
    return { x: wallX + 0.2, y: Math.floor(feature.y) + 0.1, w: 0.6, h: 0.75 };
  }
  const kind = (
    {
      'space-workbench': 'station-workbench',
      'space-alloy': 'station-alloy-bin',
      'space-wire': 'station-wire-bin',
      'space-locker': 'station-locker',
      'space-berth': 'station-bed',
      'space-counter': 'station-chart',
      'space-fabricator': 'station-fabricator',
      'space-repair': 'station-repair',
      'space-galley': 'station-galley',
      'space-training-library': 'station-computer',
      'space-training-iccm': 'station-computer',
      'space-training-suite': 'station-computer',
    } as Record<string, string>
  )[feature.id];
  const prop = town.props
    .filter((p) => p.kind === kind)
    .sort(
      (a, b) =>
        Math.hypot(a.x + (a.w ?? 1) / 2 - feature.x, a.y + (a.h ?? 1) / 2 - feature.y) -
        Math.hypot(b.x + (b.w ?? 1) / 2 - feature.x, b.y + (b.h ?? 1) / 2 - feature.y),
    )[0];
  if (prop) return { x: prop.x, y: prop.y, w: prop.w ?? 1, h: prop.h ?? 1 };
  if (feature.passage)
    return { x: Math.floor(feature.passage.x), y: Math.floor(feature.passage.y), w: 1, h: 1 };
  return { x: feature.x - 0.35, y: feature.y - 0.35, w: 0.7, h: 0.7 };
}

export interface OrrbiMotion extends Point {
  time: number;
  place: string;
  distance: number;
  moving: boolean;
}

/** Animation follows displacement, so sprinting, analog input and blocked feet agree. */
export function sampleOrrbiMotion(
  previous: OrrbiMotion | undefined,
  point: Point,
  time: number,
  place: string,
): OrrbiMotion {
  if (!previous || previous.place !== place || time < previous.time)
    return { ...point, time, place, distance: 0, moving: false };
  if (time === previous.time) return previous;
  const moved = Math.hypot(point.x - previous.x, point.y - previous.y);
  if (moved > 2) return { ...point, time, place, distance: 0, moving: false };
  return { ...point, time, place, distance: previous.distance + moved, moving: moved > 0.00001 };
}

export function orrbiStrideFrame(motion: OrrbiMotion, reducedMotion = false) {
  return motion.moving && !reducedMotion ? [0, 1, 0, 2][Math.floor(motion.distance / 0.16) % 4] : 0;
}
