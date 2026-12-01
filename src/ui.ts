import { mapMarkerMarkup } from './map-markers';
import { hidingPressure, hidingOptions } from './hiding-pressure';
import { cardReading } from './card-reading';
import { cardArtwork } from './card-art';
import { plannedRoute, routeForecast, type TravelPlan } from './route-planner';
import {
  fieldInvestigation,
  investigationSites,
  questionAlternatives,
  searchHint,
  teamCommandLabel,
  investigationRestriction,
} from './investigation';
import { questionPresentation, orbitalCopy } from './orbital-language';
import { fieldLeadsMarkup, routeDecisionMarkup, journeyLeadMarkup } from './investigation-ui';
import { watchReveals, revealMoment } from './round-reveal';
import { nearbyResident } from './residents';
import { focusedStationTarget, stationTargets } from './station-interactions';
import { fieldPouchMarkup } from './field-pouch';
import { nearbyFeatures, teamChasing, stationWorkshop } from './fieldcraft';
import { fieldPanel, fieldAction, challengeMenu, breakdownMarkup, curseTask } from './field-ui';
import { fieldObjectImage } from './field-art';
import { TRANSPORT, stationType, stationServices } from './transport';
import { nextService } from './service-conditions';
import { challengeSpec } from './challenges';
import { serviceNote, serviceStop } from './service-conditions';
import { PLAYBACK_SPEEDS } from './playback';
import { watchCaptures, captureMoment } from './capture-presentation';
import { answerTool } from './answer-tool';
import { FORMATS, DIFFICULTIES } from './session';
import { coachMarkup } from './coach';
import { valueAt } from './questions';
import { answerChallenge } from './answer-challenge';
import { VERSION } from './release';
import { gameShell } from './layout';
import type { State, Category, Card, Edge } from './types';
import { CARDS, cardLegal, bonusScore } from './cards';
import { QUESTIONS, CATEGORIES, questionLegal } from './questions';
import { KIND_NAMES, LINE_NAMES, route } from './world';
import { NAMES, visibleEvent, suggestedQuestion } from './simulation';
import { pathfind, coverAt } from './local';
import { canTag, stealthState } from './stealth';
import {
  metroLandscape,
  metroRoute,
  metroLineLabels,
  stationLabels,
  METRO_COLORS,
  LINE_CODES,
} from './map-art';
import { photoData, avatarArt, playerCanvas, characterCanvas } from './art';
import { orrbiPortrait, orrbiStill, ORRBI_ACCESSORIES } from './orrbi';
import { deckRoomName } from './orbital-presentation';
import { stationAssignmentActive, stationAssignmentStatus } from './station-assignment';
import {
  deckMapMarkup,
  spaceToolsMarkup,
  spaceEvidenceMarkup,
  spaceInteractionDetail,
  spaceClockMarkup,
  spacePauseMarkup,
} from './space-hud';
import { deckOverviewMarkup } from './deck-map';
import { inTransit } from './transit';
import { measureWork } from './runtime-profile';
import { patchChildren } from './dom-patch';
import { orbitalNetwork, networkControls, orbitalDepartures } from './orbital-network';
import { type Appearance } from './appearance';
import { characterEditor } from './character-editor';
import { ollamaSettings, ollamaStatus } from './ollama';
export const esc = (s: unknown) =>
  String(s).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
  );
export const clock = (t: number) =>
  `${Math.floor(Math.max(0, t) / 60)
    .toString()
    .padStart(2, '0')}:${Math.floor(Math.max(0, t) % 60)
    .toString()
    .padStart(2, '0')}`;
let spacePresentation = false;
export const icon = (name: string, size = 20) => {
  if (spacePresentation && name === 'chevron') return '';
  const paths: Record<string, string> = {
    bus: 'M4 4h16v14H4zM4 12h16M7 18v3m10-3v3M7 7h10M7 15h1m8 0h1',
    bullet:
      'M2 17h19c1 0 1.5-1 .5-2L15 8c-2-2-4-3-7-3H2m1 3h5l4 4H3m12-2 4 4M2 14h12M5 17l-2 4m14-4 3 4M1 21h22',
    ferry: 'M3 14l3 6h12l3-6-9-3zM7 12V5h10v7M9 5V2',
    walk: 'M14 5a2 2 0 1 0 0-4a2 2 0 0 0 0 4M12 7l-3 6 4 3-2 6M12 7l4 5h4M10 9l-4 3H3M9 13l-3 8M13 16l5 5',
    train: 'M5 3h14v13H5zM8 7h3v4H8zm5 0h3v4h-3zM7 20l2-4m8 4l-2-4M5 13h14',
    map: 'M3 5l6-2l6 2l6-2v16l-6 2l-6-2l-6 2zm6-2v16m6-14v16',
    book: 'M3 4q5-2 9 1q4-3 9-1v15q-5-2-9 1q-4-3-9-1zm9 1v15',
    search: 'M16 16l6 6M19 10a8 8 0 1 1-16 0a8 8 0 0 1 16 0',
    cards: 'M7 5l12-2l3 15l-12 2zm-4 1v15h11',
    team: 'M4 20v-3q0-5 5-5t5 5v3m1-7q6-2 6 5v2M12 6a3 3 0 1 1-6 0a3 3 0 0 1 6 0m8 1a3 3 0 1 1-6 0a3 3 0 0 1 6 0',
    settings:
      'M12 8a4 4 0 1 1 0 8a4 4 0 0 1 0-8m0-6v4m0 12v4M2 12h4m12 0h4M5 5l3 3m8 8l3 3M5 19l3-3M16 8l3-3',
    save: 'M4 3h14l3 3v15H3V3zm3 0v7h10V3M7 21v-8h10v8',
    pause: 'M8 4v16m8-16v16',
    play: 'M7 3l14 9l-14 9z',
    chevron: 'M8 4l8 8l-8 8',
    collapse: 'M5 8l7 7l7-7',
    expand: 'M5 16l7-7l7 7',
    check: 'M4 12l5 5L20 6',
    close: 'M5 5l14 14M19 5L5 19',
    pin: 'M12 22s8-8 8-14a8 8 0 1 0-16 0c0 6 8 14 8 14m0-17a3 3 0 1 1 0 6a3 3 0 0 1 0-6',
    ticket: 'M3 5h18v5q-4 2 0 4v5H3v-5q4-2 0-4zm12 0v14',
    flag: 'M5 22V3m0 0q5-3 10 0t7 0v11q-4 3-8 0t-9 0',
    bag: 'M8 6V3h8v3M5 6h14l2 15H3zm0 6h14M9 11v3m6-3v3',
    help: 'M9 7a4 4 0 1 1 6 4q-3 1-3 5m0 3v1M12 2a10 10 0 1 1 0 20a10 10 0 0 1 0-20',
    photo: 'M3 7h5l2-3h5l2 3h4v13H3zm9 3a4 4 0 1 1 0 8a4 4 0 0 1 0-8',
    sound: 'M3 9h4l6-5v16l-6-5H3zm14-2q7 5 0 10',
    trophy: 'M7 3h10v9q-5 8-10 0zm0 2H3q0 8 5 7m9-7h4q0 8-5 7m-4 3v6m-5 0h10',
    leaf: 'M5 20Q0 4 21 3q0 20-16 17m0 0L17 7',
    compare: 'M3 7h7v7H3zM14 10h7v7h-7zM7 3h10m-3-3l3 3-3 3M17 21H7m3-3l-3 3 3 3',
    ruler: 'M3 17L17 3l4 4L7 21zM7 13l3 3m1-7l3 3m1-7l3 3',
    radar: 'M12 12l7-7M12 3a9 9 0 1 0 9 9M12 7a5 5 0 1 0 5 5M12 11a1 1 0 1 0 1 1',
    thermometer: 'M9 14V5a3 3 0 0 1 6 0v9a5 5 0 1 1-6 0m3-7v11m5-11h3m-3 4h3',
    compass: 'M12 2a10 10 0 1 0 0 20a10 10 0 0 0 0-20m4 6l-2 6-6 2 2-6z',
  };
  return `<svg class="game-icon icon-${esc(name)}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name] || paths.flag}"/></svg>`;
};
const serviceGlyph = (kind: string) =>
  kind === 'express' ? 'bullet' : ['bus', 'ferry', 'walk'].includes(kind) ? kind : 'train';
function visibleChoices(
  label: string,
  action: string,
  selected: string,
  choices: [string, string, string?][],
  className = '',
) {
  return `<fieldset class="visible-choices ${className}"><legend>${esc(label)}</legend><div>${choices.map(([value, name, glyph]) => `<button type="button" data-action="${action}" data-value="${esc(value)}" aria-pressed="${value === selected}"${glyph ? ` aria-label="${esc(name)}"` : ''}>${glyph ? icon(glyph, 18) : ''}<span>${esc(name)}</span></button>`).join('')}</div></fieldset>`;
}
function historyTimeline(id: string, label: string, count: number, index: number, description: string) {
  if (!count) return '';
  return `<label class="entry-timeline" for="${id}"><span>${esc(label)}<output>${index + 1} / ${count}</output></span><input class="entry-scrubber" id="${id}" type="range" min="0" max="${Math.max(0, count - 1)}" step="1" value="${index}" aria-valuetext="${esc(description)}" ${count < 2 ? 'disabled' : ''}/></label>`;
}
function replayEventPicker(s: State, u: UIState) {
  const events = s.results.at(-1)?.events.filter((e) => e.type !== 'position') ?? [];
  const at = u.replayEventIndex ?? events.reduce((at, event, i) => (event.time <= u.replayTime ? i : at), 0);
  const index = Math.min(at, events.length - 1),
    event = events[index];
  return (
    historyTimeline('replay-event', 'Event timeline', events.length, index, event?.text ?? '') +
    (event ? `<p class="replay-event-caption">${clock(event.time)} · ${esc(event.text)}</p>` : '')
  );
}
export type Panel =
  | 'pouch'
  | 'deck'
  | 'new'
  | 'map'
  | 'questions'
  | 'notebook'
  | 'team'
  | 'credits'
  | 'tools'
  | 'settings'
  | 'appearance'
  | 'tutorial'
  | 'cards'
  | 'card'
  | 'reward'
  | 'overflow'
  | 'reaction'
  | 'results'
  | 'reunion'
  | 'replay'
  | 'field'
  | 'challenges'
  | 'puzzle'
  | 'hiding-plan'
  | null;
export function panelClockPaused(s: State, panel: Panel) {
  return (
    s.paused ||
    !['headstart', 'search'].includes(s.phase) ||
    (s.hider === 0 && !s.autoHuman && !!(s.pending || s.rewards.length || s.hand.length > s.handLimit)) ||
    (!!panel &&
      panel !== 'puzzle' &&
      (s.settings.panelPause ||
        ['new', 'settings', 'appearance', 'tutorial', 'results', 'replay', 'tools'].includes(panel)))
  );
}
export interface UIState {
  toastPanel?: Panel;
  roleIntroKey?: string;
  roleIntroUntil?: number;
  answerPreparedKey?: string;
  panel: Panel;
  selectedStation: number;
  mapZoom?: number;
  mapCenter?: { x: number; y: number };
  mapTab: 'journey' | 'departures' | 'station' | 'services' | 'plan' | 'options';
  settingsTab: string;
  notebookTab: string;
  evidenceIndex: number;
  diaryIndex: number;
  fieldTab: string;
  departureKind: string;
  routeStrategy: TravelPlan['strategy'];
  routeFirstKind?: Edge['kind'];
  routeDelay: number;
  category: Category;
  investigationQuestion?: string;
  investigationCategory?: Category;
  selectedCard: number;
  extra: number[];
  reward: number[];
  rewardCard: number | null;
  libraryCard: number | null;
  tutorialPage: number;
  replayTime: number;
  replayEventIndex?: number;
  mapPurpose?: 'meeting' | 'note';
  toast: string;
  hasSave: boolean;
  hasAcademySave?: boolean;
  remap: string | null;
  notebookOpen: boolean;
  trayOpen: boolean;
  handPreview: boolean;
  handNavigation: boolean;
  appearanceDraft: Appearance | null;
  appearanceReturn: Panel;
  previewAnimated: boolean;
  newGameDraft: { seed: string; size: string; mode: string; pace?: string; difficulty?: string } | null;
  sprintToggle: boolean;
  ollamaExpanded: boolean;
  setupOpen: boolean;
  setupView?: 'journey' | 'rules' | 'world';
  disclosures: Record<string, boolean>;
}
export const initialUI = (): UIState => ({
  panel: 'new',
  selectedStation: 0,
  mapTab: 'journey',
  settingsTab: 'general',
  notebookTab: 'clues',
  evidenceIndex: -1,
  diaryIndex: -1,
  fieldTab: 'objects',
  departureKind: 'local',
  routeStrategy: 'fastest',
  routeDelay: 0,
  category: 'Matching',
  selectedCard: 0,
  extra: [],
  reward: [],
  rewardCard: null,
  libraryCard: null,
  tutorialPage: 0,
  replayTime: 0,
  toast: '',
  hasSave: false,
  remap: null,
  notebookOpen: false,
  trayOpen: false,
  handPreview: false,
  handNavigation: false,
  appearanceDraft: null,
  appearanceReturn: null,
  previewAnimated: true,
  newGameDraft: null,
  sprintToggle: false,
  ollamaExpanded: false,
  setupOpen: false,
  disclosures: {},
});
export function shell() {
  return gameShell(icon);
}
const markup = new Map<string, string>();
const set = (id: string, html: string) => {
  if (spacePresentation)
    html = html
      .replace(/Bullet train/g, 'Express shuttle')
      .replace(/Local train/g, 'Local shuttle')
      .replace(/Compare trains, buses & ferries/g, 'Compare orbital services')
      .replace(/\/art\/cards\/(\d+)\.webp/g, '/art/space/cards/$1.png')
      .replace(/🧐/g, 'M')
      .replace(/😎/g, 'K')
      .replace(/Walk to platform &amp; travel|Walk to platform & travel/g, 'Walk to dock and board');
  if (markup.get(id) === html) return;
  const el = document.getElementById(id)!,
    active = document.activeElement as HTMLElement | null;
  let focus = '';
  if (['overlay', 'time-tools', 'context-prompt'].includes(id) && active?.closest('#' + id)) {
    if (active.id) focus = '#' + CSS.escape(active.id);
    else if (active.dataset.action)
      focus = `[data-action="${CSS.escape(active.dataset.action)}"]${active.dataset.index !== undefined ? `[data-index="${active.dataset.index}"]` : ''}${active.dataset.value ? `[data-value="${CSS.escape(active.dataset.value)}"]` : ''}`;
  }
  if (
    id === 'overlay' &&
    el.dataset.panel === 'map' &&
    el.querySelector('.map-body') &&
    /class="map-body(?: |")/.test(html)
  ) {
    const template = document.createElement('template');
    template.innerHTML = html;
    patchChildren(el, template.content);
  } else el.innerHTML = html;
  markup.set(id, html);
  const restore = focus ? el.querySelector<HTMLElement>(focus) : null;
  if (restore) {
    if (restore !== document.activeElement) restore.focus({ preventScroll: true });
  } else if (id === 'overlay' && html)
    el.querySelector<HTMLElement>('button:not(:disabled),input,select,[role=button]')?.focus({
      preventScroll: true,
    });
};
export const handExpanded = (s: State, u: UIState) =>
  s.hider === 0 &&
  s.hand.length > 0 &&
  !!(u.trayOpen || u.handPreview || (s.coach?.step === 4 && !s.coach.usedCard));
