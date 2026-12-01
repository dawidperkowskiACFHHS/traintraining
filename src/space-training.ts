import type { State } from './types';
import { CHAPTERS } from './academy-content';
import { CARDS } from './cards';
import { inTransit } from './transit';
import { journeyProgress } from './service-conditions';
import { orbitalDeck, ORBITAL_DECK_VERSION } from './orbital-deck';
import { resetInvestigation } from './investigation';
import { orrbiReady } from './orrbi';
import { drawShuttleJourney } from './shuttle-art';
import { shuttleManifest, shuttleStage } from './shuttle';
import { walkable, insideBuilding } from './local';
import { buildOrbitalServices } from './orbital-services';
export const SPACE_SAVE_KEY = 'last-stop-space-training-v1';
export function prepareSpaceTraining(
  s: State,
  mode: 'free' | 'story',
  role: 'seeker' | 'hider',
  chapter: number,
) {
  s.training = { mode, role, chapter, gate: '', rewards: [], deckVersion: ORBITAL_DECK_VERSION };
  buildOrbitalServices(s.world);
  upgradeOrbitalMechanics(s);
  s.world.stations.forEach((station, i) => {
    const c = CHAPTERS[i % 10];
    station.name = `${c.station}${i >= 10 ? ' Annex' : ''}`;
    station.zone = i < 10 ? 'CORE RING' : 'OUTER RING';
    station.landmark = `${c.station} communications array`;
    station.local = orbitalDeck(i, s.world.seed);
  });
  const spawn = s.world.stations[s.start].local.platform;
  s.actors.forEach((actor, id) => {
    actor.station = s.start;
    actor.x = spawn.x + (id === 1 ? -1.5 : id === 2 ? 1.5 : 0);
    actor.y = spawn.y;
    actor.inside = null;
    actor.path = [];
    actor.journey = [];
    actor.destination = null;
  });
  s.residents = [];
  s.settings.autoQuestions = false;
}
/** Adopt shared investigation without replacing the match, workshop, evidence or curriculum. */
export function upgradeOrbitalMechanics(s: State) {
  if (!s.training || s.training.mechanicsVersion === 1) return false;
  s.training.mechanicsVersion = 1;
  s.rules.fieldInvestigation = true;
  if (!s.investigation) resetInvestigation(s);
  if (s.phase === 'search' && s.committed !== null && s.committed !== s.start)
    s.candidates = s.candidates.filter((id) => id !== s.start);
  return true;
}
/** Upgrade the local deck without resetting curriculum, cards, match time or global travel. */
export function upgradeOrbitalDecks(s: State) {
  if (!s.training || s.training.deckVersion === ORBITAL_DECK_VERSION) return false;
  const preservePositions = (s.training.deckVersion ?? 0) >= 4;
  const previousDecks = s.world.stations.map((station) => station.local);
  s.world.stations.forEach((st) => {
    const previous = st.local;
    st.local = orbitalDeck(st.id, s.world.seed);
    for (const f of st.local.features ?? []) {
      const old = previous.features?.find((item) => item.id === f.id);
      if (old?.open) {
        f.open = true;
        if (f.passage) st.local.tiles[Math.floor(f.passage.y) * st.local.width + Math.floor(f.passage.x)] = 4;
      }
    }
    st.local.buildings.forEach((b, i) => {
      b.lightsOff = previous.buildings[i]?.lightsOff;
    });
    st.local.doors?.forEach((door) => {
      const old = previous.doors?.find((item) => item.id === door.id);
      if (old)
        for (const key of ['openness', 'holdUntil', 'locked', 'powered', 'blockedUntil'] as const) {
          if (old[key] !== undefined) Object.assign(door, { [key]: old[key] });
        }
    });
  });
  const relocate = (station: number, point: { x: number; y: number }, hidingPlace?: string) => {
    const t = s.world.stations[station].local,
      old = previousDecks[station];
    const room = insideBuilding(old, point);
    const before = room === null ? undefined : old.buildings[room];
    const after = room === null ? undefined : t.buildings[room];
    const feature = t.features?.find((f) => f.id === hidingPlace);
    const proposed =
      feature ??
      (!preservePositions
        ? t.platform
        : before && after
          ? {
              x: after.x + ((point.x - before.x) * after.w) / before.w,
              y: after.y + ((point.y - before.y) * after.h) / before.h,
            }
          : point.y >= old.platform.y - 1
            ? { x: t.platform.x + point.x - old.platform.x, y: t.platform.y + point.y - old.platform.y }
            : point);
    if (walkable(t, proposed.x, proposed.y)) return { x: proposed.x, y: proposed.y };
    const candidates = [];
    for (let y = 0; y < t.height; y++)
      for (let x = 0; x < t.width; x++)
        if (
          walkable(t, x + 0.5, y + 0.5) &&
          (room === null || insideBuilding(t, { x: x + 0.5, y: y + 0.5 }) === room)
        )
          candidates.push({ x: x + 0.5, y: y + 0.5 });
    return (
      candidates.sort(
        (a, b) =>
          Math.hypot(a.x - proposed.x, a.y - proposed.y) - Math.hypot(b.x - proposed.x, b.y - proposed.y),
      )[0] ?? t.platform
    );
  };
  for (const actor of s.actors) {
    Object.assign(actor, relocate(actor.station, actor, actor.hidingPlace));
    actor.path = [];
    actor.inside = insideBuilding(s.world.stations[actor.station].local, actor);
    actor.pursuit = undefined;
    actor.inspection = undefined;
    actor.enterPlace = undefined;
    actor.inspectedPlaces = {};
  }
  for (const effect of s.effects)
    if (effect.target) Object.assign(effect.target, relocate(effect.target.station, effect.target));
  if (s.teamPoint) s.teamPoint = relocate(s.actors[0].station, s.teamPoint);
  if (s.hideSpot) s.hideSpot = relocate(s.committed ?? s.actors[s.hider].station, s.hideSpot);
  s.residents = [];
  s.residentChat = null;
  if (s.investigation) {
    s.investigation.hint = undefined;
    s.investigation.active = undefined;
  }
  if (s.fieldcraft) {
    s.fieldcraft.revision++;
    s.fieldcraft.trail = [];
    s.fieldcraft.noises = [];
    s.fieldcraft.heard = {};
  }
  s.training.deckVersion = ORBITAL_DECK_VERSION;
  return true;
}

