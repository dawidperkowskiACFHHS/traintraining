import type { State, Point, Question, Edge } from './types';
import { QUESTIONS, informationGain, questionKey, resolveEvidence, valueAt } from './questions';
import { distance } from './random';
import { pathfind, lineOfSight, walkable } from './local';
import { nextService } from './service-conditions';
import { plannedRoute } from './route-planner';
import { inTransit } from './transit';
import { teamChasing, townFeatures } from './fieldcraft';
import { fieldInvestigation } from './investigation-rules';

export const RADIO_CAPACITY = 2;
export { fieldInvestigation } from './investigation-rules';
export function investigationRestriction(s: State) {
  const effect = s.effects.find((e) => e.slot === 'investigation' && [0, 1, 2, 6].includes(e.card));
  return effect ? { effect, remaining: Math.max(0, Math.ceil(effect.until - s.time)) } : null;
}
export function teamCommandLabel(s: State, command: string) {
  if (!s.training) return command;
  return (
    (
      {
        'Check the courtyard': 'Check the concourse',
        'Watch the back exit': 'Watch the dock',
        'Search the rooms': 'Search the compartments',
      } as Record<string, string>
    )[command] ?? command
  );
}
export function resetInvestigation(s: State) {
  if (s.rules.fieldInvestigation) s.investigation = { radio: RADIO_CAPACITY, visited: [], hintStage: 0 };
}
export interface InvestigationSite extends Point {
  id: string;
  label: string;
  station: number;
  question: string;
  seconds: number;
  closes?: number;
  available: boolean;
  useful: boolean;
}
// Clue selection uses only the public candidate set. No target-dependent hints in the planner.
export function investigationSites(
  s: State,
  station = s.actors[0].station,
  at = s.time,
): InvestigationSite[] {
  if (!fieldInvestigation(s)) return [];
  const st = s.world.stations[station],
    t = st.local;
  const specs = [
    {
      id: 'board',
      label: s.training ? 'Dock manifest' : 'Station board',
      point: t.platform,
      seconds: 6,
      questions: ['line', 'photo-station', 'name'],
    },
    {
      id: 'witness',
      label: s.training ? 'Shuttle liaison' : 'Traveling witness',
      point: t.bench,
      seconds: 8,
      questions: ['kind', 'landmark', 'zone'],
    },
    {
      id: 'viewpoint',
      label: s.training ? 'Observation array' : 'Landmark viewpoint',
      point: t.scenic,
      seconds: 10,
      questions: ['terminals', 'landmarks', 'corners', 'measure-hill', 'measure-lake'],
    },
  ];
  const edges = s.world.edges.filter((e) => e.kind !== 'walk' && (e.a === station || e.b === station));
  const edge = edges.find((e) => e.kind === 'bus') ?? edges[0];
  // A witness repeats a readable work/away routine around a real service interval.
  const departure = edge && nextService(s.world, edge, station, edge.a === station ? edge.b : edge.a, at);
  const witnessPresent = !!departure && departure.depart - at >= 5;
  return specs.map((spec) => {
    const point =
      [
        spec.point,
        ...[
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ].map(([x, y]) => ({ x: spec.point.x + x, y: spec.point.y + y })),
      ].find((p) => walkable(t, p.x, p.y)) ?? spec.point;
    const question = spec.questions
      .map((id) => QUESTIONS.find((q) => q.id === id)!)
      .filter((q) => station !== s.start || !['Photo', 'Tentacles'].includes(q.category))
      .filter((q) => !s.usedQuestions.includes(questionKey(q.id, station, station)))
      .sort(
        (a, b) =>
          informationGain(s.world, s.candidates, b, station, station) -
          informationGain(s.world, s.candidates, a, station, station),
      )[0];
    return {
      id: spec.id,
      label: spec.label,
      ...point,
      station,
      seconds: spec.seconds,
      question: question?.id ?? spec.questions[0],
      closes: spec.id === 'witness' ? departure?.depart : undefined,
      available: !s.investigation!.visited.includes(station) && (spec.id !== 'witness' || witnessPresent),
      useful: !!question && informationGain(s.world, s.candidates, question, station, station) > 0,
    };
  });
}
export function researchError(s: State, site: InvestigationSite, actor = 0) {
  const a = s.actors[actor];
  if (!fieldInvestigation(s) || s.phase !== 'search' || actor === s.hider)
    return 'Seekers can check places for clues after the search starts.';
  if (s.pending || teamChasing(s)) return 'Finish the question or chase before investigating.';
  if (s.effects.some((e) => e.slot === 'investigation' && [0, 1, 2, 6].includes(e.card)))
    return 'Clear the investigation curse before checking a lead.';
  if (a.journey.length || a.destination !== null) return 'Disembark or cancel your journey first.';
  if (a.station !== site.station) return 'Travel to this district first.';
  if (s.investigation!.visited.includes(site.station))
    return 'You already collected a clue here. Try a place in another district.';
  if (!site.available) return 'The witness is leaving. Check the board or viewpoint instead.';
  if (!site.useful) return 'This lead adds no new information. Choose another lead.';
  if (s.investigation!.active && s.investigation!.active.actor !== actor)
    return 'Your teammate is already checking a place for a clue.';
  const path = pathfind(s.world.stations[a.station].local, a, site);
  if (distance(a, site) > 1.7 && !path.length) return 'This lead is not reachable from here.';
  const remaining =
    site.seconds - (s.investigation!.active?.actor === actor ? s.investigation!.active.progress : 0);
  if (
    site.closes &&
    s.time + path.length / (s.rules.walkSpeed * (s.rules.seekerSpeed ?? 1)) + remaining >= site.closes - 5
  )
    return 'The witness leaves before you can finish. Try the board or viewpoint.';
  return null;
}
export function startResearch(s: State, id: string, actor = 0) {
  const site = investigationSites(s, s.actors[actor].station).find((p) => p.id === id);
  if (!site) return 'Choose a place to walk to and check.';
  const error = researchError(s, site, actor);
  if (error) return error;
  const a = s.actors[actor];
  s.investigation!.active = { actor, station: a.station, site: id, progress: 0 };
  a.path = pathfind(s.world.stations[a.station].local, a, site);
  a.goal = 'field-research';
  a.sprinting = false;
  return null;
}
export function questionAlternatives(s: State, actor: number, legal: Question[]) {
  const a = s.actors[actor];
  const ranked = legal
    .map((q) => {
      const groups = new Map<string, number>();
      for (const c of s.candidates) {
        const answer = valueAt(s.world, q, a.station, a.previous, c);
        groups.set(answer, (groups.get(answer) ?? 0) + 1);
      }
      return {
        q,
        worst: Math.max(0, ...groups.values()),
        gain: informationGain(s.world, s.candidates, q, a.station, a.previous),
      };
    })
    .filter((p) => p.gain > 0)
    .sort((a, b) => b.gain - a.gain);
  const first = ranked[0];
  if (!first) return [];
  const second = ranked
    .filter((p) => p.q.id !== first.q.id)
    .sort((a, b) => a.q.keep - b.q.keep || b.gain - a.gain)[0];
  return [first, ...(second ? [second] : [])];
}
export function updateInvestigation(
  s: State,
  dt: number,
  report: (type: string, text: string, actor?: number) => void,
) {
  if (!fieldInvestigation(s) || s.phase !== 'search') return;
  const inv = s.investigation!,
    active = inv.active;
  if (active) {
    const a = s.actors[active.actor];
    const site = investigationSites(s, active.station).find((p) => p.id === active.site)!;
    if (researchError(s, site, active.actor) || a.station !== active.station || a.goal !== 'field-research') {
      inv.active = undefined;
      report('observation', 'You stopped checking. Choose a place to try again.', active.actor);
    } else if (distance(a, site) < 1.7 && lineOfSight(s.world.stations[a.station].local, a, site)) {
      a.path = [];
      active.progress += dt;
      if (active.progress >= site.seconds) {
        const evidence = resolveEvidence(s, site.question, active.station, active.station);
        s.evidence.push(evidence);
        s.candidates = s.candidates.filter((c) => !evidence.excluded.includes(c));
        s.usedQuestions.push(questionKey(site.question, active.station, active.station));
        inv.visited.push(active.station);
        inv.radio = Math.min(RADIO_CAPACITY, inv.radio + (active.station === s.start ? 0 : RADIO_CAPACITY));
        inv.active = undefined;
        a.goal = 'investigating';
        report(
          'answer',
          `${site.label}: ${evidence.answer}. ${evidence.excluded.length} districts ruled out. ${inv.radio} radio calls left.`,
          active.actor,
        );
        s.questionSuggestion = null;
      }
    }
  }
  const remaining = s.rules.searchCap - (s.time - s.searchAt);
  const stage = remaining <= 30 ? 2 : remaining <= 60 ? 1 : 0;
  if (stage > inv.hintStage) {
    inv.hintStage = stage;
    const h = s.actors[s.hider],
      t = s.world.stations[h.station].local;
    // Timestamped areas, never a live tracker. Interior entrances are described on the street.
    const building = h.inside === null ? undefined : t.buildings[h.inside];
    const p = building?.door ?? h;
    const radius = stage === 1 ? 12 : 6;
    const x = Math.floor(p.x / radius) * radius + radius / 2;
    const y = Math.floor(p.y / radius) * radius + radius / 2;
    const label = building
      ? `Near the ${s.training ? (['Archive', 'Cargo', 'Crew Quarters', 'Operations', 'Workshop'][h.inside!] ?? 'compartment') : building.kind} entrance`
      : `${p.y < (s.training ? t.bridge.y : 22) ? 'Northern' : 'Southern'} ${p.x < (s.training ? t.platform.x : 30) ? 'west' : 'east'} side`;
    const listeners = s.actors.filter(
      (a) => a.id !== s.hider && a.station === h.station && !inTransit(a, s.time),
    );
    inv.hint = listeners.length ? { station: h.station, x, y, radius, until: s.time + 18, label } : undefined;
    for (const a of listeners)
      report(
        'observation',
        `Late sound lead: ${label.toLowerCase()}. Search the marked area; the hider can move.`,
        a.id,
      );
    if (s.hider === 0 && listeners.length)
      report(
        'warning',
        'A late sound clue gives away your general area. Change cover; the clue will not follow you.',
        0,
      );
  }
}
export function searchHint(s: State, actor = 0) {
  const hint = fieldInvestigation(s) && s.investigation?.hint;
  return hint && actor !== s.hider && s.actors[actor].station === hint.station && hint.until > s.time
    ? hint
    : null;
}
export function investigationTrip(
  s: State,
  target: number,
  siteId: string,
  strategy: 'fastest' | 'buffered' | 'rail' = 'fastest',
  delay = 0,
  firstKind?: Edge['kind'],
) {
  const a = s.actors[0];
  const speed = s.rules.walkSpeed * (s.rules.seekerSpeed ?? 1);
  const walk =
    pathfind(s.world.stations[a.station].local, a, s.world.stations[a.station].local.platform).length / speed;
  const direct = plannedRoute(s.world, a.station, target, s.time + walk, {
    strategy,
    notBefore: s.time + delay,
    firstKind,
  });
  const site = investigationSites(s).find((p) => p.id === siteId);
  if (!site || !site.available || !site.useful || !direct.length) return null;
  const town = s.world.stations[a.station].local;
  const out = pathfind(town, a, site).length / speed;
  const back = pathfind(town, site, town.platform).length / speed;
  const ready = s.time + out + site.seconds + back;
  const after = plannedRoute(s.world, a.station, target, ready, {
    strategy,
    notBefore: Math.max(ready, s.time + delay),
    firstKind,
  });
  return {
    site,
    direct,
    after,
    ready,
    missed: after[0]?.depart !== direct[0]?.depart,
    feasible: !site.closes || s.time + out + site.seconds < site.closes - 5,
  };
}
