import type { State, Town } from './types';
import { DECK_ROOMS, deckRoomIndex, deckRoomName } from './orbital-presentation';
import { isHidingPlace } from './fieldcraft';
import { deckDoorStatus } from './deck-doors';
import { inTransit } from './transit';

const geometry = new WeakMap<Town, { key: string; path: string }>();
const floorPath = (town: Town) => {
  const key = (town.features ?? []).map((f) => Number(!!f.open)).join('');
  const cached = geometry.get(town);
  if (cached?.key === key) return cached.path;
  let path = '';
  for (let y = 0; y < town.height; y++) {
    let start = -1;
    for (let x = 0; x <= town.width; x++) {
      const floor = x < town.width && [0, 1, 3, 4, 5, 10].includes(town.tiles[y * town.width + x]);
      if (floor && start < 0) start = x;
      if (!floor && start >= 0) {
        path += `M${start} ${y}h${x - start}v1H${start}Z`;
        start = -1;
      }
    }
  }
  geometry.set(town, { key, path });
  return path;
};

export function deckMapSvg(s: State, esc: (v: unknown) => string, expanded = false) {
  const a = s.actors[0],
    town = s.world.stations[a.station].local;
  const room = deckRoomIndex(town, a);
  const mate =
    s.hider !== 0
      ? s.actors.find(
          (other) =>
            other.id !== 0 &&
            other.id !== s.hider &&
            other.station === a.station &&
            !inTransit(other, s.time),
        )
      : undefined;
  const rooms = town.buildings
    .map(
      (b, i) =>
        `<g>${expanded ? `<title>${esc(DECK_ROOMS[i].name)}</title>` : ''}<rect x="${b.x + 1}" y="${b.y + 1}" width="${b.w - 1}" height="${b.h - 1}" fill="${i === room ? '#dfc58b25' : '#00000000'}" stroke="${i === room ? '#f0cf8a' : '#8498a6'}" stroke-width=".25"/><text x="${b.x + b.w / 2}" y="${b.y + 3.3}" text-anchor="middle" fill="#e6eeed" font-size="${expanded ? 1.05 : 1.5}">${DECK_ROOMS[i].short}</text></g>`,
    )
    .join('');
  const doors = (town.doors ?? [])
    .map(
      (d) =>
        `<g><title>${esc(d.kind === 'airlock' ? 'Dock airlock' : 'Pressure door')} · ${esc(deckDoorStatus(d))}</title><rect x="${d.x}" y="${d.y}" width="${d.axis === 'x' ? d.length : 1}" height="${d.axis === 'y' ? d.length : 1}" fill="${d.locked || d.powered === false || d.blockedUntil ? '#ed9d79' : d.openness >= 0.92 ? '#7de1d7' : '#d6b87a'}" stroke="#102232" stroke-width=".15"/><text x="${d.x + (d.axis === 'x' ? d.length / 2 : 0.5)}" y="${d.y + (d.axis === 'y' ? d.length / 2 : 0.5) + 0.32}" text-anchor="middle" font-size="1" fill="#102232">${d.locked ? '×' : d.powered === false ? '−' : d.blockedUntil ? '!' : d.openness >= 0.92 ? '◇' : '◆'}</text></g>`,
    )
    .join('');
  const cover = (town.features ?? [])
    .filter((f) => isHidingPlace(f.kind))
    .map((f) => {
      const checkedAt = Math.max(
        -1,
        ...s.actors
          .filter((actor) => actor.id !== s.hider)
          .map((actor) => actor.inspectedPlaces?.[`${a.station}:${f.id}`] ?? -1),
      );
      return `<g><title>${esc(f.label)} · ${checkedAt < 0 ? 'not yet checked' : 'searched ' + Math.floor(s.time - checkedAt) + 's ago; may be occupied again'}</title><path d="M${f.x} ${f.y - 0.6}l.6 .6-.6 .6-.6-.6Z" fill="${checkedAt < 0 ? '#f0cf8a' : '#8fa7b3'}"/>${checkedAt >= 0 ? `<text x="${f.x + 1}" y="${f.y + 0.4}" fill="#b9cdd5" font-size="1.4">✓</text>` : ''}</g>`;
    })
    .join('');
  const hatch = town.features?.find((f) => f.id === 'space-hatch-cargo');
  return `<svg class="local-deck-svg" viewBox="10 2 35 31" role="img" aria-label="${esc(deckRoomName(town, a))}; deck floors, pressure doors, maintenance hatch, shuttle and cover"><path d="${floorPath(town)}" fill="#354957"/>${rooms}${expanded ? town.props.map((p) => `<rect x="${p.x + 0.15}" y="${p.y + 0.15}" width="${(p.w ?? 1) - 0.3}" height="${(p.h ?? 1) - 0.3}" fill="#91a2a955"/>`).join('') : ''}${doors}${hatch?.passage ? `<rect x="${hatch.passage.x - 0.5}" y="${hatch.passage.y - 0.5}" width="1" height="1" fill="${hatch.open ? '#7de1d7' : '#ed9d79'}"><title>Maintenance hatch · ${hatch.open ? 'bypassed' : 'requires bypass kit'}</title></rect>` : ''}${expanded ? cover : ''}<path d="M${town.platform.x - 1} ${town.platform.y}h2l-1 1Z" fill="#e6eaf0"><title>Shuttle access</title></path>${expanded && mate ? `<rect x="${mate.x - 0.55}" y="${mate.y - 0.55}" width="1.1" height="1.1" fill="#f4a29d" stroke="#fff" stroke-width=".15"><title>${mate.id === 1 ? 'Mira' : 'Kit'} · ${esc(mate.goal)}</title></rect>` : ''}${expanded && a.path.length ? `<path d="${a.path.map((p, i) => `${i ? 'L' : 'M'}${p.x} ${p.y}`).join('')}" fill="none" stroke="#dfc58b" stroke-width=".25" stroke-dasharray=".4 .5"/>` : ''}${!expanded && a.path.length ? `<path d="M${a.path.at(-1)!.x} ${a.path.at(-1)!.y - 0.8}l.8 .8-.8 .8-.8-.8Z" fill="#f7dc93"/>` : ''}<g transform="translate(${a.x} ${a.y}) rotate(${a.dir * 90})"><circle r=".7" fill="#2b9fe9" stroke="#f1fbff" stroke-width=".2"/><path d="M0-1.7l-.55 .7h1.1Z" fill="#fff"/></g></svg>`;
}

export function deckOverviewMarkup(s: State, esc: (v: unknown) => string) {
  const a = s.actors[0],
    town = s.world.stations[a.station].local;
  return `<div class="deck-overview">${deckMapSvg(s, esc, true)}<aside><h3>${esc(s.world.stations[a.station].name)}</h3><p>◆ Closed · ◇ Open<br/>Gold diamond: cover<br/>✓ Searched earlier<br/>Coral square: teammate</p><h4>Walk to a room</h4>${town.buildings.map((_, i) => `<div class="deck-room-choice"><button data-action="deck-room" data-index="${i}">${esc(DECK_ROOMS[i].name)}</button>${s.hider !== 0 ? `<button data-action="assign-room" data-index="${i}" aria-label="Assign teammate to ${esc(DECK_ROOMS[i].name)}">Assign</button>` : ''}</div>`).join('')}<button data-action="map">Regional network</button></aside></div>`;
}
