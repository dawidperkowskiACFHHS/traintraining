import type { State, Challenge } from './types';
import { distance } from './random';
import { pathfind, insideBuilding } from './local';
import { townFeatures, isHidingPlace } from './fieldcraft';
import { route } from './world';

export const CHALLENGES = {
  'shopping-escape': {
    title: 'Escape the shopping district',
    role: 'hider',
    seconds: 120,
    description:
      'Open a back door or escape window, then reach the railway platform before the seekers tag you.',
  },
  'three-questions': {
    title: 'Three questions, one hider',
    role: 'seeker',
    seconds: 150,
    description:
      'Three possible districts. Find and tag the hider using a shared budget of three truthful questions.',
  },
  'no-cards': {
    title: 'Travel light',
    role: 'hider',
    seconds: 90,
    description: 'Survive ninety seconds with no cards. Use rooms, sound masking, crowds and distractions.',
  },
} as const;
export type ChallengeId = keyof typeof CHALLENGES;
export function challengeSpec(id: ChallengeId, orbital = false) {
  const spec = CHALLENGES[id];
  if (!orbital) return spec;
  return {
    ...spec,
    title:
      id === 'shopping-escape'
        ? 'Escape the station'
        : id === 'three-questions'
          ? 'Three calls, one ORRBI'
          : spec.title,
    description:
      id === 'shopping-escape'
        ? 'Collect alloy and wire, assemble a bypass kit, open the Cargo / Crew maintenance hatch, then reach the shuttle dock before you are tagged.'
        : id === 'three-questions'
          ? 'Three possible stations. Find and tag the hiding ORRBI with a shared budget of three truthful questions.'
          : 'Survive ninety seconds without starting cards. Use compartments, cover and distractions.',
  };
}
export function applyChallenge(s: State, id: ChallengeId) {
  const spec = challengeSpec(id, !!s.training);
  const nearbyDistricts = s.world.stations
    .filter((st) => st.id !== s.start)
    .map((st) => ({ st, arrival: route(s.world, s.start, st.id, s.time).at(-1)?.arrive ?? Infinity }))
    .sort((a, b) => a.arrival - b.arrival)
    .slice(0, 3)
    .map(({ st }) => st);
  const st =
    id === 'three-questions'
      ? nearbyDistricts[0]
      : (s.world.stations.find(
          (st) =>
            ['city', 'market'].includes(st.kind) &&
            townFeatures(st.local).some((f) => f.kind === 'window' || f.kind === 'backdoor'),
        ) ?? s.world.stations[0]);
  const t = st.local;
  const places = townFeatures(t).filter((p) => isHidingPlace(p.kind));
  const place = places.find((p) => p.kind === 'changing') ?? places[0];
  const safeStart =
    id === 'shopping-escape'
      ? t.buildings[place?.building ?? 0]?.interior
      : id === 'no-cards'
        ? t.buildings.find((b) => b.kind === 'home' && b.y > 15)?.interior
        : undefined;
  s.mode = spec.role === 'seeker' ? 'seeker' : 'hider';
  s.hider = spec.role === 'seeker' ? 1 : 0;
  s.order = s.hider === 0 ? [0, 1, 2] : [1, 2, 0];
  s.phase = 'search';
  s.searchAt = s.phaseAt = s.time;
  s.localAt = id === 'three-questions' ? null : s.time;
  s.rules.searchCap = spec.seconds;
  s.rules.questionCooldown = 10;
  s.committed = st.id;
  s.locked = id !== 'three-questions';
  s.relocating = false;
  s.autoHuman = false;
  s.teamCommand = id === 'three-questions' ? 'Suggest a plan' : 'Search this area';
  s.teamTarget = id === 'three-questions' ? s.start : st.id;
  const seekerTown = id === 'three-questions' ? s.world.stations[s.start].local : t;
  for (const a of s.actors) {
    const point = a.id === s.hider ? (safeStart ?? place ?? t.buildings[0].interior) : seekerTown.platform;
    Object.assign(a, {
      x: point.x,
      y: point.y,
      station: a.id !== s.hider && id === 'three-questions' ? s.start : st.id,
      previous: st.id,
      path: [],
      journey: [],
      destination: null,
      target: null,
      goal: a.id === s.hider ? 'hidden' : 'investigating',
      nextThink: s.time + 2,
      inside: null,
      hiding: false,
    });
  }
  const mate = s.actors.find((a) => a.id !== s.hider && a.id !== s.actors.find((a) => a.id !== s.hider)!.id)!;
  const step = pathfind(seekerTown, mate, { x: seekerTown.platform.x + 1, y: seekerTown.platform.y }).at(-1);
  if (step) Object.assign(mate, step);
  s.actors.forEach((a) => (a.inside = insideBuilding(s.world.stations[a.station].local, a)));
  s.candidates =
    id === 'three-questions' ? nearbyDistricts.map((st) => st.id) : s.world.stations.map((st) => st.id);
  s.challenge = { id, status: 'active', questions: 0, usedExit: false, district: st.id, started: s.time };
  if (id === 'no-cards') {
    s.deck.push(...s.hand);
    s.hand = [];
  }
  s.events.push({
    time: s.time,
    type: 'challenge',
    text: spec.title + ': ' + spec.description,
    visibleToHuman: true,
  });
}
export function challengeCompletion(s: State) {
  if (s.challenge?.status !== 'active') return null;
  if (
    s.challenge.id === 'shopping-escape' &&
    s.challenge.usedExit &&
    distance(s.actors[0], s.world.stations[s.challenge.district].local.platform) < 1.6
  )
    return 'Challenge complete: escaped through a side route and reached the platform.';
  return null;
}
export function settleChallenge(s: State, reason: string, forfeit: boolean) {
  const c = s.challenge;
  if (!c || c.status !== 'active') return;
  const won =
    !forfeit &&
    (c.id === 'shopping-escape'
      ? reason.startsWith('Challenge complete')
      : c.id === 'no-cards'
        ? reason === 'Search time limit reached'
        : reason.startsWith('Tagged') && c.questions <= 3);
  c.status = won ? 'won' : 'lost';
}
export function challengeTitle(challenge?: Challenge) {
  return challenge ? CHALLENGES[challenge.id].title : '';
}
