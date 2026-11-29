import type { State, Point } from './types';
import { plannedRoute } from './route-planner';
import { pathfind } from './local';
import { METRO_COLORS, LINE_CODES } from './map-art';
import { mapTravelers } from './map-markers';
import { journeyProgress } from './service-conditions';
import { nextService, serviceNote } from './service-conditions';
import { orrbiMapFrame } from './orrbi';
import type { UIState } from './ui';
import {
  NETWORK_WIDTH,
  networkPoint,
  networkHeight,
  networkServicePath,
  networkRoutePosition,
} from './orbital-geometry';
export {
  NETWORK_WIDTH,
  networkPoint,
  networkHeight,
  networkLayout,
  networkRoutePoints,
  networkRoutePosition,
} from './orbital-geometry';

const names = [
  'Launcher',
  'Credentials',
  'ICCM',
  'Library',
  'Sponsor · SVT',
  'Home Study',
  'HS / PRS',
  'Operations',
  'Update Relay',
  'Observatory',
];
/** Schematic coordinates never replace the geography used to calculate truthful replies. */
export function orbitalNetwork(s: State, u: UIState, esc: (v: unknown) => string, replay = false) {
  const actor = s.actors[0];
  const walk =
    pathfind(s.world.stations[actor.station].local, actor, s.world.stations[actor.station].local.platform)
      .length / s.rules.walkSpeed;
  const legs = replay
    ? []
    : plannedRoute(s.world, actor.station, u.selectedStation, s.time + walk, {
        strategy: u.routeStrategy,
        notBefore: s.time + u.routeDelay,
        firstKind: u.routeFirstKind,
      });
  const height = networkHeight(s),
    zoom = u.mapZoom ?? 1;
  const w = NETWORK_WIDTH / zoom,
    h = height / zoom;
  const cx = Math.max(w / 2, Math.min(NETWORK_WIDTH - w / 2, u.mapCenter?.x ?? NETWORK_WIDTH / 2));
  const cy = Math.max(h / 2, Math.min(height - h / 2, u.mapCenter?.y ?? height / 2));
  const adjacent = new Set(
    s.world.edges
      .filter((e) => e.a === actor.station || e.b === actor.station)
      .map((e) => (e.a === actor.station ? e.b : e.a)),
  );
  const routeStops = legs.length ? [actor.station, ...legs.map((leg) => leg.to)] : [];
  const edges = s.world.edges
    .map((e) => {
      const active = legs.some(
        (l) =>
          l.kind === e.kind &&
          l.line === e.line &&
          ((l.from === e.a && l.to === e.b) || (l.from === e.b && l.to === e.a)),
      );
      const related =
        e.a === actor.station ||
        e.b === actor.station ||
        e.a === u.selectedStation ||
        e.b === u.selectedStation;
      const routeColor = active ? METRO_COLORS[e.line] : related ? '#86bbb7' : '#7d8aa2';
      const dash =
        e.kind === 'walk'
          ? '2 5'
          : e.kind === 'ferry'
            ? '7 4'
            : e.kind === 'bus'
              ? '10 3 2 3'
              : ['', '12 2', '16 3', '16 3 3 3'][e.line % 4];
      return `<path class="railway-route ${active ? 'selected-route' : ''}" d="${networkServicePath(
        s.world,
        e.a,
        e.b,
        e.line,
      )
        .map((p, i) => `${i ? 'L' : 'M'}${p.x} ${p.y}`)
        .join(
          '',
        )}" fill="none" stroke="${METRO_COLORS[e.line]}" style="--route-color:${routeColor};opacity:${active ? 1 : related ? 0.7 : legs.length ? 0.22 : 0.38}" stroke-width="${active ? 5 : related ? 2.5 : 1.5}" stroke-dasharray="${dash}" opacity="${active ? 1 : related ? 0.7 : legs.length ? 0.22 : 0.38}"><title>${LINE_CODES[e.line]} · ${e.kind === 'walk' ? 'walking connection' : 'scheduled orbital service'}</title></path>`;
    })
    .join('');
  const nodes = s.world.stations
    .map((st) => {
      const p = networkPoint(st.id, s.world),
        possible = s.hider === 0 || replay || s.candidates.includes(st.id),
        selected = st.id === u.selectedStation;
      const current = st.id === actor.station;
      const routeIndex = routeStops.indexOf(st.id);
      const important = current || selected || routeIndex >= 0 || adjacent.has(st.id) || zoom > 1.3;
      const shape = st.id % 5;
      const core =
        shape === 0
          ? 'M-8-12H8V12H-8z'
          : shape === 1
            ? 'M-9-6L0-14L9-6V9H-9z'
            : shape === 2
              ? 'M-7-13H7V-6H12V6H7V13H-7V6H-12V-6H-7z'
              : shape === 3
                ? 'M-10-10H10V10H-10zM-5-15H5V-10H-5z'
                : 'M-6-14H6V-7H11V7H6V14H-6V7H-11V-7H-6z';
      const lines = [
        ...new Set(s.world.edges.filter((e) => e.a === st.id || e.b === st.id).map((e) => e.line)),
      ];
      const tint = selected ? '#f1cf79' : possible ? '#a5d3be' : '#7c8298';
      return `<g class="station-node ${current ? 'station-current' : ''} ${routeIndex >= 0 ? 'station-on-route' : ''} ${important ? '' : 'station-secondary'} ${possible ? '' : 'excluded'} ${selected ? 'station-selected' : ''}" data-action="select-station" data-index="${st.id}" tabindex="0" role="button" aria-pressed="${selected}" aria-current="${current ? 'location' : 'false'}" aria-label="${esc(st.name)}${current ? ' · your current station' : ''} · ${possible ? 'possible' : 'ruled out; select for supporting clue'}"><title>${esc(st.name)} · ${lines.map((i) => LINE_CODES[i]).join(' / ')}</title>${current ? `<circle cx="${p.x}" cy="${p.y}" r="28" fill="#63d9de12" stroke="#73dce0" stroke-width="2"/><text class="atlas-current-label" x="${p.x}" y="${p.y + (st.id >= 10 ? 77 : 63)}" text-anchor="middle">YOU ARE HERE</text>` : ''}${routeIndex >= 0 ? `<g class="atlas-route-order"><circle cx="${p.x - 27}" cy="${p.y - 18}" r="9" fill="#f1cf79"/><text x="${p.x - 27}" y="${p.y - 14.5}" text-anchor="middle" fill="#172432">${routeIndex + 1}</text></g>` : ''}<circle class="station-hit" cx="${p.x}" cy="${p.y}" r="36" fill="transparent"/>${selected ? `<path class="station-selection" d="M${p.x - 23} ${p.y - 15}v-7h8m30 0h8v7m0 30v7h-8m-30 0h-8v-7" fill="none" stroke="#f1cf79" stroke-width="2"/>` : ''}<g transform="translate(${p.x} ${p.y})" class="orbital-station-art" fill="${tint}" stroke="#18213a" stroke-width="1.5"><path d="M-19-9h10V8h-10zm28 0h10V8H9z" fill="#506b83"/><path d="M-17-7v13m4-13v13m-4-7h6m20 0h6m-4-6v13m4-13v13" fill="none" stroke="#a2bfbd" stroke-width="1"/><path d="M-9-2H9v4H-9z${core}"/><path d="M-4-9h8v5h-8z" fill="#e4ebcc" stroke="none"/><path d="M-3 5h6v4h-6z" fill="#3b5864" stroke="none"/>${st.id % 3 === 0 ? '<path d="M0-12v-7m-3 0h6" fill="none" stroke="#d7dfbc"/>' : ''}</g><text class="orbital-stop-number" x="${p.x + 22}" y="${p.y - 15}">${possible ? String(st.id + 1).padStart(2, '0') : '×'}</text><rect class="orbital-label-ground" x="${p.x - 61}" y="${p.y + 26}" width="122" height="${st.id >= 10 ? 39 : 23}" rx="2" fill="#171d35" opacity=".88"/><text class="orbital-stop-label" x="${p.x}" y="${p.y + 42}" text-anchor="middle">${names[st.id % 10]}</text>${st.id >= 10 ? `<text class="orbital-annex-label" x="${p.x}" y="${p.y + 58}" text-anchor="middle">Annex ${Math.floor(st.id / 10)}</text>` : ''}</g>`;
    })
    .join('');
  const travelers = mapTravelers(s, replay ? u.replayTime : undefined);
  const markers = travelers
    .map((m) => {
      let p = networkPoint(m.station, s.world);
      const a = s.actors[m.id],
        leg = a.journey[0];
      if (!replay && !m.stale && leg && s.time >= leg.depart && s.time < leg.arrive) {
        const t = journeyProgress(leg, s.time);
        const edge = s.world.edges.find(
          (e) =>
            e.kind === leg.kind &&
            e.line === leg.line &&
            ((e.a === leg.from && e.b === leg.to) || (e.b === leg.from && e.a === leg.to)),
        );
        const reverse = edge?.b === leg.from;
        p = networkRoutePosition(
          networkServicePath(s.world, reverse ? leg.to : leg.from, reverse ? leg.from : leg.to, leg.line),
          reverse ? 1 - t : t,
        );
      }
      const companions = travelers.filter((other) => other.station === m.station && other.id !== 0);
      const dx =
        m.id === 0
          ? -44
          : 44 +
            Math.max(
              0,
              companions.findIndex((other) => other.id === m.id),
            ) *
              32;
      const label = m.id === 0 ? 'You' : m.id === 1 ? 'Mira' : 'Kit';
      return `<g class="map-traveler" data-actor="${m.id}" data-pose="${m.pose}" data-frame="${m.frame}" transform="translate(${p.x} ${p.y})" role="img" aria-label="${label}${m.stale ? ' · last seen ' + Math.floor(s.time - m.time) + 's ago' : ''}"><path d="M0-8L${dx}-12" stroke="#c6d4da"/><g transform="translate(${dx} 0)"><image class="map-character-sprite ${m.id === 0 ? 'player-map-marker' : ''}" href="${orrbiMapFrame(m.id, m.dir, m.frame, m.pose)}" x="-10" y="-24" width="20" height="22.5"/><text y="-26" text-anchor="middle" fill="#eef3ed" font-size="9">${label}${m.stale ? ' ◷' : ''}</text></g></g>`;
    })
    .join('');
  return `<svg class="regional-map orbital-network" viewBox="${cx - w / 2} ${cy - h / 2} ${w} ${h}" role="group" aria-label="Star atlas · stations, flight paths and known crew"><image href="/art/space/atlas-backdrop.png" width="${NETWORK_WIDTH}" height="${height}" preserveAspectRatio="xMidYMid slice"/><rect width="${NETWORK_WIDTH}" height="${height}" fill="#101829" opacity=".44"/>${edges}${nodes}${markers}</svg>`;
}

