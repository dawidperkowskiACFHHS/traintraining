import type { DeckDoor, Point, State, Town } from './types';
const openers = new WeakMap<DeckDoor, number>();

export const doorOperable = (door: DeckDoor, time = 0) =>
  !door.locked && door.powered !== false && (door.blockedUntil ?? 0) <= time;

export function doorContains(door: DeckDoor, point: Point, margin = 0) {
  return (
    point.x >= door.x - margin &&
    point.y >= door.y - margin &&
    point.x < door.x + (door.axis === 'x' ? door.length : 1) + margin &&
    point.y < door.y + (door.axis === 'y' ? door.length : 1) + margin
  );
}

export function deckDoorAt(town: Town, x: number, y: number) {
  return town.doors?.find((door) => doorContains(door, { x, y }));
}

export function deckDoorStatus(door: DeckDoor) {
  return door.locked
    ? '× Locked'
    : door.powered === false
      ? '− No power'
      : door.blockedUntil
        ? '! Temporarily blocked'
        : door.openness >= 0.92
          ? '◇ Open'
          : door.openness > 0
            ? '↔ Sliding'
            : '◆ Closed';
}

/** Every actor uses the same proximity sensor, clearance and pressure seal. */
export function updateDeckDoors(
  s: State,
  dt: number,
  sound: (source: number, label: string, point: Point) => void,
) {
  for (const station of s.world.stations) {
    if (!station.local.doors?.length) continue;
    const occupants = s.actors.filter(
      (a) =>
        a.station === station.id &&
        !(a.journey[0] && a.journey[0].depart <= s.time && a.journey[0].arrive > s.time) &&
        !(s.phase === 'headstart' && a.id !== s.hider && a.id !== 0),
    );
    const residents = (s.residents ?? []).filter((r) => r.station === station.id);
    for (const door of station.local.doors) {
      if (door.blockedUntil && door.blockedUntil <= s.time) delete door.blockedUntil;
      const near = occupants.find((a) => doorContains(door, a, 1.3));
      const resident = residents.some((r) => doorContains(door, r, 1.3));
      const occupied = [...occupants, ...residents].some(
        (p) => doorContains(door, p) || (door.openness >= 0.92 && doorContains(door, p, 0.35)),
      );
      const canOpen = doorOperable(door, s.time);
      const before = door.openness;
      const point = {
        x: door.x + (door.axis === 'x' ? door.length / 2 : 0.5),
        y: door.y + (door.axis === 'y' ? door.length / 2 : 0.5),
      };
      if (near && !canOpen) {
        if (door.holdUntil <= s.time) sound(near.id, 'Door access denied', point);
        door.holdUntil = s.time + 1.2;
      }
      if ((near || resident) && canOpen) door.holdUntil = s.time + 1.2;
      const open = occupied || (canOpen && door.holdUntil > s.time);
      door.openness = Math.max(occupied ? 0.92 : 0, Math.min(1, before + ((open ? 1 : -1) * dt) / 0.32));
      if (before === 0 && door.openness > 0 && near) {
        openers.set(door, near.id);
        sound(near.id, 'Pressure door opening', point);
      }
      if (before > 0 && door.openness === 0) {
        const source = occupants.find((a) => a.id === openers.get(door));
        if (source)
          sound(
            source.id,
            door.kind === 'airlock' ? 'Airlock pressure seal' : 'Pressure door closing',
            point,
          );
      }
    }
  }
}
