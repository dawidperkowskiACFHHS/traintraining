import type { World, Leg, Edge } from './types';
import { nextService } from './service-conditions';

export interface TravelPlan {
  firstKind?: Edge['kind'];
  strategy: 'fastest' | 'buffered' | 'rail';
  notBefore: number;
}

// Keep the arriving service in the search state: changing platforms costs time,
// while remaining on the same line does not require another interchange.
export function plannedRoute(
  w: World,
  from: number,
  to: number,
  time: number,
  plan: TravelPlan,
  timetable = false,
): Leg[] {
  if (from === to) return [];
  const start = `${from}:start`;
  const distance = new Map([[start, Math.max(time, plan.notBefore)]]);
  const back = new Map<string, { key: string; leg: Leg }>();
  const pending = new Set([start]);
  const services = new Map<string, { station: number; kind?: Edge['kind']; line?: number }>([
    [start, { station: from }],
  ]);
  let finish = '';
  while (pending.size) {
    const key = [...pending].reduce((a, b) => (distance.get(a)! <= distance.get(b)! ? a : b));
    pending.delete(key);
    const current = services.get(key)!;
    if (current.station === to) {
      finish = key;
      break;
    }
    for (const edge of w.edges) {
      if (edge.a !== current.station && edge.b !== current.station) continue;
      if (key === start && plan.firstKind && edge.kind !== plan.firstKind) continue;
      if (plan.strategy === 'rail' && edge.kind === 'bus') continue;
      const target = edge.a === current.station ? edge.b : edge.a;
      const change = current.kind !== undefined && (current.kind !== edge.kind || current.line !== edge.line);
      const ready = distance.get(key)! + (change ? (plan.strategy === 'buffered' ? 8 : 2) : 0);
      let leg: Leg;
      if (timetable && edge.kind !== 'walk') {
        const depart = Math.ceil((ready - edge.offset) / edge.every) * edge.every + edge.offset;
        leg = {
          from: current.station,
          to: target,
          kind: edge.kind,
          line: edge.line,
          depart,
          arrive: depart + edge.duration,
        };
      } else leg = nextService(w, edge, current.station, target, ready);
      const next = `${target}:${edge.kind}:${edge.line}`;
      if (leg.arrive >= (distance.get(next) ?? Infinity)) continue;
      distance.set(next, leg.arrive);
      services.set(next, { station: target, kind: edge.kind, line: edge.line });
      back.set(next, { key, leg });
      pending.add(next);
    }
  }
  const result: Leg[] = [];
  while (finish && finish !== start) {
    const step = back.get(finish)!;
    result.push(step.leg);
    finish = step.key;
  }
  return result.reverse();
}

export function routeForecast(w: World, legs: Leg[]) {
  let clear = 1;
  let missedCost = 0;
  let buffer = Infinity;
  legs.forEach((leg, index) => {
    if (leg.kind !== 'walk') clear *= leg.kind === 'bus' ? 0.72 * 0.97 : 0.9 * 0.97;
    const previous = legs[index - 1];
    if (!previous || (previous.kind === leg.kind && previous.line === leg.line)) return;
    buffer = Math.min(buffer, leg.depart - previous.arrive);
    const edge = w.edges.find(
      (e) =>
        e.kind === leg.kind &&
        e.line === leg.line &&
        ((e.a === leg.from && e.b === leg.to) || (e.b === leg.from && e.a === leg.to)),
    );
    missedCost = Math.max(missedCost, edge?.every ?? 0);
  });
  return {
    incidentFree: Math.round(clear * 100),
    buffer: Number.isFinite(buffer) ? Math.floor(buffer) : null,
    missedCost,
  };
}
