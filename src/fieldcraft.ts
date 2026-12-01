import type { State, Actor, Point, Town, TownFeature, FeatureKind, FieldNoise } from './types';
import {
  canSeeActor,
  coverAt,
  insideBuilding,
  lineOfSight,
  pathfind,
  reachableTiles,
  walkable,
  invalidateInspection,
} from './local';
import { distance, hash, random } from './random';
import { inTransit } from './transit';
import { publishGameEvent } from './game-events';
import { roomBuilding, streetPassage } from './room-space';

const CHASE_MEMORY_SECONDS = 8;
const WITNESSED_FURNITURE_SECONDS = 45;
const LUCKY_HIDE_COOLDOWN = 30;

export const HIDING_PLACES = {
  wardrobe: { name: 'Wardrobe', inspect: 2.6, visibility: 0, exit: 'Quiet exit; a single way out.' },
  changing: {
    name: 'Changing room',
    inspect: 1.7,
    visibility: 0.65,
    exit: 'Fast exit; rustling curtains make noise.',
  },
  booth: {
    name: 'Café booth',
    inspect: 0.9,
    visibility: 1.1,
    exit: 'Quick step out; nearby chatter masks sound.',
  },
  counter: {
    name: 'Under counter',
    inspect: 2,
    visibility: 0.75,
    exit: 'Low profile; climbing out takes a moment.',
  },
} as const;
export const isHidingPlace = (kind: string): kind is keyof typeof HIDING_PLACES =>
  Object.hasOwn(HIDING_PLACES, kind);
export function fieldState(s: State) {
  return (s.fieldcraft ??= { revision: 0, serial: 0, noises: [], heard: {}, trail: [], cooldowns: {} });
}
/** Workshop supplies belong to the player and last for the current hiding turn. */
export function stationWorkshop(s: State) {
  if (!s.training) return undefined;
  if (s.training.workshop?.round !== s.round)
    s.training.workshop = { round: s.round, alloy: 0, wire: 0, kits: 0, searched: [] };
  return s.training.workshop;
}
export function stationSupplySearched(s: State, feature: TownFeature) {
  return stationWorkshop(s)?.searched.includes(`${s.actors[0].station}:${feature.id}`) ?? false;
}
export function stationWorkshopHint(s: State, feature: TownFeature) {
  const bag = stationWorkshop(s);
  if (!bag) return '';
  if (feature.kind === 'equipment') {
    if (feature.id.startsWith('space-training-'))
      return 'Use the highlighted computer to open its training exercise.';
    if (feature.id === 'space-galley')
      return 'Take a refreshment to recover sprint stamina. Available every 30 seconds.';
    if (feature.id === 'space-repair')
      return feature.open
        ? 'Relay repaired. The completed assembly stays on the stand.'
        : 'Fit the loose relay module and verify its indicator. Makes a short mechanical noise.';
    return feature.open
      ? 'Running: machinery masks nearby footsteps. Stop the cycle to restore quiet.'
      : 'Start a noisy fabrication cycle. Nearby footsteps are masked; the initial sound can draw attention.';
  }
  if (feature.kind === 'salvage')
    return stationSupplySearched(s, feature)
      ? 'Empty for this turn.'
      : feature.id === 'space-alloy'
        ? 'Collect alloy for a bypass kit. Find wire in the Archive.'
        : 'Collect wire for a bypass kit. Find alloy in Cargo.';
  if (feature.kind === 'workbench')
    return `1 alloy + 1 wire → 1 bypass kit. Carrying: alloy ${bag.alloy}, wire ${bag.wire}, kits ${bag.kits}. Opens the Cargo / Crew maintenance hatch.`;
  if (feature.id.startsWith('space-hatch'))
    return feature.open
      ? 'Open shortcut. Both sides and all crew can use it.'
      : 'Needs one bypass kit. Salvage alloy in Cargo and wire in the Archive, then assemble at the Workshop. Opening makes noise; everyone can use the route.';
  return '';
}
export function fieldEvent(s: State, type: string, text: string, actor: number, point?: Point) {
  const a = s.actors[actor],
    human = s.actors[0];
  const visible = actor === 0 || perceivesActor(s, human, a, 7);
  const e = {
    time: s.time,
    type,
    text,
    actor,
    station: a.station,
    x: point?.x ?? a.x,
    y: point?.y ?? a.y,
    visibleToHuman: visible,
  };
  s.events.push(e);
  if (visible) s.message = text;
  publishGameEvent(s, e);
  return e;
}

