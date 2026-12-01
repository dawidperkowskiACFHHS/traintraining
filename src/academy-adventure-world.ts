import type { Point, Town } from './types';
import { pathfind, walkable } from './local';
import { roomOpen, type AdventureState } from './academy-adventure-state';
import type { EncounterId, RoomId } from './academy-adventure-content';

export interface AdventureObject extends Point {
  id: string;
  label: string;
  room: RoomId;
  kind: 'task' | 'lesson' | 'brief' | 'pilot' | 'pet' | 'dock' | 'note';
  encounter?: EncounterId;
  footprint?: { x: number; y: number; w: number; h: number };
  actor?: Point;
  role?: number;
  line?: string;
}
export const HUB_OBJECTS: AdventureObject[] = [
  {
    id: 'mission',
    label: 'Mission console',
    room: 'hub',
    kind: 'task',
    encounter: 'H01',
    x: 8.5,
    y: 3.5,
    footprint: { x: 8, y: 2, w: 2, h: 1 },
  },
  {
    id: 'library',
    label: 'Knowledge Library',
    room: 'hub',
    kind: 'lesson',
    x: 3.5,
    y: 4.5,
    footprint: { x: 2, y: 3, w: 3, h: 1 },
  },
  {
    id: 'pilot',
    label: 'Flight controller',
    room: 'hub',
    kind: 'pilot',
    x: 12.5,
    y: 5.5,
    actor: { x: 12.5, y: 4.5 },
    role: 0,
    footprint: { x: 12, y: 4, w: 1, h: 1 },
  },
  {
    id: 'manifest',
    label: 'Dispatch manifest',
    room: 'hub',
    kind: 'brief',
    x: 4.5,
    y: 7.5,
    actor: { x: 5.5, y: 7.5 },
    role: 2,
    footprint: { x: 3, y: 6, w: 3, h: 1 },
  },
  {
    id: 'engineer',
    label: 'Dock engineer',
    room: 'hub',
    kind: 'note',
    x: 12.5,
    y: 6.5,
    actor: { x: 13.5, y: 6.5 },
    role: 4,
    footprint: { x: 13, y: 6, w: 1, h: 1 },
    line: 'I keep Shuttle 01 ready. Enter a destination at flight control, then use the boarding hatch. Your case file travels with you and Pip.',
  },
  {
    id: 'bed',
    label: 'Pip’s bed',
    room: 'hub',
    kind: 'pet',
    x: 13.5,
    y: 9.5,
    footprint: { x: 13, y: 8, w: 2, h: 1 },
  },
  { id: 'dock', label: 'Board shuttle to ICCM', room: 'hub', kind: 'dock', x: 8.5, y: 11.5 },
];
export const ICCM_OBJECTS: AdventureObject[] = [
  {
    id: 'sources',
    label: 'Source shelf',
    room: 'records',
    kind: 'task',
    encounter: 'R01',
    x: 11.5,
    y: 5.5,
    footprint: { x: 10, y: 4, w: 3, h: 1 },
  },
  {
    id: 'brief',
    label: 'Assignment brief',
    room: 'records',
    kind: 'brief',
    x: 7.5,
    y: 5.5,
    footprint: { x: 6, y: 4, w: 3, h: 1 },
  },
  {
    id: 'records',
    label: 'Record console',
    room: 'records',
    kind: 'task',
    encounter: 'R02',
    x: 10.5,
    y: 7.5,
    footprint: { x: 9, y: 8, w: 3, h: 1 },
  },
  {
    id: 'instructor',
    label: 'Records instructor',
    room: 'records',
    kind: 'pilot',
    x: 7.5,
    y: 8.5,
    actor: { x: 6.5, y: 8.5 },
    role: 5,
    footprint: { x: 6, y: 8, w: 1, h: 1 },
  },
  {
    id: 'sequence',
    label: 'Sequence bench',
    room: 'practice',
    kind: 'task',
    encounter: 'P01',
    x: 7.5,
    y: 15.5,
    footprint: { x: 6, y: 14, w: 4, h: 1 },
  },
  {
    id: 'lesson',
    label: 'Lesson screen',
    room: 'practice',
    kind: 'lesson',
    x: 7.5,
    y: 18.5,
    footprint: { x: 6, y: 19, w: 3, h: 1 },
  },
  {
    id: 'practice',
    label: 'Practice console',
    room: 'practice',
    kind: 'task',
    encounter: 'P02',
    x: 12.5,
    y: 17.5,
    footprint: { x: 11, y: 18, w: 3, h: 1 },
  },
  {
    id: 'assignment',
    label: 'Dispatch record console',
    room: 'dispatch',
    kind: 'task',
    encounter: 'F01',
    x: 23.5,
    y: 10.5,
    footprint: { x: 22, y: 9, w: 3, h: 1 },
  },
  {
    id: 'verification',
    label: 'Verification console',
    room: 'dispatch',
    kind: 'task',
    encounter: 'F03',
    x: 27.5,
    y: 14.5,
    footprint: { x: 26, y: 15, w: 3, h: 1 },
  },
  {
    id: 'receipt',
    label: 'Receipt cabinet',
    room: 'dispatch',
    kind: 'note',
    x: 23.5,
    y: 18.5,
    footprint: { x: 23, y: 19, w: 2, h: 1 },
  },
  {
    id: 'clerk',
    label: 'Receiving clerk',
    room: 'dispatch',
    kind: 'pilot',
    x: 27.5,
    y: 10.5,
    actor: { x: 28.5, y: 10.5 },
    role: 2,
    footprint: { x: 28, y: 10, w: 1, h: 1 },
  },
  { id: 'dock', label: 'Board shuttle to hub', room: 'records', kind: 'dock', x: 17.5, y: 21.5 },
];
/** Stable room modules. Bounds include walls; connections are shared with the live doors.
 * Objects own their collision footprint, separate approach, and reserved resident cell.
 * These templates are authored and never randomized by an Academy save's seed. */