function smallCard(
  c: Card,
  index: number,
  action = 'inspect',
  selected = false,
  fanCount = 0,
  preview = false,
) {
  const offset = index - (fanCount - 1) / 2;
  const fanStyle = fanCount
    ? `style="--fan-slot:${offset};--fan-angle:${offset * 5}deg;--fan-arc:${Math.abs(offset) * 8}px;--fan-order:${index}"`
    : '';
  return `<button class="travel-card ${c.type} ${selected ? 'selected' : ''} ${preview ? 'preview' : ''}" data-action="${action}" data-index="${index}" ${fanStyle} aria-label="${esc(c.title)}" ${action === 'reward-pick' ? `aria-pressed="${selected}" aria-expanded="${preview}"` : ''}><div class="card-top"><span>${icon(c.type === 'curse' ? 'flag' : c.type === 'tool' ? 'cards' : 'trophy', 12)} ${c.type}</span>${c.duration || c.reaction ? `<b>${c.type === 'bonus' ? '+' : ''}${c.duration ? c.duration + 's' : 'React'}</b>` : ''}</div><img src="${spacePresentation ? '/art/space/cards/' + c.id + '.png' : cardArtwork(c)}" alt=""/><div class="card-copy"><strong>${esc(c.title)}</strong><p>${esc(c.summary)}</p></div><span class="card-cost">${c.cost ? 'Discard ' + c.cost + ' extra' : c.type === 'bonus' ? 'Retain to score' : c.reaction ? 'Question reaction' : 'No extra cost'}</span><span class="card-selection">${icon('check', 16)}</span></button>`;
}
function cardRules(c: Card) {
  const reading = cardReading(c);
  return `<dl class="card-rule-sections">${[
    ['Effect', c.summary],
    ['Who it affects', reading.affects],
    ['How to clear it', reading.clear],
    ['Duration', reading.duration],
    ['Cost', reading.cost],
  ]
    .map(([label, value]) => `<div><dt>${label}</dt><dd>${esc(value)}</dd></div>`)
    .join(
      '',
    )}</dl><details class="full-card-rules" data-disclosure="full-rules-${c.id}"><summary>Full rules</summary><p class="card-rule-text">${esc(c.rules)}</p></details>`;
}
function cardFacts(c: Card) {
  return `<ul class="card-facts" aria-label="Card details"><li class="${c.type}">${icon(c.type === 'curse' ? 'flag' : c.type === 'bonus' ? 'trophy' : 'cards', 15)} ${c.type}</li>${c.reaction ? '<li>Question reaction</li>' : c.slot ? '<li>' + esc(c.slot) + '</li>' : ''}</ul>`;
}
function cardNote(c: Card) {
  return `<details class="card-note" data-disclosure="card-note"><summary>Card note</summary><blockquote>${esc(c.flavor)}</blockquote></details>`;
}
function effectMarkup(s: State, hider: boolean) {
  const curses = s.effects
    .map((e) => {
      const place =
        e.card === 1
          ? 'bridge'
          : e.card === 0
            ? 'attraction'
            : e.card === 8
              ? 'scenic spot'
              : e.card === 9
                ? 'station bench'
                : e.card === 11
                  ? 'runaway suitcase'
                  : 'marked target';
      const required = e.card === 1 ? 15 : [0, 9].includes(e.card) ? 20 : 0;
      const stage = e.target
        ? e.progress > 0
          ? 'Stay ' + Math.floor(e.progress) + ' / ' + required + 's'
          : 'Go to ' + place
        : e.card === 2
          ? 'Match the three stamps'
          : e.card === 5
            ? e.category + ' questions locked'
            : e.card === 10
              ? e.charges + ` question${e.charges === 1 ? '' : 's'} left`
              : 'Wait for the curse to end';
      return (
        '<button class="effect" data-action="effect" data-index="' +
        e.card +
        '"><span class="effect-icon">!</span><span><b>' +
        CARDS[e.card].title +
        '</b><small>' +
        stage +
        ' · ' +
        Math.ceil(e.until - s.time) +
        's left</small>' +
        (e.target ? '<progress value="' + e.progress + '" max="' + (required || 1) + '"></progress>' : '') +
        '</span>' +
        icon('chevron', 13) +
        '</button>'
      );
    })
    .join('');
  const tools = hider
    ? `${s.doubleDip ? '<div class="effect tool-status"><span class="effect-icon">✦</span><span><b>Double Dip ready</b><small>Next answered question earns two rewards</small></span></div>' : ''}${s.revealUntil > s.time ? `<div class="effect tool-status"><span class="effect-icon">✦</span><span><b>Seekers revealed</b><small>${Math.ceil(s.revealUntil - s.time)}s of live map positions</small></span></div>` : ''}`
    : '';
  return curses || tools ? `${curses}${tools}` : '';
}
const notices = new WeakMap<State, { count: number; text: string; until: number; clue: boolean }>();
export function paint(s: State, u: UIState) {
  if (!s.world.stations[u.selectedStation]) u.selectedStation = s.actors[0].station;
  spacePresentation = !!s.training;
  watchCaptures(s);
  watchReveals(s);
  const capture = captureMoment(s);
  const revealing = revealMoment(s);
  if (revealing) u.panel = 'reunion';
  else if (u.panel === 'reunion') u.panel = 'results';
  const startingCapture = !!capture && !document.body.classList.contains('capture-active');
  document.body.classList.toggle('capture-active', !!capture);
  set(
    'capture-moment',
    capture
      ? `<div class="capture-banner"><h2>TAG!</h2><p>${capture.hider === 0 ? `${NAMES[capture.tagger]} caught you!` : `${capture.tagger === 0 ? 'You' : NAMES[capture.tagger]} caught ${NAMES[capture.hider]}!`}</p><p class="capture-cause">${esc(capture.explanation)}</p><span>Hidden for ${clock(s.results.at(-1)?.survival ?? 0)}</span><button id="capture-continue" data-action="results">Review capture ${icon('chevron', 16)}</button></div>`
      : '',
  );
  if (capture) u.panel = null;
  if (startingCapture) document.getElementById('capture-continue')?.focus({ preventScroll: true });
  document.body.classList.toggle('panel-open', !!u.panel);
  document.body.classList.toggle(
    'compact-tools-open',
    !!u.panel &&
      ['questions', 'notebook', 'team', 'puzzle', 'reaction', 'card', 'reward', 'hiding-plan'].includes(
        u.panel,
      ),
  );
  const notice = notices.get(s) ?? { count: s.events.length, text: '', until: 0, clue: false };
  if (notice.count > s.events.length) notice.count = 0;
  const important = s.events
    .slice(notice.count)
    .filter(
      (event) =>
        visibleEvent(s, event) &&
        ['answer', 'curse', 'arrival', 'observation', 'phase', 'warning'].includes(event.type),
    );
  const latest =
    [...important].reverse().find((event) => event.type === 'warning' || event.type === 'phase') ??
    [...important].reverse().find((event) => event.type === 'answer' || event.type === 'curse') ??
    important.at(-1);
  if (latest) {
    const clue = s.evidence.at(-1);
    notice.text =
      latest.type === 'answer' && clue
        ? `Reply: ${clue.answer}. ${clue.excluded.length} ruled out · ${s.candidates.length} districts left.`
        : latest.text;
    notice.clue = latest.type === 'answer';
    notice.until = performance.now() + 8500;
  }
  notice.count = s.events.length;
  notices.set(s, notice);
  const noticeActive = performance.now() < notice.until && !(s.training && notice.clue);
  set(
    'game-notice',
    noticeActive
      ? `<div class="game-notice"><span>${esc(notice.text)}</span>${notice.clue && s.hider !== 0 ? '<button data-action="map">See clue on map</button>' : ''}</div>`
      : '',
  );
  const hider = s.hider === 0,
    a = s.actors[0],
    st = s.world.stations[a.station],
    search = s.phase === 'search',
    active = ['headstart', 'search'].includes(s.phase),
    head = s.phase === 'headstart',
    time = head
      ? s.rules.headStart - (s.time - s.phaseAt)
      : search
        ? s.time - s.searchAt
        : s.results.at(-1)?.survival || 0;
  document.body.dataset.role = hider ? 'hider' : 'seeker';
  document.body.dataset.fastForward = String(active && !s.paused && s.speed > 1);
  set('space-minimap', s.training ? deckMapMarkup(s, esc) : '');
  set('space-equipment', s.training ? spaceToolsMarkup(s, esc, icon) : '');
  set('space-evidence', s.training ? spaceEvidenceMarkup(s, esc, icon) : '');
  document.body.classList.toggle('travel-planned', !!a.journey.length || a.destination !== null);
  const roleKey = `${s.world.seed}:${s.round}:${s.hider}`;
  if (!u.panel && !s.coach && head && s.time - s.phaseAt < 8 && u.roleIntroKey !== roleKey) {
    u.roleIntroKey = roleKey;
    u.roleIntroUntil = performance.now() + 6500;
  }
  if (u.panel) u.roleIntroUntil = 0;
  const showRole = !u.panel && performance.now() < (u.roleIntroUntil ?? 0);
  document.body.classList.toggle('role-intro-open', showRole);
  set(
    'role-intro',
    showRole
      ? `<div class="role-intro-card ${hider ? 'hider' : 'seeker'}">${icon(hider ? 'leaf' : 'search', 24)}<div><strong class="role-intro-title">You are the ${hider ? 'HIDER' : 'SEEKER'}</strong><p>${hider ? 'Leave the starting town, choose a district, then find cover.' : fieldInvestigation(s) ? `Find ${NAMES[s.hider]}. Start with two radio calls; check places for clues as you travel.` : `Find ${NAMES[s.hider]}. Follow clues, travel together, then get close to tag.`}</p></div></div>`
      : '',
  );
  document.body.classList.toggle('human-seeker', !hider);
  document.body.classList.toggle('notebook-open', u.notebookOpen);
  if (!hider) u.trayOpen = u.handPreview = u.handNavigation = false;
  const expanded = handExpanded(s, u);
  document.body.classList.toggle('tray-collapsed', !expanded);
  document.body.classList.toggle('hand-open', expanded);
  set(
    'player-avatar',
    `<button class="avatar-button" data-action="${s.training ? 'academy' : 'appearance'}" aria-label="${s.training ? 'Field manual' : 'Customize character'}" title="${s.training ? 'Field manual [F1]' : 'Customize character [V]'}"><img class="player-portrait" src="${s.training ? orrbiPortrait() : avatarArt(s.appearance).portrait}" alt="${s.training ? 'Your ORRBI' : 'Your traveler'}"/></button>`,
  );
  document.getElementById('live-notebook')!.hidden = !u.notebookOpen;
  const trayToggle = document.querySelector<HTMLButtonElement>('[data-action=toggle-tray]')!;
  trayToggle.disabled = !s.hand.length;
  trayToggle.setAttribute('aria-expanded', String(expanded));
  trayToggle.setAttribute('aria-label', expanded ? 'Collapse card tray' : 'Expand card tray');
  const parts = s.training ? undefined : stationWorkshop(s);
  set(
    'role-compact',
    `<span class="hud-role ${hider ? 'hider' : 'seeker'}">${icon(hider ? 'leaf' : 'search', 17)}<strong>${hider ? 'HIDER' : 'SEEKER'}</strong>${s.mode === 'hider' || s.mode === 'seeker' ? '<small class="practice-mode">Practice</small>' : ''}<span class="role-job">${s.mode === 'hider' || s.mode === 'seeker' ? 'Practice · one turn' : hider ? 'Stay unseen' : `Find ${NAMES[s.hider]}`}</span></span>${parts ? `<small class="station-pocket" title="Optional workshop recipe: 1 alloy + 1 wire makes a bypass kit for the Cargo / Crew maintenance hatch.">Alloy ${parts.alloy} · Wire ${parts.wire} · Kits ${parts.kits}</small>` : ''}`,
  );
  for (const button of document.querySelectorAll<HTMLElement>('.rail-nav [data-action]')) {
    const selected = button.dataset.action === u.panel;
    button.classList.toggle('selected', selected);
    button.setAttribute('aria-pressed', String(selected));
  }
  set(
    'match-status',
    `<span class="match-main">Set ${s.set} <span class="soft-dot">/</span> Turn ${(s.round % 3) + 1} of 3</span><span class="score-mini">${NAMES.map((n, i) => `<span class="player-score p${i}">${n} <b>${s.totals[i]}</b></span>`).join('')}</span>`,
  );
  set(
    'location',
    s.training
      ? `<div><h1>${inTransit(a, s.time) ? 'Aboard shuttle' : esc(deckRoomName(st.local, a))}</h1><span>${inTransit(a, s.time) ? 'To ' + esc(s.world.stations[a.journey[0].to].name) : 'Deck ' + String(a.station + 1).padStart(2, '0') + ' · ' + esc(st.name)}</span></div>`
      : `<span class="location-icon">${icon('pin', 22)}</span><div><h1>${esc(st.name)}</h1><span>${KIND_NAMES[st.kind]} <i>·</i> ${esc(st.zone)}</span></div>`,
  );
  set(
    'time-tools',
    s.training
      ? spaceClockMarkup(s, search ? s.rules.searchCap - time : time, esc, icon)
      : `<div class="clock-label"><span>${s.paused ? 'Paused' : head ? 'Head start remaining' : search ? 'Search elapsed' : s.phase === 'preparation' ? 'Ready' : 'Turn complete'}${s.speed !== 1 ? ' · ' + (s.speed > 1 ? 'Fast forward ' : '') + s.speed + '×' : ''}</span><strong class="${head && time < 25 ? 'urgent' : ''}">${s.coach && head ? 'Practice' : clock(time)}</strong>${search ? `<small class="search-remaining">Remaining ${clock(s.rules.searchCap - time)}</small>` : ''}</div><div class="speed-tools"><button data-action="pause" aria-label="${s.paused ? 'Resume' : 'Pause'}" title="${s.paused ? 'Resume' : 'Pause'} [Space]">${icon(s.paused ? 'play' : 'pause', 16)}</button><div class="speed-rates" role="group" aria-label="Game speed">${PLAYBACK_SPEEDS.map((rate) => `<button data-action="speed" data-value="${rate}" class="${rate === s.speed ? 'active' : ''}" aria-pressed="${rate === s.speed}" aria-label="${rate === 0.5 ? 'Slow speed' : rate === 1 ? 'Normal speed' : 'Fast forward'} ${rate}×" title="${rate}× speed · [ / ]">${rate}×</button>`).join('')}</div></div>`,
  );
  set(
    'role-panel',
    `<div class="role-label ${hider ? 'hiding' : 'seeking'}">${icon(hider ? 'leaf' : 'search', 18)} YOU ARE ${hider ? 'HIDING' : 'SEEKING'}</div><div class="notebook-stat"><strong>${hider ? clock(search ? time : 0) : s.candidates.length}</strong><span>${hider ? 'Survived' : 'Candidate districts'}<small>${hider ? `+${bonusScore(s)}s retained bonuses` : `${s.world.stations.length - s.candidates.length} ruled out of ${s.world.stations.length}`}</small></span></div>`,
  );
  if (s.training) {
    const clockBottom = document.querySelector('.journey-clock')!.getBoundingClientRect().bottom;
    document.body.style.setProperty('--deck-objective-top', `${Math.ceil(clockBottom) + 8}px`);
  }
  set('effects', effectMarkup(s, hider));
  set('coach', coachMarkup(s));
  const mate = s.actors.find((a) => a.id !== 0 && a.id !== s.hider);
  const command = s.events.filter((e) => e.type === 'command').at(-1);
  const lastTeam =
    command && s.time - command.time < 8
      ? command
      : s.events.filter((e) => ['command', 'teammate', 'observation'].includes(e.type)).at(-1);
  set(
    'companion',
    `<div class="companion-head">${s.training ? `<img class="orrbi-face" src="${orrbiPortrait(hider ? 1 : mate!.id)}" alt="ORRBI crew"/>` : `<span class="portrait ${hider ? 'kit' : mate?.id === 1 ? 'mira' : 'kit'}">${hider ? '?' : mate?.id === 1 ? 'M' : 'K'}</span>`}<span><b>${hider ? 'Mira & Kit' : NAMES[mate!.id]}</b><small>${hider ? 'Positions unknown' : mate!.id === 1 ? 'The careful planner' : 'The happy improviser'}</small></span>${!hider ? '<span class="status-dot"></span>' : ''}</div><p class="radio-copy">${hider ? 'Question origins and sightings appear on your map.' : esc(lastTeam?.text.split(': ').slice(1).join(': ') || 'I’m right behind you. Let’s narrow it down, then search together.')}</p>${hider ? '' : `<button class="outline-button full" data-action="team">${icon('team', 16)} Talk to ${NAMES[mate!.id]}</button>`}`,
  );
  const events = s.events
    .filter(
      (e) =>
        e.time >= s.phaseAt &&
        visibleEvent(s, e) &&
        ['answer', 'question', 'arrival', 'card', 'observation', 'phase', 'curse', 'speech'].includes(e.type),
    )
    .slice(-4)
    .reverse();
  set(
    'activity',
    `<div class="section-label activity-label"><h3>Recent events</h3><button data-action="notebook" class="text-button">View all</button></div><div class="activity-list">${events.length ? events.map((e) => `<div class="activity-item"><div><time>${clock(e.time)}</time><p>${esc(e.text)}</p></div></div>`).join('') : `<p class="empty-copy">${hider ? 'No questions yet. Seekers can ask after the head start.' : 'No clues yet. Ask a question when the search begins.'}</p>`}</div>`,
  );
  const journey = a.journey[0];
  const showStamina = !!s.training && active && !journey && (a.stamina ?? 1) < 0.999;
  document.getElementById('player-condition')!.hidden = !showStamina;
  set(
    'player-condition',
    showStamina
      ? `<label><span>${a.winded ? 'Recover to 25%' : 'Stamina'}</span><strong>${Math.round((a.stamina ?? 1) * 100)}%</strong><meter min="0" max="1" value="${a.stamina}" aria-label="Sprint stamina"></meter></label>`
      : '',
  );
  set('world-label', `<span class="world-locale">${icon('pin', 14)} ${esc(st.landmark)}</span>`);
  set(
    'world-status',
    s.paused
      ? '<div class="floating-status">Paused <kbd>Space</kbd> to resume</div>'
      : journey
        ? `<div class="transit-status">${icon('train', 20)}<div><b>${serviceStop(journey, s.time) ? (journey.service?.mode === 'traffic' ? 'Waiting for road traffic' : 'Crew repairing the service') : s.time < journey.depart ? 'Waiting on the platform' : 'On the ' + LINE_NAMES[journey.line]}</b><span>${esc(s.world.stations[journey.to].name)} · ${s.time < journey.depart ? 'departs in ' + Math.ceil(journey.depart - s.time) : 'arrives in ' + Math.ceil(journey.arrive - s.time)}s${serviceNote(journey) ? '<br/>' + esc(serviceNote(journey)) : ''}</span></div></div>`
        : a.destination !== null
          ? `<div class="transit-status">${icon('train', 20)}<div><b>Walking to the platform</b><span>Destination: ${esc(s.world.stations[a.destination].name)} · follow the dotted path</span></div><button data-action="cancel-travel">Cancel</button></div>`
          : s.hider === 0 && s.locked
            ? '<div class="floating-status">Local search · break sightlines and find cover</div>'
            : '',
  );
  const focus = s.training ? focusedStationTarget(s) : undefined;
  const speaker = s.training
    ? focus?.kind === 'resident'
      ? { ...focus, name: focus.label }
      : undefined
    : nearbyResident(s);
  const nearObjects = nearbyFeatures(s);
  const nearestObject = s.training
    ? focus?.kind === 'feature'
      ? focus.feature
      : undefined
    : nearObjects.find((f) => f.kind !== 'crowd');
  const objectCooling =
    nearestObject && (s.fieldcraft?.cooldowns[`${a.station}:${nearestObject.id}`] ?? 0) > s.time;
  const activeErrand =
    s.hider !== 0
      ? s.effects.find(
          (e) =>
            [0, 1, 9].includes(e.card) &&
            e.target?.station === a.station &&
            Math.hypot(a.x - e.target.x, a.y - e.target.y) < 0.85,
        )
      : null;
  set(
    'context-prompt',
    s.training && focus && !u.panel && !journey && active && !canTag(s) && !activeErrand
      ? `<div class="station-action"><button class="station-use" data-action="${focus.kind === 'feature' ? 'field-use' : 'interact'}" ${focus.kind === 'feature' ? 'data-value="' + esc(focus.feature.id) + '"' : ''} aria-label="${focus.kind === 'feature' ? fieldAction(s, focus.feature) + ' ' + esc(focus.label.toLowerCase()) : focus.kind === 'resident' ? 'Talk to ' + esc(focus.label) + ' · ' + esc(focus.job) : 'Open training terminal'}" ${objectCooling ? 'disabled' : ''}><kbd>${document.body.dataset.inputMode === 'gamepad' ? 'A' : esc(s.settings.bindings.interact.replace('Key', ''))}</kbd><span><strong>${focus.kind === 'feature' ? fieldAction(s, focus.feature) : focus.kind === 'resident' ? 'Talk' : 'Open training'}</strong><small>${esc(focus.label)}${focus.kind === 'resident' ? ' · ' + esc(focus.job) : ''}</small></span></button>${stationTargets(s).length > 1 ? `<button class="station-next-target" data-action="cycle-interaction" title="Choose another nearby target"><kbd>${document.body.dataset.inputMode === 'gamepad' ? 'RB' : 'F'}</kbd> Next target <span>${stationTargets(s).findIndex((t) => t.key === focus.key) + 1}/${stationTargets(s).length}</span></button>` : ''}${s.actors[0].inspection ? '<small class="station-searching">Searching… use again or move to cancel</small>' : ''}</div>`
      : u.panel === 'field'
        ? ''
        : !journey && active && (canTag(s) || (!activeErrand && speaker))
          ? '<button class="context-talk" data-action="interact"><kbd>' +
            esc(s.settings.bindings.interact.replace('Key', '')) +
            ' / A</kbd> ' +
            (canTag(s)
              ? 'Tag'
              : 'Talk to ' + esc(speaker!.name) + (s.training ? ' · ' + esc(speaker!.job) : '')) +
            '</button>'
          : active && !journey && activeErrand
            ? curseTask(s, activeErrand.card, esc)
            : active && !journey && nearestObject
              ? `<div class="object-prompt"><button class="context-talk object-primary" ${objectCooling ? 'disabled' : ''} data-action="field-use" data-value="${esc(nearestObject.id)}" aria-label="${fieldAction(s, nearestObject)} ${esc(nearestObject.label.toLowerCase())}"><img src="${fieldObjectImage(st.local, nearestObject)}" alt="" width="24" height="27"/><span><strong>${fieldAction(s, nearestObject)}</strong><small>${esc(nearestObject.label)}${objectCooling ? ' · Wait a moment' : ''}${s.training && spaceInteractionDetail(s) ? '<small class=deck-interaction-detail>' + esc(spaceInteractionDetail(s)) + '</small>' : ''}</small></span><kbd>${s.training ? (document.body.dataset.inputMode === 'gamepad' ? 'A' : esc(s.settings.bindings.interact.replace('Key', ''))) : esc(s.settings.bindings.interact.replace('Key', '')) + ' / A'}</kbd></button><button class="object-more" data-action="field" aria-label="More nearby objects" title="More nearby objects">${icon('expand', 18)}</button></div>`
              : '',
  );
  const cover = coverAt(st.local, a);
  const stealth = stealthState(s);
  const pressure = hidingPressure(s);
  const tagReady = canTag(s);
  document.getElementById('movement-tools')!.dataset.stealth = stealth;
  document.getElementById('world-wrap')!.dataset.tagReady = String(tagReady);
  set(
    'stealth-announcement',
    !active || journey
      ? ''
      : tagReady
        ? 'Hider in reach. Press interact to tag.'
        : !hider
          ? ''
          : stealth === 'spotted'
            ? 'Spotted. Break the sightline or find cover.'
            : stealth === 'tracked'
              ? 'They saw you hide. Leave this spot after breaking sight to lose them.'
              : stealth === 'concealed'
                ? 'Concealed. Keep still; close inspection can reveal you.'
                : stealth === 'cover'
                  ? 'Usable cover nearby. Press Hide to conceal yourself.'
                  : '',
  );
  set(
    'movement-tools',
    `<button class="movement-button ${u.sprintToggle ? 'selected' : ''}" data-action="sprint-toggle" aria-pressed="${u.sprintToggle}" title="Hold Shift / right trigger: faster, visible from farther away">${a.sprinting ? 'Sprinting' : 'Sprint'} <kbd>${esc((s.settings.bindings.sprint ?? 'ShiftLeft').replace('Left', ''))}</kbd></button>${hider && (cover || a.hiding) ? `<button class="movement-button ${a.hiding ? 'selected' : ''}" data-action="hide" aria-pressed="${a.hiding}" ${!cover && !a.hiding ? 'disabled' : ''} title="Hide beside walls, trees, bushes, stalls or solid objects. Break sight first; seekers remember hiding they witnessed.">${icon('leaf', 14)} ${a.hiding ? (stealth === 'spotted' ? 'Spotted' : stealth === 'tracked' ? 'Spot seen' : 'Concealed') : 'Hide'} <kbd>${esc((s.settings.bindings.hide ?? 'KeyH').replace('Key', ''))}</kbd></button>` : ''}`,
  );
  let objective =
    s.phase === 'preparation'
      ? '<button data-action="start" class="accent-button">' +
        (hider ? 'Start your escape' : 'Start hiding turn') +
        '</button>'
      : head
        ? hider
          ? s.committed !== null
            ? '<span class="goal-note"><b>✓ ' +
              esc(st.name) +
              ' chosen</b><br/>Find cover. Seekers start in ' +
              Math.ceil(time) +
              's.</span>'
            : '<button data-action="' +
              (a.station === s.start ? 'map' : 'commit') +
              '" class="accent-button">' +
              (a.station === s.start
                ? 'Choose a service'
                : a.journey.length || a.destination !== null
                  ? 'Finish your journey first'
                  : 'Hide in ' + esc(st.name)) +
              '</button>'
          : s.training
            ? '<div class="space-search-ready"><span class="goal-note"><b>' +
              esc(NAMES[s.hider]) +
              ' is finding a hiding place</b></span><button data-action="skip-headstart" class="accent-button" title="Complete the crew’s remaining hiding setup">Begin search</button></div>'
            : '<button data-action="skip-headstart" class="accent-button">Skip remaining head start</button>'
        : search
          ? hider
            ? `<button class="hiding-pressure" data-action="hiding-plan" data-danger="${pressure.level}"><span class="danger-symbol" aria-hidden="true">${pressure.level === 'spotted' ? '!!' : ['tracked', 'checking'].includes(pressure.level) ? '!' : pressure.level === 'audible' ? ')))' : '·'}</span><span><strong>${esc(pressure.title)}</strong><small>Hiding plan · cards & exits ${icon('chevron', 12)}</small></span></button>`
            : teamChasing(s)
              ? '<span class="goal-note">Chase active · close in or check the last sighting.</span>'
              : '<button data-action="questions" class="accent-button">' +
                (suggestedQuestion(s)
                  ? 'Review suggested question'
                  : s.training
                    ? 'Request a location clue'
                    : 'Ask a question') +
                '</button><span class="goal-note">' +
                s.candidates.length +
                ' places left</span>'
          : '<button data-action="results" class="accent-button">See results</button>';
  if (fieldInvestigation(s) && search && !teamChasing(s)) {
    const activeCheck = s.investigation!.active;
    const hint = searchHint(s);
    if (activeCheck?.actor === 0) {
      const site = investigationSites(s, activeCheck.station).find((p) => p.id === activeCheck.site)!;
      objective = `<span class="goal-note"><b>${esc(site.label)}</b><br/>${a.path.length ? 'Walking to the lead' : `Checking · ${Math.ceil(site.seconds - activeCheck.progress)}s left`}</span><button class="text-button" data-action="cancel-research">Cancel check</button>`;
    } else if (s.hider !== 0) {
      objective =
        journeyLeadMarkup(s, esc) ||
        `<button data-action="${s.candidates.length === 1 && s.candidates[0] === a.station ? 'field-leads' : 'questions'}" class="accent-button">${s.candidates.length === 1 && s.candidates[0] === a.station ? 'Coordinate the search' : s.investigation!.radio ? (s.training ? 'Investigate' : 'Find ' + NAMES[s.hider]) : 'Look for a clue'}</button><span class="goal-note">${hint ? esc(hint.label) + ' · recent sound' : `${s.candidates.length} ${s.training ? 'stations' : 'places'} · ${s.investigation!.radio} calls`}</span>${s.investigation!.onward !== undefined && !a.journey.length ? `<button class="text-button" data-action="onward">Plan onward journey</button>` : ''}`;
    }
    const restriction = investigationRestriction(s);
    if (restriction && s.hider !== 0)
      objective = `<span class="goal-note"><b>Investigation restricted · ${restriction.remaining}s</b><br/>${restriction.effect.card === 2 ? 'Match the stamps, or keep moving while it clears.' : restriction.effect.target ? 'Travel, review evidence, or complete the marked task.' : 'Travel or review evidence while the radio recovers.'}</span><button class="accent-button" data-action="${restriction.effect.card === 2 ? 'handle-curse' : 'map'}">${restriction.effect.card === 2 ? 'Match stamps' : 'Plan a route'}</button>`;
  }
  if (stationAssignmentActive(s)) {
    const task = stationAssignmentStatus(s);
    const completed = task.steps.filter((step) => step.done).length;
    const orientation = !!s.training?.fieldPractice?.lesson;
    objective = `<span class="goal-note"><b>${orientation ? 'ORRbit orientation' : 'Station field practice'} · ${completed} / 5</b><br/>${esc(task.next?.label ?? 'Complete')}</span><button class="accent-button" data-action="${completed === 4 && task.nearby ? 'verify-station-assignment' : 'station-task'}">${completed === 4 && task.nearby ? (orientation ? 'Finish orientation' : 'Verify open route') : task.nearby && task.next?.feature === 'dock-terminal' ? 'Meet your guide' : 'Walk to task'}</button>`;
  }
  set(
    'objective',
    s.challenge && active
      ? `<span class="goal-note"><b>${esc(challengeSpec(s.challenge.id, !!s.training).title)}</b><br/>${s.challenge.id === 'three-questions' ? s.challenge.questions + ' / 3 questions used · ' + s.candidates.length + ' districts left' : s.challenge.id === 'shopping-escape' ? (s.challenge.usedExit ? (s.training ? 'Hatch open · reach the shuttle dock' : 'Side route opened · reach the platform') : s.training ? 'Assemble a bypass kit · open the maintenance hatch' : 'Open a window or back door · reach the platform') : 'Survive using cover and distractions'}</span><button class="accent-button" data-action="${s.challenge.id === 'three-questions' ? (s.challenge.questions >= 3 ? 'map' : 'questions') : 'field'}">${s.challenge.id === 'three-questions' ? (s.challenge.questions >= 3 ? 'Plan a route' : 'Ask a question') : 'Nearby objects'}</button>`
      : stationAssignmentActive(s)
        ? objective
        : s.training && head && !hider
          ? `<span class="goal-note"><b>${esc(NAMES[s.hider])} is hiding.</b><br/>Explore the deck, or begin the search.</span>`
          : objective,
  );
  const readyCards = s.hand.filter(
    (id, i) =>
      CARDS[id].type !== 'bonus' &&
      !cardLegal(
        s,
        i,
        s.hand
          .map((_, j) => j)
          .filter((j) => j !== i)
          .slice(0, CARDS[id].cost),
      ),
  ).length;
  set(
    'hand-heading',
    `<strong>${s.hand.length}/${s.handLimit} cards</strong><span class="hand-readiness">${readyCards} ready</span><span class="hand-expand-label">${expanded ? 'Stow' : 'Open'}</span><kbd>R / LB</kbd>`,
  );
  set(
    'hand',
    hider
      ? s.hand.map((id, i) => smallCard(CARDS[id], i, 'inspect', false, s.hand.length)).join('')
      : `<div class="seeker-kit">${[
          ['questions', 'search', 'Ask a question', 'Compare clues across six categories.'],
          ['map', 'train', 'Plan a journey', 'Check departures and transfers.'],
          ['team', 'team', 'Team commands', 'Stay together and clear a curse.'],
        ]
          .map(
            ([action, i, title, desc]) =>
              `<button data-action="${action}"><span class="kit-icon">${icon(i, 27)}</span><span><strong>${title}</strong><p>${desc}</p></span>${icon('chevron', 16)}</button>`,
          )
          .join('')}</div>`,
  );
  set(
    'toast',
    u.toast && !u.panel && (!s.training || !noticeActive) ? `<div class="toast">${esc(u.toast)}</div>` : '',
  );
  document.body.classList.toggle('toast-open', !!u.toast && !u.panel);
  document.documentElement.style.setProperty('--text-scale', String(s.settings.textScale));
  document.body.classList.toggle('reduced-motion', s.settings.reducedMotion);
  if (
    s.phase === 'results' &&
    !capture &&
    !revealing &&
    !['replay', 'results', 'reunion', 'settings', 'appearance', 'notebook', 'new'].includes(u.panel || '')
  )
    u.panel = 'results';
  if (s.hider === 0 && s.pending && !['reaction', 'card', 'cards', 'settings'].includes(u.panel || ''))
    u.panel = 'reaction';
  if (s.hider === 0 && s.rewards.length && u.panel !== 'reward') {
    u.panel = 'reward';
    u.reward = [];
    u.rewardCard = null;
  }
  if (s.hider === 0 && !s.rewards.length && s.hand.length > s.handLimit && u.panel !== 'overflow') {
    u.panel = 'overflow';
    u.extra = [];
  }
  if (s.phase === 'finished' && !capture && !u.panel) u.panel = 'results';
  paintPanel(s, u);
}
function modal(title: string, kicker: string, body: string, wide = false, closable = true) {
  const context = /^(CURSE|TOOL|BONUS)/.test(kicker) ? kicker.toLowerCase() : '';
  const embedded = !!document.getElementById('overlay')?.closest('.shared-setup-host');
  return `<div class="modal-backdrop"><section class="modal ${wide ? 'wide' : ''}" role="dialog" aria-modal="true" aria-label="${esc(title)}"><header class="modal-header"><div><h2>${spacePresentation ? `<img class="pocket-window-crew" src="${orrbiPortrait()}" alt="" width="26" height="30"/>` : ''}${title}</h2>${context ? `<p class="modal-context">${context}</p>` : ''}</div>${closable ? `<button class="icon-button" data-action="close" aria-label="${embedded ? title === 'New journey' ? 'Back to games' : 'Back to journey' : 'Close panel'}">${embedded ? 'Back' : icon('close', 22)}</button>` : ''}</header>${body}</section></div>`;
}
function ollamaPanel(u: UIState, compact = false) {
  const expanded = !compact || u.ollamaExpanded;
  const detail =
    compact && ollamaStatus.phase === 'offline'
      ? 'Local AI unavailable · classic NPCs active.'
      : ollamaStatus.detail;
  return `<section class="ollama-panel" aria-label="Ollama NPC AI"><div class="ollama-summary"><label><input type="checkbox" data-ollama="enabled" ${ollamaSettings.enabled ? 'checked' : ''}/> Ollama NPC AI</label>${compact ? `<button type="button" class="text-button" data-action="ollama-options" aria-expanded="${expanded}">Model & connection</button>` : ''}</div><p class="ollama-state ${ollamaStatus.phase}" role="status">${esc(ollamaSettings.enabled ? (ollamaStatus.busy ? `Thinking · ${ollamaStatus.model}` : detail) : 'Classic NPCs')}</p>${expanded ? `<div class="ollama-connection"><label for="ollama-model">Local model<select id="ollama-model"><option value="">Auto · smallest installed model</option>${ollamaStatus.models.map((model) => `<option value="${esc(model.name)}" ${ollamaSettings.model === model.name ? 'selected' : ''}>${esc(model.name)}</option>`).join('')}</select></label><button type="button" class="outline-button" data-action="ollama-reconnect" ${!ollamaSettings.enabled ? 'disabled' : ''}>Reconnect</button></div><p class="fine">Local Ollama guides travelers and residents. People keep working, running errands and taking breaks while a model is busy or offline. ${ollamaStatus.plans ? `${ollamaStatus.plans} model plan${ollamaStatus.plans === 1 ? '' : 's'} received.` : ''}</p>` : ''}</section>`;
}
let renderedPanel: Panel = null;
function journeySetup(s: State, u: UIState) {
  const pace = u.newGameDraft?.pace ?? 'quick',
    difficulty = u.newGameDraft?.difficulty ?? 'standard',
    mode = u.newGameDraft?.mode ?? 'match',
    size = u.newGameDraft?.size ?? '30';
  const choice = (name: string, value: string, title: string, description: string, selected: string) =>
    `<label class="setup-choice"><input id="journey-${name}-${value}" type="radio" name="${name}" value="${value}" ${selected === value ? 'checked' : ''} aria-labelledby="setup-${name}-${value}" ${description ? `aria-describedby="setup-${name}-${value}-help"` : ''}/><span><strong id="setup-${name}-${value}">${title}</strong>${description ? `<small id="setup-${name}-${value}-help">${description}</small>` : ''}</span></label>`;
  const guided = mode === 'tutorial';
  return `<div class="new-game journey-setup" data-setup-view="${u.setupView ?? 'journey'}"><form id="new-form"><nav class="setup-view-nav" aria-label="Journey options">${[['journey', 'Journey'], ['rules', 'Rules'], ['world', 'World']].map(([value, label]) => `<button type="button" data-action="setup-view" data-value="${value}" aria-pressed="${(u.setupView ?? 'journey') === value}">${label}</button>`).join('')}</nav><div class="setup-fields">
    <div class="setup-section" data-setup-section="journey"><h3 id="setup-mode-heading">Journey type</h3><div class="setup-choices setup-modes" role="radiogroup" aria-labelledby="setup-mode-heading">${[
      ['match', 'Full journey', 'You, Mira & Kit take turns hiding.'],
      ['hider', 'Practice hiding', 'One turn as the hider.'],
      ['seeker', 'Practice seeking', 'One turn as a seeker.'],
      ['tutorial', 'Guided introduction', 'Learn both roles, step by step.'],
    ]
      .map(([value, title, description]) => choice('mode', value, title, description, mode))
      .join('')}</div></div>
    <div class="setup-section" data-setup-section="rules"><h3 id="setup-pace-heading">${!guided && mode !== 'match' ? 'Practice length' : 'Match format'}</h3>${
      guided
        ? '<p class="setup-guided-note"><strong>Guided rules</strong><small>Learn at your own pace, with 15-minute searches.</small></p>'
        : `<fieldset class="setup-choices setup-formats" aria-labelledby="setup-pace-heading">${Object.entries(
            FORMATS,
          )
            .map(([value, format]) =>
              choice(
                'pace',
                value,
                format.title,
                mode === 'match'
                  ? format.description
                  : `One practice turn · ${format.searchCap / 60}-minute search cap`,
                pace,
              ),
            )
            .join('')}</fieldset>`
    }</div>
    <div class="setup-section" data-setup-section="rules"><h3 id="setup-difficulty-heading">Difficulty</h3>${
      guided
        ? `<p class="setup-guided-note"><strong>Relaxed seekers</strong><small>${DIFFICULTIES.relaxed.description}</small></p>`
        : `<fieldset class="setup-choices setup-difficulties" aria-labelledby="setup-difficulty-heading">${Object.entries(
            DIFFICULTIES,
          )
            .map(([value, level]) => choice('difficulty', value, level.title, level.description, difficulty))
            .join('')}</fieldset>`
    }</div>
    <div class="setup-world-row" data-setup-section="world"><div class="setup-region ${guided ? 'setup-fixed' : ''}"><h3 id="setup-size-heading">Region size${guided ? '<small>Introduction uses 20 stations</small>' : ''}</h3><fieldset ${guided ? 'disabled' : ''} class="setup-choices setup-sizes" aria-labelledby="setup-size-heading">${[20, 30, 40].map((n) => choice('size', String(n), `${n} stations`, '', guided ? '20' : size)).join('')}</fieldset></div><div class="setup-seed"><label for="journey-seed">World seed</label><div><input id="journey-seed" name="seed" value="${esc(u.newGameDraft?.seed ?? s.world.seed)}" maxlength="60" autocomplete="off" spellcheck="false"/><button type="button" data-action="random-seed" class="text-button">Randomize seed</button></div></div></div>
    </div><div class="setup-footer"><div class="new-traveler"><img class="player-portrait" src="${s.training ? orrbiPortrait() : avatarArt(s.appearance).portrait}" alt="Your traveler"/><button type="button" data-action="appearance" class="text-button">Customize character</button></div><button data-action="import" type="button" class="text-button setup-import">Import a saved journey</button><button class="primary-button" type="submit" aria-label="Start game">${guided ? 'Start introduction' : mode === 'match' ? 'Start journey' : 'Start practice'} ${icon('chevron', 17)}</button></div>
  </form></div>`;
}
function investigationMarkup(s: State, u: UIState) {
  if (!fieldInvestigation(s))
    return `<div class="investigation-body"><div class="question-summary"><span><b>${s.candidates.length}</b> candidate districts</span><span>${s.questionReady > s.time ? `Ready in <b>${Math.ceil(s.questionReady - s.time)}s</b>` : 'Ready to ask'}</span></div>${questionPicker(s, u.category)}${questionSuggestionMarkup(s)}<details class="question-help" data-disclosure="question-help"><summary>Question rules</summary><p>Distances are straight-line fictional kilometres. Thermometers compare your last completed station journey. Every answer is truthful.</p></details></div>`;
  const restriction = investigationRestriction(s);
  const recovery = restriction
    ? `<section class="investigation-restriction" role="status"><h3>Investigation restricted · ${restriction.remaining}s</h3><p>Radio questions and field leads are temporarily blocked. This timer waits while the clock is paused.</p><button class="primary-button" data-action="resume-investigation">Close and resume — restriction ends in ${restriction.remaining}s</button><div class="button-row"><button class="text-button" data-action="notebook">Review evidence</button><button class="text-button" data-action="${restriction.effect.card === 2 || restriction.effect.target ? 'handle-curse' : 'map'}">${restriction.effect.card === 2 ? 'Match stamps to clear sooner' : restriction.effect.target ? 'Go to the marked task' : 'Plan a route'}</button></div></section>`
    : '';
  const summary = `${recovery}<div class="question-summary"><span><b>${s.candidates.length}</b> ${s.training ? 'stations' : 'districts'} left to search</span><span>${s.investigation!.radio} radio calls left</span></div>`;
  if (s.candidates.length === 1 && s.candidates[0] === s.actors[0].station)
    return `<div class="investigation-body unified-investigation">${summary}<p>You found the district. Search its hiding places to find ${esc(NAMES[s.hider])}.</p>${fieldLeadsMarkup(s, esc)}</div>`;
  const recommended = questionAlternatives(
    s,
    0,
    QUESTIONS.filter((q) => !questionLegal(s, q.id, 0)),
  )[0];
  const selectedFamily = u.investigationCategory ?? recommended?.q.category ?? 'Matching';
  const question =
    QUESTIONS.find(
      (q) => q.id === u.investigationQuestion && (s.training || q.category === selectedFamily),
    ) ??
    (s.training || recommended?.q.category === selectedFamily
      ? recommended?.q
      : QUESTIONS.find((q) => q.category === selectedFamily)) ??
    QUESTIONS[0];
  const error = questionLegal(s, question.id, 0);
  const familyLabels = [
    'District facts',
    'Landmarks',
    'Distance rings',
    'Your journey',
    'Nearest place',
    'Photos',
  ];
  const shortLabels: Record<string, string> = {
    landmarks: 'Sites',
    terminals: 'Ends',
    corners: 'Area',
    'photo-station': 'Roof',
    'photo-landmark': 'Site',
    'photo-position': 'View',
    warmer: 'Nearer',
    'much-warmer': '+10km',
  };
  const starters = [
    question,
    recommended?.q ?? QUESTIONS[0],
    ...['zone', 'radar-25', 'measure-hub'].map((id) => QUESTIONS.find((q) => q.id === id)!),
  ]
    .filter((q, i, all) => all.findIndex((a) => a.id === q.id) === i)
    .slice(0, 3);
  const orbitalLabels: Record<string, string> = {
    zone: 'Orbital band',
    kind: 'Station class',
    line: 'Shuttle line',
    name: 'Name A–M',
    landmark: 'Array class',
    'measure-coast': 'Eastern boundary',
    'measure-lake': 'Lumen beacon',
    'measure-hub': 'Central relay',
    'measure-hill': 'Zenith beacon',
    'measure-park': 'Verdant relay',
    'radar-12': '12 units',
    'radar-25': '25 units',
    'radar-40': '40 units',
    'radar-60': '60 units',
    warmer: 'Closer now',
    'much-warmer': '10 units closer',
    landmarks: 'Nearest beacon',
    terminals: 'Route terminus',
    corners: 'Network quadrant',
    'photo-station': 'Dock sector',
    'photo-landmark': 'Comm array',
    'photo-position': 'Crew snapshot',
  };
  const questionButton = (q: (typeof QUESTIONS)[number], compact = false) => {
    const reason = questionLegal(s, q.id, 0),
      view = questionPresentation(s, q);
    return `<button class="visible-question ${reason ? 'question-unavailable' : ''}" data-action="inspect-question" data-value="${q.id}" aria-pressed="${q.id === question.id}" aria-label="${esc(view.title)}" title="${esc(reason ?? view.effect)}">${icon(QUESTION_LABELS[q.id]?.[0] ?? 'search', 20)}<span>${esc(s.training ? (compact ? (orbitalLabels[q.id] ?? view.title) : view.title) : (shortLabels[q.id] ?? QUESTION_LABELS[q.id]?.[1] ?? q.id))}</span></button>`;
  };
  const view = questionPresentation(s, question);
  const options = s.training
    ? `<div class="starter-questions">${starters.map((q) => questionButton(q)).join('')}</div><details class="all-radio-questions" data-disclosure="all-radio-questions"><summary>Browse all question types</summary><nav class="question-families" aria-label="Question categories">${CATEGORIES.map((category, i) => `<button data-action="question-family" data-value="${category}" aria-pressed="${category === selectedFamily}">${['Station', 'Landmarks', 'Radar', 'Journey', 'Bearings', 'Photos'][i]}</button>`).join('')}</nav><div class="family-questions">${QUESTIONS.filter(
        (q) => q.category === selectedFamily,
      )
        .map((q) => questionButton(q, true))
        .join('')}</div></details>`
    : `<nav class="question-families" aria-label="Question categories">${CATEGORIES.map((category, i) => `<button data-action="question-family" data-value="${category}" aria-pressed="${category === selectedFamily}">${familyLabels[i]}</button>`).join('')}</nav><div class="family-questions">${QUESTIONS.filter(
        (q) => q.category === selectedFamily,
      )
        .map((q) => questionButton(q))
        .join('')}</div>`;
  const radio = `<section class="radio-check" aria-labelledby="radio-title"><h3 id="radio-title">Ask ${esc(NAMES[s.hider])} by radio</h3>${s.training ? '' : '<p class="action-detail">Choose a category, then review the complete question.</p>'}${options}<div class="radio-reading"><p class="selected-radio-question">${esc(view.title)}</p><p class="question-effect">${esc(view.effect)}</p>${error ? `<p class="action-unavailable">${esc(orbitalCopy(s, error))}</p>` : ''}<div class="radio-action"><button class="${!error ? 'primary' : 'outline'}-button" data-action="ask" data-id="${question.id}" ${error ? 'disabled' : ''}>Ask this question</button><p class="action-detail">Costs 1 radio call<br/>${esc(NAMES[s.hider])} draws ${question.draw}, keeps ${question.keep} card${question.keep === 1 ? '' : 's'}${recommended?.q.id === question.id ? '<br/>Partner suggestion' : ''}</p></div></div></section>`;
  const leads = s.training
    ? `<details class="field-lead-options" data-disclosure="field-lead-options" ${!s.investigation!.radio && !restriction ? 'open' : ''}><summary>Check a place on this deck · no radio call needed</summary>${fieldLeadsMarkup(s, esc, !!error)}</details>`
    : fieldLeadsMarkup(s, esc, !!error);
  const evidence = s.evidence.at(-1);
  return `<div class="investigation-body unified-investigation ${s.training ? 'orbital-investigation' : ''}">${summary}${evidence || !s.training ? `<div class="investigation-evidence"><span>${evidence ? `Latest reply: ${esc(evidence.answer)} · ${evidence.excluded.length} ruled out` : 'No verified replies yet.'}</span>${s.evidence.length || !s.training ? `<button class="text-button" data-action="notebook">Review evidence (${s.evidence.length})</button>` : ''}</div>` : ''}<div class="investigation-actions">${radio}${leads}</div></div>`;
}
function hidingPlanMarkup(s: State) {
  const pressure = hidingPressure(s),
    options = hidingOptions(s),
    a = s.actors[0];
  const place = a.hidingPlace
    ? (nearbyFeatures(s).find((f) => f.id === a.hidingPlace)?.label ?? 'Furniture')
    : coverAt(s.world.stations[a.station].local, a)?.kind;
  const heard = [...s.events].reverse().find((e) => e.type === 'sound-heard' && s.time - e.time < 12);
  return `<div class="hiding-plan-body"><div class="hiding-plan-status" data-danger="${pressure.level}"><h3>${esc(pressure.title)}</h3><p>${esc(pressure.advice)}</p><small>${a.hiding ? `Concealed in ${esc(place ?? 'cover')}. Movement leaves cover.` : 'You are outside concealment.'}${heard ? ' ' + esc(heard.text) : ''}</small></div><section><h3>Keep a card or spend it?</h3><p>Retained bonuses: <b>+${bonusScore(s)}s</b>. Playing a card may cost other cards.</p><div class="hiding-card-options">${s.hand.map((id, i) => `<button class="outline-button" data-action="inspect" data-index="${i}"><b>${esc(CARDS[id].title)}</b><small>${CARDS[id].type === 'bonus' ? 'Retain to score' : CARDS[id].reaction ? 'Pending-question reaction' : s.cardReady > s.time ? `Cooldown · ${Math.ceil(s.cardReady - s.time)}s` : `Review · ${CARDS[id].cost} extra discards`}</small></button>`).join('') || '<p>No cards yet. Answer questions to earn a choice.</p>'}</div></section><section><h3>Plan your next move</h3><p>Routes are reachable, but may be watched. Moving leaves cover; hide again at the end.</p><div class="hiding-routes">${options.routes.map((p, i) => `<button class="outline-button" data-action="hiding-route" data-index="${i}">Move to ${esc(p.label)} <b>~${p.seconds}s</b></button>`).join('') || '<span>No alternative cover route found nearby.</span>'}</div><p class="escape-readiness">${options.exits.length ? options.exits.map((f) => `${esc(f.label)}: ${f.open ? 'open' : 'closed · open it at the object'}`).join(' · ') : 'No alternate window or back exit nearby.'}</p></section><div class="hiding-plan-footer"><button class="text-button" data-action="field">Nearby objects & distractions</button><button class="primary-button" data-action="close">Return to hiding</button></div><small>A distraction creates a lead and can expose activity. Check the object’s noise and exit before using it.</small></div>`;
}
function questionSuggestionMarkup(s: State) {
  const proposal = suggestedQuestion(s);
  const question = proposal && QUESTIONS.find((q) => q.id === proposal.id);
  return proposal && question
    ? `<div class="question-suggestion"><div><small>${esc(NAMES[proposal.actor])} suggests · draws ${question.draw}, keeps ${question.keep}</small><strong>${esc(question.title)}</strong></div><button class="primary-button" data-action="approve-question">Ask this</button></div>`
    : '';
}
const QUESTION_LABELS: Record<string, [string, string]> = {
  zone: ['map', 'Half'],
  kind: ['compare', 'Type'],
  line: ['train', 'Line'],
  name: ['book', 'A–M'],
  landmark: ['flag', 'Site'],
  'measure-coast': ['ruler', 'Coast'],
  'measure-lake': ['ruler', 'Lake'],
  'measure-hub': ['train', 'Hub'],
  'measure-hill': ['ruler', 'Hill'],
  'measure-park': ['leaf', 'Park'],
  'radar-12': ['radar', '12 km'],
  'radar-25': ['radar', '25 km'],
  'radar-40': ['radar', '40 km'],
  'radar-60': ['radar', '60 km'],
  warmer: ['thermometer', 'Closer'],
  'much-warmer': ['thermometer', '+10 km'],
  landmarks: ['flag', 'Landmark'],
  terminals: ['train', 'Terminus'],
  corners: ['compass', 'Corner'],
  'photo-station': ['train', 'Station'],
  'photo-landmark': ['flag', 'Landmark'],
  'photo-position': ['photo', 'View'],
};
function questionPicker(s: State, category: Category) {
  const symbols = ['compare', 'ruler', 'radar', 'thermometer', 'compass', 'photo'];
  return `<div class="question-categories" aria-label="Question sections">${CATEGORIES.map((c, i) => `<button data-action="category" data-value="${c}" aria-pressed="${c === category}">${icon(symbols[i], 18)}<b>${c}</b><small>${QUESTIONS.filter((q) => q.category === c).length}</small></button>`).join('')}</div><div class="question-picker"><div class="question-sections">${[
    category,
  ]
    .map(
      (category) =>
        `<section class="question-group" aria-label="${category}"><h3>${category}<small>${QUESTIONS.filter((q) => q.category === category).length}</small></h3><div class="question-icons">${QUESTIONS.filter(
          (q) => q.category === category,
        )
          .map((q) => {
            const err = questionLegal(s, q.id, 0),
              [symbol, label] = QUESTION_LABELS[q.id];
            const anchor =
              q.anchor === 'position'
                ? 'Current hiding position'
                : q.anchor === 'district'
                  ? 'Fixed hiding district'
                  : 'Fixed hiding station';
            return `<div id="question-option-${q.id}" class="question-option" ${err ? `tabindex="0" aria-label="${esc(q.title + ' ' + err)}"` : ''}><button id="question-${q.id}" data-action="ask" data-id="${q.id}" class="question-row question-tile" aria-label="${esc(q.title)}" aria-describedby="preview-${q.id}" ${err ? 'disabled' : ''}>${icon(symbol, 23)}<span>${label}</span></button><div class="question-preview" id="preview-${q.id}" role="tooltip"><span class="question-preview-category">${category} · ${anchor}</span><strong>${esc(q.title)}</strong><span class="question-preview-facts">Hider draws ${q.draw} · keeps ${q.keep} <span>From ${esc(s.world.stations[s.actors[0].station].name)}</span></span><p class="${err ? 'question-unavailable' : ''}">${err ? esc(err) : 'Click the icon to ask · Enter / A on controller'}</p></div></div>`;
          })
          .join('')}</div></section>`,
    )
    .join(
      '',
    )}</div><div class="question-preview-hint">${icon('search', 25)}<strong>Pick a question</strong><span>Hover or focus an icon to read it. Click to ask.</span></div></div>`;
}
function settingsBody(s: State, u: UIState) {
  const toggle = (key: string, label: string) =>
    `<label class="toggle-row"><span>${label}</span><input type="checkbox" data-setting="${key}" ${(s.settings[key as keyof typeof s.settings] ?? ['townMinimap', 'playerMarker'].includes(key)) ? 'checked' : ''}/></label>`;
  const mixer = [
    ['musicVolume', 'Music', 0.22],
    ['effectsVolume', 'Effects', 0.7],
    ['uiVolume', 'Interface', 0.55],
    ['ambienceVolume', 'Ambience', 0.4],
  ]
    .map(([key, label, fallback]) => {
      const value = Number(s.settings[key as keyof typeof s.settings] ?? fallback);
      return `<label>${label}<output>${Math.round(value * 100)}%</output><input type="range" min="0" max="1" step=".05" data-volume="${key}" aria-label="${label} volume" value="${value}"/></label>`;
    })
    .join('');
  const bindings = Object.entries(s.settings.bindings)
    .map(
      ([key, value]) =>
        `<button data-action="remap" data-value="${key}"><span>${key}</span><kbd>${u.remap === '' + key ? 'Press a key…' : esc(value.replace('Key', ''))}</kbd></button>`,
    )
    .join('');
  const master = s.settings.masterVolume ?? 0.7;
  const tabs = [
    ['general', 'General'],
    ['sound', 'Sound'],
    ['controls', 'Controls'],
    ['ai', 'NPCs'],
    ['saves', 'Saves'],
    ['help', 'Help'],
  ];
  const nav = `<nav class="purpose-tabs">${tabs.map(([value, label]) => `<button data-action="settings-tab" data-value="${value}" aria-pressed="${u.settingsTab === value}">${label}</button>`).join('')}</nav>`;
  const content: Record<string, string> = {
    general: `<div class="settings-essential"><label>Text size<output>${Math.round(s.settings.textScale * 100)}%</output><input id="text-scale" type="range" min="1" max="1.4" step=".1" value="${s.settings.textScale}"/></label>${s.training ? `<label>ORRBI accessory<select data-crew-accessory aria-label="ORRBI accessory">${ORRBI_ACCESSORIES.map((name, i) => `<option value="${i}" ${i === (s.settings.orrbiAccessory ?? 0) ? 'selected' : ''}>${name}</option>`).join('')}</select><small>Appearance only · concealment stays the same.</small></label>` : ''}${toggle('reducedMotion', 'Reduce motion')}${toggle('panelPause', 'Pause while reading panels')}${toggle('townMinimap', 'Town minimap')}${!s.training ? toggle('playerMarker', 'Show player marker') : ''}<button data-action="fullscreen" class="outline-button">Fullscreen</button></div>`,
    sound: `${toggle('sound', 'Enable audio')}<div class="audio-mixer"><label>Master<output>${Math.round(master * 100)}%</output><input type="range" min="0" max="1" step=".05" data-volume="masterVolume" aria-label="Master volume" value="${master}"/></label>${mixer}</div>`,
    controls: `<div class="bindings">${bindings}</div>${toggle('simplified', 'Simplify paperwork puzzles')}${toggle('autoQuestions', 'Let teammate ask questions automatically')}<p class="fine">Controller: stick to walk · A interact · X hide · Y map · LB hand · B back · Start menu.</p>`,
    ai: ollamaPanel(u),
    saves: `<p class="fine">Keep or restore a journey. Import replaces the current match.</p><div class="settings-save-actions"><button data-action="save" class="primary-button">Save match</button><button data-action="export" class="outline-button">Export save</button><button data-action="import" class="outline-button">Import save</button><button data-action="restore-backup" class="outline-button">Restore previous backup</button></div>`,
    help: `<div class="settings-links"><button data-action="tutorial">How to play</button><button data-action="credits">Credits · ${VERSION}</button><button data-action="support-report">Export playtest / support report</button><button data-action="new-menu">Journey menu</button></div><p class="fine">${FORMATS[s.session?.pace ?? 'classic'].title} · ${DIFFICULTIES[s.session?.difficulty ?? 'standard'].title}</p>`,
  };
  return `<div class="settings-body distilled-settings">${nav}<div class="settings-content">${content[u.settingsTab] ?? content.general}</div></div>`;
}