export type FieldReward =
  | { status: 'issued'; card: number }
  | { status: 'already-issued' | 'hand-full' | 'no-tool' | 'unavailable' };
export function fieldRewardMessage(reward: FieldReward) {
  return reward.status === 'issued'
    ? `${CARDS[reward.card].title} added to your hand.`
    : reward.status === 'hand-full'
      ? 'Your hand is full; no equipment was added.'
      : reward.status === 'already-issued'
        ? 'Equipment for this assignment was already claimed.'
        : reward.status === 'no-tool'
          ? 'No equipment card is currently available in the deck.'
          : '';
}
export function grantFieldTool(s: State): FieldReward {
  if (!s.training || s.challenge) return { status: 'unavailable' };
  const key = `${s.actors[0].station}:${s.training.chapter}:${s.round}`;
  if (s.training.rewards.includes(key)) return { status: 'already-issued' };
  if (s.hand.length >= s.handLimit) return { status: 'hand-full' };
  const index = s.deck.findIndex((id) => CARDS[id].type === 'tool');
  if (index >= 0) {
    const card = s.deck.splice(index, 1)[0];
    s.hand.push(card);
    s.training.rewards.push(key);
    s.message = 'Field training complete. Equipment issued.';
    return { status: 'issued', card };
  }
  return { status: 'no-tool' };
}
export function renderSpaceJourney(s: State) {
  const actor = s.actors[0],
    leg = actor.journey[0],
    active = inTransit(actor, s.time),
    view = document.getElementById('journey-view')!;
  view.hidden = !active;
  document.body.classList.toggle('on-vehicle', active);
  if (!active || !leg) return;
  if (!orrbiReady()) return;
  const canvas = document.getElementById('journey-canvas') as HTMLCanvasElement;
  if (canvas.width !== 640) canvas.width = 640;
  if (canvas.height !== 360) canvas.height = 360;
  drawShuttleJourney(canvas.getContext('2d')!, s);
  const stage = shuttleStage(s),
    party = shuttleManifest(s),
    progress = journeyProgress(leg, s.time);
  const boarding = stage === 'boarding',
    arriving = stage === 'arriving';
  view.dataset.stage = stage;
  view.dataset.passengers = party.map((a) => a.id).join(',');
  canvas.setAttribute('role', 'img');
  canvas.setAttribute(
    'aria-label',
    'Shuttle cabin: ' +
      party.map((a) => (a.id === 0 ? 'You' : a.id === 1 ? 'Mira' : 'Kit')).join(' and ') +
      (boarding
        ? ' boarding and walking to seats'
        : arriving
          ? ' returning to the airlock'
          : ' seated with safety restraints'),
  );
  const caption = document.getElementById('journey-caption')!;
  if (!caption.querySelector('.shuttle-route')) {
    delete caption.dataset.route;
    caption.innerHTML = `<div class="shuttle-route"><h2></h2><p></p><p class="shuttle-manifest"></p></div><div class="journey-progress"><i></i></div><div class="shuttle-tools"><button data-action="shuttle-forward">Fast-forward to arrival</button><details class="shuttle-more"><summary>During the flight</summary><div><button data-action="map">Star atlas · M</button><button data-action="notebook">Notebook · N</button><button data-action="cards">Card guide · C</button></div></details></div><div id="shuttle-activity"></div>`;
  }
  const heading = caption.querySelector('h2')!,
    detail = caption.querySelector('p')!;
  const name = s.world.stations[leg.to].name;
  const transfer = actor.journey[1];
  const arrival = `${boarding ? 'Boarding · ' : arriving ? 'Docking · ' : ''}${Math.max(0, Math.ceil(leg.arrive - s.time))}s to arrival${transfer ? ' · Transfer for ' + s.world.stations[transfer.to].name : ' · Final leg'}${party.length > 1 ? ' · Crew aboard' : ''}`;
  if (heading.textContent !== name) heading.textContent = name;
  if (detail.textContent !== arrival) detail.textContent = arrival;
  const forward = caption.querySelector<HTMLButtonElement>('[data-action=shuttle-forward]')!;
  const forwardLabel = s.paused ? 'Resume & fast-forward' : 'Fast-forward to arrival';
  if (forward.textContent !== forwardLabel) forward.textContent = forwardLabel;
  const manifest = caption.querySelector('.shuttle-manifest')!;
  const seating =
    (party.length === 1
      ? 'Travelling alone'
      : party.map((a) => (a.id === 0 ? 'You' : a.id === 1 ? 'Mira' : 'Kit')).join(' & ') + ' aboard') +
    ' · ' +
    (boarding ? 'Finding a seat' : arriving ? 'Returning to the airlock' : 'Seated · restraints secure');
  if (manifest.textContent !== seating) manifest.textContent = seating;
  const paperwork = s.hider !== 0 && s.effects.find((e) => e.card === 2);
  const activity = caption.querySelector<HTMLElement>('#shuttle-activity')!;
  const symbols = ['▲', '●', '◆', '☂'];
  const activityKey = paperwork
    ? `${paperwork.until}:${paperwork.input?.join(',')}:${Math.ceil(s.time)}:${s.paused}`
    : '';
  if (activity.dataset.task !== activityKey) {
    activity.dataset.task = activityKey;
    activity.innerHTML = paperwork
      ? `<strong>Match the three stamps · clock ${s.paused ? 'paused' : 'running'}</strong><p class="shuttle-stamps">${(paperwork.puzzle ?? [0, 1, 2]).map((v, i) => `<span class="${i < (paperwork.input?.length ?? 0) ? 'stamped' : ''}">${symbols[v]}</span>`).join('')}</p><div class="shuttle-stamp-buttons">${symbols.map((v, i) => `<button data-action="stamp" data-index="${i}" aria-label="Cabin stamp ${['triangle', 'circle', 'diamond', 'umbrella'][i]}">${v}</button>`).join('')}<button data-action="solve-forms" ${s.time < paperwork.until - 20 || paperwork.input?.length !== 3 ? 'disabled' : ''}>Submit stamps</button></div><small>${Math.max(0, Math.ceil(paperwork.until - 20 - s.time))}s until submission · ${Math.ceil(paperwork.until - s.time)}s until expiry</small>`
      : '';
  }
  caption.querySelector<HTMLElement>('i')!.style.width = `${progress * 100}%`;
}