export const ACADEMY_ROOM_TEMPLATES = [
  {
    id: 'hub',
    location: 'hub',
    label: 'FLIGHT CONTROL',
    x: 0,
    y: 0,
    w: 18,
    h: 14,
    labelAt: { x: 9, y: 1.5 },
    connections: [],
  },
  {
    id: 'records',
    location: 'iccm',
    label: 'RECORDS',
    x: 4,
    y: 2,
    w: 12,
    h: 10,
    labelAt: { x: 10, y: 3.1 },
    connections: [{ id: 'records', x: 15, y: 5, to: 'concourse' }],
  },
  {
    id: 'practice',
    location: 'iccm',
    label: 'PRACTICE',
    x: 4,
    y: 11,
    w: 12,
    h: 11,
    labelAt: { x: 10, y: 12.6 },
    connections: [{ id: 'practice', x: 15, y: 16, to: 'concourse' }],
  },
  {
    id: 'concourse',
    location: 'iccm',
    label: 'CONCOURSE',
    x: 15,
    y: 2,
    w: 6,
    h: 21,
    labelAt: { x: 18, y: 4 },
    connections: [],
  },
  {
    id: 'dispatch',
    location: 'iccm',
    label: 'DISPATCH',
    x: 20,
    y: 5,
    w: 12,
    h: 17,
    labelAt: { x: 26, y: 7.7 },
    connections: [{ id: 'dispatch', x: 20, y: 16, to: 'concourse' }],
  },
] as const;
export function adventureTemplates(location: 'hub' | 'iccm') {
  const list = location === 'hub' ? HUB_OBJECTS : ICCM_OBJECTS;
  return ACADEMY_ROOM_TEMPLATES.filter((r) => r.location === location).map((r) => ({
    ...r,
    furnishings: list.filter((o) => o.room === r.id && o.footprint && !o.actor),
    approaches: list.filter((o) => o.room === r.id),
    residents: list.filter((o) => o.room === r.id && o.actor).map((o) => o.actor!),
  }));
}
export function objects(s: AdventureState) {
  return s.location === 'hub' ? HUB_OBJECTS : ICCM_OBJECTS;
}
export function adventureRoom(s: AdventureState): RoomId {
  if (s.location === 'hub') return 'hub';
  if (s.player.x > 20) return 'dispatch';
  if (s.player.x < 15) return s.player.y < 11 ? 'records' : 'practice';
  return 'records';
}
export function adventureDeck(location: 'hub' | 'iccm', legacy = false): Town {
  const width = location === 'hub' ? 18 : 36,
    height = location === 'hub' ? 14 : 24;
  const floor = { x: location === 'hub' ? 8.5 : 17.5, y: location === 'hub' ? 11.5 : 21.5 };
  const t: Town = {
    width,
    height,
    tiles: Array(width * height).fill(0),
    hull: Array(width * height).fill(1),
    buildings: [],
    spots: [],
    platform: floor,
    attraction: floor,
    bridge: floor,
    bench: floor,
    scenic: floor,
    props: [],
    doors: [],
  };
  const rect = (x: number, y: number, w: number, h: number, tile: number) => {
    for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) t.tiles[yy * width + xx] = tile;
  };
  rect(0, 0, width, 1, 7);
  rect(0, height - 1, width, 1, 7);
  rect(0, 0, 1, height, 7);
  rect(width - 1, 0, 1, height, 7);
  const fixture = (kind: string, x: number, y: number, w: number, h: number) => {
    t.props.push({ kind: 'station-' + kind, x, y, w, h });
    rect(x, y, w, h, 3);
  };
  if (location === 'hub') {
    fixture('terminal', 8, 2, 2, 1);
    fixture('shelf', 2, 3, 3, 1);
    fixture('bed', 13, 8, 2, 1);
    fixture('plant', 2, 9, 1, 1);
    fixture('seat', 14, 3, 1, 1);
    fixture('desk', 3, 6, 3, 1);
    fixture('computer', 12, 2, 2, 1);
    fixture('cargo', 1, 11, 2, 1);
    fixture('plant', 15, 5, 1, 1);
    fixture('seat', 14, 11, 2, 1);
    if (legacy)
      for (const [x, y, w] of [
        [3, 6, 3],
        [12, 2, 2],
        [1, 11, 2],
        [15, 5, 1],
        [14, 11, 2],
      ])
        rect(x, y, w, 1, 0);
  } else if (legacy) {
    rect(15, 1, 1, 22, 7);
    rect(20, 1, 1, 22, 7);
    rect(1, 11, 14, 1, 7);
    for (const [id, x, y] of [
      ['records', 15, 5],
      ['practice', 15, 16],
      ['dispatch', 20, 16],
    ] as const) {
      rect(x, y, 1, 2, 4);
      t.doors!.push({
        id,
        axis: 'y',
        kind: 'door',
        x,
        y,
        length: 2,
        openness: id === 'records' ? 1 : 0,
        holdUntil: 0,
        locked: id !== 'records',
        powered: true,
      });
    }
    fixture('shelf', 2, 2, 3, 1);
    fixture('desk', 7, 2, 3, 1);
    fixture('computer', 2, 8, 3, 1);
    fixture('workbench', 2, 14, 4, 1);
    fixture('computer', 2, 19, 3, 1);
    fixture('terminal', 7, 19, 3, 1);
    fixture('computer', 23, 4, 3, 1);
    fixture('terminal', 29, 14, 3, 1);
    fixture('locker', 23, 19, 2, 1);
    fixture('plant', 12, 2, 1, 1);
    fixture('noticeboard', 26, 19, 1, 1);
    fixture('rack', 32, 3, 1, 1);
  } else {
    t.tiles.fill(7);
    t.hull!.fill(0);
    const room = (x: number, y: number, w: number, h: number) => {
      for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) t.hull![yy * width + xx] = 1;
      rect(x + 1, y + 1, w - 2, h - 2, 0);
    };
    const templates = adventureTemplates(location);
    for (const r of templates) room(r.x, r.y, r.w, r.h);
    for (const { id, x, y } of templates.flatMap((r) => [...r.connections])) {
      rect(x, y, 1, 2, 4);
      t.doors!.push({
        id,
        axis: 'y',
        kind: 'door',
        x,
        y,
        length: 2,
        openness: id === 'records' ? 1 : 0,
        holdUntil: 0,
        locked: id !== 'records',
        powered: true,
      });
    }
    for (const o of templates.flatMap((r) => r.furnishings)) {
      const { x, y, w, h } = o.footprint!;
      fixture(
        o.id === 'sources'
          ? 'shelf'
          : o.kind === 'brief'
            ? 'desk'
            : o.id === 'sequence'
              ? 'workbench'
              : o.id === 'receipt'
                ? 'locker'
                : o.id === 'verification'
                  ? 'verification'
                  : o.id === 'records'
                    ? 'archive-console'
                    : o.id === 'lesson'
                      ? 'lesson'
                      : 'terminal',
        x,
        y,
        w,
        h,
      );
    }
    fixture('plant', 5, 3, 1, 1);
    fixture('plant', 29, 6, 1, 1);
    fixture('seat', 5, 17, 1, 1);
    fixture('shelf', 26, 6, 3, 1);
  }
  if (!legacy)
    for (const o of location === 'hub' ? HUB_OBJECTS : ICCM_OBJECTS)
      if (o.actor) rect(Math.floor(o.actor.x), Math.floor(o.actor.y), 1, 1, 3);
  return t;
}