function paintPanel(s: State, u: UIState) {
  document.getElementById('overlay')!.dataset.panel = u.panel ?? '';
  for (const el of document.querySelectorAll<HTMLElement>('.masthead,.game-layout,.app-footer,#coach'))
    el.inert = !!u.panel;
  if (!u.panel) {
    set('overlay', '');
    renderedPanel = null;
    return;
  }
  const focused = document.activeElement;
  if (
    renderedPanel === u.panel &&
    focused?.closest('#overlay') &&
    focused.matches('textarea,input[type=range]:not(.entry-scrubber),input[name=seed]')
  )
    return;
  let html = '';
  if (u.panel === 'deck') html = modal('Local deck', 'ROOMS & ACCESS', deckOverviewMarkup(s, esc), true);
  if (u.panel === 'hiding-plan') html = modal('Your hiding plan', '', hidingPlanMarkup(s));
  if (u.panel === 'appearance' && u.appearanceDraft) {
    html = modal('Your traveler', '', characterEditor(u.appearanceDraft, u.previewAnimated));
  }
  if (u.panel === 'new' && u.setupOpen) html = modal('New journey', '', journeySetup(s, u));
  if (u.panel === 'map') {
    const station = measureWork('Travel details', () => stationDetail(s, u));
    html = modal(
      'Region map',
      'REGIONAL RAILWAY & FIELD MAP',
      u.mapTab === 'services'
        ? serviceGuide(s)
        : s.training
          ? `<div class="map-body pocket-atlas"><div class="map-paper"><div class="atlas-title"><h2>Star atlas</h2><span>${s.hider === 0 ? 'Choose your hiding station' : s.candidates.length + ' possible stations'}</span></div>${regionalMap(s, u)}${networkControls()}<details class="atlas-services" data-disclosure="atlas-services"><summary>Services</summary><div>${LINE_CODES.map((code, i) => `<span><i style="background:${METRO_COLORS[i]}">${code}</i>${i < 2 ? 'Local shuttle' : i < 4 ? 'Express shuttle' : i === 4 ? 'Walkway' : i === 5 ? 'Ferry' : 'Feeder shuttle'}</span>`).join('')}<button data-action="map-tab" data-value="services">Compare services</button><p>Connections meet at stations. × marks a verified exclusion.</p></div></details></div><aside class="station-detail">${station.main}</aside><div class="map-dock">${station.dock}</div></div>`
          : `<div class="map-body"><div class="map-paper">${s.hider !== 0 && s.evidence.length ? `<div class="map-clue"><b>${s.evidence.at(-1)!.excluded.length} places crossed off</b> · ${esc(s.evidence.at(-1)!.question)} <strong>${esc(s.evidence.at(-1)!.answer)}</strong></div>` : ''}${s.training ? networkControls() : ''}${regionalMap(s, u)}<div class="map-legend">${LINE_NAMES.slice(
              0,
              4,
            )
              .map(
                (l, i) =>
                  `<span><i style="background:${METRO_COLORS[i]}">${LINE_CODES[i]}</i>${['Local', 'Local', 'Bullet', 'Bullet'][i]}</span>`,
              )
              .join('')}${[...new Set(s.world.edges.filter((e) => e.line >= 4).map((e) => e.line))]
              .sort()
              .map(
                (i) =>
                  `<span><i style="background:${METRO_COLORS[i]}">${LINE_CODES[i]}</i>${({ 4: 'Walk', 5: 'Ferry', 6: 'Bus' } as Record<number, string>)[i] ?? LINE_NAMES[i]}</span>`,
              )
              .join(
                '',
              )}<span class="map-symbol-key">${s.training ? 'Numbered stops connect · × excluded · diagram not to scale' : '◎ transfer · × excluded'}</span><button class="text-button" data-action="map-tab" data-value="services">Compare trains, buses & ferries</button></div></div><aside class="station-detail">${station.main}</aside><div class="map-dock">${station.dock}</div></div>`,
      true,
    );
  }
  if (u.panel === 'field')
    html = modal('Nearby objects', 'LOCAL INTERACTIONS', fieldPanel(s, esc, u.fieldTab), false);
  if (u.panel === 'challenges') html = modal('Short challenges', '', challengeMenu(esc, s));
  if (u.panel === 'questions')
    html = modal('Investigation', 'TEAM INVESTIGATION', investigationMarkup(s, u), true);
  if (u.panel === 'reaction') {
    const challenge = answerChallenge(s),
      q = challenge?.q;
    html = modal(
      'Question received',
      'TACTICAL PAUSE · EVERYONE IS FROZEN',
      `<div class="reaction-body answer-fieldkit"><h3>${esc(q?.title || 'Question waiting')}</h3>${challenge ? answerTool(s, u.answerPreparedKey === challenge.key, esc) : ''}<details class="answer-help" data-disclosure="answer-map"><summary>Check my field map</summary>${regionalMap(s, { ...u, selectedStation: s.committed ?? 0 })}<p>Your portrait marks your current location. This question refers to your committed district.</p></details>${s.hand.some((id) => CARDS[id].reaction) ? '<details><summary>Play a reaction instead</summary><div class="reaction-cards">' + s.hand.map((id, i) => (CARDS[id].reaction ? smallCard(CARDS[id], i) : '')).join('') + '</div></details>' : ''}</div>`,
      false,
      false,
    );
  }
  if (u.panel === 'card') {
    const index = u.selectedCard,
      c = CARDS[s.hand[index]];
    if (!c) {
      u.panel = null;
      set('overlay', '');
      return;
    }
    const err = cardLegal(s, index, u.extra, u.category);
    html = modal(
      c.title,
      '',
      `<div class="inspect-body"><img class="large-card-art" src="${s.training ? `/art/space/cards/${c.id}.png` : cardArtwork(c)}" alt=""/><div class="card-rules">${cardFacts(c)}${cardRules(c)}${
        c.id === 5
          ? `${visibleChoices(
              'Category to disable',
              'category',
              u.category,
              CATEGORIES.map((c): [string, string] => [c, c]),
              'category-choices',
            )}`
          : ''
      }${c.cost ? `<fieldset class="cost-picker"><legend>Discard ${c.cost} additional card${c.cost === 1 ? '' : 's'} <span>${u.extra.length}/${c.cost} selected</span></legend>${s.hand.map((id, i) => (i === index ? '' : `<button data-action="extra" data-index="${i}" aria-pressed="${u.extra.includes(i)}" class="${u.extra.includes(i) ? 'selected' : ''}"><span class="cost-check" aria-hidden="true">${u.extra.includes(i) ? icon('check', 14) : ''}</span>${esc(CARDS[id].title)}</button>`)).join('')}</fieldset>` : ''}${c.type !== 'bonus' && err ? `<p class="legality" id="card-legality">${esc(err)}</p>` : ''}<div class="card-actions">${c.type === 'bonus' ? '<button data-action="close" class="primary-button">Keep in hand</button>' : `<button data-action="play-card" class="primary-button" ${err ? 'disabled aria-describedby="card-legality"' : ''}>Play card ${icon('chevron', 15)}</button>`}<button data-action="discard" data-index="${index}" class="text-button">Discard this card</button></div>${cardNote(c)}</div></div>`,
    );
  }
  if (u.panel === 'cards') {
    html = modal(
      u.libraryCard === null ? 'Card guide' : CARDS[u.libraryCard].title,
      'THE HIDER’S FIELD GUIDE',
      u.libraryCard === null
        ? `<div class="card-index">${CARDS.map((c) => `<button class="card-index-entry ${c.type}" data-action="library-card" data-index="${c.id}" aria-label="${esc(c.title)}">${icon(c.type === 'curse' ? 'flag' : c.type === 'bonus' ? 'trophy' : 'cards', 18)}<span>${esc(c.title)}<small>${c.type}</small></span></button>`).join('')}</div>`
        : `<div class="inspect-body"><img class="large-card-art" src="${s.training ? `/art/space/cards/${u.libraryCard}.png` : cardArtwork(CARDS[u.libraryCard])}" alt=""/><div class="card-rules">${cardFacts(CARDS[u.libraryCard])}${cardRules(CARDS[u.libraryCard])}<div class="card-actions"><button class="outline-button" data-action="library-back">Back to all cards</button></div>${cardNote(CARDS[u.libraryCard])}</div></div>`,
      true,
    );
  }
  if (u.panel === 'reward') {
    const r = s.rewards[0];
    if (!r) {
      u.panel = null;
      set('overlay', '');
      return;
    }
    html = modal(
      'Choose your reward',
      'QUESTION REWARD · TACTICAL PAUSE',
      `<div class="reward-body"><p class="reward-instruction">Choose <b>${r.keep} card${r.keep === 1 ? '' : 's'}</b>${r.keep > 1 ? ` · ${u.reward.length} selected` : ' to keep'}.</p><div class="reward-layout"><div class="reward-cards">${r.cards.map((id, i) => smallCard(CARDS[id], i, 'reward-pick', u.reward.includes(i), 0, u.rewardCard === i)).join('')}</div><div class="reward-detail" aria-live="polite">${u.rewardCard !== null && r.cards[u.rewardCard] !== undefined ? `<h3>${esc(CARDS[r.cards[u.rewardCard]].title)}</h3>${cardRules(CARDS[r.cards[u.rewardCard]])}<button data-action="reward-take" class="primary-button">${u.reward.includes(u.rewardCard) ? 'Deselect' : r.keep === 1 ? 'Take' : 'Select'} ${esc(CARDS[r.cards[u.rewardCard]].title)}</button>` : '<p class="reward-hint">Select a card to read its rules.</p>'}</div></div></div>`,
      true,
      false,
    );
  }
  if (u.panel === 'overflow')
    html = modal(
      'Hand limit',
      'HAND LIMIT · TACTICAL PAUSE',
      `<div class="reward-body"><p>Discard ${s.hand.length - s.handLimit} card${s.hand.length - s.handLimit === 1 ? '' : 's'} to reach your ${s.handLimit}-card limit.</p><div class="reward-cards">${s.hand.map((id, i) => smallCard(CARDS[id], i, 'overflow-discard')).join('')}</div></div>`,
      true,
      false,
    );
  if (u.panel === 'notebook') html = modal('Notebook', 'FIELD NOTEBOOK', notebook(s, u), true);
  if (u.panel === 'team') {
    const mate = s.actors.find((a) => a.id !== 0 && a.id !== s.hider);
    html = modal(
      mate ? `${NAMES[mate.id]} — Team commands` : 'Seeker radio',
      'TEAM RADIO',
      `<div class="team-body">${s.hider === 0 ? '<p>You are hiding alone this turn. Use question origins, sightings, and Where Are You Again? to learn about the seekers.</p>' : `<p>${NAMES[mate!.id]} shares verified clues. Task: <b>${esc(teamCommandLabel(s, s.teamCommand))}</b>.</p><div class="command-grid">${(fieldInvestigation(s) ? ['Follow me', 'Check the courtyard', 'Watch the back exit', 'Search the rooms', 'Handle this curse', 'Suggest a plan'] : ['Follow me', 'Search this area', 'Inspect this location', 'Meet at this station', 'Handle this curse', 'Suggest a plan']).map((c) => `<button data-action="command" data-value="${c}" aria-pressed="${s.teamCommand === c}"><b>${esc(teamCommandLabel(s, c))}</b>${icon('chevron', 16)}</button>`).join('')}</div><p class="muted">Search tasks stay in this district. A checked room can be occupied again.</p>${!fieldInvestigation(s) ? `<div class="map-pick"><span>Meet at <b>${esc(s.world.stations[u.selectedStation].name)}</b></span><button class="outline-button" data-action="choose-meeting">Choose on map</button></div>` : ''}`}</div>`,
    );
  }
  if (u.panel === 'settings') html = modal('Settings', '', settingsBody(s, u));
  if (u.panel === 'pouch' && s.training) html = modal('Field pouch', '', fieldPouchMarkup(s));
  if (u.panel === 'tools')
    html = `<section class="tool-drawer" role="dialog" aria-modal="true" aria-label="Field tools"><header><h2>Field tools</h2><button data-action="close" class="icon-button" aria-label="Close panel">${icon('close')}</button></header><p class="menu-match">Set ${s.set} · Turn ${(s.round % 3) + 1}/3 · ${NAMES.map((name, i) => esc(name) + ' ' + s.totals[i]).join(' / ')}</p><div>${[
      ['map', 'Map', 'M / Y'],
      ...(!s.hider ? [] : [['questions', 'Ask a question', 'Q']]),
      ['toggle-notebook', 'Notebook', 'N'],
      ['team', 'Party', 'T'],
      ['cards', 'Card guide', 'C'],
      ['field', 'Nearby objects & distractions', 'E / A'],
      ['challenges', 'Short challenges', ''],
      ['tutorial', 'How to play', '?'],
      ['settings', 'Settings', ''],
      ['fullscreen', 'Fullscreen', ''],
      ['save', 'Save match', ''],
      ['speed', 'Clock speed · ' + s.speed + '×', ''],
      ...(s.training
        ? [
            [
              'deck-zoom',
              'Deck view · ' +
                ((s.settings.stationZoom ?? 4) === 2
                  ? 'Wide'
                  : s.settings.stationZoom === 6
                    ? 'Close'
                    : 'Normal'),
              '',
            ],
          ]
        : []),
      ['new-menu', 'Main menu', ''],
    ]
      .map(
        ([action, label, key]) =>
          `<button data-action="${action}" aria-label="${label}"><span>${label}</span>${key ? `<kbd>${key}</kbd>` : ''}</button>`,
      )
      .join('')}</div><p>Paused · Esc / B to return</p></section>`;
  if (u.panel === 'tools' && s.training) html = spacePauseMarkup(s, esc, icon, NAMES);
  if (u.panel === 'credits')
    html = modal(
      'Credits',
      'CREDITS',
      `<div class="credits-body"><h3>Horizon Discovery · ${VERSION}</h3><p>An original single-player travel deduction adventure. Original town graphics, travelers, card illustrations, synthesized music and sound are provided under the project MIT license.</p><section><p>Phaser 4.2.1 · Richard Davey, Phaser Studio and contributors · MIT.<br/>EventEmitter3 · Arnout Kazemier and contributors · MIT.</p><p>Atkinson Hyperlegible Next, Pixelify Sans and Barlow Condensed · SIL Open Font License 1.1.</p></section><div class="button-row"><a href="./licenses/phaser-MIT.txt" target="_blank">Phaser license</a><a href="./fonts/Atkinson-OFL.txt" target="_blank">Atkinson license</a><a href="./fonts/Pixelify-OFL.txt" target="_blank">Pixelify license</a><a href="./fonts/Barlow-OFL.txt" target="_blank">Barlow license</a></div><p>Station environment artwork from Space Station 14 contributors: CC-BY-SA 3.0 and CC0. Individual authors and sources are listed in the bundled <a href="./art/space/station-kit/ATTRIBUTION.html" target="_blank" rel="noopener noreferrer">station art credits</a>.</p><p>Ollama is optional and runs separately on your computer. The game sends it limited NPC decisions when enabled; the game remains playable without it. No analytics or remote telemetry are sent by the game.</p><button data-action="support-report" class="outline-button">Export playtest / support report</button></div>`,
    );
  if (u.panel === 'puzzle') {
    const e = s.effects.find((e) => e.card === 2),
      symbols = ['△', '○', '◇', '☂'];
    html = modal(
      'Stamp the form',
      'DEPARTMENT OF FORMS · CLOCK CONTINUES',
      e
        ? `<div class="paperwork"><p>Match these stamps in order.</p><div class="stamp-sequence">${(e.puzzle || [0, 1, 2]).map((symbol, i) => `<span class="${(e.input?.length || 0) > i ? 'stamped' : ''}">${symbols[symbol]}</span>`).join('')}</div><div class="stamp-buttons">${symbols.map((symbol, i) => `<button data-action="stamp" data-index="${i}" aria-label="Stamp ${['triangle', 'circle', 'diamond', 'umbrella'][i]}">${symbol}</button>`).join('')}</div><p class="muted">${Math.max(0, Math.ceil(e.until - 20 - s.time))}s until you can submit · ${Math.ceil(e.until - s.time)}s until expiry</p><button data-action="solve-forms" class="primary-button" ${s.time < e.until - 20 || e.input?.length !== 3 ? 'disabled' : ''}>Submit stamped form</button></div>`
        : '<div class="reward-body"><p>Paperwork cleared. Your team can ask questions again.</p><button data-action="close" class="primary-button">Back to the streets</button></div>',
    );
  }
  if (u.panel === 'tutorial') html = modal('How to play', 'HOW TO PLAY', tutorial(u), false);
  if (u.panel === 'reunion') html = modal('Search complete', '', reunionMarkup(s), false, false);
  if (u.panel === 'results')
    html = modal(
      s.coach?.completed
        ? 'Practice complete'
        : s.winner !== null
          ? `${NAMES[s.winner]} won the match.`
          : s.phase === 'finished'
            ? 'Practice complete'
            : 'Round results',
      s.winner !== null ? 'MATCH COMPLETE' : 'HIDING TURN RESULTS',
      (s.challenge
        ? `<p class="challenge-outcome">${s.challenge.status === 'won' ? 'Challenge complete' : 'Challenge ended'} · ${esc(challengeSpec(s.challenge.id, !!s.training).title)}</p>`
        : '') + results(s),
      !s.coach?.completed,
      false,
    );
  if (u.panel === 'replay')
    html = modal(
      'Round replay',
      'POST-ROUND REPLAY',
      `<div class="replay-body"><div class="replay-map">${regionalMap(s, u, true)}</div><div class="replay-explanation">${breakdownMarkup(s, esc)}${replayEventPicker(s, u)}</div><label class="replay-slider">Replay time <output>${clock(u.replayTime)}</output><input id="replay-time" type="range" min="${s.results.at(-1)?.events[0]?.time ?? s.phaseAt}" max="${s.time}" value="${u.replayTime}" step="1"/></label></div>`,

      true,
    );
  const focusedDisclosure =
    focused?.tagName === 'SUMMARY' ? (focused.parentElement as HTMLElement)?.dataset.disclosure : undefined;
  const compact = [
    'questions',
    'notebook',
    'team',
    'puzzle',
    'reaction',
    'card',
    'reward',
    'hiding-plan',
  ].includes(u.panel);
  const clockText = panelClockPaused(s, u.panel)
    ? 'Clock paused · everyone waits'
    : 'Clock running · close to move';
  html = html.replace(
    'class="modal-backdrop"',
    'class="modal-backdrop' + (compact ? ' compact-panel' : '') + '"',
  );
  if (u.panel !== 'map' && u.panel !== 'credits' && !document.body.classList.contains('shared-menu-overlay') && !(u.panel === 'tools' && s.training))
    html = html.replace('</h2>', '</h2><p class="panel-clock">' + clockText + '</p>');
  if (u.toast && u.toastPanel === u.panel) {
    const feedback = `<p class="modal-feedback" role="status">${esc(u.toast)}</p>`;
    html = html.includes('</header>')
      ? html.replace('</header>', '</header>' + feedback)
      : html.replace('<div class="title-content">', '<div class="title-content">' + feedback);
  }
  set('overlay', orbitalCopy(s, html));
  document.querySelectorAll<HTMLDetailsElement>('#overlay details[data-disclosure]').forEach((el) => {
    const key = el.dataset.disclosure!;
    if (key in u.disclosures) el.open = u.disclosures[key];
  });
  if (focusedDisclosure)
    document
      .querySelector<HTMLElement>(`[data-disclosure="${focusedDisclosure}"] > summary`)
      ?.focus({ preventScroll: true });
  renderedPanel = u.panel;
}
function regionalMap(s: State, u: UIState, replay = false) {
  if (s.training) return measureWork('Orbital network', () => orbitalNetwork(s, u, esc, replay));
  const w = s.world,
    px = (x: number) => x * 6 + 16,
    py = (y: number) => y * 5.1 + 24;
  const a = s.actors[0];
  const features = w.landmarks
    .map(
      (l) =>
        `<g class="map-feature" transform="translate(${px(l.x)} ${py(l.y)})"><path d="M-4-4L0-10L4-4L0 2Z" fill="#8d9c6f" stroke="#f1edd5"/><text y="-15" text-anchor="middle">${esc(l.name)}</text></g>`,
    )
    .join('');
  const labels = stationLabels(w);
  const itinerary = !replay
    ? plannedRoute(
        w,
        a.station,
        u.selectedStation,
        s.time +
          pathfind(w.stations[a.station].local, a, w.stations[a.station].local.platform).length /
            s.rules.walkSpeed,
        { strategy: u.routeStrategy, notBefore: s.time + u.routeDelay },
      )
    : [];
  const highlighted = (edge: Edge) =>
    itinerary.some(
      (leg) =>
        leg.line === edge.line &&
        leg.kind === edge.kind &&
        ((leg.from === edge.a && leg.to === edge.b) || (leg.from === edge.b && leg.to === edge.a)),
    );
  const lastClue = s.evidence.at(-1);
  return `<svg class="regional-map" viewBox="0 48 650 460" role="group" aria-label="Region map with stations, railway routes, candidates and known positions">${s.training ? '<rect width="650" height="550" fill="#060f1c"/>' : metroLandscape(w)}<text x="18" y="532" class="map-region-title">${esc(w.seed.split('-')[0].toUpperCase().slice(0, 14))} REGION</text>${s.training ? '' : features}${w.edges
    .map((e) => {
      const selected = highlighted(e);
      const path = metroRoute(w, e);
      const dashed =
        e.kind === 'walk'
          ? 'stroke-dasharray="2 5"'
          : e.kind === 'ferry'
            ? 'stroke-dasharray="7 5"'
            : e.kind === 'bus'
              ? 'stroke-dasharray="9 3 2 3"'
              : '';
      const width = e.line < 4 ? 5 : 2.5;
      return (
        `<g class="metro-connection ${selected ? 'selected-connection' : ''}"><path d="${path}" fill="none" stroke="${selected ? '#253c45' : '#fcfbf6'}" stroke-width="${width + (selected ? 5 : 3)}" stroke-linejoin="round"/>` +
        `<path class="railway-route ${selected ? 'selected-route' : ''}" d="${path}" fill="none" stroke="${METRO_COLORS[e.line]}" style="--route-color:${METRO_COLORS[e.line]}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round" ${dashed}/></g>`
      );
    })
    .join('')}${w.stations
    .map((st) => {
      const possible = s.hider === 0 || replay || s.candidates.includes(st.id),
        selected = st.id === u.selectedStation,
        lines = [
          ...new Set(
            w.edges.filter((e) => (e.a === st.id || e.b === st.id) && e.line < 4).map((e) => e.line),
          ),
        ],
        interchange = lines.length > 1;
      return `<g data-action="select-station" data-index="${st.id}" class="station-node ${possible ? '' : 'excluded'} ${lastClue?.excluded.includes(st.id) ? 'last-excluded' : ''}" tabindex="0" role="button" aria-label="${esc(st.name)}${possible ? '' : ', excluded'}${interchange ? ', interchange' : ''}; ${lines.map((line) => LINE_NAMES[line]).join(', ')}"><circle cx="${px(st.x)}" cy="${py(st.y)}" r="${interchange ? 7 : 5}" fill="${possible ? '#fcfbf6' : '#e3e5e1'}" stroke="${possible ? '#263d45' : '#78847f'}" stroke-width="${interchange ? 2.5 : 2}"/>${interchange ? `<circle cx="${px(st.x)}" cy="${py(st.y)}" r="3" fill="#fcfbf6" stroke="#263d45" stroke-width="1"/>` : ''}${selected ? `<circle class="selected-station-ring" cx="${px(st.x)}" cy="${py(st.y)}" r="12" fill="none" stroke="#263d45" stroke-width="2" stroke-dasharray="3 2"/>` : ''}<circle cx="${px(st.x)}" cy="${py(st.y)}" r="16" fill="transparent"/>${!possible ? `<path d="M${px(st.x) - 3} ${py(st.y) - 3}l6 6m-6 0l6-6" stroke="#6b7f6c"/>` : ''}<text x="${labels.get(st.id)!.x}" y="${labels.get(st.id)!.y}" text-anchor="${labels.get(st.id)!.anchor}">${esc(st.name)}</text>${s.notes[st.id] ? `<text x="${px(st.x) + 9}" y="${py(st.y) - 7}">✎</text>` : ''}</g>`;
    })
    .join('')}${metroLineLabels(w)
    .map(
      (l) =>
        `<g class="metro-line-badge" aria-hidden="true" transform="translate(${l.x} ${l.y})"><rect x="-10" y="-9" width="20" height="18" rx="3" fill="${METRO_COLORS[l.line]}" stroke="#fcfbf6" stroke-width="2"/><text y="4" text-anchor="middle">${LINE_CODES[l.line]}</text></g>`,
    )
    .join('')}${mapMarkerMarkup(s, NAMES, esc, replay ? u.replayTime : undefined)}</svg>`;
}
function departureBoard(s: State, station: number, kind: string) {
  if (s.training) return orbitalDepartures(s, station, esc);
  const edges = s.world.edges.filter((e) => e.a === station || e.b === station);
  return `<table class="departure-list"><thead><tr><th scope="col">To</th><th scope="col">Departs / every</th><th scope="col">Ride</th></tr></thead><tbody>${edges
    .map((e) => ({ e, leg: nextService(s.world, e, station, e.a === station ? e.b : e.a, s.time) }))
    .sort((a, b) => a.leg.depart - b.leg.depart)
    .map(
      ({ e, leg }) =>
        `<tr class="departure-row"><td><strong><span class="departure-mode" role="img" aria-label="${TRANSPORT[e.kind].name}" title="${TRANSPORT[e.kind].name}">${icon(serviceGlyph(e.kind), 20)}</span>${esc(s.world.stations[leg.to].name)}</strong>${serviceNote(leg) ? `<small>${esc(serviceNote(leg))}</small>` : ''}</td><td>${e.kind === 'walk' ? 'Now' : Math.ceil(leg.depart - s.time) + 's'}${e.kind === 'walk' ? '' : ` / ${e.every}s`}</td><td>${Math.ceil(leg.arrive - leg.depart)}s</td></tr>`,
    )
    .join('')}</tbody></table>`;
}
function serviceGuide(s: State) {
  const stops = {
    local: 'All local railway stops',
    express: 'Major city, market & railway stations',
    bus: 'Links without a direct railway',
    ferry: 'Coastal stations',
    walk: 'Nearby stations',
  };
  return `<div class="transport-guide"><button class="text-button" data-action="map-tab" data-value="journey">Back to network</button><h3>Choose a service</h3><table class="transport-comparison"><thead><tr><th>Service</th><th>Where it stops</th><th>Timing</th></tr></thead><tbody>${(
    ['local', 'express', 'bus', 'ferry', 'walk'] as const
  )
    .map((kind) => {
      const rates = [...new Set(s.world.edges.filter((e) => e.kind === kind).map((e) => e.every))];
      return `<tr><th>${icon(kind === 'express' ? 'bullet' : kind === 'bus' ? 'bus' : kind === 'walk' ? 'walk' : kind === 'ferry' ? 'ferry' : 'train', 22)}${TRANSPORT[kind].name}</th><td>${stops[kind]}</td><td>${kind === 'walk' ? 'Leave at any time' : rates.length ? `Every ${rates.join('–')}s` : 'No service here'}<small>${kind === 'express' ? 'Fastest ride · longer waits' : kind === 'bus' ? 'Slower · traffic can delay arrival' : kind === 'local' ? 'Frequent · stops along the way' : kind === 'ferry' ? 'Water crossing' : 'Slowest connection'}</small></td></tr>`;
    })
    .join(
      '',
    )}</tbody></table><p class="fine">Times use the game clock. Departures shows the actual next ride and known delays.</p></div>`;
}