export function networkControls() {
  return '<nav class="network-controls" aria-label="Network view"><button data-action="network-view" data-value="in" aria-label="Zoom network in">+</button><button data-action="network-view" data-value="out" aria-label="Zoom network out">−</button><button data-action="network-view" data-value="fit" aria-label="Fit network">Fit</button><button data-action="network-view" data-value="player" aria-label="Center on player">You</button><details class="atlas-view-more" data-disclosure="atlas-view-more"><summary>View</summary><div><button data-action="network-view" data-value="left" aria-label="Pan network left">Left</button><button data-action="network-view" data-value="up" aria-label="Pan network up">Up</button><button data-action="network-view" data-value="down" aria-label="Pan network down">Down</button><button data-action="network-view" data-value="right" aria-label="Pan network right">Right</button></div></details></nav>';
}

export function orbitalDepartures(s: State, station: number, esc: (v: unknown) => string) {
  const a = s.actors[0],
    town = s.world.stations[station].local;
  const walk = station === a.station ? pathfind(town, a, town.platform).length / s.rules.walkSpeed : 0;
  const groups = new Map<number, { label: string; departure: number; arrival: number; note: string }[]>();
  for (const edge of s.world.edges.filter((e) => e.a === station || e.b === station)) {
    const to = edge.a === station ? edge.b : edge.a;
    const leg = nextService(s.world, edge, station, to, s.time + walk);
    const options = groups.get(to) ?? [];
    options.push({
      label:
        edge.kind === 'walk'
          ? 'Walkway'
          : edge.kind === 'express'
            ? 'Express shuttle'
            : edge.kind === 'local'
              ? 'Local shuttle'
              : edge.kind === 'bus'
                ? 'Feeder shuttle'
                : 'Orbital ferry',
      departure: leg.depart,
      arrival: leg.arrive,
      note: serviceNote(leg),
    });
    groups.set(to, options);
  }
  return `<div class="orbital-departures">${[...groups]
    .sort((a, b) => Math.min(...a[1].map((v) => v.arrival)) - Math.min(...b[1].map((v) => v.arrival)))
    .map(
      ([to, options]) =>
        `<section class="departure-group"><h5>${esc(s.world.stations[to].name)}</h5>${options
          .sort((a, b) => a.arrival - b.arrival)
          .map(
            (v, i) =>
              `<p><b>${esc(v.label)}${i === 0 ? ' · earliest arrival' : ''}</b><span>Board in ${Math.ceil(v.departure - s.time)}s · arrive ${Math.ceil(v.arrival - s.time)}s from now</span>${v.note ? `<small class="service-delay">${esc(v.note)}</small>` : ''}</p>`,
          )
          .join('')}</section>`,
    )
    .join(
      '',
    )}<p class="fine">${Math.ceil(walk)}s platform walk included. Crossings connect only at numbered stops.</p></div>`;
}