/** Features derive from stored geometry, so loading an old world never regenerates it. */
export function townFeatures(t: Town): TownFeature[] {
  if (t.features) return t.features;
  const features: TownFeature[] = [];
  const reachable = reachableTiles(t, t.platform);
  const free = (p: Point) =>
    walkable(t, p.x, p.y) && !!reachable[Math.floor(p.y) * t.width + Math.floor(p.x)];
  const add = (kind: FeatureKind, label: string, point: Point, rest: Partial<TownFeature> = {}) => {
    features.push({ id: `place-${features.length}`, kind, label, ...point, ...rest });
  };
  t.buildings.forEach((stored, index) => {
    const b = roomBuilding(stored);
    b.exits = stored.exits ??= [];
    const floor: Point[] = [];
    for (let y = b.y + 1; y < b.y + b.h - 1; y++)
      for (let x = b.x + 1; x < b.x + b.w - 1; x++)
        if (free({ x: x + 0.5, y: y + 0.5 })) floor.push({ x: x + 0.5, y: y + 0.5 });
    if (!floor.length) return;
    const corner = [...floor].sort((a, c) => a.y - c.y || a.x - c.x)[0];
    const kind =
      b.kind === 'cafe'
        ? 'booth'
        : b.kind === 'mall'
          ? 'changing'
          : b.kind === 'library'
            ? 'counter'
            : 'wardrobe';
    add(kind, HIDING_PLACES[kind].name, corner, { building: index });
    if (b.kind === 'cafe') {
      const other = floor.find((p) => distance(p, corner) > 2);
      if (other) add('counter', 'Under café counter', other, { building: index });
    }
    add('lights', 'Light switch', b.interior, { building: index });
    if (b.kind === 'mall') {
      const inside = { x: b.x + 1.5, y: b.y + Math.floor(b.h / 2) + 0.5 },
        outside = { x: b.x - 0.5, y: inside.y };
      if (free(inside) && free(outside))
        add('corridor', 'Service passage', inside, {
          building: index,
          passage: { x: b.x + 0.5, y: inside.y },
          outside,
          open: true,
        });
    }
    const windowSeat = [...floor].sort((a, c) => c.x - a.x || a.y - c.y)[0];
    add('blinds', 'Window blinds', windowSeat, { building: index });
    const fixture =
      b.furnishings?.findIndex(
        (f) => ['table', 'display', 'sofa'].includes(f.kind) && f.w === 1 && f.h === 1,
      ) ?? -1;
    if (fixture >= 0) {
      const f = b.furnishings![fixture];
      const p = floor.find((p) => distance(p, { x: b.x + f.x + 0.5, y: b.y + f.y + 0.5 }) <= 1.1);
      if (p)
        add('obstacle', b.kind === 'mall' ? 'Rolling display' : 'Moveable stool', p, {
          building: index,
          fixture,
          original: { x: f.x, y: f.y },
        });
    }
    // Window/back door is drawn before opening. Both sides must already be connected ground.
    for (const exit of [
      {
        kind: 'window' as const,
        passage: { x: b.x + b.w - 0.5, y: b.y + Math.floor(b.h / 2) + 0.5 },
        outside: { x: stored.x + stored.w + 0.5, y: stored.y + Math.floor(stored.h / 2) + 0.5 },
      },
      {
        kind: 'backdoor' as const,
        passage: { x: b.x + Math.floor(b.w / 2) + 0.5, y: b.y + 0.5 },
        outside: { x: stored.x + Math.floor(stored.w / 2) + 0.5, y: stored.y - 0.5 },
      },
    ]) {
      const inside =
        exit.kind === 'window'
          ? { x: exit.passage.x - 1, y: exit.passage.y }
          : { x: exit.passage.x, y: exit.passage.y + 1 };
      if (free(inside) && free(exit.outside)) {
        (b.exits ??= []).push({ kind: exit.kind, ...exit.passage, open: false });
        add(exit.kind, exit.kind === 'window' ? 'Escape window' : 'Back door', inside, {
          building: index,
          passage: exit.passage,
          outside: exit.outside,
        });
        if (!t.spots.some((p) => distance(p, inside) < 0.5)) t.spots.push(inside);
      }
    }
    if (!t.spots.some((p) => distance(p, corner) < 0.5)) t.spots.push(corner);
  });
  for (let y = 3; y < t.height - 4 && !features.some((f) => f.kind === 'gate'); y++)
    for (let x = 3; x < t.width - 3; x++) {
      if (![11, 12].includes(t.tiles[y * t.width + x])) continue;
      for (const [dx, dy] of [
        [1, 0],
        [0, 1],
      ]) {
        const a = { x: x + 0.5 - dx, y: y + 0.5 - dy },
          b = { x: x + 0.5 + dx, y: y + 0.5 + dy };
        if (free(a) && free(b)) {
          add('gate', 'Courtyard gate', a, { passage: { x: x + 0.5, y: y + 0.5 }, outside: b });
          break;
        }
      }
      if (features.some((f) => f.kind === 'gate')) break;
    }
  add('crowd', 'Platform crowd', t.platform);
  const market = t.props.find((p) => p.kind === 'market');
  if (market) {
    const p = t.spots.find((p) => distance(p, market) < 4 && free(p));
    if (p) add('crowd', 'Shopping crowd', p);
  }
  t.features = features;
  invalidateInspection(t);
  return features;
}
export function nearbyFeatures(s: State, id = 0, range = 1.7) {
  const a = s.actors[id],
    t = s.world.stations[a.station].local;
  if (inTransit(a, s.time)) return [];
  return townFeatures(t)
    .filter((f) => f.kind !== 'salvage' || !s.training || !stationSupplySearched(s, f))
    .filter((f) => distance(a, f) <= range && lineOfSight(t, a, f))
    .sort(
      (left, right) =>
        Number(!isHidingPlace(left.kind)) - Number(!isHidingPlace(right.kind)) ||
        distance(a, left) - distance(a, right),
    );
}
export function crowdAt(s: State, actor: Actor) {
  if (insideBuilding(s.world.stations[actor.station].local, actor) !== null) return undefined;
  return townFeatures(s.world.stations[actor.station].local).find(
    (f) => f.kind === 'crowd' && distance(f, actor) < 2.7,
  );
}
export function passingTrain(s: State, actor: Actor) {
  return (
    insideBuilding(s.world.stations[actor.station].local, actor) === null &&
    Math.abs(actor.y - 40.5) < 9 &&
    Math.abs(actor.x * 16 - (passingTrainX(s.time) + 105)) < 200
  );
}
export const passingTrainX = (time: number) => ((time * 25 + 80) % 1300) - 220;
export function weatherAt(s: State, station = s.actors[0].station) {
  return hash(s.world.seed + ':weather:' + station) % 3 === 0 ? 'rain' : 'clear';
}
export function noiseMask(s: State, a: Actor) {
  const building =
    s.world.stations[a.station].local.buildings[insideBuilding(s.world.stations[a.station].local, a) ?? -1];
  return (
    (crowdAt(s, a) ? 3 : 0) +
    (s.training &&
    s.world.stations[a.station].local.features?.some(
      (f) => f.id === 'space-fabricator' && f.open && distance(a, f) < 5,
    )
      ? 3
      : 0) +
    (building?.kind === 'cafe' ? 2 : 0) +
    (passingTrain(s, a) ? 5 : 0) +
    (a.inside === null && weatherAt(s, a.station) === 'rain' ? 1 : 0)
  );
}
export function perceivesActor(
  s: State,
  observer: Point & { station: number },
  target: Actor,
  range = s.rules.sightRange ?? 7,
) {
  if (
    observer.station !== target.station ||
    ('journey' in observer && inTransit(observer as Actor, s.time)) ||
    inTransit(target, s.time)
  )
    return false;
  const t = s.world.stations[target.station].local,
    d = distance(observer, target);
  const place =
    target.hidingPlace && target.hiding
      ? townFeatures(t).find((f) => f.id === target.hidingPlace)
      : undefined;
  if (place && isHidingPlace(place.kind) && (target.revealedUntil ?? -1) <= s.time)
    return (
      HIDING_PLACES[place.kind].visibility > 0 &&
      d < HIDING_PLACES[place.kind].visibility &&
      lineOfSight(t, observer, target)
    );
  const b = t.buildings[insideBuilding(t, target) ?? -1];
  if (b?.lightsOff) range *= 0.65;
  if (b?.blindsClosed && insideBuilding(t, observer) !== insideBuilding(t, target)) range *= 0.65;
  if (crowdAt(s, target) && !target.sprinting && !target.path.length && (target.movingUntil ?? -1) <= s.time)
    range = Math.min(range, 2.3);
  const remembered = 'id' in observer ? s.actors[Number(observer.id)]?.pursuit : undefined;
  const watched =
    target.hiding &&
    !place &&
    remembered?.witnessed &&
    remembered.until > s.time &&
    remembered.station === target.station &&
    distance(remembered, target) < 1;
  return (
    canSeeActor(t, observer, target, range) || (!!watched && d < range && lineOfSight(t, observer, target))
  );
}

