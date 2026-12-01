import {
  focusedStationTarget,
  selectStationTarget,
  cycleStationTarget,
  stationTargets,
} from './station-interactions';
import { talkToResident } from './simulation';
import { canTag } from './stealth';
import Phaser from 'phaser';
import { Academy } from './academy';
import { fieldLesson } from './field-lesson';
import { CHAPTERS, type CrewRole } from './academy-content';
import type { MainMenu } from './main-menu';
import { QUESTIONS } from './questions';
import { questionPresentation } from './orbital-language';
import { trainingTerminal } from './orbital-deck';
import { nearbyResident } from './residents';
import { stationRole } from './station-residents';
import {
  beginStationAssignment,
  stationAssignmentStatus,
  verifyStationAssignment,
} from './station-assignment';
import { SpaceScene } from './space-scene';
import {
  prepareSpaceTraining,
  grantFieldTool,
  SPACE_SAVE_KEY,
  renderSpaceJourney,
  upgradeOrbitalDecks,
  upgradeOrbitalMechanics,
} from './space-training';
import './adventure.css';
import './cartridge.css';
import './menus.css';
import './hud-controls.css';
import './investigation.css';
import './space-ui.css';
import './map.css';
import './town-minimap.css';
import './handheld.css';
import './academy-windows.css';
import './hiding-turn.css';
import './shared-dialogs.css';
import { hidingOptions } from './hiding-pressure';
import { renderTownMinimap } from './town-minimap';
import { TownScene } from './scene';
import {
  newGame,
  startRound,
  tick,
  walkTo,
  travel,
  commit,
  ask,
  approveQuestion,
  submitHumanAnswer,
  skipHeadStart,
  cancelTravel,
  stopForLead,
  playCard,
  chooseReward,
  discardCard,
  nextRound,
  teammate,
  interact,
  handleCurse,
  solveForms,
  stampForm,
  serialize,
  deserialize,
  toggleHide,
  NAMES,
} from './simulation';
import { NETWORK_WIDTH, networkPoint, networkHeight } from './orbital-network';
import { shell, paint, initialUI, handExpanded, panelClockPaused, type Panel } from './ui';
import { setPlaybackSpeed, PLAYBACK_SPEEDS } from './playback';
import { captureMoment, dismissCapture } from './capture-presentation';
import { dismissReveal, revealMoment } from './round-reveal';
import { fieldInvestigation, startResearch } from './investigation';
import { answerChallenge } from './answer-challenge';
import type { State, Category } from './types';
import { CARDS } from './cards';
import { freshSeed } from './run';
import { renderJourney } from './journey-scene';
import { pathfind } from './local';
import { inTransit } from './transit';
import { measureWork } from './runtime-profile';
import { useFeature, plantDecoy, townFeatures, nearbyFeatures, curseActivity } from './fieldcraft';
import { applyChallenge, CHALLENGES, challengeSpec, type ChallengeId } from './challenges';
import { configureSession } from './session';
import { createCoach, advanceCoach } from './coach';
import { GameAudio } from './audio';
import { storeMatch, recoverMatch, readPreferences, PREFERENCES_KEY } from './storage';
import { installRelease, exportReport, recordFrame } from './release';
import { OllamaNpcs, ollamaSettings } from './ollama';
import {
  APPEARANCE_KEY,
  APPEARANCE_OPTIONS,
  normalizeAppearance,
  randomAppearance,
  type Appearance,
} from './appearance';
let launcher: MainMenu;
let adventureActive = false;
const SAVE_KEY = 'last-stop-match-v1';
let state = newGame(freshSeed()),
  ui = initialUI(),
  toastUntil = 0,
  lastPaint = 0,
  lastSave = 0,
  lastFrame = 0,
  gamepadLatch = false,
  padRepeat = 0,
  storageAvailable = true,
  hasActiveMatch = false,
  hasAppearanceProfile = false;