function stationDetail(s: State, u: UIState) {
  if (u.mapPurpose)
    return {
      side: '',
      dock: '',
      main: `<h3>Choose a station on the map</h3><p>${u.mapPurpose === 'meeting' ? 'Your choice sets the meeting place for your partner.' : 'Your choice opens that district’s notes.'}</p>`,
    };
  const st = s.world.stations[u.selectedStation],
    a = s.actors[0];
  const walk =
    pathfind(s.world.stations[a.station].local, a, s.world.stations[a.station].local.platform).length /
    s.rules.walkSpeed;
  if (u.routeFirstKind && !stationServices(s.world, a.station).includes(u.routeFirstKind))
    u.routeFirstKind = undefined;
  const plan = { strategy: u.routeStrategy, notBefore: s.time + u.routeDelay, firstKind: u.routeFirstKind };
  const legs = plannedRoute(s.world, a.station, st.id, s.time + walk, plan),
    arrival = legs.at(-1)?.arrive;
  const forecast = routeForecast(s.world, legs);
  const scheduled = plannedRoute(s.world, a.station, st.id, s.time + walk, plan, true).at(-1)?.arrive;
  const controls =
    '<div class="route-options">' +
    visibleChoices('Route', 'route-strategy', u.routeStrategy, [
      ['fastest', 'Fastest'],
      ['buffered', 'Transfer buffer'],
      ['rail', 'No buses'],
    ]) +
    visibleChoices('Leave', 'route-delay', String(u.routeDelay), [
      ['0', 'Now'],
      ['15', '+15s'],
      ['30', '+30s'],
      ['60', '+60s'],
    ]) +
    '</div>';
  const late =
    s.phase === 'headstart' &&
    s.hider === 0 &&
    arrival !== undefined &&
    arrival >= s.phaseAt + s.rules.headStart;
  const exclusion = [...s.evidence].reverse().find((e) => e.excluded.includes(st.id));
  const excludedQuestion =
    exclusion &&
    QUESTIONS.find(
      (q) => q.title === exclusion.question || questionPresentation(s, q).title === exclusion.question,
    );
  const reason =
    exclusion && excludedQuestion
      ? '<p class="map-exclusion-reason">Here the reply would be <b>' +
        esc(valueAt(s.world, excludedQuestion, exclusion.origin, exclusion.previous, st.id)) +
        '</b>. The hider replied <b>' +
        esc(exclusion.answer) +
        '</b> to “' +
        esc(exclusion.question) +
        '” from ' +
        esc(s.world.stations[exclusion.origin].name) +
        '.</p>'
      : '';
  const heading = `<h3>${esc(st.name)}</h3><p class="station-kind">${s.training ? 'Application station' : stationType(st)} · ${esc(st.zone)}</p>`;
  const survey = s.training
    ? `<p class="fine">Coordinates ${st.x.toFixed(1)}, ${st.y.toFixed(1)} · ${Math.hypot(st.x - s.world.stations[a.station].x, st.y - s.world.stations[a.station].y).toFixed(1)} navigation units from you. Straight-line clues use these coordinates.</p>`
    : '';

  const firstService = visibleChoices(
    'First service',
    'route-first-kind',
    u.routeFirstKind ?? '',
    [
      ['', 'Any', 'map'],
      ...stationServices(s.world, a.station).map((kind): [string, string, string] => [
        kind,
        kind === 'express'
          ? 'Bullet'
          : kind === 'local'
            ? 'Local'
            : kind === 'bus'
              ? 'Bus'
              : kind === 'ferry'
                ? 'Ferry'
                : 'Walk',
        serviceGlyph(kind),
      ]),
    ],
    'service-choices',
  );
  const possible = s.hider === 0 || s.candidates.includes(st.id);
  const groups: (typeof legs)[] = [];
  for (const leg of legs) {
    const previous = groups.at(-1);
    if (previous && previous[0].line === leg.line && previous[0].kind === leg.kind) previous.push(leg);
    else groups.push([leg]);
  }
  const transfers = Math.max(0, groups.filter((group) => group[0].kind !== 'walk').length - 1);
  const summary =
    arrival === undefined
      ? 'No service'
      : `${Math.ceil(arrival - s.time)}s total · ${transfers} transfer${transfers === 1 ? '' : 's'}`;
  const steps = groups
    .map((group) => {
      const first = group[0],
        last = group.at(-1)!;
      const edge = s.world.edges.find(
        (e) =>
          e.line === first.line &&
          e.kind === first.kind &&
          ((e.a === first.from && e.b === first.to) || (e.b === first.from && e.a === first.to)),
      );
      const via = group.slice(0, -1).map((leg) => s.world.stations[leg.to].name);
      const delays = group.map(serviceNote).filter(Boolean);
      return `<li><i style="background:${METRO_COLORS[first.line]}">${LINE_CODES[first.line]}</i><div><b>${esc(s.world.stations[last.to].name)}</b><small>${TRANSPORT[first.kind].name} · ${Math.ceil(last.arrive - first.depart)}s${edge && first.kind !== 'walk' ? ` · every ${edge.every}s` : ''}</small>${via.length ? `<small class="route-via">via ${via.map(esc).join(' · ')}</small>` : ''}${delays.length ? `<small class="service-delay">${delays.map(esc).join(' · ')}</small>` : ''}</div></li>`;
    })
    .join('');

  const journey =
    a.station === st.id
      ? '<p class="here-note">You are here. Choose a destination on the map.</p>'
      : `<div class="journey-preview"><div class="journey-total"><strong>${summary}</strong><span>Walk ${Math.ceil(walk)}s · wait ${Math.max(0, Math.ceil((legs[0]?.depart ?? s.time) - s.time - walk))}s</span></div><ol class="route-stops">${steps}</ol>${late ? '<p class="warning">Arrives after the hiding deadline.</p>' : ''}</div>`;
  const side = `<section class="map-side-notes">${routeDecisionMarkup(s, st.id, u.routeStrategy, esc, u.routeDelay, false, u.routeFirstKind)}${legs.length ? `<p class="route-forecast">Timetable ${scheduled === undefined ? 'unavailable' : Math.ceil(scheduled - s.time) + 's'} · ${forecast.buffer === null ? 'no interchange' : 'connection ' + forecast.buffer + 's'} · ${forecast.incidentFree}% incident-free estimate. ETA includes known delays.</p>` : ''}<label class="annotation-label">Your notes<textarea id="annotation" placeholder="A hunch, a landmark, a reminder…" maxlength="240">${esc(s.notes[st.id] || '')}</textarea></label></section>`;
  return {
    side: '',
    main: s.training
      ? heading +
        `<details class="atlas-station-more" data-disclosure="atlas-station-more"><summary>Station details</summary><div class="atlas-station-sheet"><p>${possible ? 'Possible hiding station' : 'Ruled out by a clue'}</p>${survey}${reason}<details class="atlas-departures" data-disclosure="atlas-departures"><summary>Next departures</summary>${departureBoard(s, st.id, '')}</details><details class="atlas-notes" data-disclosure="atlas-notes"><summary>Station notes</summary><p>${esc(st.landmark)}</p>${side}</details></div></details>`
      : heading +
        `<section class="map-place" aria-label="Station information and departures"><p class="candidate-status">${icon(possible ? 'search' : 'close', 16)}${possible ? 'Possible hiding district' : 'Ruled out by a clue'}</p>${reason}<p class="landmark-note">${icon('flag', 19)}<span><small>Landmark</small><b>${esc(st.landmark)}</b></span></p><h4>Next departures</h4>${departureBoard(s, st.id, '')}</section>` +
        side,
    dock: `<section class="map-controls" aria-label="Travel preferences"><details data-disclosure="route-options"><summary>Service & route preferences</summary>${firstService}${controls}</details></section><section class="map-route" aria-label="Plan your journey"><h4>Your journey</h4>${journey}${a.station !== st.id ? `<button data-action="travel" aria-label="Walk to platform & travel" class="primary-button full" ${!legs.length || late || (s.phase === 'search' && s.hider === 0) || a.journey.length ? 'disabled' : ''}>Walk & travel</button>` : ''}</section>`,
  };
}
const photos = new Map<string, string>();
function notebook(s: State, u: UIState) {
  const e =
    s.evidence[
      Math.min(s.evidence.length - 1, u.evidenceIndex < 0 ? s.evidence.length - 1 : u.evidenceIndex)
    ];
  const events = s.events.filter((e) => e.type !== 'position' && visibleEvent(s, e));
  const event = events[Math.min(events.length - 1, u.diaryIndex < 0 ? events.length - 1 : u.diaryIndex)];
  let photo = '';
  if (e?.photo) {
    const key = s.world.seed + JSON.stringify(e.photo);
    if (!photos.has(key))
      photos.set(key, photoData(s.world.stations[e.photo.station], e.photo.x, e.photo.y, e.photo.subject));
    photo = `<figure class="postcard"><img src="${photos.get(key)}" alt="Verified photograph of the hiding district"/></figure>`;
  }
  const tabs = `<nav class="purpose-tabs">${[
    ['clues', 'Clues'],
    ['notes', 'My notes'],
    ['diary', 'Diary'],
  ]
    .map(
      ([value, label]) =>
        `<button data-action="notebook-tab" data-value="${value}" aria-pressed="${u.notebookTab === value}">${label}</button>`,
    )
    .join('')}</nav>`;
  const clueQuestion = e && QUESTIONS.find((q) => q.title === e.question);
  const explanation =
    e && clueQuestion
      ? '<details class="clue-explanation" data-disclosure="clue-reason"><summary>Why these stations were excluded</summary><p>The recorded reply was ' +
        esc(e.answer) +
        '.</p>' +
        e.excluded
          .map(
            (id) =>
              '<p><button class="text-button" data-action="evidence-station" data-index="' +
              id +
              '">' +
              esc(s.world.stations[id].name) +
              '</button> would answer <b>' +
              esc(valueAt(s.world, clueQuestion, e.origin, e.previous, id)) +
              '</b>.</p>',
          )
          .join('') +
        '</details>'
      : '';
  const clues = `${s.evidence.length ? `${historyTimeline('evidence-select', 'Clue timeline', s.evidence.length, s.evidence.indexOf(e!), e?.question ?? '')}` : ''}${e ? `<article class="evidence"><p class="clue-anchor">Asked from <b>${esc(s.world.stations[e.origin].name)}</b> · ${e.category}${e.category === 'Thermometer' ? ' · Journey from ' + esc(s.world.stations[e.previous].name) + ' to ' + esc(s.world.stations[e.origin].name) : ''}</p><h4>${esc(e.question)}</h4><p class="verified-answer">${esc(e.answer)}</p><p>${e.excluded.length} districts crossed off · ${s.candidates.length} still possible.</p>${photo}${explanation}<button class="outline-button" data-action="map">See clues on map</button></article>` : '<p>Ask a question to add your first verified clue.</p>'}`;
  const notes = `<div class="map-pick"><span>Notes for <b>${esc(s.world.stations[u.selectedStation].name)}</b></span><button class="outline-button" data-action="choose-note-station">Choose on map</button></div><label>Personal annotation<textarea id="annotation" maxlength="240" placeholder="Your theory…">${esc(s.notes[u.selectedStation] ?? '')}</textarea></label><p class="fine">Your notes never change verified clues.</p>`;
  const diary = `${historyTimeline('diary-select', 'Diary timeline', events.length, events.indexOf(event!), event?.text ?? '')}${event ? `<article class="diary-entry"><time>${clock(event.time)}</time><p>${esc(event.text)}</p></article>` : '<p>No recorded events yet.</p>'}`;
  return `<div class="notebook-body"><div class="notebook-count">${s.candidates.length} possible districts · ${s.evidence.length} verified clues</div>${tabs}<div class="notebook-reader">${u.notebookTab === 'notes' ? notes : u.notebookTab === 'diary' ? diary : clues}</div></div>`;
}