export function teamChasing(s: State) {
  if (s.phase !== 'search') return false;
  return s.actors.some(
    (a) =>
      a.id !== s.hider &&
      ((a.pursuit && a.pursuit.until > s.time) || perceivesActor(s, a, s.actors[s.hider])),
  );
}

export function witnessedHiding(s: State, h = s.actors[s.hider]) {
  return (
    h.hiding &&
    s.actors.some(
      (a) =>
        a.id !== h.id &&
        a.pursuit?.witnessed &&
        a.pursuit.until > s.time &&
        a.pursuit.station === h.station &&
        (a.pursuit.feature ? a.pursuit.feature === h.hidingPlace : distance(a.pursuit, h) < 1),
    )
  );
}

function clearPursuit(a: Actor) {
  a.pursuit = undefined;
  if (['pursuing', 'searching-last-seen', 'checking-known-hide'].includes(a.goal)) {
    a.path = [];
    a.sprinting = false;
    a.goal = 'investigating';
  }
}

/** Remember observations, not the hider's unobserved movement behind an obstacle. */
export function updatePursuits(s: State) {
  const seekers = s.actors.filter((a) => a.id !== s.hider),
    h = s.actors[s.hider];
  for (const a of seekers) {
    if (s.phase !== 'search' || (a.pursuit && a.pursuit.until <= s.time)) clearPursuit(a);
    if (s.phase === 'search' && perceivesActor(s, a, h))
      a.pursuit = {
        station: h.station,
        x: h.x,
        y: h.y,
        seenAt: s.time,
        until: s.time + CHASE_MEMORY_SECONDS,
        witnessed: h.hiding && a.pursuit?.witnessed,
      };
  }
  const newest = seekers
    .map((a) => a.pursuit)
    .filter((p) => p && p.until > s.time)
    .sort((a, b) => b!.seenAt - a!.seenAt)[0];
  if (newest) {
    s.questionSuggestion = null;
    for (const a of seekers) if (!a.pursuit || a.pursuit.seenAt < newest.seenAt) a.pursuit = { ...newest };
  }
}