const keys = new Set<string>();
const soundscape = new GameAudio();
let academyPreviousPause = false;
let trainingClueAfter: number | null = null;
const academy = new Academy(
  () => {
    academyPreviousPause = state.paused;
    state.paused = true;
    keys.clear();
    soundscape.update(state, false);
  },
  () => {
    state.paused = academyPreviousPause;
    keys.clear();
    paint(state, ui);
  },
  () => grantFieldTool(state),
  (preferences) => {
    Object.assign(state.settings, preferences);
    document.documentElement.style.setProperty('--text-scale', String(preferences.textScale));
    try {
      localStorage.setItem(PREFERENCES_KEY, JSON.stringify(state.settings));
    } catch {
      /* The current session retains preferences when storage is unavailable. */
    }
  },
  (verify) => {
    const error = verify ? verifyStationAssignment(state) : null;
    if (verify && !error) {
      academy.recordFieldPractice(state.hider === 0 ? 'hider' : 'seeker');
      save();
    }
    return { ...stationAssignmentStatus(state), ...(error ? { error } : {}) };
  },
  (action) => {
    const result = fieldLesson(state, action);
    if (action !== 'status') {
      save();
      paint(state, ui);
    }
    return result;
  },
);
function launchTraining(mode: 'free' | 'story', role: CrewRole, chapter: number) {
  if (hasActiveMatch) save();
  const settings = state.settings,
    appearance = state.appearance;
  state = newGame('orbital-' + freshSeed(), 20, role);
  state.settings = settings;
  state.appearance = appearance;
  configureSession(state, 'quick', 'standard');
  prepareSpaceTraining(state, mode, role, chapter);
  trainingClueAfter = null;
  startRound(state);
  if (mode === 'story' && !academy.fieldPracticeComplete(role)) beginStationAssignment(state);
  hasActiveMatch = true;
  ui = initialUI();
  ui.panel = null;
  keys.clear();
  save();
  if (state.training?.fieldPractice && !state.training.fieldPractice.verified)
    notify('Welcome to ORRbit Academy. Meet your ORRBI guide at the dock terminal. No time limit.');
  else if (role === 'hider') notify('Take a shuttle, choose a hiding station, and use cover to stay unseen.');
}
let padEdit = false;
let returnToTitle = false;
let menuReturnAction: string | undefined;
document.getElementById('app')!.innerHTML = shell();
const hudSizing = new ResizeObserver((entries) => {
  for (const entry of entries)
    if (['objective', 'context-prompt'].includes(entry.target.id))
      document.documentElement.style.setProperty(
        entry.target.id === 'objective' ? '--objective-height' : '--context-height',
        `${entry.borderBoxSize[0]?.blockSize ?? entry.contentRect.height}px`,
      );
  document.documentElement.style.setProperty(
    '--hud-header-bottom',
    `${document.querySelector('.masthead')!.getBoundingClientRect().bottom}px`,
  );
  document.documentElement.style.setProperty(
    '--location-bottom',
    `${document.querySelector('.party-plaque')!.getBoundingClientRect().bottom}px`,
  );
});
hudSizing.observe(document.getElementById('objective')!);
hudSizing.observe(document.getElementById('context-prompt')!);
hudSizing.observe(document.querySelector('.masthead')!);
hudSizing.observe(document.querySelector('.party-plaque')!);
const handSurface = document.querySelector<HTMLElement>('.hand-section')!;
function stowHand() {
  ui.trayOpen = ui.handPreview = ui.handNavigation = false;
  if (document.activeElement?.closest('#hand')) (document.activeElement as HTMLElement).blur();
}
function focusHand(direction = 0) {
  const cards = [...document.querySelectorAll<HTMLElement>('#hand .travel-card')];
  const index = cards.indexOf(document.activeElement as HTMLElement);
  cards[(Math.max(0, index) + direction + cards.length) % cards.length]?.focus({ preventScroll: true });
}
handSurface.addEventListener('pointerenter', (event) => {
  if (event.pointerType === 'touch' || ui.panel || state.hider !== 0 || !state.hand.length) return;
  ui.handPreview = true;
  paint(state, ui);
});
handSurface.addEventListener('pointerleave', () => {
  ui.handPreview = !!document.activeElement?.closest('#hand');
  paint(state, ui);
});
handSurface.addEventListener('focusin', (event) => {
  if (!(event.target as HTMLElement).closest('#hand')) return;
  ui.handPreview = true;
  paint(state, ui);
});
handSurface.addEventListener('focusout', () => {
  queueMicrotask(() => {
    if (!document.activeElement?.closest('#hand') && !handSurface.matches(':hover')) {
      ui.handPreview = false;
      paint(state, ui);
    }
  });
});
installRelease(() => state);
try {
  state.settings = readPreferences(localStorage, state.settings);
} catch {
  /* Defaults work without storage. */
}
try {
  ui.hasSave = !!localStorage.getItem(SAVE_KEY);
  ui.hasAcademySave = !!localStorage.getItem(SPACE_SAVE_KEY);
} catch {
  storageAvailable = false;
}
try {
  const profile = localStorage.getItem(APPEARANCE_KEY);
  if (profile) {
    state.appearance = normalizeAppearance(JSON.parse(profile));
    hasAppearanceProfile = true;
  }
} catch {
  /* An unreadable profile falls back to the original traveler. */
}
const scene = new TownScene(
  () => state,
  (x, y) => {
    if (!ui.panel && !state.paused) {
      stowHand();
      walkTo(state, 0, { x, y });
    }
  },
);
const spaceScene = new SpaceScene(
  () => state,
  (x, y) => {
    if (!ui.panel && !state.paused && !academy.active && !walkTo(state, 0, { x, y }))
      notify('No reachable route to that point. Check the doors or choose clear floor.');
  },
  (target) => {
    if (ui.panel || state.paused || academy.active) return;
    selectStationTarget(state, target.key);
    if (stationTargets(state).some((t) => t.key === target.key)) interactNow();
    else if (!walkTo(state, 0, target)) notify('No clear route to that object.');
    paint(state, ui);
  },
);
let spaceRunning = false;
let visibleDeckPlace = '';
let game: Phaser.Game | undefined;
function ensureGame() {
  if (game || !hasActiveMatch) return;
  document.body.classList.add('game-starting');
  document.body.classList.remove('town-ready', 'space-ready');
  spaceRunning = !!state.training;
  if (state.training) {
    document.getElementById('space-dock')!.prepend(document.getElementById('objective')!);
    document.getElementById('space-dock')!.prepend(document.getElementById('player-condition')!);
  }
  game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'world',
    width: 768,
    height: 512,
    pixelArt: true,
    backgroundColor: '#a5c67c',
    scene: state.training ? [spaceScene, scene] : [scene, spaceScene],
    scale: { mode: Phaser.Scale.RESIZE, width: '100%', height: '100%' },
    audio: { noAudio: true },
    banner: false,
  });
  void npcAi.connect();
}
const npcAi = new OllamaNpcs(
  () => state,
  () => paint(state, ui),
);
function notify(text: string) {
  if (launcher?.notifyMenu(text)) return;
  ui.toast = text;
  ui.toastPanel = ui.panel;
  toastUntil = performance.now() + 4200;
  paint(state, ui);
}
function save(manual = false) {
  if (adventureActive) return;
  try {
    localStorage.setItem(PREFERENCES_KEY, JSON.stringify(state.settings));
    localStorage.setItem(APPEARANCE_KEY, JSON.stringify(state.appearance));
    hasAppearanceProfile = true;
    // The startup menu has a fresh preview world, not the stored match.
    if (hasActiveMatch) {
      if (state.training) {
        measureWork('Academy save', () => localStorage.setItem(SPACE_SAVE_KEY, serialize(state)));
        ui.hasAcademySave = true;
      } else {
        storeMatch(localStorage, serialize(state));
        ui.hasSave = true;
      }
    }
    storageAvailable = true;
    const label = document.getElementById('save-state')!;
    label.textContent = 'SAVED ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    if (manual) notify('Match saved on this browser.');
  } catch {
    storageAvailable = false;
    document.getElementById('save-state')!.textContent = 'EXPORT SAVE NEEDED';
    notify('Browser storage is unavailable or full. Export a save file from Settings.');
  }
}
function load(backupOnly = false) {
  try {
    const appearance = state.appearance;
    const recovered = recoverMatch(localStorage, (raw) => deserialize(raw, appearance), backupOnly);
    state = recovered.state;
    state.settings = readPreferences(localStorage, state.settings);
    if (hasAppearanceProfile) state.appearance = { ...appearance };
    hasActiveMatch = true;
    localStorage.setItem(APPEARANCE_KEY, JSON.stringify(state.appearance));
    hasAppearanceProfile = true;
    state.paused = false;
    state.speed = 1;
    ui.panel = null;
    keys.clear();
    notify(
      recovered.backup
        ? 'Recovered the previous backup. Your damaged save was not used.'
        : 'Welcome back. Your world and match are exactly where you left them.',
    );
    return true;
  } catch (e) {
    notify(e instanceof Error ? e.message : 'Could not read the save.');
    return false;
  }
}
function mainMenu(focusAction?: string) {
  if (hasActiveMatch) save();
  returnToTitle = false;
  menuReturnAction = undefined;
  ui.panel = 'new';
  ui.setupOpen = false;
  ui.toast = '';
  keys.clear();
  paint(state, ui);
  launcher.open(state.settings, focusAction);
}
export function attachMainMenu(menu: MainMenu) {
  launcher = menu;
  let previousPause = state.paused;
  menu.onOpen = () => {
    previousPause = state.paused;
    state.paused = true;
    keys.clear();
    soundscape.update(state, false);
    game?.loop.sleep();
  };
  menu.onClose = () => {
    state.paused = previousPause;
    keys.clear();
    if (!adventureActive) game?.loop.wake();
    paint(state, ui);
  };
  if (menu.active) menu.onOpen();
}
export function setAdventureActive(active: boolean) {
  adventureActive = active;
  keys.clear();
  if (active) { game?.loop.sleep(); soundscape.update(state, false); }
  else { try { state.settings = readPreferences(localStorage, state.settings); } catch { /* Keep session preferences. */ } }
}
export function handleMainMenuAction(action: string) {
  academy.refreshProgress();
  if (action === 'resume') {
    act('resume-space');
    return;
  }
  if (action === 'story' || action === 'free' || action === 'challenges') {
    launchTraining(action === 'story' ? 'story' : 'free', launcher.role, academy.objective(launcher.role));
    if (action === 'challenges') open('challenges');
    return;
  }
  launchFromMenu(action);
}
export function saveBeforeReload() {
  save();
}
function launchFromMenu(action: string) {
  if (action === 'game-fullscreen') {
    act('fullscreen');
    return;
  }
  if (action === 'classic-resume') {
    if (!load()) {
      const error = ui.toast;
      ui.settingsTab = 'saves';
      returnToTitle = true;
      menuReturnAction = action;
      open('settings');
      notify(error);
    }
    paint(state, ui);
    return;
  }
  if (action === 'classic-learn') {
    act('start-coach');
    paint(state, ui);
    return;
  }
  if (action === 'classic-new') {
    gamepadLatch = !!navigator.getGamepads?.().find(Boolean)?.buttons.some((button) => button.pressed);
    padRepeat = performance.now() + 220;
    if (state.training) {
      const settings = state.settings,
        appearance = state.appearance;
      state = newGame(freshSeed());
      state.settings = settings;
      state.appearance = appearance;
      hasActiveMatch = false;
      ui = initialUI();
    }
    ui.panel = 'new';
    ui.setupOpen = true;
    ui.newGameDraft ??= {
      seed: freshSeed(),
      size: '30',
      mode: 'match',
      pace: 'quick',
      difficulty: 'standard',
    };
    paint(state, ui);
    return;
  }
  if (action === 'game-settings' || action === 'game-credits') {
    gamepadLatch = !!navigator.getGamepads?.().find(Boolean)?.buttons.some((button) => button.pressed);
    padRepeat = performance.now() + 220;
    returnToTitle = true;
    menuReturnAction = action;
    open(action === 'game-settings' ? 'settings' : 'credits');
  }
}
function open(panel: Panel) {
  if (panel === 'map' && ui.panel === 'map' && ui.mapPurpose) {
    close();
    return;
  }
  if (ui.panel === 'new' && (panel === 'settings' || panel === 'tutorial')) returnToTitle = true;
  padEdit = false;
  ui.panel = ui.panel === panel ? null : panel;
  ui.toast = '';
  if (panel === 'tools') stowHand();
  keys.clear();
  if (panel === 'cards') ui.libraryCard = null;
  if (panel === 'questions' && fieldInvestigation(state)) ui.investigationQuestion = undefined;
  paint(state, ui);
}
function close() {
  if (ui.panel === 'map' && ui.mapPurpose) {
    ui.panel = ui.mapPurpose === 'meeting' ? 'team' : 'notebook';
    ui.mapPurpose = undefined;
    paint(state, ui);
    return;
  }
  if (returnToTitle && (ui.panel === 'settings' || ui.panel === 'tutorial' || ui.panel === 'credits')) {
    returnToTitle = false;
    mainMenu(menuReturnAction);
    menuReturnAction = undefined;
    return;
  }
  if (ui.panel === 'new' && ui.setupOpen) {
    rememberNewGameForm();
    mainMenu('classic-new');
    return;
  }
  if (ui.panel === 'appearance') {
    ui.panel = ui.appearanceReturn;
    ui.appearanceDraft = null;
    padEdit = false;
    keys.clear();
    paint(state, ui);
    return;
  }
  if (state.hider === 0 && (state.pending || state.rewards.length || state.hand.length > state.handLimit)) {
    ui.panel = state.pending ? 'reaction' : state.rewards.length ? 'reward' : 'overflow';
  } else ui.panel = null;
  ui.libraryCard = null;
  ui.extra = [];
  keys.clear();
  paint(state, ui);
  if (!ui.panel && ui.handNavigation) focusHand();
}
function rememberNewGameForm() {
  const form = document.querySelector<HTMLFormElement>('#new-form');
  if (!form) return;
  const data = new FormData(form);
  ui.newGameDraft = {
    seed: String(data.get('seed') ?? ''),
    size: String(data.get('size') ?? ui.newGameDraft?.size ?? '30'),
    mode: String(data.get('mode') ?? 'match'),
    pace: String(data.get('pace') ?? ui.newGameDraft?.pace ?? 'quick'),
    difficulty: String(data.get('difficulty') ?? ui.newGameDraft?.difficulty ?? 'standard'),
  };
}
function act(action: string, el?: HTMLElement) {
  if (action === 'setup-view') {
    rememberNewGameForm();
    const view = el?.dataset.value;
    if (view === 'journey' || view === 'rules' || view === 'world') ui.setupView = view;
    return;
  }
  if (action === 'verify-station-assignment') {
    const error = verifyStationAssignment(state);
    if (error) notify(error);
    else {
      academy.recordFieldPractice(state.hider === 0 ? 'hider' : 'seeker');
      save();
      notify(state.message);
    }
    return;
  }
  if (action === 'station-task') {
    const task = stationAssignmentStatus(state);
    if (task.station !== state.actors[0].station) {
      ui.selectedStation = task.station;
      open('map');
      return;
    }
    const town = state.world.stations[task.station].local;
    if (task.next?.feature === 'dock-terminal' && task.nearby && state.training?.fieldPractice?.lesson) {
      academy.openTerminal(
        state.settings,
        state.training.mode,
        state.hider === 0 ? 'hider' : 'seeker',
        state.training.chapter,
        'orientation',
      );
      return;
    }
    const target =
      town.features?.find((feature) => feature.id === task.next?.feature) ?? trainingTerminal(town);
    ui.panel = null;
    walkTo(state, 0, target);
    return;
  }
  if (action === 'deck-zoom') {
    const levels = [2, 4, 6];
    state.settings.stationZoom =
      levels[(levels.indexOf(state.settings.stationZoom ?? 4) + 1) % levels.length];
    save();
    return;
  }
  if (action === 'orbital-distractions') {
    ui.fieldTab = 'distractions';
    open('field');
    return;
  }
  if (action === 'orbital-workshop') {
    open('pouch');
    return;
  }
  if (action === 'cycle-interaction') {
    cycleStationTarget(state);
    return;
  }
  if (action === 'pouch-locate') {
    if (state.paused) {
      notify('Resume the game before walking to supplies.');
      return;
    }
    const feature = townFeatures(state.world.stations[state.actors[0].station].local).find(
      (f) => f.id === el?.dataset.value,
    );
    if (feature && walkTo(state, 0, feature)) {
      close();
    } else notify('That location is not reachable from here.');
    return;
  }
  if (action === 'settings-tab') {
    ui.settingsTab = el!.dataset.value!;
    return;
  }
  if (action === 'notebook-tab') {
    ui.notebookTab = el!.dataset.value!;
    return;
  }
  if (action === 'field-tab') {
    ui.fieldTab = el!.dataset.value!;
    return;
  }
  if (action === 'academy') {
    if (state.training && ui.panel !== 'new')
      academy.openTerminal(
        state.settings,
        state.training.mode,
        state.hider === 0 ? 'hider' : 'seeker',
        state.actors[0].station % 10,
      );
    else mainMenu();
    return;
  }
  if (action === 'training-ask' && state.training) {
    academy.openTerminal(
      state.settings,
      state.training.mode,
      state.hider === 0 ? 'hider' : 'seeker',
      state.actors[0].station % 10,
      'ask',
    );
    return;
  }
  if (action === 'resume-space') {
    try {
      state = deserialize(localStorage.getItem(SPACE_SAVE_KEY) || '');
      hasActiveMatch = true;
      state.paused = false;
      ui = initialUI();
      ui.panel = null;
    } catch {
      ui.settingsTab = 'saves';
      returnToTitle = true;
      menuReturnAction = 'resume';
      open('settings');
      notify('No readable orbital assignment is saved yet. Start Free Flight or Story Campaign.');
    }
    return;
  }
  if (action === 'replay-jump') {
    ui.replayTime = Number(el?.dataset.value) || 0;
    return;
  }
  if (action === 'results') {
    dismissCapture(state);
    dismissReveal(state);
  }
  rememberNewGameForm();
  if (action === 'start-challenge') {
    const id = el?.dataset.value as ChallengeId;
    if (!Object.hasOwn(CHALLENGES, id)) return;
    const settings = state.settings,
      appearance = state.appearance,
      orbitalChapter = state.training?.chapter;
    state = newGame('field-challenge-' + id, 20, CHALLENGES[id].role === 'seeker' ? 'seeker' : 'hider');
    state.settings = settings;
    state.appearance = appearance;
    if (orbitalChapter !== undefined)
      prepareSpaceTraining(state, 'free', CHALLENGES[id].role, orbitalChapter);
    startRound(state);
    applyChallenge(state, id);
    hasActiveMatch = true;
    ui = initialUI();
    ui.panel = null;
    keys.clear();
    save();
    notify(challengeSpec(id, !!state.training).description);
    return;
  }
  if (
    action === 'field-use' ||
    action === 'field-decoy-ground' ||
    action === 'field-decoy' ||
    action === 'field-trail' ||
    action === 'curse-beat'
  ) {
    if (action === 'field-use' && openLearningFeature(el?.dataset.value ?? '')) return;
    const target = townFeatures(state.world.stations[state.actors[0].station].local).find(
      (f) => f.id === el?.dataset.value,
    );
    const error =
      action === 'field-decoy-ground'
        ? plantDecoy(state, 'sound', { x: Number(el?.dataset.x), y: Number(el?.dataset.y) })
        : action === 'field-use'
          ? useFeature(state, el!.dataset.value!)
          : action === 'field-trail'
            ? plantDecoy(state, 'trail')
            : action === 'curse-beat'
              ? curseActivity(state, Number(el?.dataset.index), Number(el?.dataset.value))
              : target
                ? plantDecoy(state, 'sound', target)
                : 'Choose a visible nearby target.';
    if (error) notify(error);
    else {
      ui.panel = null;
      keys.clear();
      stationResult(null);
    }
    return;
  }
  if (action === 'interact') {
    interactNow();
    return;
  }
  if (action === 'fullscreen') {
    if (document.fullscreenElement) void document.exitFullscreen();
    else
      void document.documentElement
        .requestFullscreen()
        .catch(() => notify('Fullscreen is unavailable in this window.'));
    return;
  }
  if (action === 'restore-backup') {
    load(true);
    return;
  }
  if (action === 'support-report') {
    exportReport(state);
    notify('Saved a local support report. Nothing was uploaded.');
    return;
  }
  if (action === 'start-coach' || action === 'coach-seek') {
    const settings = state.settings,
      appearance = state.appearance;
    state = createCoach(action === 'coach-seek' ? state.world.seed : 'first-ticket', action === 'coach-seek');
    state.settings = settings;
    state.appearance = appearance;
    hasActiveMatch = true;
    ui = initialUI();
    ui.panel = null;
    keys.clear();
    save();
    return;
  }
  if (action === 'coach-hint' && state.coach) {
    state.coach.assisted = true;
    if (state.coach.step === 3) {
      const actor = state.actors[0],
        town = state.world.stations[actor.station].local;
      const cover = [...(town.cover ?? [])].sort(
        (a, b) => pathfind(town, actor, a.hide).length - pathfind(town, actor, b.hide).length,
      )[0];
      if (cover) {
        walkTo(state, 0, cover.hide);
        ui.panel = null;
        notify('Follow the practice trail, then press H / X to hide.');
      }
      return;
    }
    if (state.coach.step === 8 && state.actors[0].station === state.coach.target) {
      walkTo(state, 0, state.actors[state.hider]);
      ui.panel = null;
      notify('Follow the practice trail, then press E / A close to the hider.');
      return;
    }
    ui.selectedStation = state.coach.target;
    ui.panel = 'map';
    notify(
      'Practice hint: try ' +
        state.world.stations[state.coach.target].name +
        '. Normal matches keep the hider’s district secret.',
    );
    return;
  }
  if (action === 'notebook' && state.coach?.step === 6) state.coach.step = 7;
  const index = Number(el?.dataset.index),
    value = el?.dataset.value;
  if (action === 'setup-journey') {
    ui.setupOpen = true;
    return;
  }
  if (action === 'ollama-options') {
    ui.ollamaExpanded = !ui.ollamaExpanded;
    return;
  }
  if (action === 'ollama-reconnect') {
    return;
  }
  if (action === 'sprint-toggle') {
    ui.sprintToggle = !ui.sprintToggle;
    return;
  }
  if (action === 'hide') {
    const error = toggleHide(state);
    if (error) notify(error);
    return;
  }
  if (action === 'appearance') {
    if (state.training) {
      ui.settingsTab = 'general';
      open('settings');
      return;
    }
    if (ui.panel === 'appearance') return;
    if (state.hider === 0 && (state.pending || state.rewards.length || state.hand.length > state.handLimit)) {
      notify('Finish your card choice before changing your traveler.');
      return;
    }
    ui.appearanceReturn = ui.panel;
    rememberNewGameForm();
    ui.appearanceDraft = { ...state.appearance };
    ui.previewAnimated = !state.settings.reducedMotion;
    ui.panel = 'appearance';
    padEdit = false;
    keys.clear();
    return;
  }
  if (action === 'random-appearance' && ui.appearanceDraft) {
    ui.appearanceDraft = randomAppearance();
    return;
  }
  if (action === 'preview-motion') {
    ui.previewAnimated = !ui.previewAnimated;
    return;
  }
  if (action === 'save-appearance' && ui.appearanceDraft) {
    state.appearance = normalizeAppearance(ui.appearanceDraft);
    save();
    close();
    return;
  }
  if (action === 'cancel-appearance') {
    close();
    return;
  }
  if (action === 'toggle-notebook') {
    ui.notebookOpen = !ui.notebookOpen;
    if (ui.panel === 'tools') ui.panel = null;
    keys.clear();
    return;
  }
  if (action === 'toggle-tray') {
    if (handExpanded(state, ui)) stowHand();
    else ui.trayOpen = true;
    keys.clear();
    return;
  }
  if (
    [
      'map',
      'deck',
      'questions',
      'notebook',
      'team',
      'settings',
      'tutorial',
      'cards',
      'results',
      'credits',
      'tools',
      'field',
      'challenges',
    ].includes(action)
  ) {
    if (action === 'questions' && state.hider === 0) {
      notify('You are hiding. The seekers will send you questions.');
      return;
    }
    if (action === 'map' && !state.world.stations[ui.selectedStation])
      ui.selectedStation = state.actors[0].station;
    open(action as Panel);
    return;
  }
  if (action === 'close') {
    close();
    return;
  }
  if (action === 'play-again') {
    const settings = state.settings,
      appearance = state.appearance;
    const mode = state.coach ? 'match' : state.mode;
    const fresh = newGame(freshSeed(), state.world.stations.length, mode);
    configureSession(fresh, state.session?.pace ?? 'quick', state.session?.difficulty ?? 'standard');
    fresh.settings = settings;
    fresh.appearance = { ...appearance };
    state = fresh;
    startRound(state);
    hasActiveMatch = true;
    ui = initialUI();
    ui.panel = null;
    keys.clear();
    save();
    return;
  }
  if (action === 'new-menu' || action === 'title-menu') {
    mainMenu();
    return;
  }
  if (action === 'full-journey') {
    if (hasActiveMatch) save();
    launchFromMenu('classic-new');
    return;
  }
  if (action === 'resume') {
    load();
    return;
  }
  if (action === 'resume-investigation') {
    state.paused = false;
    ui.panel = null;
    keys.clear();
    return;
  }
  if (action === 'start') {
    hasActiveMatch = true;
    startRound(state);
    ui.panel = null;
    save();
    return;
  }
  if (action === 'random-seed') {
    const adjectives = ['mossy', 'sleepy', 'golden', 'wandering', 'little', 'bramble', 'saffron', 'sunny'],
      nouns = ['suitcase', 'detour', 'sparrow', 'platform', 'pigeon', 'teacup', 'compass', 'getaway'];
    const input = document.querySelector<HTMLInputElement>('[name=seed]');
    if (input)
      input.value =
        adjectives[crypto.getRandomValues(new Uint32Array(1))[0] % 8] +
        '-' +
        nouns[crypto.getRandomValues(new Uint32Array(1))[0] % 8] +
        '-' +
        (crypto.getRandomValues(new Uint32Array(1))[0] % 100);
    rememberNewGameForm();
    return;
  }
  if (action === 'save') {
    if (!hasActiveMatch) {
      notify('Start or continue a journey before saving.');
      return;
    }
    save(true);
    if (ui.panel === 'tools') ui.panel = null;
    return;
  }
  if (action === 'export') {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([serialize(state)], { type: 'application/json' }));
    a.download = `last-stop-${state.world.seed.replace(/[^a-z0-9-]/gi, '').slice(0, 40)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    notify('Exported a complete match save.');
    return;
  }
  if (action === 'import') {
    document.getElementById('save-file')!.click();
    return;
  }
  if (action === 'pause') {
    state.paused = !state.paused;
    keys.clear();
    return;
  }
  if (action === 'speed') {
    setPlaybackSpeed(state, el?.dataset.value ? Number(el.dataset.value) : undefined);
    if (ui.panel === 'tools') ui.panel = null;
    return;
  }
  if (action === 'shuttle-forward') {
    const leg = state.actors[0].journey[0];
    if (leg && state.time >= leg.depart) {
      state.paused = false;
      setPlaybackSpeed(state, 8);
      document.querySelector('.shuttle-more')?.removeAttribute('open');
    } else notify('Board a shuttle first.');
    return;
  }
  if (action === 'skip-headstart') {
    const err = skipHeadStart(state);
    if (err) notify(err);
    else if (state.training) {
      ui.toast = '';
      ui.panel = null;
      keys.clear();
    }
    return;
  }
  if (action === 'cancel-travel') {
    const err = cancelTravel(state);
    notify(err || 'Journey canceled. Choose your next move.');
    return;
  }
  if (action === 'field-leads') {
    ui.panel = 'questions';
    return;
  }
  if (action === 'inspect-question') {
    ui.investigationQuestion = value;
    return;
  }
  if (action === 'question-family') {
    ui.investigationCategory = value as Category;
    ui.investigationQuestion = QUESTIONS.find((q) => q.category === value)?.id;
    return;
  }
  if (action === 'hiding-plan') {
    if (state.hider === 0 && state.phase === 'search') open('hiding-plan');
    return;
  }
  if (action === 'hiding-route') {
    if (
      state.hider !== 0 ||
      state.phase !== 'search' ||
      state.pending ||
      state.rewards.length ||
      state.hand.length > state.handLimit
    )
      return;
    const route = hidingOptions(state).routes[index];
    if (route && walkTo(state, 0, route)) {
      ui.panel = null;
      notify('Moving breaks concealment. Follow the trail, then hide again.');
    }
    return;
  }
  if (action === 'research') {
    const error = startResearch(state, value!);
    if (error) notify(error);
    else {
      if (el?.dataset.target !== undefined) state.investigation!.onward = Number(el.dataset.target);
      ui.panel = null;
      keys.clear();
    }
    return;
  }
  if (action === 'cancel-research') {
    if (state.investigation?.active?.actor === 0) {
      state.investigation.active = undefined;
      state.actors[0].path = [];
      state.actors[0].goal = 'investigating';
    }
    return;
  }
  if (action === 'stop-for-lead') {
    notify(stopForLead(state) || 'Getting off together at the next stop.');
    return;
  }
  if (action === 'onward') {
    ui.selectedStation = state.investigation?.onward ?? state.actors[0].station;
    ui.mapTab = 'journey';
    open('map');
    return;
  }
  if (action === 'map-tab') {
    ui.mapTab = el!.dataset.value as typeof ui.mapTab;
    return;
  }
  if (['route-strategy', 'route-delay', 'route-first-kind', 'departure-kind'].includes(action)) {
    if (action === 'route-strategy') ui.routeStrategy = value as typeof ui.routeStrategy;
    else if (action === 'route-delay') ui.routeDelay = Number(value);
    else if (action === 'route-first-kind')
      ui.routeFirstKind = (value || undefined) as typeof ui.routeFirstKind;
    else ui.departureKind = value!;
    return;
  }
  if (action === 'choose-meeting' || action === 'choose-note-station') {
    ui.mapPurpose = action === 'choose-meeting' ? 'meeting' : 'note';
    open('map');
    return;
  }
  if (action === 'select-station') {
    ui.mapTab = 'journey';
    ui.selectedStation = index;
    if (state.training && (ui.mapZoom ?? 1) > 1) ui.mapCenter = networkPoint(index, state.world);
    if (ui.mapPurpose) {
      ui.panel = ui.mapPurpose === 'meeting' ? 'team' : 'notebook';
      ui.mapPurpose = undefined;
    }
    return;
  }
  if (action === 'evidence-station') {
    if (state.world.stations[index]) {
      ui.selectedStation = index;
      if (state.training) ui.mapCenter = networkPoint(index, state.world);
      open('map');
    }
    return;
  }
  if (action === 'network-view') {
    const height = networkHeight(state);
    const center = ui.mapCenter ?? { x: NETWORK_WIDTH / 2, y: height / 2 };
    if (value === 'fit') {
      ui.mapZoom = 1;
      ui.mapCenter = undefined;
    } else if (value === 'player') {
      ui.selectedStation = state.actors[0].station;
      ui.mapCenter = networkPoint(ui.selectedStation, state.world);
      ui.mapZoom = 1.7;
    } else if (value === 'in' || value === 'out')
      ui.mapZoom = Math.max(1, Math.min(3, (ui.mapZoom ?? 1) + (value === 'in' ? 0.35 : -0.35)));
    else
      ui.mapCenter = {
        x: Math.max(
          0,
          Math.min(NETWORK_WIDTH, center.x + (value === 'left' ? -70 : value === 'right' ? 70 : 0)),
        ),
        y: Math.max(0, Math.min(height, center.y + (value === 'up' ? -70 : value === 'down' ? 70 : 0))),
      };
    return;
  }
  if (action === 'deck-room' || action === 'assign-room') {
    const room = state.world.stations[state.actors[0].station].local.buildings[index];
    if (!room) return;
    const id = action === 'deck-room' ? 0 : state.actors.find((a) => a.id !== 0 && a.id !== state.hider)?.id;
    if (id === undefined || (action === 'assign-room' && state.hider === 0)) return;
    if (state.actors[id].station !== state.actors[0].station) {
      notify('Your teammate must be on this deck.');
      return;
    }
    if (walkTo(state, id, room.interior)) {
      if (id !== 0) {
        state.teamCommand = 'Search assigned room';
        state.teamPoint = { ...room.interior };
        state.teamTarget = state.actors[0].station;
      }
      state.actors[id].goal = id === 0 ? 'walking' : 'assigned-room';
      ui.panel = null;
      notify(id === 0 ? 'Walking to the selected room.' : `${NAMES[id]}: Room received. On my way.`);
    } else notify('That room is inaccessible. Check its doors.');
    return;
  }
  if (action === 'travel') {
    const err = travel(state, 0, ui.selectedStation, true, {
      strategy: ui.routeStrategy,
      notBefore: state.time + ui.routeDelay,
      firstKind: ui.routeFirstKind,
    });
    if (err) notify(err);
    else {
      ui.panel = null;
      notify('Heading to the platform. Your route follows the timetable.');
    }
    return;
  }
  if (action === 'commit') {
    const err = commit(state);
    if (!err) ui.panel = null;
    notify(
      err ||
        state.world.stations[state.actors[0].station].name +
          ' chosen. Your head start is still running: find cover before the seekers arrive.',
    );
    return;
  }
  if (action === 'category') {
    ui.category = value as Category;
    return;
  }
  if (action === 'ask') {
    const err = ask(state, el!.dataset.id!);
    if (err) notify(err);
    else {
      ui.panel = null;
      if (state.training) trainingClueAfter = state.evidence.length;
    }
    return;
  }
  if (action === 'approve-question') {
    const err = approveQuestion(state);
    if (err) notify(err);
    else {
      ui.panel = null;
      if (state.training) trainingClueAfter = state.evidence.length;
    }
    return;
  }
  if (action === 'prepare-answer') {
    ui.answerPreparedKey = answerChallenge(state)?.key;
    soundscape.cue('ui');
    return;
  }
  if (action === 'answer') {
    if (state.training && ui.answerPreparedKey !== answerChallenge(state)?.key) return;
    const err = submitHumanAnswer(state);
    if (err) notify(err);
    if (!err) {
      ui.panel = null;
      notify('Truthful answer sent. Choose your card reward.');
    }
    return;
  }
  if (action === 'inspect') {
    ui.toast = '';
    ui.selectedCard = index;
    ui.extra = [];
    ui.panel = 'card';
    return;
  }
  if (action === 'extra') {
    ui.extra = ui.extra.includes(index) ? ui.extra.filter((i) => i !== index) : [...ui.extra, index];
    return;
  }
  if (action === 'play-card') {
    if (state.hider !== 0) return;
    const title = CARDS[state.hand[ui.selectedCard]].title,
      err = playCard(state, ui.selectedCard, ui.extra, ui.category);
    if (err) notify(err);
    else {
      ui.panel = null;
      ui.extra = [];
      stowHand();
      notify('Played ' + title + '.');
    }
    return;
  }
  if (action === 'discard' || action === 'overflow-discard') {
    discardCard(state, index);
    ui.panel = state.hand.length > state.handLimit ? 'overflow' : null;
    return;
  }
  if (action === 'reward-pick') {
    ui.rewardCard = index;
    return;
  }
  if (action === 'reward-take') {
    const r = state.rewards[0];
    const card = ui.rewardCard;
    if (!r || card === null) return;
    ui.reward = ui.reward.includes(card)
      ? ui.reward.filter((i) => i !== card)
      : ui.reward.length < r.keep
        ? [...ui.reward, card]
        : [...ui.reward.slice(1), card];
    if (ui.reward.length === r.keep) {
      const titles = ui.reward.map((i) => CARDS[r.cards[i]].title).join(', ');
      if (chooseReward(state, ui.reward)) {
        ui.reward = [];
        ui.rewardCard = null;
        ui.panel = null;
        notify('Added to your hand: ' + titles + '.');
      }
    }
    return;
  }
  if (action === 'effect') {
    if (state.hider === 0) notify(CARDS[index].summary);
    else if (index === 2) ui.panel = 'puzzle';
    else {
      const err = handleCurse(state, 0, index);
      notify(err || 'Follow the marked path, then stay at the target until the task clears.');
    }
    return;
  }
  if (action === 'library-card') {
    ui.libraryCard = index;
    ui.panel = 'cards';
    return;
  }
  if (action === 'library-back') {
    ui.libraryCard = null;
    return;
  }
  if (action === 'command') {
    teammate(state, value!, value === 'Meet at this station' ? ui.selectedStation : state.actors[0].station);
    ui.panel = null;
    return;
  }
  if (action === 'handle-curse') {
    if (state.effects.some((e) => e.card === 2)) ui.panel = 'puzzle';
    else {
      const err = handleCurse(state);
      if (err) notify(err);
      else {
        ui.panel = null;
        notify('Walking to the marked curse task. Stay at the target to complete it.');
      }
    }
    return;
  }
  if (action === 'stamp') {
    stampForm(state, index);
    return;
  }
  if (action === 'solve-forms') {
    const err = solveForms(state);
    if (err) notify(err);
    else {
      notify('Paperwork stamped and cleared.');
      ui.panel = null;
    }
    return;
  }
  if (action === 'tutorial-next') {
    ui.tutorialPage = Math.min(4, ui.tutorialPage + 1);
    return;
  }
  if (action === 'tutorial-prev') {
    ui.tutorialPage = Math.max(0, ui.tutorialPage - 1);
    return;
  }
  if (action === 'next') {
    nextRound(state);
    ui.panel = state.phase === 'finished' ? 'results' : null;
    save();
    return;
  }
  if (action === 'replay') {
    ui.panel = 'replay';
    ui.replayTime = state.results.at(-1)?.events[0]?.time ?? state.phaseAt;
    ui.replayEventIndex = undefined;
    return;
  }
  if (action === 'remap') {
    ui.remap = value!;
    notify('Press the new key for ' + value + '. Escape cancels.');
    return;
  }
}
document.addEventListener('click', (e) => {
  if (adventureActive) return;
  const summary = (e.target as Element).closest('summary');
  const disclosure = summary?.parentElement;
  if (disclosure instanceof HTMLDetailsElement && disclosure.dataset.disclosure)
    ui.disclosures[disclosure.dataset.disclosure] = !disclosure.open;
  const el = (e.target as Element).closest<HTMLElement>('[data-action]');
  if (!el || el.matches(':disabled')) return;
  const action = el.dataset.action!;
  act(action, el);
  paint(state, ui);
  if (state.settings.sound) measureWork('Audio activation', () => soundscape.unlock());
  soundscape.cue('ui');
});
document.addEventListener('submit', (e) => {
  if (adventureActive) return;
  if ((e.target as HTMLElement).id !== 'new-form') return;
  e.preventDefault();
  const f = new FormData(e.target as HTMLFormElement),
    settings = state.settings,
    appearance = state.appearance;
  if (launcher?.setupActive) launcher.close();
  if (f.get('mode') === 'tutorial') state = createCoach(String(f.get('seed') || 'first-ticket'));
  else {
    state = newGame(
      String(f.get('seed') || freshSeed()),
      Number(f.get('size')),
      f.get('mode') as State['mode'],
    );
    configureSession(state, String(f.get('pace')), String(f.get('difficulty')));
    startRound(state);
  }
  state.settings = settings;
  state.appearance = { ...appearance };
  hasActiveMatch = true;
  ui = initialUI();
  ui.panel = null;
  keys.clear();
  save();
  paint(state, ui);
});
document.addEventListener('input', (e) => {
  if (adventureActive) return;
  const el = e.target as HTMLInputElement;
  if (el.closest('#new-form')) rememberNewGameForm();
  if (el.dataset.volume) {
    (state.settings as unknown as Record<string, unknown>)[el.dataset.volume] = Number(el.value);
    const output = el.closest('label')?.querySelector('output');
    if (output) output.textContent = Math.round(Number(el.value) * 100) + '%';
    try {
      localStorage.setItem(PREFERENCES_KEY, JSON.stringify(state.settings));
    } catch {}
    return;
  }
  if (el.id === 'annotation') {
    state.notes[ui.selectedStation] = el.value;
    return;
  }
  if (el.id === 'replay-time') {
    ui.replayTime = Number(el.value);
    ui.replayEventIndex = undefined;
    return;
  }
  if (el.id === 'text-scale') {
    try {
      localStorage.setItem(
        PREFERENCES_KEY,
        JSON.stringify({ ...state.settings, textScale: Number(el.value) }),
      );
    } catch {}
    state.settings.textScale = Number(el.value);
    const output = el.parentElement?.querySelector('output');
    if (output) output.textContent = `${Math.round(state.settings.textScale * 100)}%`;
    launcher?.updatePreferences(state.settings);
    document.documentElement.style.setProperty('--text-scale', el.value);
    return;
  }
});
document.addEventListener('change', async (e) => {
  if (adventureActive) return;
  const el = e.target as HTMLInputElement;
  if (el.hasAttribute('data-crew-accessory')) {
    state.settings.orrbiAccessory = Math.max(0, Math.min(5, Number(el.value)));
    save();
    paint(state, ui);
    return;
  }
  if (el.closest('#new-form')) {
    rememberNewGameForm();
    if (el.name === 'mode') paint(state, ui);
  }
  if (el.dataset.ollama === 'enabled') {
    npcAi.configure(el.checked);
    paint(state, ui);
    return;
  }
  if (el.id === 'replay-event') {
    ui.replayEventIndex = Number(el.value);
    ui.replayTime =
      state.results.at(-1)?.events.filter((event) => event.type !== 'position')[ui.replayEventIndex]?.time ??
      ui.replayTime;
    paint(state, ui);
    return;
  }
  if (el.id === 'evidence-select') {
    ui.evidenceIndex = Number(el.value);
    paint(state, ui);
    return;
  }
  if (el.id === 'diary-select') {
    ui.diaryIndex = Number(el.value);
    paint(state, ui);
    return;
  }
  if (el.id === 'ollama-model') {
    npcAi.configure(ollamaSettings.enabled, el.value);
    paint(state, ui);
    return;
  }
  if (el.dataset.appearance && ui.appearanceDraft) {
    const key = el.dataset.appearance as keyof Appearance;
    if (key in APPEARANCE_OPTIONS) {
      ui.appearanceDraft = normalizeAppearance({ ...ui.appearanceDraft, [key]: Number(el.value) });
      paint(state, ui);
    }
    return;
  }
  if (el.dataset.setting) {
    (state.settings as unknown as Record<string, unknown>)[el.dataset.setting] = el.checked;
    launcher?.updatePreferences(state.settings);
    if (el.dataset.setting === 'autoQuestions') state.questionSuggestion = null;
    paint(state, ui);
    save();
  }
  if (el.id === 'save-file' && el.files?.[0]) {
    try {
      const loaded = deserialize(await el.files[0].text(), state.appearance);
      if (launcher?.setupActive) launcher.close();
      if (academy.active) academy.close();
      state = loaded;
      hasActiveMatch = true;
      state.paused = false;
      state.speed = 1;
      ui.panel = null;
      save();
      notify('Imported the saved region and match.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not import that save.');
    }
    el.value = '';
  }
});
document.addEventListener(
  'toggle',
  (e) => {
    const el = e.target;
    if (el instanceof HTMLDetailsElement && el.dataset.disclosure)
      ui.disclosures[el.dataset.disclosure] = el.open;
  },
  true,
);
document.addEventListener('focusout', () => {
  setTimeout(() => { if (!adventureActive) paint(state, ui); }, 0);
});
document.addEventListener('focusin', (event) => {
  const node = (event.target as Element).closest<SVGElement>('.orbital-network .station-node');
  if (!node || (ui.mapZoom ?? 1) <= 1) return;
  const id = Number(node.dataset.index);
  if (!state.world.stations[id]) return;
  const point = networkPoint(id, state.world),
    center = ui.mapCenter ?? { x: NETWORK_WIDTH / 2, y: networkHeight(state) / 2 };
  const halfW = NETWORK_WIDTH / 2 / (ui.mapZoom ?? 1),
    halfH = networkHeight(state) / 2 / (ui.mapZoom ?? 1);
  if (Math.abs(point.x - center.x) > halfW - 32 || Math.abs(point.y - center.y) > halfH - 55) {
    ui.mapCenter = point;
    const height = networkHeight(state),
      zoom = ui.mapZoom ?? 1;
    const w = NETWORK_WIDTH / zoom,
      h = height / zoom;
    const cx = Math.max(w / 2, Math.min(NETWORK_WIDTH - w / 2, point.x));
    const cy = Math.max(h / 2, Math.min(height - h / 2, point.y));
    node.closest('svg')?.setAttribute('viewBox', `${cx - w / 2} ${cy - h / 2} ${w} ${h}`);
  }
});
function stationResult(error: string | null) {
  if (error) {
    notify(error);
    return;
  }
  const event = state.events.at(-1);
  if (
    !state.training ||
    !event?.feature ||
    ![
      'salvage',
      'craft',
      'environment',
      'repair',
      'equipment',
      'refreshment',
      'inspection',
      'hide-enter',
    ].includes(event.type)
  )
    notify(state.message || 'Done.');
}
function openLearningFeature(id: string) {
  if (
    !state.training ||
    !['space-training-suite', 'space-training-library', 'space-training-iccm'].includes(id)
  )
    return false;
  if (state.paused) {
    notify('Resume before using the workstation.');
    return true;
  }
  if (!stationTargets(state).some((t) => t.kind === 'feature' && t.feature.id === id)) {
    notify('Walk to the computer to use it.');
    return true;
  }
  academy.openTerminal(
    state.settings,
    state.training.mode,
    state.hider === 0 ? 'hider' : 'seeker',
    id === 'space-training-suite' ? 0 : state.training.chapter,
    id === 'space-training-suite'
      ? 'lesson'
      : id === 'space-training-library'
        ? 'practice-brief'
        : 'iccm-lab',
  );
  return true;
}
function interactNow() {
  if (captureMoment(state) || revealMoment(state)) {
    dismissCapture(state);
    dismissReveal(state);
    open('results');
    return;
  }
  if (state.paused) {
    notify('Resume the game before interacting.');
    return;
  }
  if (state.phase === 'preparation') {
    act('start');
    paint(state, ui);
    return;
  }
  const a = state.actors[0];
  const errand = state.effects.some(
    (e) =>
      [0, 1, 9].includes(e.card) &&
      e.target?.station === a.station &&
      Math.hypot(e.target.x - a.x, e.target.y - a.y) < 0.85,
  );
  if (state.training && !canTag(state) && !errand) {
    const target = focusedStationTarget(state);
    if (target?.kind === 'feature') {
      if (openLearningFeature(target.feature.id)) return;
      stationResult(useFeature(state, target.feature.id));
      return;
    }
    if (target?.kind === 'resident') {
      const before = state.events.length;
      const reply = talkToResident(state, target.index);
      if (state.events.length === before) notify(reply);
      if (
        state.training.fieldPractice?.lesson &&
        !state.training.fieldPractice.verified &&
        stationRole(state.world.stations[a.station], target.index).id === 'pilot'
      )
        academy.openTerminal(
          state.settings,
          state.training.mode,
          state.hider === 0 ? 'hider' : 'seeker',
          state.training.chapter,
          'orientation',
        );
      return;
    }
    if (target?.kind === 'terminal') {
      academy.openTerminal(
        state.settings,
        state.training.mode,
        state.hider === 0 ? 'hider' : 'seeker',
        state.actors[0].station % 10,
        state.training.fieldPractice?.lesson && !state.training.fieldPractice.verified
          ? 'orientation'
          : 'briefing',
      );
      return;
    }
  }
  const result = interact(state);
  if (result === 'station') open('map');
  else if (result === 'field') {
    const a = state.actors[0];
    const errand = state.effects.some(
      (e) => e.target?.station === a.station && Math.hypot(e.target.x - a.x, e.target.y - a.y) < 1,
    );
    const feature = nearbyFeatures(state).find((f) => f.kind !== 'crowd');
    if (feature && !errand) {
      const error = useFeature(state, feature.id);
      notify(error || state.message || 'Done.');
    } else open('field');
  } else if (result && state.events.at(-1)?.type !== 'speech') notify(result);
}
window.addEventListener('keydown', (e) => {
  if (adventureActive) return;
  document.body.dataset.inputMode = 'keyboard';
  if (academy.active || (launcher?.active && !launcher.setupActive)) return;
  if (state.training && ['F1', 'F2'].includes(e.code)) {
    e.preventDefault();
    act(e.code === 'F1' ? 'academy' : 'training-ask');
    return;
  }
  if (state.settings.sound) measureWork('Audio activation', () => soundscape.unlock());
  if (
    (captureMoment(state) || revealMoment(state)) &&
    !e.repeat &&
    ['Enter', 'Space', 'Escape', state.settings.bindings.interact].includes(e.code)
  ) {
    e.preventDefault();
    dismissCapture(state);
    dismissReveal(state);
    open('results');
    return;
  }
  if (e.code === 'Escape' && e.repeat) return;
  if (ui.remap) {
    e.preventDefault();
    if (e.code !== 'Escape') {
      const other = Object.entries(state.settings.bindings).find(([k, v]) => v === e.code && k !== ui.remap);
      if (other) {
        notify('That key already controls ' + other[0] + '. Choose another.');
        return;
      }
      state.settings.bindings[ui.remap] = e.code;
      save();
    }
    ui.remap = null;
    paint(state, ui);
    return;
  }
  if (e.code === 'Escape' && ui.panel === 'appearance') {
    e.preventDefault();
    close();
    return;
  }
  const editingField = (e.target as HTMLElement).matches('input,textarea,select');
  if (editingField && e.code !== 'Escape' && e.code !== 'Tab') return;
  if (e.code === 'Escape' && (e.target as HTMLElement).matches('select')) return;
  if (
    (ui.panel || (state.training && (e.target as HTMLElement).closest('#journey-caption'))) &&
    e.code === 'Space' &&
    (e.target as HTMLElement).matches('button,summary')
  ) {
    e.preventDefault();
    if (!e.repeat) (e.target as HTMLElement).click();
    return;
  }
  if (e.code === 'Tab' && ui.panel) {
    const nodes = Array.from(
      document.querySelectorAll<HTMLElement>(
        '#overlay button:not(:disabled),#overlay summary,#overlay input:not(:disabled):not([type=hidden]),#overlay select:not(:disabled),#overlay textarea,#overlay [role=button],#overlay .question-option[tabindex]',
      ),
    ).filter((n) => n.getBoundingClientRect().width > 0);
    if (e.shiftKey && document.activeElement === nodes[0]) {
      e.preventDefault();
      nodes.at(-1)?.focus();
    } else if (!e.shiftKey && document.activeElement === nodes.at(-1)) {
      e.preventDefault();
      nodes[0]?.focus();
    }
  }
  if (e.code === 'Escape') {
    if (!ui.panel) {
      if (ui.trayOpen || ui.handPreview) {
        stowHand();
        paint(state, ui);
        return;
      }
      open('tools');
      return;
    }
    close();
    return;
  }
  if (['Enter', 'Space'].includes(e.code) && (e.target as Element).getAttribute('role') === 'button') {
    e.preventDefault();
    if (!e.repeat) (e.target as Element).dispatchEvent(new MouseEvent('click', { bubbles: true }));
    return;
  }
  const b = state.settings.bindings;
  if (
    state.training &&
    ui.panel === 'pouch' &&
    !e.repeat &&
    e.code === 'KeyI' &&
    !Object.values(b).includes(e.code)
  ) {
    e.preventDefault();
    close();
    return;
  }
  if (state.training && !e.repeat && e.code === 'KeyL' && !Object.values(b).includes(e.code)) {
    e.preventDefault();
    open('deck');
    return;
  }
  if (state.training && !ui.panel && !e.repeat && !Object.values(state.settings.bindings).includes(e.code)) {
    if (e.code === 'KeyF') {
      e.preventDefault();
      cycleStationTarget(state, e.shiftKey ? -1 : 1);
      paint(state, ui);
      return;
    }
    if (e.code === 'KeyI') {
      e.preventDefault();
      open('pouch');
      return;
    }
  }
  if (
    state.training &&
    !ui.panel &&
    !e.repeat &&
    ['Digit1', 'Digit2', 'Digit3'].includes(e.code) &&
    !Object.values(b).includes(e.code)
  ) {
    e.preventDefault();
    act(
      e.code === 'Digit3'
        ? 'orbital-workshop'
        : e.code === 'Digit2'
          ? state.hider === 0
            ? 'orbital-distractions'
            : 'team'
          : state.hider === 0
            ? 'field-trail'
            : 'questions',
    );
    paint(state, ui);
    return;
  }
  if (!ui.panel && document.activeElement?.closest('#hand')) {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.code)) {
      e.preventDefault();
      focusHand(e.code === 'ArrowLeft' || e.code === 'ArrowUp' ? -1 : 1);
      return;
    }
    if (e.code === 'Space') {
      e.preventDefault();
      if (!e.repeat) (document.activeElement as HTMLElement).click();
      return;
    }
  }
  if (
    !ui.panel &&
    state.hider === 0 &&
    state.hand.length &&
    e.code === 'KeyR' &&
    !Object.values(b).includes('KeyR')
  ) {
    e.preventDefault();
    if (!e.repeat) {
      if (ui.trayOpen) stowHand();
      else {
        ui.trayOpen = true;
        ui.handNavigation = true;
        paint(state, ui);
        focusHand();
      }
      paint(state, ui);
    }
    return;
  }
  if (
    [b.up, b.down, b.left, b.right, 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', b.pause].includes(
      e.code,
    )
  )
    e.preventDefault();
  if (!e.repeat) {
    if (!ui.panel && ['BracketLeft', 'BracketRight'].includes(e.code)) {
      const index = PLAYBACK_SPEEDS.indexOf(state.speed as (typeof PLAYBACK_SPEEDS)[number]);
      setPlaybackSpeed(
        state,
        PLAYBACK_SPEEDS[
          Math.max(0, Math.min(PLAYBACK_SPEEDS.length - 1, index + (e.code === 'BracketRight' ? 1 : -1)))
        ],
      );
      e.preventDefault();
      paint(state, ui);
      return;
    }
    if (e.code === b.hide && !ui.panel) {
      e.preventDefault();
      act('hide');
      paint(state, ui);
      return;
    }
    if (e.code === 'KeyV') {
      act('appearance');
      paint(state, ui);
      return;
    }
    if (e.code === b.map) {
      act('map');
      paint(state, ui);
      return;
    }
    if (e.code === b.pause) {
      act('pause');
      paint(state, ui);
      return;
    }
    if (e.code === 'KeyQ') {
      act('questions');
      paint(state, ui);
      return;
    }
    if (e.code === 'KeyN') {
      act('notebook');
      paint(state, ui);
      return;
    }
    if (e.code === 'KeyT') {
      act('team');
      paint(state, ui);
      return;
    }
    if (e.code === 'KeyC') {
      act('cards');
      paint(state, ui);
      return;
    }
    if (e.code === b.interact && !ui.panel) {
      interactNow();
      paint(state, ui);
      return;
    }
  }
  if (ui.panel === 'puzzle' && ['Digit1', 'Digit2', 'Digit3', 'Digit4'].includes(e.code)) {
    stampForm(state, Number(e.code.slice(-1)) - 1);
    paint(state, ui);
  }
  if (!ui.panel) keys.add(e.code);
});
window.addEventListener('keyup', (e) => keys.delete(e.code));
window.addEventListener(
  'pointerdown',
  () => {
    document.body.dataset.inputMode = 'keyboard';
  },
  { passive: true },
);
window.addEventListener('blur', () => {
  if (adventureActive) return;
  keys.clear();
  state.paused = true;
  save();
});
document.addEventListener('visibilitychange', () => {
  if (adventureActive) return;
  if (document.hidden) {
    keys.clear();
    state.paused = true;
    save();
  }
});
window.addEventListener('beforeunload', () => save());
function padInput(now: number) {
  const pad = navigator.getGamepads?.().find(Boolean);
  if (!pad) return { dx: 0, dy: 0, sprint: false };
  const cabin = !!state.training && inTransit(state.actors[0], state.time) && !ui.panel;
  const press = (i: number) => pad.buttons[i]?.pressed;
  const any = press(0) || press(1) || press(2) || press(3) || press(4) || press(5) || press(8) || press(9);
  if (
    any ||
    [7, 12, 13, 14, 15].some(press) ||
    Math.abs(pad.axes[0] ?? 0) > 0.25 ||
    Math.abs(pad.axes[1] ?? 0) > 0.25
  )
    document.body.dataset.inputMode = 'gamepad';
  if (!gamepadLatch) {
    if (press(5) && !ui.panel && state.training && !cabin) {
      cycleStationTarget(state);
      paint(state, ui);
    } else if (press(4) && !ui.panel && state.hider === 0 && state.hand.length) {
      if (ui.handNavigation) stowHand();
      else {
        ui.trayOpen = ui.handNavigation = true;
        keys.clear();
        paint(state, ui);
        focusHand();
      }
      paint(state, ui);
    } else if (press(2) && !ui.panel) {
      act('hide');
      paint(state, ui);
    } else if (press(8)) {
      act('appearance');
      paint(state, ui);
    } else if (press(9) && launcher?.setupActive) {
      close();
    } else if (press(9)) {
      act('tools');
      paint(state, ui);
    } else if (press(1)) {
      if (!ui.panel && (ui.trayOpen || ui.handPreview)) {
        stowHand();
        paint(state, ui);
      } else if (ui.panel === 'appearance') close();
      else if (padEdit) padEdit = false;
      else close();
    } else if (press(3)) {
      act('map');
      paint(state, ui);
    } else if (press(0)) {
      if (ui.panel || cabin) {
        const active = document.activeElement as HTMLElement;
        if (active?.matches('select,input[type=range]')) padEdit = !padEdit;
        else if (
          active?.closest(cabin ? '#journey-caption' : '#overlay') &&
          active.matches('button,summary,[role=button],input[type=radio],input[type=checkbox]')
        )
          active.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        else
          document
            .querySelector<HTMLElement>(
              cabin ? '#journey-caption button:not(:disabled)' : '#overlay button:not(:disabled)',
            )
            ?.focus();
      } else if (ui.handNavigation) {
        if (document.activeElement?.closest('#hand')) (document.activeElement as HTMLElement).click();
        else focusHand();
      } else interactNow();
    }
  }
  gamepadLatch = !!any;
  const dx = (Math.abs(pad.axes[0]) > 0.25 ? pad.axes[0] : 0) + (press(15) ? 1 : 0) - (press(14) ? 1 : 0),
    dy = (Math.abs(pad.axes[1]) > 0.25 ? pad.axes[1] : 0) + (press(13) ? 1 : 0) - (press(12) ? 1 : 0);
  if (!ui.panel && ui.handNavigation) {
    if ((dx || dy) && now > padRepeat) {
      focusHand(dx < 0 || dy < 0 ? -1 : 1);
      padRepeat = now + 220;
    }
    return { dx: 0, dy: 0, sprint: false };
  }
  if ((ui.panel || cabin) && (dx || dy) && now > padRepeat) {
    const active = document.activeElement as HTMLInputElement | HTMLSelectElement;
    if (padEdit && active?.matches('select,input[type=range]')) {
      const direction = dy < 0 || dx < 0 ? -1 : 1;
      if (active instanceof HTMLSelectElement) {
        active.selectedIndex = Math.max(
          0,
          Math.min(active.options.length - 1, active.selectedIndex + direction),
        );
        active.dispatchEvent(new Event('change', { bubbles: true }));
      } else {
        active.value = String(
          Math.max(
            Number(active.min),
            Math.min(Number(active.max), Number(active.value) + Number(active.step || 1) * direction),
          ),
        );
        active.dispatchEvent(new Event('input', { bubbles: true }));
        if (active.classList.contains('entry-scrubber'))
          active.dispatchEvent(new Event('change', { bubbles: true }));
      }
      padRepeat = now + 220;
      return { dx: 0, dy: 0, sprint: false };
    }
    const nodes = Array.from(
      document.querySelectorAll<HTMLElement>(
        cabin
          ? '#journey-caption button:not(:disabled)'
          : '#overlay button:not(:disabled),#overlay summary,#overlay input:not([type=hidden]):not(:disabled),#overlay select:not(:disabled),#overlay textarea,#overlay [role=button],#overlay .question-option[tabindex]',
      ),
    ).filter((n) => n.getBoundingClientRect().width > 0);
    const current = nodes.indexOf(document.activeElement as HTMLElement),
      next = (current + (dy < 0 || dx < 0 ? -1 : 1) + nodes.length) % nodes.length;
    nodes[next]?.focus();
    nodes[next]?.scrollIntoView({ block: 'nearest' });
    padRepeat = now + 220;
  }
  return ui.panel || cabin ? { dx: 0, dy: 0, sprint: false } : { dx, dy, sprint: !!press(7) };
}
function frame(now: number) {
  if (launcher?.sharedActive && !ui.panel) {
    // A save import or help action has started play from a shared dialog.
    const paused = state.paused;
    launcher.close();
    state.paused = paused;
    returnToTitle = false;
  }
  if (launcher?.active || launcher?.sharedActive || adventureActive) {
    lastFrame = now;
    if (launcher?.setupActive || launcher?.sharedActive) padInput(now);
    requestAnimationFrame(frame);
    return;
  }
  ensureGame();
  upgradeOrbitalDecks(state);
  upgradeOrbitalMechanics(state);
  recordFrame(now);
  const dt = Math.min(0.05, (now - (lastFrame || now)) / 1000);
  lastFrame = now;
  if (game?.isBooted && !!state.training !== spaceRunning) {
    spaceRunning = !!state.training;
    document.body.classList.add('game-starting');
    document.body.classList.remove(spaceRunning ? 'space-ready' : 'town-ready');
    if (spaceRunning) {
      document.getElementById('space-dock')!.prepend(document.getElementById('objective')!);
      document.getElementById('space-dock')!.prepend(document.getElementById('player-condition')!);
      game.scene.run('space-deck');
      game.scene.getScene('town')?.sys.setVisible(false);
      game.scene.pause('town');
    } else {
      document.querySelector('.main-stage')!.append(document.getElementById('objective')!);
      document.getElementById('world-wrap')!.append(document.getElementById('player-condition')!);
      game.scene.stop('space-deck');
      game.scene.getScene('town')?.sys.setVisible(true);
      game.scene.run('town');
    }
  }
  document.body.classList.toggle('space-mode', !!state.training);
  if (state.training) {
    const place = `${state.world.seed}:${state.actors[0].station}`;
    if (visibleDeckPlace !== place) {
      visibleDeckPlace = place;
      document.body.classList.remove('space-ready');
    }
  } else visibleDeckPlace = '';
  if (!state.training) document.body.classList.remove('space-ready');
  if (state.training) {
    const role = state.hider === 0 ? 'hider' : 'seeker';
    if (
      state.training.mode === 'story' &&
      (state.phase === 'headstart' || state.phase === 'search') &&
      !state.training.fieldPractice &&
      !academy.fieldPracticeComplete(role)
    ) {
      academy.recordFieldPractice(role, true);
      notify('Your existing assignment continues. Earlier station onboarding has been carried forward.');
    }
    if (state.training.mode === 'story' && !academy.fieldPracticeComplete(role))
      beginStationAssignment(state);
    const chapter = state.training.mode === 'story' ? academy.objective(role) : state.actors[0].station % 10;
    state.training.chapter = chapter;
    const label = `${state.training.mode === 'story' ? 'Assignment ' + (chapter + 1) : 'Practice'}: ${CHAPTERS[chapter].title} · F1`;
    const goal = document.getElementById('space-learning-objective');
    if (goal) {
      const short = state.training.mode === 'story' ? 'Training · ' + (chapter + 1) : 'Training';
      if (goal.textContent !== short) goal.textContent = short;
      if (goal.getAttribute('aria-label') !== label) {
        goal.setAttribute('aria-label', label);
        goal.setAttribute('title', label);
      }
    }
  }
  if (academy.active) {
    renderTownMinimap(state, false);
    academy.tick(dt);
    requestAnimationFrame(frame);
    return;
  }
  const worldReady = document.body.classList.contains(state.training ? 'space-ready' : 'town-ready');
  npcAi.tick(now, worldReady && !state.coach && !ui.panel && !state.paused && !document.hidden);
  const pad = padInput(now),
    b = state.settings.bindings;
  const panelPaused = panelClockPaused(state, ui.panel);
  const dx =
      (keys.has(b.right) || keys.has('ArrowRight') ? 1 : 0) -
      (keys.has(b.left) || keys.has('ArrowLeft') ? 1 : 0) +
      pad.dx,
    dy =
      (keys.has(b.down) || keys.has('ArrowDown') ? 1 : 0) -
      (keys.has(b.up) || keys.has('ArrowUp') ? 1 : 0) +
      pad.dy;
  if (!ui.panel && (dx || dy) && (ui.trayOpen || ui.handPreview)) stowHand();
  if (worldReady && !panelPaused && !state.paused) {
    // Input is integrated inside the authoritative steps, including an interrupted fast-forward.
    measureWork('Simulation', () =>
      tick(state, dt * state.speed, {
        x: dx,
        y: dy,
        sprint:
          ui.sprintToggle ||
          pad.sprint ||
          keys.has(b.sprint) ||
          (b.sprint === 'ShiftLeft' && keys.has('ShiftRight')),
      }),
    );
  }
  if (state.training && trainingClueAfter !== null && state.evidence.length > trainingClueAfter) {
    trainingClueAfter = null;
    ui.notebookTab = 'clues';
    ui.evidenceIndex = -1;
    ui.panel = 'notebook';
    keys.clear();
  }
  if (ui.toast && now > toastUntil) ui.toast = '';

  if (now - lastPaint > 160) {
    measureWork(ui.panel === 'map' ? 'Regional map paint' : 'HUD paint', () => paint(state, ui));
    lastPaint = now;
  }
  if (now - lastSave > 7000 && state.phase !== 'preparation' && storageAvailable) {
    save();
    lastSave = now;
  }
  advanceCoach(state);
  soundscape.update(state, !ui.panel);
  renderTownMinimap(state, !ui.panel);
  if (state.training) renderSpaceJourney(state);
  else renderJourney(state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
