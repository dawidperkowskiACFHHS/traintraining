import type { State, Point, TownFeature } from './types';
import { nearbyFeatures, stationSupplySearched, townFeatures } from './fieldcraft';
import { residentAt, residentCount, residentIdentity } from './residents';
import { insideBuilding, lineOfSight } from './local';
import { inTransit } from './transit';
import { trainingTerminal } from './orbital-deck';
import { deckFeatureBounds } from './orbital-presentation';

export type StationTarget = Point & { key: string; label: string } & (
    | { kind: 'feature'; feature: TownFeature }
    | { kind: 'resident'; index: number; job: string }
    | { kind: 'terminal' }
  );
const focus = new WeakMap<State, { station: number; key: string }>();

function targets(s: State, far = false): StationTarget[] {
  if (!s.training || inTransit(s.actors[0], s.time)) return [];
  const a = s.actors[0],
    t = s.world.stations[a.station].local;
  const features = far
    ? townFeatures(t).filter((f) => f.kind !== 'salvage' || !stationSupplySearched(s, f))
    : nearbyFeatures(s);
  const result: StationTarget[] = features
    .filter(
      (f) =>
        f.kind !== 'crowd' &&
        (!far ||
          (Math.hypot(a.x - f.x, a.y - f.y) < 8 &&
            lineOfSight(t, a, f) &&
            insideBuilding(t, f) === a.inside)),
    )
    .map((feature) => ({
      key: 'object:' + feature.id,
      kind: 'feature',
      feature,
      label: feature.label,
      x: feature.x,
      y: feature.y,
    }));
  for (let index = 0; index < residentCount(s); index++) {
    const p = residentAt(s, index);
    if (p.visible && Math.hypot(a.x - p.x, a.y - p.y) < (far ? 8 : 2) && lineOfSight(t, a, p)) {
      const identity = residentIdentity(s.world.stations[a.station], index);
      result.push({
        key: 'resident:' + index,
        kind: 'resident',
        index,
        label: identity.name,
        job: identity.job,
        x: p.x,
        y: p.y,
      });
    }
  }
  const terminal = trainingTerminal(t);
  if (
    a.inside === null &&
    Math.hypot(a.x - terminal.x, a.y - terminal.y) < (far ? 8 : 2.7) &&
    lineOfSight(t, a, terminal)
  )
    result.push({
      key: 'terminal',
      kind: 'terminal',
      label:
        s.training.fieldPractice?.lesson && !s.training.fieldPractice.verified
          ? 'ORRBI guide · orientation'
          : 'Training terminal',
      ...terminal,
    });
  return result.sort((l, r) => Math.hypot(a.x - l.x, a.y - l.y) - Math.hypot(a.x - r.x, a.y - r.y));
}
export const stationTargets = (s: State) => targets(s);
export function focusedStationTarget(s: State) {
  const list = stationTargets(s),
    selected = focus.get(s);
  return list.find((t) => selected?.station === s.actors[0].station && t.key === selected.key) ?? list[0];
}
export function selectStationTarget(s: State, key: string) {
  focus.set(s, { station: s.actors[0].station, key });
}
export function cycleStationTarget(s: State, direction = 1) {
  const list = stationTargets(s),
    current = focusedStationTarget(s);
  if (!list.length) return;
  const index = list.findIndex((t) => t.key === current?.key);
  const next = list[(index + direction + list.length) % list.length];
  selectStationTarget(s, next.key);
  return next;
}
export function stationTargetBounds(s: State, target: StationTarget) {
  return target.kind === 'feature'
    ? deckFeatureBounds(s.world.stations[s.actors[0].station].local, target.feature)
    : target.kind === 'terminal'
      ? { x: target.x - 0.5, y: target.y - 1.5, w: 1, h: 1 }
      : { x: target.x - 0.5, y: target.y - 1.2, w: 1, h: 1.2 };
}
/** Clicking an object uses its visible footprint, not the floor beneath its sprite. */
export function stationTargetAtPoint(s: State, point: Point, far = false) {
  return targets(s, far)
    .filter((target) => {
      const b = stationTargetBounds(s, target);
      return (
        point.x >= b.x - 0.12 &&
        point.x <= b.x + b.w + 0.12 &&
        point.y >= b.y - 0.12 &&
        point.y <= b.y + b.h + 0.12
      );
    })
    .sort((l, r) => Math.hypot(point.x - l.x, point.y - l.y) - Math.hypot(point.x - r.x, point.y - r.y))[0];
}
