import type { State } from './types';
import { hearsNoise, perceivesActor, townFeatures } from './fieldcraft';
import { coverAt, pathfind } from './local';
import { inTransit } from './transit';
import { stealthState } from './stealth';

export type DangerLevel = 'quiet' | 'district' | 'audible' | 'checking' | 'tracked' | 'spotted';
/** Warnings use sightings, audible sounds and the announced local-search arrival only. */
export function hidingPressure(s: State): { level: DangerLevel; title: string; advice: string } {
  const a = s.actors[0];
  const stealth = stealthState(s);
  if (stealth === 'spotted')
    return {
      level: 'spotted',
      title: 'You have been spotted',
      advice: 'Break the sightline before hiding again.',
    };
  if (stealth === 'tracked')
    return {
      level: 'tracked',
      title: 'They saw you enter cover',
      advice: 'Leave this spot once you can break sight.',
    };
  const sounds = (s.fieldcraft?.noises ?? []).filter(
    (n) => n.source !== 0 && !n.decoy && n.until > s.time && hearsNoise(s, a, n),
  );
  const inspecting = s.actors.some(
    (other) =>
      other.id !== 0 &&
      other.station === a.station &&
      !inTransit(other, s.time) &&
      other.inspection &&
      Math.hypot(other.x - a.x, other.y - a.y) < 4 &&
      (perceivesActor(s, a, other) ||
        sounds.some((n) => n.source === other.id && n.kind === 'Cover inspection')),
  );
  if (inspecting)
    return {
      level: 'checking',
      title: 'Someone is checking nearby cover',
      advice: 'Compare your exit with the risk of moving.',
    };
  if (sounds.length)
    return {
      level: 'audible',
      title: 'Audible movement nearby',
      advice: 'Sound is a lead; it does not mean they see you.',
    };
  if (s.locked)
    return {
      level: 'district',
      title: 'Seekers reached this town',
      advice: 'Their exact positions are unknown. Keep an exit in mind.',
    };
  return {
    level: 'quiet',
    title: 'No nearby activity detected',
    advice: 'Stay concealed, review your cards, or plan another spot.',
  };
}

/** Reachability describes the player's town, never the seekers' secret routes. */
export function hidingOptions(s: State) {
  const a = s.actors[0],
    town = s.world.stations[a.station].local;
  const features = townFeatures(town);
  const cover = [
    ...(town.cover ?? []).map((c) => ({ ...c.hide, label: `${c.kind} cover` })),
    ...town.spots.map((p) => ({ ...p, label: 'Hiding corner' })),
  ]
    .filter((p) => Math.hypot(p.x - a.x, p.y - a.y) > 2 && coverAt(town, p))
    .sort((l, r) => Math.hypot(l.x - a.x, l.y - a.y) - Math.hypot(r.x - a.x, r.y - a.y));
  const routes: { x: number; y: number; label: string; seconds: number }[] = [];
  for (const point of cover.slice(0, 24)) {
    if (routes.some((r) => Math.hypot(r.x - point.x, r.y - point.y) < 3)) continue;
    const path = pathfind(town, a, point);
    if (path.length) {
      const dx = point.x - a.x,
        dy = point.y - a.y;
      const direction = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'East' : 'West') : dy > 0 ? 'South' : 'North';
      routes.push({
        ...point,
        label: `${direction} · ${point.label}`,
        seconds: Math.ceil(path.length / s.rules.walkSpeed),
      });
    }
    if (routes.length === 2) break;
  }
  const exits = features.filter(
    (f) =>
      ['window', 'backdoor', 'gate'].includes(f.kind) &&
      (a.inside === null ? Math.hypot(f.x - a.x, f.y - a.y) < 10 : f.building === a.inside),
  );
  return { routes, exits };
}