/** Validate the same Town used for collision, route commands and the minimap. */
export function auditAdventureLayout(t: Town, s: AdventureState) {
  const failures: string[] = [];
  for (const o of objects(s)) {
    if (!walkable(t, o.x, o.y)) failures.push(o.id + ': blocked approach');
    const reachable = route(t, t.platform, o).length > 0;
    if (reachable !== roomOpen(s, o.room)) failures.push(o.id + ': clearance mismatch');
    if (reachable && !route(t, o, t.platform).length) failures.push(o.id + ': no return route');
    if (o.actor && walkable(t, o.actor.x, o.actor.y)) failures.push(o.id + ': resident cell is not reserved');
    if (o.footprint && !o.actor) {
      const p = o.footprint;
      for (let y = p.y; y < p.y + p.h; y++)
        for (let x = p.x; x < p.x + p.w; x++)
          if (t.tiles[y * t.width + x] !== 3) failures.push(o.id + ': furniture/collision mismatch');
    }
  }
  return failures;
}
/** New flight-control furniture must not strand an older compatible adventure. */
export function settleFlightControlPosition(s: AdventureState) {
  if (s.layoutVersion === 2) return;
  const legacy = adventureDeck(s.location, true);
  syncDoors(legacy, s, 1);
  // Validate against the layout that wrote the save before moving anyone.
  if ([s.player, s.pet].some((p) => !walkable(legacy, p.x, p.y) || !route(legacy, legacy.platform, p).length))
    throw new Error('A saved actor is inside a wall or unearned room. Your current work is retained.');
  const deck = adventureDeck(s.location);
  syncDoors(deck, s, 1);
  for (const p of [s.player, s.pet]) {
    if (walkable(deck, p.x, p.y) && route(deck, deck.platform, p).length) continue;
    const oldRoom =
      s.location === 'hub' ? 'hub' : p.x > 20 ? 'dispatch' : p.x < 15 && p.y >= 11 ? 'practice' : 'records';
    const candidates: Point[] = [];
    for (let y = 1; y < deck.height - 1; y++)
      for (let x = 1; x < deck.width - 1; x++) {
        const point = { x: x + 0.5, y: y + 0.5 };
        const sameRoom =
          oldRoom === 'hub' ||
          (oldRoom === 'dispatch'
            ? point.x > 20
            : oldRoom === 'practice'
              ? point.x < 15 && point.y > 11
              : point.x < 20 && point.y < 11);
        if (sameRoom && walkable(deck, point.x, point.y) && route(deck, deck.platform, point).length)
          candidates.push(point);
      }
    const safe = candidates.sort(
      (a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y),
    )[0];
    if (safe) {
      p.x = safe.x;
      p.y = safe.y;
    }
  }
  s.layoutVersion = 2;
}
export function syncDoors(t: Town, s: AdventureState, dt: number) {
  for (const d of t.doors ?? []) {
    const allowed = roomOpen(s, d.id as RoomId);
    d.locked = !allowed;
    // Earned clearance opens visibly, so the completion message and world agree.
    const target = allowed ? 1 : 0;
    d.openness = Math.max(0, Math.min(1, d.openness + Math.sign(target - d.openness) * dt * 4));
  }
}
export function route(t: Town, from: Point, to: Point) {
  return pathfind(t, from, to);
}
export function moveAlong(t: Town, p: Point, path: Point[], distance: number) {
  let moved = 0;
  while (path.length && distance > 0) {
    const goal = path[0],
      dx = goal.x - p.x,
      dy = goal.y - p.y,
      len = Math.hypot(dx, dy);
    if (len < 0.01) {
      path.shift();
      continue;
    }
    const step = Math.min(distance, len, 0.08),
      x = p.x + (dx / len) * step,
      y = p.y + (dy / len) * step;
    if (!walkable(t, x, y)) break;
    p.x = x;
    p.y = y;
    distance -= step;
    moved += step;
    if (step >= len - 0.001) path.shift();
  }
  return moved;
}
export function parkingPoint(t: Town, s: AdventureState): Point {
  const forbidden = objects(s).filter((o) => o.kind !== 'dock');
  const candidates: Point[] = [];
  for (let dy = -2; dy <= 2; dy++)
    for (let dx = -2; dx <= 2; dx++) {
      const p = { x: Math.floor(s.player.x) + dx + 0.5, y: Math.floor(s.player.y) + dy + 0.5 };
      if (
        Math.hypot(p.x - s.player.x, p.y - s.player.y) < 1 ||
        !walkable(t, p.x, p.y) ||
        forbidden.some((o) => Math.hypot(o.x - p.x, o.y - p.y) < 0.7) ||
        t.doors?.some((d) => Math.abs(p.x - d.x - 0.5) < 1.7 && p.y > d.y - 1 && p.y < d.y + 3)
      )
        continue;
      if (pathfind(t, s.pet, p).length) candidates.push(p);
    }
  return (
    candidates.sort(
      (a, b) =>
        Math.abs(Math.hypot(a.x - s.player.x, a.y - s.player.y) - 1.6) -
        Math.abs(Math.hypot(b.x - s.player.x, b.y - s.player.y) - 1.6),
    )[0] ?? { ...s.pet }
  );
}