/** One natural-20 chance per 30 seconds, only in exceptional cover and away from close inspection. */
export function witnessHide(s: State, h: Actor, place?: TownFeature) {
  if (s.phase !== 'search') return;
  const witnesses = s.actors.filter((a) => a.id !== h.id && perceivesActor(s, a, h));
  if (!witnesses.length) return;
  const t = s.world.stations[h.station].local,
    cover = coverAt(t, h);
  const b = place?.building === undefined ? undefined : t.buildings[place.building];
  const solids = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ].filter(([dx, dy]) =>
    [3, 7, 10, 11, 12].includes(t.tiles[(Math.floor(h.y) + dy) * t.width + Math.floor(h.x) + dx]),
  ).length;
  const exceptional =
    (cover?.kind === 'hedge' && solids >= 2) ||
    (place?.kind === 'wardrobe' && b?.lightsOff && b.blindsClosed);
  if (exceptional && witnesses.every((a) => distance(a, h) > 3) && s.time >= (h.hideLuckUntil ?? 0)) {
    h.hideLuckUntil = s.time + LUCKY_HIDE_COOLDOWN;
    if (1 + Math.floor(random(s) * 20) === 20) {
      s.actors.filter((a) => a.id !== h.id).forEach(clearPursuit);
      fieldEvent(
        s,
        'lucky-hide',
        'Natural 20: exceptional cover broke the pursuit. The trail is lost.',
        h.id,
      );
      return;
    }
  }
  const point = place ?? h;
  for (const a of s.actors.filter((a) => a.id !== h.id))
    a.pursuit = {
      station: h.station,
      x: point.x,
      y: point.y,
      seenAt: s.time,
      until: s.time + (place ? WITNESSED_FURNITURE_SECONDS : CHASE_MEMORY_SECONDS),
      witnessed: true,
      ...(place ? { feature: place.id } : {}),
    };
  s.questionSuggestion = null;
  fieldEvent(
    s,
    'hide-witnessed',
    h.id === 0
      ? 'The seekers saw you hide. Break sight and leave this spot to lose them.'
      : 'The seekers saw the hider enter cover and remember that spot.',
    h.id,
  );
}
export function emitNoise(
  s: State,
  source: number,
  kind: string,
  radius: number,
  point?: Point,
  decoy = false,
) {
  const f = fieldState(s),
    a = s.actors[source];
  const n: FieldNoise = {
    id: ++f.serial,
    station: a.station,
    x: point?.x ?? a.x,
    y: point?.y ?? a.y,
    at: s.time,
    until: s.time + 6,
    source,
    kind,
    decoy,
    radius: Math.max(
      0.5,
      radius -
        noiseMask(
          s,
          point ? { ...a, ...point, inside: insideBuilding(s.world.stations[a.station].local, point) } : a,
        ),
    ),
  };
  f.noises.push(n);
  f.noises = f.noises.filter((n) => n.until > s.time).slice(-24);
  for (const listener of s.actors) {
    if (listener.id === source || listener.station !== n.station || inTransit(listener, s.time)) continue;
    if (!hearsNoise(s, listener, n)) continue;
    if (listener.id !== s.hider && source === s.hider)
      f.heard[listener.id] = {
        id: n.id,
        station: n.station,
        x: n.x,
        y: n.y,
        until: s.time + 12,
        label: kind,
      };
    if (listener.id === 0 && source !== 0) {
      const event = fieldEvent(
        s,
        'sound-heard',
        `Heard ${kind.toLowerCase()}. Sound is a lead, not verified evidence.`,
        source,
        n,
      );
      event.visibleToHuman = true;
    }
  }
  if (source === 0)
    fieldEvent(s, 'noise', `${kind}${n.radius < radius ? ' · masked by the surroundings' : ''}.`, source, n);
  return n;
}
export function hearsNoise(s: State, listener: Actor, n: FieldNoise) {
  if (listener.station !== n.station || inTransit(listener, s.time)) return false;
  const attenuation = lineOfSight(s.world.stations[n.station].local, listener, n) ? 1 : 0.5;
  return distance(listener, n) <= n.radius * attenuation;
}
export function leaveHidingPlace(s: State, actor: Actor) {
  const place = townFeatures(s.world.stations[actor.station].local).find((f) => f.id === actor.hidingPlace);
  if (place) {
    if (place.kind === 'changing') emitNoise(s, actor.id, 'Curtain rustle', 6);
    if (place.kind === 'counter') actor.exposureUntil = s.time + 0.8;
    fieldEvent(s, 'hide-exit', `Left ${place.label.toLowerCase()}.`, actor.id);
  }
  actor.hidingPlace = undefined;
  actor.hiding = false;
}
export function useFeature(s: State, featureId: string, id = 0): string | null {
  const first = s.events.length;
  const error = applyFeature(s, featureId, id);
  if (!error && s.training)
    for (const event of s.events.slice(first)) if (event.actor === id) event.feature = featureId;
  return error;
}
function applyFeature(s: State, featureId: string, id = 0): string | null {
  const a = s.actors[id],
    t = s.world.stations[a.station].local;
  if (s.paused || !['headstart', 'search'].includes(s.phase) || inTransit(a, s.time))
    return 'Start or resume local play first.';
  if (id === 0 && (s.pending || s.rewards.length || s.hand.length > s.handLimit))
    return 'Finish your card decision first.';
  const feature = nearbyFeatures(s, id).find((f) => f.id === featureId);
  if (!feature) return 'Walk closer to that object first.';
  const wasOpen = feature.open;
  if (a.hidingPlace && !isHidingPlace(feature.kind))
    return 'Leave your hiding place before changing the room or using an exit.';
  if (s.training && id === 0 && a.inspection && a.inspection.feature !== feature.id) a.inspection = undefined;
  if (isHidingPlace(feature.kind)) {
    if (id !== s.hider) {
      if (s.training && id === 0 && a.inspection?.feature === feature.id) {
        a.inspection = undefined;
        a.goal = 'idle';
        fieldEvent(s, 'inspection-cancel', 'Search stopped.', id);
        return null;
      }
      a.path = [];
      a.sprinting = false;
      a.inspection = { feature: feature.id, progress: 0 };
      a.goal = 'inspecting';
      emitNoise(s, id, 'Cover inspection', 4);
      fieldEvent(
        s,
        'inspection',
        `Inspecting ${feature.label.toLowerCase()} (${HIDING_PLACES[feature.kind].inspect}s).`,
        id,
      );
    } else if (a.hidingPlace === feature.id) leaveHidingPlace(s, a);
    else {
      if (distance(a, feature) > 0.8) {
        a.path = pathfind(t, a, feature);
        if (!a.path.length) return 'That hiding place is not reachable from here.';
        a.enterPlace = feature.id;
        fieldEvent(s, 'hide-approach', `Moving into ${feature.label.toLowerCase()}.`, id);
        return null;
      }
      a.enterPlace = undefined;
      witnessHide(s, a, feature);
      a.hidingPlace = feature.id;
      a.hiding = true;
      a.path = [];
      a.sprinting = false;
      a.destination = null;
      fieldEvent(
        s,
        'hide-enter',
        `Hiding in ${feature.label.toLowerCase()}. ${HIDING_PLACES[feature.kind].exit}`,
        id,
      );
    }
    return null;
  }
  if (feature.kind === 'crowd') {
    a.sprinting = false;
    a.path = [];
    fieldEvent(s, 'crowd', 'Blending into the crowd. Keep still; moving quickly makes you stand out.', id);
    return null;
  }
  const key = `${a.station}:${feature.id}`;
  if ((fieldState(s).cooldowns[key] ?? 0) > s.time) return 'Give that object a moment before using it again.';
  if (feature.kind === 'equipment') {
    if (!s.training || id !== 0) return 'This equipment is for the orbital player.';
    if (feature.id === 'space-galley') {
      a.stamina = 1;
      a.winded = false;
      fieldState(s).cooldowns[key] = s.time + 30;
      fieldEvent(s, 'refreshment', 'Refreshment taken. Sprint stamina restored.', id);
    } else if (feature.id === 'space-repair') {
      if (feature.open) return 'This relay is already repaired.';
      feature.open = true;
      emitNoise(s, id, 'Relay module clicking into place', 4);
      fieldEvent(s, 'repair', 'Relay fitted and checked. Its status lamp is steady cyan.', id);
    } else {
      feature.open = !feature.open;
      emitNoise(s, id, feature.open ? 'Fabrication cycle starting' : 'Fabricator shutting down', 10, a, true);
      fieldEvent(
        s,
        'equipment',
        feature.open
          ? 'Fabricator running. Nearby footsteps are masked; the startup can attract attention.'
          : 'Fabricator stopped. Sound carries normally again.',
        id,
      );
    }
    a.path = [];
    a.sprinting = false;
    fieldState(s).revision++;
    return null;
  }
  if (feature.kind === 'salvage' || feature.kind === 'workbench') {
    if (!s.training || id !== 0) return 'This work station is for the orbital player.';
    const bag = stationWorkshop(s)!;
    if (feature.kind === 'salvage') {
      if (!['space-alloy', 'space-wire'].includes(feature.id)) return 'No usable parts here.';
      const part = feature.id === 'space-alloy' ? 'alloy' : 'wire';
      bag[part]++;
      bag.searched.push(key);
      emitNoise(s, id, 'Supply drawer rattling', 4);
      fieldEvent(
        s,
        'salvage',
        `Collected ${part}. Alloy ${bag.alloy} · Wire ${bag.wire}. Assemble a bypass kit at the Workshop.`,
        id,
      );
    } else {
      if (!bag.alloy || !bag.wire)
        return 'Need 1 alloy from Cargo and 1 wire from the Archive. Supplies are marked with amber corners.';
      bag.alloy--;
      bag.wire--;
      bag.kits++;
      if (s.training.fieldPractice?.station === a.station) s.training.fieldPractice.assembled = true;
      emitNoise(s, id, 'Assembly bench humming', 5);
      fieldEvent(
        s,
        'craft',
        'Bypass kit assembled. Use it at the maintenance hatch between Cargo and Crew Quarters.',
        id,
      );
    }
    a.path = [];
    a.sprinting = false;
    fieldState(s).revision++;
    fieldState(s).cooldowns[key] = s.time + 1;
    return null;
  }
  if (s.training && feature.id.startsWith('space-hatch') && !feature.open) {
    const bag = stationWorkshop(s)!;
    if (id !== 0 || !bag.kits)
      return 'Needs a bypass kit: alloy from Cargo + wire from the Archive, assembled at the Workshop.';
    bag.kits--;
  }
  if (feature.kind === 'lights' || feature.kind === 'blinds') {
    const b = t.buildings[feature.building!];
    if (feature.kind === 'lights') b.lightsOff = !b.lightsOff;
    else b.blindsClosed = !b.blindsClosed;
    fieldEvent(
      s,
      'environment',
      feature.kind === 'lights'
        ? `Lights ${b.lightsOff ? 'off' : 'on'}: dim rooms shorten sightlines.`
        : `Blinds ${b.blindsClosed ? 'closed' : 'open'}: closed blinds reduce street silhouettes.`,
      id,
    );
    emitNoise(s, id, feature.kind === 'lights' ? 'Switch click' : 'Blinds rattling', 3);
  } else if (feature.kind === 'obstacle') {
    const b = roomBuilding(t.buildings[feature.building!]),
      fixture = b.furnishings![feature.fixture!];
    const old = { x: b.x + fixture.x, y: b.y + fixture.y };
    const choices = feature.moved
      ? [feature.original!]
      : [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ].map(([dx, dy]) => ({ x: fixture.x + dx, y: fixture.y + dy }));
    let moved = false;
    const before = reachableTiles(t, t.platform);
    for (const p of choices) {
      const x = b.x + p.x,
        y = b.y + p.y,
        target = { x: x + 0.5, y: y + 0.5 };
      if (
        x <= b.x ||
        x >= b.x + b.w - 1 ||
        y <= b.y ||
        y >= b.y + b.h - 1 ||
        !walkable(t, target.x, target.y) ||
        s.actors.some((other) => other.station === a.station && distance(other, target) < 0.8) ||
        townFeatures(t).some((f) => f !== feature && distance(f, target) < 0.8)
      )
        continue;
      t.tiles[old.y * t.width + old.x] = 4;
      t.tiles[y * t.width + x] = 3;
      const after = reachableTiles(t, t.platform);
      if (before.some((v, index) => v && index !== y * t.width + x && !after[index])) {
        t.tiles[old.y * t.width + old.x] = 3;
        t.tiles[y * t.width + x] = 4;
        continue;
      }
      fixture.x = p.x;
      fixture.y = p.y;
      feature.moved = !feature.moved;
      feature.x = old.x + 0.5;
      feature.y = old.y + 0.5;
      moved = true;
      break;
    }
    if (!moved) return 'No clear space to move this without blocking a passage.';
    emitNoise(s, id, 'Furniture scraping', 11);
    fieldEvent(s, 'environment', 'Moved the obstacle. Its new position blocks movement and sightlines.', id);
  } else if (feature.passage && feature.outside) {
    const p = feature.passage;
    t.tiles[Math.floor(p.y) * t.width + Math.floor(p.x)] = feature.kind === 'gate' ? 1 : 4;
    feature.open = true;
    // The two approach points represent the same hatch, not two independent locks.
    if (feature.id.startsWith('space-hatch'))
      for (const other of townFeatures(t).filter((f) => f.id.startsWith('space-hatch'))) other.open = true;
    if (feature.building !== undefined) {
      const b = t.buildings[feature.building];
      if (b.room) {
        const street = streetPassage(b, feature);
        t.tiles[Math.floor(street.y) * t.width + Math.floor(street.x)] = 4;
      }
      const exit = t.buildings[feature.building].exits?.find((e) => e.x === p.x && e.y === p.y);
      if (exit) exit.open = true;
    }
    a.path = pathfind(t, a, feature.outside);
    a.hiding = false;
    a.hidingPlace = undefined;
    if (s.challenge && id === 0) s.challenge.usedExit = true;
    emitNoise(
      s,
      id,
      feature.kind === 'corridor'
        ? 'Footsteps in the service passage'
        : feature.kind === 'window'
          ? 'Window opening'
          : 'Door opening',
      feature.kind === 'corridor' ? 3 : feature.kind === 'window' ? 9 : 7,
    );
    fieldEvent(
      s,
      'escape-route',
      `${feature.kind === 'corridor' ? 'Using' : 'Opened'} ${feature.label.toLowerCase()}. Everyone can use the shortcut.`,
      id,
    );
  }
  fieldState(s).cooldowns[key] = s.time + 1;
  fieldState(s).revision++;
  if (feature.kind === 'obstacle' || (feature.passage && !wasOpen)) {
    for (const other of s.actors.filter((other) => other.station === a.station)) {
      const destination = other.path.at(-1);
      if (destination) other.path = pathfind(t, other, destination);
      if (other.id !== s.hider) {
        other.searched = [];
        other.target = null;
      }
    }
  }
  invalidateInspection(t);
  return null;
}
export function plantDecoy(s: State, kind: 'sound' | 'trail', target?: Point, id = 0): string | null {
  const a = s.actors[id],
    f = fieldState(s),
    t = s.world.stations[a.station].local;
  if (id !== s.hider || s.phase !== 'search' || s.paused || inTransit(a, s.time))
    return 'Use distractions locally during your hiding search.';
  if (a.hidingPlace) return 'Leave your hiding place before throwing a noisemaker or making footprints.';
  if (id === 0 && (s.pending || s.rewards.length || s.hand.length > s.handLimit))
    return 'Finish your card decision first.';
  if ((f.cooldowns[`decoy-${id}`] ?? 0) > s.time)
    return `Distraction ready in ${Math.ceil(f.cooldowns[`decoy-${id}`] - s.time)}s.`;
  if (kind === 'sound') {
    const p = target ?? { x: a.x + 4, y: a.y };
    if (!walkable(t, p.x, p.y) || distance(a, p) > 7 || !lineOfSight(t, a, p))
      return 'Choose clear ground within 7 tiles for the thrown noisemaker.';
    emitNoise(s, id, 'Rattling noisemaker', 13, p, true);
    fieldEvent(s, 'decoy', 'Threw a noisemaker. Seekers may investigate; clue answers stay truthful.', id, p);
  } else {
    const [dx, dy] = [
      [0, -1],
      [1, 0],
      [0, 1],
      [-1, 0],
    ][a.dir];
    const points = [1, 2, 3]
      .map((n) => ({ x: Math.floor(a.x + dx * n) + 0.5, y: Math.floor(a.y + dy * n) + 0.5 }))
      .filter((p) => walkable(t, p.x, p.y) && lineOfSight(t, a, p));
    if (!points.length) return 'Face a clear passage to leave a misleading trail.';
    f.trail.push(...points.map((p) => ({ ...p, station: a.station, until: s.time + 24, owner: id })));
    f.trail = f.trail.slice(-18);
    fieldEvent(
      s,
      'decoy',
      'Left a false footprint trail. This is a local lead, not proof of a district.',
      id,
    );
  }
  f.cooldowns[`decoy-${id}`] = s.time + 18;
  return null;
}
export function localLead(s: State, id: number) {
  const a = s.actors[id],
    f = fieldState(s),
    heard = f.heard[id];
  if (heard && heard.until > s.time && heard.station === a.station) {
    if (distance(a, heard) > 0.9) return heard;
    heard.until = s.time;
  }
  for (const p of f.trail)
    if (p.station === a.station && p.owner !== id && distance(a, p) <= 0.9)
      (a.inspectedPlaces ??= {})[`track:${p.owner}:${p.x}:${p.y}:${p.until}`] = s.time;
  const footprint = f.trail.find(
    (p) =>
      p.station === a.station &&
      p.owner !== id &&
      p.until > s.time &&
      a.inspectedPlaces?.[`track:${p.owner}:${p.x}:${p.y}:${p.until}`] === undefined &&
      distance(a, p) < 6 &&
      lineOfSight(s.world.stations[a.station].local, a, p) &&
      distance(a, p) > 0.9,
  );
  return footprint ? { ...footprint, label: 'Possible footprints' } : undefined;
}
export function updateFieldcraft(s: State, dt: number) {
  const f = fieldState(s);
  f.noises = f.noises.filter((n) => n.until > s.time);
  f.trail = f.trail.filter((p) => p.until > s.time);
  for (const a of s.actors) {
    if (inTransit(a, s.time)) {
      a.hidingPlace = undefined;
      a.enterPlace = undefined;
      a.inspection = undefined;
      continue;
    }
    const t = s.world.stations[a.station].local;
    if (a.enterPlace && !a.path.length) {
      const target = a.enterPlace;
      a.enterPlace = undefined;
      const p = townFeatures(t).find((f) => f.id === target);
      if (p && distance(a, p) < 0.8) useFeature(s, target, a.id);
    }
    if (a.sprinting && (a.movingUntil ?? -1) > s.time && s.time >= (a.noiseAt ?? 0)) {
      emitNoise(s, a.id, 'Running footsteps', 10);
      if (a.id === s.hider) {
        f.trail.push({ x: a.x, y: a.y, station: a.station, until: s.time + 12, owner: a.id });
        f.trail = f.trail.slice(-18);
      }
      a.noiseAt = s.time + 1.4;
    }
    if (a.inspection) {
      const feature = townFeatures(t).find((p) => p.id === a.inspection!.feature);
      if (
        !feature ||
        !isHidingPlace(feature.kind) ||
        distance(a, feature) > 1.8 ||
        a.path.length ||
        a.sprinting
      ) {
        a.inspection = undefined;
        continue;
      }
      a.inspection.progress += dt;
      if (a.inspection.progress >= HIDING_PLACES[feature.kind].inspect) {
        (a.inspectedPlaces ??= {})[`${a.station}:${feature.id}`] = s.time;
        const h = s.actors[s.hider];
        const found = h.station === a.station && h.hiding && h.hidingPlace === feature.id;
        if (found) {
          h.revealedUntil = s.time + 5;
          h.hiding = false;
          h.hidingPlace = undefined;
        } else {
          for (const seeker of s.actors.filter((other) => other.id !== s.hider))
            if (seeker.pursuit?.station === a.station && seeker.pursuit.feature === feature.id)
              clearPursuit(seeker);
        }
        const checked = fieldEvent(
          s,
          found ? 'inspection-found' : 'inspection-clear',
          found
            ? `Inspection exposed the hider in ${feature.label.toLowerCase()}.`
            : `${feature.label} checked: empty.`,
          a.id,
        );
        if (s.training) Object.assign(checked, { feature: feature.id });
        a.inspection = undefined;
      }
    }
    // NPCs use public furniture and audible/visible leads under the same rules as the player.
    if (
      a.id === s.hider &&
      a.id !== 0 &&
      !a.path.length &&
      !a.hiding &&
      ['headstart', 'search'].includes(s.phase)
    ) {
      const place = nearbyFeatures(s, a.id, 0.8).find((p) => isHidingPlace(p.kind));
      if (place && (a.revealedUntil ?? 0) < s.time) useFeature(s, place.id, a.id);
    }
  }
}

