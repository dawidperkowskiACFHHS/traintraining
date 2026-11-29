import type { State, Edge, Town } from './types';
import {
  fieldInvestigation,
  investigationSites,
  investigationTrip,
  researchError,
  searchHint,
} from './investigation';
import { photoData } from './art';
import { pathfind } from './local';
type Escape = (value: unknown) => string;
const placePhotos = new WeakMap<Town, { revision: number; photos: Map<string, string> }>();
export function fieldLeadsMarkup(s: State, esc: Escape, primary = false) {
  const a = s.actors[0],
    inv = s.investigation!;
  if (s.candidates.length === 1 && s.candidates[0] === a.station) {
    const hint = searchHint(s);
    return `<div class="field-leads local-search"><p>${hint ? `${esc(hint.label)} · heard ${Math.ceil(18 - (hint.until - s.time))}s ago. The hider can move.` : 'Choose where your partner searches while you check another route.'}</p><div class="local-assignments">${['Check the courtyard', 'Watch the back exit', 'Search the rooms'].map((label) => `<button class="outline-button" data-action="command" data-value="${label}" aria-pressed="${s.teamCommand === label}">${label}</button>`).join('')}</div><p class="fine">A checked room can be occupied again. At 1:00 and 0:30 remaining, nearby seekers receive a brief sound clue.</p></div>`;
  }
  if (inv.visited.includes(a.station))
    return `<section class="place-check" aria-labelledby="place-title"><h3 id="place-title">Get more radio calls</h3><p>You already checked this district.</p><p class="action-detail">Check one place in another district to refill your radio to 2 calls.</p><button class="${primary ? 'primary' : 'outline'}-button" data-action="map">Choose another district</button></section>`;
  const sites = investigationSites(s);
  const speed = s.rules.walkSpeed * (s.rules.seekerSpeed ?? 1);
  const town = s.world.stations[a.station].local;
  const revision = s.fieldcraft?.revision ?? 0;
  let cache = placePhotos.get(town);
  if (!cache || cache.revision !== revision) {
    cache = { revision, photos: new Map() };
    placePhotos.set(town, cache);
  }
  const places = sites
    .map((site) => {
      const walk = Math.ceil(pathfind(town, a, site).length / speed);
      const reason = researchError(s, site);
      const leaveIn =
        site.closes === undefined ? undefined : Math.max(0, Math.ceil(site.closes - s.time - 5));
      if (!cache!.photos.has(site.id))
        cache!.photos.set(site.id, photoData(s.world.stations[a.station], site.x, site.y, 'position'));
      const shortReason = !site.useful
        ? 'Already known from your clues.'
        : leaveIn !== undefined && reason && /witness|leav/i.test(reason)
          ? leaveIn
            ? `Leaves in ${leaveIn}s · not enough time.`
            : 'Away for this departure.'
          : reason;
      const caption = shortReason || (leaveIn !== undefined ? `Leaves in ${leaveIn}s` : '');
      return `<div class="pictured-place"><button class="place-option" data-action="research" data-value="${site.id}" ${reason ? 'disabled' : ''} aria-label="Walk to ${esc(site.label.toLowerCase())} &amp; check" ${caption ? `aria-describedby="place-${site.id}-reason"` : ''}><img src="${cache!.photos.get(site.id)}" width="88" height="54" alt="${site.id === 'board' ? 'Railway platform' : site.id === 'witness' ? 'Town bench' : 'Scenic viewpoint'} in this district"/><span><strong>${esc(site.id === 'viewpoint' ? 'Viewpoint' : site.label)}</strong><small>${walk}s walk · ${site.seconds}s check</small><b>Walk here &amp; check</b></span></button>${caption ? `<p class="place-unavailable" id="place-${site.id}-reason">${esc(caption)}</p>` : ''}</div>`;
    })
    .join('');
  return `<section class="place-check" aria-labelledby="place-title"><h3 id="place-title">Get clues &amp; calls</h3><p class="action-detail">${a.station === s.start ? 'Check a new district to refill your radio to 2 calls.' : 'Finish one check here to refill your radio to 2 calls.'}</p><div class="pictured-places">${places}</div><p class="check-reward">${a.station === s.start ? 'Here: clue only. ' : 'No radio call needed. '}One check per district; you walk and check automatically.</p></section>`;
}
export function routeDecisionMarkup(
  s: State,
  target: number,
  strategy: 'fastest' | 'buffered' | 'rail',
  esc: Escape,
  delay = 0,
  compact = false,
  firstKind?: Edge['kind'],
) {
  if (!fieldInvestigation(s) || s.phase !== 'search' || s.hider === 0 || s.actors[0].journey.length)
    return '';
  const a = s.actors[0];
  if (target === a.station)
    return `<button class="outline-button full" data-action="field-leads">Check a place for a clue</button>`;
  const trips = investigationSites(s)
    .map((site) => investigationTrip(s, target, site.id, strategy, delay, firstKind))
    .filter((t) => t && t.feasible);
  const trip =
    trips.find((t) => t!.site.id === 'witness') ?? trips.find((t) => t!.site.id === 'viewpoint') ?? trips[0];
  if (!trip || !trip.after.length) return '';
  const delta = Math.max(0, Math.ceil(trip.after.at(-1)!.arrive - trip.direct.at(-1)!.arrive));
  if (compact)
    return `<button class="route-choice-link text-button" data-action="map-tab" data-value="plan">Clue first: ${delta ? `+${delta}s` : 'same arrival'} · compare departures</button>`;
  return `<div class="route-decision"><h4>Leave now or check a place?</h4><p>Get a clue at the ${esc(trip.site.label.toLowerCase())} before leaving.</p><dl><div><dt>Leave now</dt><dd>Arrive in ${Math.ceil(trip.direct.at(-1)!.arrive - s.time)}s</dd></div><div><dt>Clue first</dt><dd>${delta ? `+${delta}s` : 'Same arrival'}${trip.missed ? ' · later departure' : ' · catches this service'}</dd></div></dl><button class="text-button" data-action="research" data-value="${trip.site.id}" data-target="${target}">Walk to ${esc(trip.site.label.toLowerCase())} &amp; check first</button></div>`;
}
export function journeyLeadMarkup(s: State, esc: Escape) {
  const a = s.actors[0],
    next = a.journey[0];
  if (!fieldInvestigation(s) || s.hider === 0 || !next || a.journey.length < 2 || s.phase !== 'search')
    return '';
  const lead = investigationSites(s, next.to, next.arrive).find((p) => p.available && p.useful);
  if (!lead) return '';
  return `<button class="accent-button journey-lead" data-action="stop-for-lead">Get off at ${esc(s.world.stations[next.to].name)} for a clue</button>`;
}