const lessons = [
  [
    'Two roles. One familiar region.',
    'You, Mira, and Kit each take a hiding turn. The two seekers cooperate. The region stays the same, so your wrong turns become useful memories.',
    'After three turns, rank survival plus retained bonuses: 3 points for first, 1 for second. Quick journeys finish after a set with a unique leader. Classic plays to 6 points.',
  ],
  [
    'Make a real getaway.',
    'Start your 120-second head start. Open the map, select a station, and choose Walk to platform & travel. Your character walks to the platform and waits for a scheduled service.',
    'After disembarking beyond the starting station, commit to your district. Arrive and commit before the deadline. Travel previews flag late arrivals.',
  ],
  [
    'Questions buy clues. And trouble.',
    'As a seeker, use six categories of truthful questions to narrow the candidate districts. A thermometer requires a completed journey. Photographs show actual town information.',
    'Every answer rewards the hider with cards. Questions share one team cooldown. Read verified exclusions in the notebook; keep your own theories on the map.',
  ],
  [
    'Pack a small inconvenience.',
    'Orange cards curse the seekers, blue cards offer tools, and purple cards add score only if retained. Some cards cost an additional discard.',
    'Pending questions and reward choices freeze everyone. Select costs before playing. A curse task is marked in the local world and can be completed by either seeker.',
  ],
  [
    'The last street is on foot.',
    'Hold Shift or the right trigger to sprint. In a bush, hedge, or behind a crate, press H / controller X to hide. Moving breaks cover; close inspection reveals you.',
    'Choose cover as seekers approach. You can keep moving within your district, break sightlines and hide again. Seekers can inspect cover and press E to tag within clear reach. Walls and crates block sight; running is easier to spot.',
  ],
];
function tutorial(u: UIState) {
  const l = lessons[u.tutorialPage];
  return `<div class="tutorial-body"><div class="tutorial-route">${lessons.map((_, i) => `<span class="${i <= u.tutorialPage ? 'visited' : ''}">${i + 1}</span>`).join('<i></i>')}</div><h3>${l[0]}</h3><p>${l[1]}</p><p>${l[2]}</p><div class="button-row"><button data-action="tutorial-prev" class="outline-button" ${u.tutorialPage === 0 ? 'disabled' : ''}>Previous</button><button data-action="${u.tutorialPage === 4 ? 'close' : 'tutorial-next'}" class="primary-button">${u.tutorialPage === 4 ? 'Let’s play' : 'Next stop'} →</button></div></div>`;
}
function reunionMarkup(s: State) {
  const r = s.results.at(-1);
  if (!r?.hidingPlace)
    return '<div class="reunion-body"><p>The search is over.</p><button class="primary-button" data-action="results">See results</button></div>';
  const p = r.hidingPlace,
    key = `${s.world.seed}:${s.round}:reunion:${p.x}:${p.y}`;
  if (!photos.has(key))
    photos.set(
      key,
      photoData(
        s.world.stations[r.district],
        p.x,
        p.y,
        'position',
        s.training
          ? orrbiStill(r.hider)
          : r.hider === 0
            ? playerCanvas(s.appearance, 2, 0)
            : characterCanvas(
                r.hider === 1 ? '#669b99' : '#a77c99',
                r.hider === 1 ? '#e2ba85' : '#b98564',
                2,
                0,
                r.hider === 2,
              ),
      ),
    );
  return `<div class="reunion-body"><h3>${r.hider === 0 ? 'You outlasted the search.' : `${NAMES[r.hider]} outlasted the search.`}</h3><img class="reunion-photo" src="${photos.get(key)}" width="288" height="176" alt="${esc(NAMES[r.hider])} revealed at their final hiding place"/><p><b>${esc(s.world.stations[r.district].name)}</b> · ${esc(p.label)}</p><button class="primary-button" data-action="results">See results</button></div>`;
}
function resultActions(s: State) {
  const practice = s.mode !== 'match' && !s.coach;
  const ended = s.phase === 'finished' || s.winner !== null;
  return `<div class="button-row result-actions"><button data-action="${practice || ended ? 'play-again' : 'next'}" class="primary-button">${practice ? 'Practice again' : ended ? 'Play again' : s.round % 3 === 2 ? 'Next set' : 'Next hiding turn'} ${icon('chevron', 16)}</button>${practice ? '<button data-action="full-journey" class="outline-button">Start full journey</button>' : '<button data-action="replay" class="outline-button">Review the journey</button>'}<button data-action="save" class="text-button">Save match</button><button data-action="title-menu" class="text-button">Main menu</button></div>`;
}
function resultTicket(s: State, r: State['results'][number]) {
  const capture = r.events.filter((e) => e.type === 'capture').at(-1);
  const leads = r.events
    .filter((e) => ['arrival', 'answer', 'sighting', 'inspection-found'].includes(e.type))
    .slice(-3);
  const start =
    r.events.find((e) => e.type === 'phase' && /search/i.test(e.text))?.time ?? r.events[0]?.time ?? 0;
  return `<div class="result-ticket">${r.hider === 0 && r.reason.startsWith('Tagged') ? `<img class="result-pose" src="${s.training ? orrbiPortrait() : avatarArt(s.appearance).caught}" alt="Your traveler, caught with hands raised"/>` : ''}<div><h3>${clock(r.survival)} <small>survived · +${r.bonus}s bonus</small></h3><p class="result-location">${NAMES[r.hider]} hid in ${esc(s.world.stations[r.district].name)}</p><p>${esc(r.reason)}${r.forfeit ? ' · Forfeit: zero score and placement points.' : ''}</p></div><div class="total-score"><span>HIDING SCORE</span><strong>${clock(r.score)}</strong></div></div>${capture ? `<section class="capture-recap"><h3>How the search ended</h3><p class="capture-explanation">${esc(capture.text)}</p>${leads.length ? `<ol>${leads.map((e) => `<li><time>+${clock(e.time - start)}</time><span>${esc(e.text)}</span></li>`).join('')}</ol>` : ''}<small>${r.evidence?.length ?? 0} verified replies · review the journey for the full route.</small></section>` : ''}`;
}
function results(s: State) {
  if (s.coach?.completed)
    return `<div class="results-body"><h3>Your first ticket is stamped.</h3><p>You traveled, committed a district, hid, played a card, interpreted evidence and tagged the hider. In a real journey both seekers stay active, questions reward the hider, and the clock adds pressure.</p><p>${s.coach.assisted ? 'Practice hints helped you learn the route. Normal matches keep the hiding district secret.' : 'You completed the introduction without requesting a practice hint.'}</p><div class="button-row"><button class="primary-button" data-action="new-menu">Start a real journey</button><button class="outline-button" data-action="notebook">Review your clues</button></div></div>`;
  const r = s.results.at(-1);
  if (!r)
    return '<div class="reward-body"><p>No completed turns yet.</p><button data-action="close" class="primary-button">Back to the region</button></div>';
  if (s.mode !== 'match')
    return `<div class="results-body practice-results">${resultTicket(s, r)}${practiceLabel(s)}<details class="scoring-detail"><summary>Review this practice</summary><button class="text-button" data-action="replay">Review the journey</button></details>${resultActions(s)}</div>`;
  return `<div class="results-body">${resultTicket(s, r)}<table class="scoreboard"><thead><tr><th>Traveler</th><th>Survival</th><th>Bonus</th><th>This set</th><th>Match points</th></tr></thead><tbody>${NAMES.map(
    (n, i) => {
      const rr = s.roundScores.find((r) => r.hider === i);
      return `<tr><th>${i === 0 ? `<img class="score-portrait player-portrait" src="${s.training ? orrbiPortrait() : avatarArt(s.appearance).portrait}" alt="Your traveler"/>` : `<span class="player-dot p${i}"></span>`}${n}</th><td>${rr ? clock(rr.survival) : '—'}</td><td>${rr ? '+' + rr.bonus + 's' : '—'}</td><td>${rr ? clock(rr.score) : 'Yet to hide'}</td><td><b>${s.totals[i]}</b> / ${s.rules.targetPoints ?? 6}</td></tr>`;
    },
  ).join(
    '',
  )}</tbody></table>${s.roundScores.length === 3 ? '<p class="set-award">Set complete · placement points awarded.</p>' : ''}<details class="scoring-detail"><summary>How points work</summary><p>After everyone has hidden, first place earns 3 points and second earns 1. Exact score ties use unbonused survival, then share placement points.</p></details>${practiceLabel(s)}${resultActions(s)}</div>`;
}
function practiceLabel(s: State) {
  return s.mode === 'match'
    ? ''
    : `<p class="practice-label">${s.mode === 'seeker' ? 'Seeking practice' : 'Hiding practice'} · one turn completed</p>`;
}
