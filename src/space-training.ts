import type { State } from './types';
import { CHAPTERS } from './academy-content';
import { CARDS } from './cards';
import { inTransit } from './transit';
import { journeyProgress } from './service-conditions';
import { orbitalDeck, ORBITAL_DECK_VERSION } from './orbital-deck';
import { resetInvestigation } from './investigation';
import { orrbiStill, orrbiReady } from './orrbi';
import { walkable, insideBuilding } from './local';
import { buildOrbitalServices } from './orbital-services';
let cabinCrew: HTMLCanvasElement[] = [];
let cabinAccessory = -1;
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
    station.local = orbitalDeck(i);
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
    st.local = orbitalDeck(st.id);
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
  if ((!cabinCrew.length || cabinAccessory !== (s.settings.orrbiAccessory ?? 0)) && orrbiReady()) {
    cabinCrew = [0, 1, 2].map((id) => orrbiStill(id));
    cabinAccessory = s.settings.orrbiAccessory ?? 0;
  }
  const canvas = document.getElementById('journey-canvas') as HTMLCanvasElement;
  if (canvas.width !== 640) canvas.width = 640;
  if (canvas.height !== 360) canvas.height = 360;
  const c = canvas.getContext('2d')!;
  c.reset();
  c.imageSmoothingEnabled = false;
  const r = (x: number, y: number, w: number, h: number, color: string) => {
    c.fillStyle = color;
    c.fillRect(Math.round(x), Math.round(y), w, h);
  };
  r(0, 0, 640, 360, '#080c14');
  r(0, 30, 640, 158, '#030712');
  const shift = s.settings.reducedMotion ? 0 : s.time * 18;
  for (let i = 0; i < 80; i++)
    r(
      (((i * 79 - shift) % 650) + 650) % 650,
      40 + ((i * 43) % 138),
      i % 7 === 0 ? 3 : 1,
      1,
      i % 7 === 0 ? '#768d9f' : '#263b52',
    );
  const progress = journeyProgress(leg, s.time);
  r(430 - progress * 100, 75, 68, 68, '#162c44');
  r(437 - progress * 100, 80, 50, 50, '#28445b');
  r(442 - progress * 100, 84, 18, 13, '#36516a');
  r(0, 0, 640, 28, '#202f40');
  r(0, 24, 640, 7, '#40546b');
  r(0, 188, 640, 172, '#182535');
  for (const x of [0, 156, 312, 468, 624]) {
    r(x, 28, 14, 160, '#405267');
    r(x + 3, 34, 5, 151, '#192736');
  }
  r(0, 184, 640, 6, '#ad8519');
  const party = s.actors.filter(
    (a) =>
      a.id === 0 ||
      (a.id !== s.hider &&
        s.hider !== 0 &&
        a.journey.some((l) => l.from === leg.from && l.to === leg.to && l.depart === leg.depart)),
  );
  const boarding = s.time - leg.depart < 1.2;
  const arriving = leg.arrive - s.time < 1.2;
  view.dataset.stage = boarding ? 'boarding' : arriving ? 'arriving' : 'riding';
  for (const x of [84, 222, 360]) {
    r(x, 238, 40, 36, '#2b3f50');
    r(x + 2, 240, 36, 18, '#627d8e');
    r(x + 3, 242, 34, 14, '#405d70');
    r(x + 1, 270, 38, 7, '#152736');
    r(x + 4, 277, 3, 13, '#0a111c');
    r(x + 33, 277, 3, 13, '#0a111c');
  }
  r(488, 226, 126, 122, '#617c8c');
  r(494, 232, 114, 110, '#122b3d');
  const open = s.settings.reducedMotion
    ? 0
    : boarding
      ? 1 - (s.time - leg.depart) / 1.2
      : arriving
        ? 1 - (leg.arrive - s.time) / 1.2
        : 0;
  r(496, 234, 54 * (1 - open), 106, '#344f64');
  r(552 + 54 * open, 234, 54 * (1 - open), 106, '#344f64');
  r(543, 244, 2, 18, '#dfc58b');
  r(560, 244, 2, 18, '#dfc58b');
  party.forEach((a, i) => {
    const x = 88 + i * 138;
    c.fillStyle = '#050b1477';
    c.beginPath();
    c.ellipse(x + 16, 276, 13, 2.5, 0, 0, Math.PI * 2);
    c.fill();
    const slide = !s.settings.reducedMotion && boarding ? (1 - (s.time - leg.depart) / 1.2) * 20 : 0;
    if (cabinCrew[a.id]) c.drawImage(cabinCrew[a.id], x + slide, 237, 32, 36);
    c.font = 'bold 11px Atkinson, sans-serif';
    c.textAlign = 'center';
    c.fillStyle = '#e6eceb';
    c.fillText(a.id === 0 ? 'YOU' : a.id === 1 ? 'MIRA' : 'KIT', x + 16, 306);
  });
  c.font = 'bold 11px monospace';
  c.fillStyle = '#e4b42b';
  c.textAlign = 'left';
  c.fillText('ORBITAL SHUTTLE / CABIN 03', 20, 17);
  const caption = document.getElementById('journey-caption')!;
  if (!caption.querySelector('.shuttle-caption')) {
    delete caption.dataset.route;
    caption.innerHTML = `<span class="shuttle-caption">SHUTTLE IN TRANSIT</span><h2></h2><p></p><div class="journey-progress"><i></i></div><div class="shuttle-tools"><button data-action="map">Route planner M</button><button data-action="notebook">Notebook N</button><button data-action="cards">Card guide C</button><button data-action="shuttle-forward">Fast-forward to arrival</button></div><div id="shuttle-activity"></div>`;
  }
  const heading = caption.querySelector('h2')!,
    detail = caption.querySelector('p')!;
  const name = s.world.stations[leg.to].name;
  const transfer = actor.journey[1];
  const arrival = `${boarding ? 'Boarding · ' : arriving ? 'Docking · ' : ''}${Math.max(0, Math.ceil(leg.arrive - s.time))}s to arrival${transfer ? ' · Transfer for ' + s.world.stations[transfer.to].name : ' · Final leg'}${party.length > 1 ? ' · Crew aboard' : ''}`;
  if (heading.textContent !== name) heading.textContent = name;
  if (detail.textContent !== arrival) detail.textContent = arrival;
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
