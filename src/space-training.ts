import type { State } from './types';
import { CHAPTERS } from './academy-content';
import { CARDS } from './cards';
import { inTransit } from './transit';
import { journeyProgress } from './service-conditions';
import { orbitalDeck, ORBITAL_DECK_VERSION } from './orbital-deck';
import { resetInvestigation } from './investigation';
export const SPACE_SAVE_KEY = 'last-stop-space-training-v1';
export function prepareSpaceTraining(
  s: State,
  mode: 'free' | 'story',
  role: 'seeker' | 'hider',
  chapter: number,
) {
  s.training = { mode, role, chapter, gate: '', rewards: [], deckVersion: ORBITAL_DECK_VERSION };
  upgradeOrbitalMechanics(s);
  s.world.stations.forEach((station, i) => {
    const c = CHAPTERS[i % 10];
    station.name = `${c.station}${i >= 10 ? ' Annex' : ''}`;
    station.zone = i < 10 ? 'CORE RING' : 'OUTER RING';
    station.landmark = `${c.station} communications array`;
    station.local = orbitalDeck();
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
  s.world.stations.forEach((st) => (st.local = orbitalDeck()));
  for (const a of s.actors) {
    const t = s.world.stations[a.station].local;
    const feature = t.features?.find((f) => f.id === a.hidingPlace);
    const point =
      feature ?? (a.inside === null ? t.platform : (t.buildings[a.inside]?.interior ?? t.platform));
    Object.assign(a, point && { x: point.x, y: point.y });
    a.path = [];
  }
  s.residents = [];
  s.residentChat = null;
  if (s.fieldcraft) {
    s.fieldcraft.revision++;
    s.fieldcraft.trail = [];
    s.fieldcraft.noises = [];
    s.fieldcraft.heard = {};
  }
  s.training.deckVersion = ORBITAL_DECK_VERSION;
  return true;
}

export function grantFieldTool(s: State) {
  if (!s.training || s.challenge) return;
  const key = `${s.actors[0].station}:${s.training.chapter}:${s.round}`;
  if (s.training.rewards.includes(key) || s.hand.length >= s.handLimit) return;
  const index = s.deck.findIndex((id) => CARDS[id].type === 'tool');
  if (index >= 0) {
    s.hand.push(s.deck.splice(index, 1)[0]);
    s.training.rewards.push(key);
    s.message = 'Field training complete. Equipment issued.';
  }
}
export function renderSpaceJourney(s: State) {
  const actor = s.actors[0],
    leg = actor.journey[0],
    active = inTransit(actor, s.time),
    view = document.getElementById('journey-view')!;
  view.hidden = !active;
  document.body.classList.toggle('on-vehicle', active);
  if (!active || !leg) return;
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
  r(0, 30, 640, 190, '#030712');
  const shift = s.settings.reducedMotion ? 0 : s.time * 18;
  for (let i = 0; i < 80; i++)
    r(
      (((i * 79 - shift) % 650) + 650) % 650,
      40 + ((i * 43) % 170),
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
  r(0, 220, 640, 140, '#182535');
  for (const x of [0, 156, 312, 468, 624]) {
    r(x, 28, 14, 194, '#405267');
    r(x + 3, 34, 5, 181, '#192736');
  }
  r(0, 216, 640, 6, '#ad8519');
  for (let x = 12; x < 630; x += 32) {
    r(x, 244, 22, 45, '#31465c');
    r(x + 3, 246, 16, 22, '#475c70');
    r(x + 2, 274, 18, 10, '#162334');
    r(x + 6, 286, 4, 14, '#0a111c');
  }
  r(235, 275, 170, 65, '#0c1521');
  r(242, 280, 156, 34, '#2d4257');
  for (let x = 250; x < 385; x += 44) {
    r(x, 285, 34, 20, '#071e32');
    r(x + 2, 287, 27, 2, '#168dca');
    r(x + 3, 294, 16, 2, '#b38a1c');
  }
  r(241, 316, 157, 5, '#5c6d7a');
  c.font = 'bold 11px monospace';
  c.fillStyle = '#e4b42b';
  c.textAlign = 'left';
  c.fillText('ORBITAL SHUTTLE / CABIN 03', 20, 17);
  const caption = document.getElementById('journey-caption')!;
  if (!caption.querySelector('.shuttle-caption')) {
    delete caption.dataset.route;
    caption.innerHTML = `<span class="shuttle-caption">SHUTTLE IN TRANSIT</span><h2></h2><p></p><div class="journey-progress"><i></i></div>`;
  }
  const heading = caption.querySelector('h2')!,
    detail = caption.querySelector('p')!;
  const name = s.world.stations[leg.to].name;
  const arrival = `Arrival in ${Math.max(0, Math.ceil(leg.arrive - s.time))} seconds`;
  if (heading.textContent !== name) heading.textContent = name;
  if (detail.textContent !== arrival) detail.textContent = arrival;
  caption.querySelector<HTMLElement>('i')!.style.width = `${progress * 100}%`;
}