export function curseActivity(s: State, card: number, choice?: number, worker = 0): string | null {
  const a = s.actors[worker],
    effect = s.effects.find(
      (e) => e.card === card && e.target?.station === a.station && distance(a, e.target!) < 0.85,
    );
  if (!effect || s.hider === worker || s.phase !== 'search' || s.paused)
    return 'Reach the marked errand before helping.';
  if (![0, 1, 9].includes(card)) return 'This task has its own interaction.';
  const activity = (effect.activity ??= { step: 0, nextAt: 0, completed: 0 });
  if (s.time < activity.nextAt) return 'Wait for the next task beat.';
  if (choice !== undefined && choice !== activity.step % 3)
    return 'Follow the next step shown on the task card.';
  activity.step++;
  activity.completed++;
  activity.nextAt = s.time + 1.5;
  effect.progress += 2;
  fieldEvent(
    s,
    'curse-activity',
    `${card === 1 ? 'Checked a bridge marker' : card === 0 ? 'Stamped a visitor ticket' : 'Framed a scenic photograph'} · +2s task progress.`,
    worker,
  );
  return null;
}
export function captureBreakdown(s: State) {
  const result = s.results.at(-1);
  if (!result) return [];
  const evidence = result.evidence ?? [];
  const strongest = [...evidence].sort((a, b) => b.excluded.length - a.excluded.length)[0];
  const spotted = result.events
    .filter((e) => ['sighting', 'spotted', 'inspection-found'].includes(e.type))
    .at(-1);
  const noise = result.events.filter((e) => ['noise', 'sound-heard', 'lead'].includes(e.type)).at(-1);
  return [
    strongest
      ? `Biggest clue: “${strongest.question}” excluded ${strongest.excluded.length} districts. The reply was “${strongest.answer}”.`
      : 'No verified clue narrowed this turn.',
    spotted
      ? `Exposure at ${Math.floor(spotted.time / 60)}:${Math.floor(spotted.time % 60)
          .toString()
          .padStart(2, '0')}: ${spotted.text}`
      : 'No sighting or hiding-place discovery was recorded before the turn ended.',
    noise
      ? `Local lead: ${noise.text} A sound or trail suggests where to look; it never changes a verified clue.`
      : 'No sound or footprint investigation was recorded.',
    result.reason.startsWith('Tagged')
      ? 'Capture required close reach and a clear sightline. Use solid cover, an unchecked hiding place or another exit to break the pursuit.'
      : result.reason,
  ];
}
