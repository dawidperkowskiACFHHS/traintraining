import Phaser from 'phaser';
import type { MainMenu } from './main-menu';
import type { Point, Town } from './types';
import { walkable } from './local';
import { SOURCES } from './academy-content';
import {
  ADVENTURE_KEY,
  ENCOUNTERS,
  PILOT,
  REVIEW,
  TITLES,
  encounter,
  lesson,
  scenario,
  type EncounterId,
  type LessonId,
  type RoomId,
} from './academy-adventure-content';
import {
  advanceTravel,
  attemptLabel,
  beginTravel,
  currentEvidence,
  decide,
  displayLesson,
  recordWorkedGuidance,
  freshAdventure,
  logAction,
  nextEncounter,
  nudgeEligible,
  observe,
  openRecord,
  prerequisites,
  readAdventure,
  requestHint,
  roomOpen,
  startAttempt,
  workFor,
  type AdventureState,
  type Field,
  type Outcome,
} from './academy-adventure-state';
import {
  adventureDeck,
  adventureRoom,
  moveAlong,
  objects,
  parkingPoint,
  route,
  syncDoors,
  settleFlightControlPosition,
  type AdventureObject,
} from './academy-adventure-world';
import { AdventureScene } from './academy-adventure-scene';
import { drawPip } from './pip-art';
import { journeyFrame } from './academy-adventure-travel';
import { drawAdventureMap } from './academy-adventure-map';
import { ACADEMY_PLANETS } from './academy-planets';
import { HORIZON_GUIDES, HORIZON_RECEIVED, HORIZON_REFERRAL_NOTE } from './academy-reference-content';
import {
  FIELD_COURSES,
  type FieldExercise,
  fieldCourse,
  fieldExercise,
  fieldChoiceOrder,
  fieldOrder,
  freshFieldTraining,
  startFieldCourse,
  submitFieldExercise,
} from './academy-field-training';
import './academy-adventure.css';

const esc = (value: unknown) =>
  String(value).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
  );
const btn = (action: string, label: string, value = '', extra = '') =>
  `<button type="button" data-av="${action}" ${value ? `data-value="${esc(value)}"` : ''} ${extra}>${label}</button>`;
const roomName = (id: RoomId) =>
  ({ hub: 'Academy hub', records: 'Records bay', practice: 'Practice bay', dispatch: 'Dispatch bay' })[id];
const saveDownload = (raw: string, name: string) => {
  const url = URL.createObjectURL(new Blob([raw], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
const fieldLabels: Record<Field, string> = {
  subjectId: 'Subject',
  sponsorId: 'Sponsor',
  existingReferral: 'Existing referral',
  status: 'Status',
  notifications: 'Notifications',
};
export class AcademyAdventure {
  state: AdventureState = freshAdventure();
  private root = document.createElement('main');
  private world!: HTMLElement;
  private hud!: HTMLElement;
  private panel!: HTMLElement;
  private game?: Phaser.Game;
  private scene?: AdventureScene;
  private deck: Town = adventureDeck('hub');
  private path: Point[] = [];
  private petPath: Point[] = [];
  private keys = new Set<string>();
  private active = false;
  private raf = 0;
  private last = 0;
  private lastInput = performance.now();
  private lastSave = 0;
  private petTick = 0;
  private feedback = '';
  private toastUntil = 0;
  private decisionFeedback = false;
  private recovery?: Outcome['recovery'];
  private speaker = '';
  private speakerRole = 0;
  private offer = false;
  private selectedTarget = 0;
  private lastTarget = '';
  private lastHud = '';
  private lastLocation = 'hub';
  private focusReturn?: HTMLElement;
  private helpReturn: string | null = null;
  private storageNotice = '';
  private blockedSave = false;
  private originalSave = '';
  private importedHistory = '';
  private padHeld = false;
  private padAt = 0;
  private audio?: AudioContext;
  private toneSerial = 0;
  private pendingObject?: string;
  private abort = new AbortController();
  constructor(
    private menu: MainMenu,
    private onExit: () => void,
  ) {
    this.root.id = 'academy-adventure';
    this.root.className = 'av';
    this.root.hidden = true;
    document.body.append(this.root);
    window.addEventListener('keydown', this.keydown, { signal: this.abort.signal });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code), { signal: this.abort.signal });
    window.addEventListener(
      'blur',
      () => {
        this.keys.clear();
        this.lastInput = -Infinity;
        this.save();
      },
      { signal: this.abort.signal },
    );
    window.addEventListener('beforeunload', () => this.save(), { signal: this.abort.signal });
    window.addEventListener(
      'game-update-ready',
      () => {
        if (this.active && this.state.view.panel === 'settings') this.render();
      },
      { signal: this.abort.signal },
    );
    document.addEventListener(
      'visibilitychange',
      () => {
        this.keys.clear();
        if (document.hidden) {
          this.lastInput = -Infinity;
          this.save();
        }
      },
      { signal: this.abort.signal },
    );
    this.root.addEventListener('click', (e) => {
      const target = (e.target as Element).closest<HTMLElement>('[data-av]');
      if (!target || target.matches(':disabled')) return;
      if (e.detail > 1) {
        e.preventDefault();
        return;
      }
      this.input();
      this.action(target.dataset.av!, target.dataset.value ?? '', target);
    });
    this.root.addEventListener('change', (e) => {
      this.input();
      const input = e.target as HTMLInputElement;
      if (input.name === 'evidence') {
        this.state.responses[this.state.view.task] = [
          ...this.panel.querySelectorAll<HTMLInputElement>('[name=evidence]:checked'),
        ].map((e) => e.value);
        this.feedback = '';
        this.decisionFeedback = false;
        this.recovery = undefined;
        this.panel.querySelector('.av-feedback')?.remove();
        const count = this.panel.querySelector('[data-evidence-count]');
        if (count) count.textContent = String(this.panel.querySelectorAll('[name=evidence]:checked').length);
        this.save();
      }
      if (input.name === 'av-import' && input.files?.[0]) void this.importFile(input.files[0]);
      if (input.dataset.setting) {
        const key = input.dataset.setting as keyof AdventureState['settings'];
        if (key === 'textScale') this.state.settings.textScale = Number(input.value);
        else if (key === 'suggestions')
          this.state.settings.suggestions = input.value as 'automatic' | 'ask-only';
        else Object.assign(this.state.settings, { [key]: input.checked });
        this.savePreferences();
        this.save();
        this.render();
      }
    });
    this.root.addEventListener('focusin', () => this.observeVisible());
    window.addEventListener(
      'resize',
      () => {
        if (this.active) requestAnimationFrame(() => this.observeVisible());
      },
      { signal: this.abort.signal },
    );
  }
  start(resume: boolean) {
    const preferences = this.preferences();
    this.blockedSave = false;
    this.originalSave = '';
    this.feedback = '';
    if (resume) {
      try {
        const raw = localStorage.getItem(ADVENTURE_KEY);
        if (!raw) throw new Error('No adventure save was found.');
        this.originalSave = raw;
        this.state = readAdventure(raw);
        this.validatePosition(this.state);
      } catch (error) {
        this.state = freshAdventure(preferences);
        this.blockedSave = true;
        this.feedback = error instanceof Error ? error.message : 'The saved adventure could not be read.';
        this.state.view.panel = 'history';
      }
    } else this.state = freshAdventure(preferences);
    this.active = true;
    this.root.hidden = false;
    this.menu.close();
    document.body.classList.add('academy-adventure-active');
    this.deck = adventureDeck(this.state.location);
    syncDoors(this.deck, this.state, 1);
    this.path = [];
    this.petPath = [];
    this.lastLocation = this.state.location;
    this.root.innerHTML = `<div id="adventure-world" aria-hidden="true"></div><div class="av-hud"></div><div class="av-panel-host"></div><div class="av-announcement" role="status" aria-live="polite"></div>`;
    this.world = this.root.querySelector('#adventure-world')!;
    this.hud = this.root.querySelector('.av-hud')!;
    this.panel = this.root.querySelector('.av-panel-host')!;
    if (!resume) {
      this.feedback =
        'Welcome aboard. A prepared referral is waiting at ICCM. Visit the mission console to set your destination. Pip is here whenever you need help.';
      this.toastUntil = performance.now() + 7000;
    }
    this.scene = new AdventureScene(
      () => this.state,
      () => this.deck,
      (p) => this.worldClick(p),
      () => this.nearby()[this.selectedTarget],
      () => this.path,
    );
    this.game = new Phaser.Game({
      type: Phaser.AUTO,
      parent: this.world,
      width: window.innerWidth,
      height: window.innerHeight,
      pixelArt: true,
      backgroundColor: '#060d17',
      scene: [this.scene],
      scale: { mode: Phaser.Scale.RESIZE, width: '100%', height: '100%' },
      audio: { noAudio: true },
      banner: false,
    });
    this.last = 0;
    this.lastHud = '';
    this.lastInput = performance.now();
    this.render();
    this.raf = requestAnimationFrame(this.frame);
    this.save();
  }
  stop() {
    this.save();
    this.active = false;
    cancelAnimationFrame(this.raf);
    this.keys.clear();
    this.path = [];
    this.petPath = [];
    this.game?.destroy(true);
    this.game = undefined;
    this.scene = undefined;
    this.root.hidden = true;
    document.body.classList.remove('academy-adventure-active');
    void this.audio?.suspend();
  }
  requestRestart() {
    this.openPanel('restart');
  }
  save() {
    if (!this.active || this.blockedSave) return;
    try {
      localStorage.setItem(ADVENTURE_KEY, JSON.stringify(this.state));
      this.storageNotice = '';
    } catch {
      this.storageNotice = 'Storage unavailable. Your session is safe here; export a save to keep it.';
    }
  }
  private preferences() {
    try {
      const p = JSON.parse(localStorage.getItem('last-stop-preferences-v1') ?? '{}');
      return {
        textScale: Math.min(1.4, Math.max(1, p.textScale || 1)),
        reducedMotion: p.reducedMotion === true,
        sound: p.sound !== false,
      };
    } catch {
      return { textScale: 1, reducedMotion: false, sound: true };
    }
  }
  private savePreferences() {
    try {
      const p = JSON.parse(localStorage.getItem('last-stop-preferences-v1') ?? '{}');
      const { textScale, reducedMotion, sound } = this.state.settings;
      localStorage.setItem(
        'last-stop-preferences-v1',
        JSON.stringify({ ...p, textScale, reducedMotion, sound }),
      );
    } catch {
      this.storageNotice = 'Storage unavailable. Export a save to retain preferences and progress.';
    }
  }
  private input() {
    this.lastInput = performance.now();
  }
  private announce(text: string) {
    this.root.querySelector('.av-announcement')!.textContent = text;
  }
  private result(outcome: Outcome) {
    syncDoors(this.deck, this.state, 0);
    this.feedback = outcome.text;
    this.recovery = outcome.recovery;
    this.toastUntil = performance.now() + 6000;
    this.decisionFeedback =
      this.state.events.at(-1)?.detail === outcome.text &&
      ['decision-feedback', 'viewing-guidance'].includes(this.state.events.at(-1)?.action ?? '');
    if (this.state.nudge.seconds === 0 && !this.state.nudge.lastError) this.offer = false;
    if (outcome.effect) {
      this.scene?.feedback(outcome.effect);
      this.cue(outcome.effect);
    }
    if (
      this.state.view.panel === 'task' &&
      outcome.changed &&
      ['H01', 'R01', 'R03', 'P01', 'P02'].includes(this.state.view.task) &&
      this.state.completed.includes(this.state.view.task) &&
      !this.decisionFeedback
    ) {
      this.state.view.panel = null;
      this.keys.clear();
    }
    this.announce(outcome.text);
    this.save();
    this.render(this.decisionFeedback);
  }
  private cue(kind: string) {
    if (!this.state.settings.sound) return;
    try {
      this.audio ??= new AudioContext();
      void this.audio.resume();
      const serial = ++this.toneSerial;
      const tones =
        kind === 'complete'
          ? [392, 494, 587]
          : kind === 'send'
            ? [330, 440]
            : kind === 'error'
              ? [220]
              : [660];
      tones.forEach((f, i) => {
        if (serial !== this.toneSerial) return;
        const osc = this.audio!.createOscillator(),
          gain = this.audio!.createGain(),
          at = this.audio!.currentTime + i * 0.09;
        osc.type = 'sine';
        osc.frequency.value = f;
        let volume = 0.7 * 0.55;
        try {
          const p = JSON.parse(localStorage.getItem('last-stop-preferences-v1') ?? '{}');
          volume = (p.masterVolume ?? 0.7) * (p.uiVolume ?? 0.55);
        } catch {
          /* Session defaults. */
        }
        if (volume <= 0) return;
        gain.gain.setValueAtTime(Math.max(0.0001, 0.07 * volume), at);
        gain.gain.exponentialRampToValueAtTime(0.001, at + 0.13);
        osc.connect(gain).connect(this.audio!.destination);
        osc.start(at);
        osc.stop(at + 0.14);
      });
    } catch {
      /* Text and world feedback carry every result. */
    }
  }
  private nearby() {
    return [
      ...objects(this.state),
      {
        id: 'pip',
        label: 'Talk to Pip',
        kind: 'pet' as const,
        room: adventureRoom(this.state),
        ...this.state.pet,
      },
    ].filter(
      (o) =>
        Math.hypot(o.x - this.state.player.x, o.y - this.state.player.y) < 1.5 &&
        roomOpen(this.state, o.room),
    );
  }
  private targetForGoal() {
    const id = nextEncounter(this.state);
    if (this.state.location === 'hub' && id !== 'H01')
      return objects(this.state).find((o) => o.id === 'dock');
    return objects(this.state).find(
      (o) =>
        o.encounter === id || (id === 'R03' && o.id === 'records') || (id === 'F02' && o.id === 'assignment'),
    );
  }
  private walkTo(p: Point, objectId?: string) {
    // Gate authority changes immediately, even when keyboard input precedes the next render frame.
    syncDoors(this.deck, this.state, 0);
    const path = route(this.deck, this.state.player, p);
    if (!path.length) {
      this.result({
        text: 'That route is closed. The practice door needs R01–R03; dispatch needs a verified practice handoff.',
      });
      return;
    }
    this.path = path;
    this.pendingObject = objectId;
    this.keys.clear();
    if (this.state.view.panel) this.closePanel();
  }
  private worldClick(p: Point) {
    if (this.state.view.panel || this.state.travel || !this.active) return;
    this.input();
    if (Math.hypot(p.x - this.state.pet.x, p.y - this.state.pet.y) < 0.7) {
      this.helpReturn = null;
      this.feedback = '';
      this.scene?.petAction('offer');
      this.openPanel('help');
      return;
    }
    const hit = objects(this.state).find((o) =>
      o.actor && Math.hypot(o.actor.x - p.x, o.actor.y - p.y) < 0.7
        ? true
        : o.footprint
          ? p.x >= o.footprint.x &&
            p.x < o.footprint.x + o.footprint.w &&
            p.y >= o.footprint.y &&
            p.y < o.footprint.y + o.footprint.h
          : Math.hypot(o.x - p.x, o.y - p.y) < 0.8,
    );
    if (hit) {
      if (Math.hypot(hit.x - this.state.player.x, hit.y - this.state.player.y) < 1.5) this.use(hit);
      else this.walkTo(hit, hit.id);
    } else if (walkable(this.deck, p.x, p.y)) this.walkTo(p);
  }
  private use(o?: AdventureObject) {
    o ??= this.nearby()[this.selectedTarget];
    if (!o) return;
    this.path = [];
    this.pendingObject = undefined;
    this.feedback = '';
    this.state.player.facing = o.footprint && o.footprint.y < this.state.player.y ? 0 : 2;
    if (o.kind === 'dock') {
      this.result(beginTravel(this.state));
      this.state.view.panel = null;
      this.render();
      return;
    }
    if (o.kind === 'pet') {
      this.helpReturn = null;
      this.scene?.petAction('offer');
      this.openPanel('help');
      return;
    }
    if (o.kind === 'pilot') {
      this.speaker = o.label;
      this.speakerRole = o.role ?? 0;
      this.state.view.task = o.id === 'clerk' ? 'F01' : o.id === 'instructor' ? 'R01' : 'H01';
      this.openPanel('pilot');
      return;
    }
    if (o.kind === 'lesson') {
      if (this.state.location === 'hub') {
        this.openPanel('field');
        return;
      }
      this.showLesson('referral-text', 'lesson screen');
      return;
    }
    if (o.kind === 'brief') {
      this.state.guided.briefViewed = true;
      this.state.view.task = 'R02';
      this.state.view.returnPanel = null;
      this.openPanel('brief');
      this.save();
      return;
    }
    if (o.kind === 'note') {
      this.speaker = o.label;
      this.speakerRole = o.role ?? 2;
      this.feedback =
        o.line ??
        (this.state.history.length
          ? 'Crew note: the dispatch was acknowledged. Checking the result made the difference. Thank you for helping our fictional crew.'
          : 'The receipt cabinet is waiting for a verified dispatch. No hidden item is needed.');
      this.openPanel('pilot');
      return;
    }
    let id = o.encounter!;
    if (id === 'R02' && this.state.completed.includes('R02')) id = 'R03';
    if (id === 'F01' && this.state.completed.includes('F01')) id = 'F02';
    this.state.view.task = id;
    this.state.view.detail = ['R03', 'P02', 'F02', 'F03'].includes(id) ? 'result' : 'identity';
    this.state.view.notifications = false;
    this.openPanel('task');
  }
  private openPanel(panel: string) {
    if (panel === 'field') this.applyFieldGuidance();
    this.focusReturn = document.activeElement as HTMLElement;
    this.state.view.panel = panel;
    this.keys.clear();
    this.render();
    this.save();
    this.panel.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true });
  }
  private closePanel() {
    this.state.view.panel = null;
    this.feedback = '';
    this.keys.clear();
    this.save();
    this.render();
    this.focusReturn?.isConnected && this.focusReturn.focus();
  }
  private showLesson(id: LessonId, entry: string) {
    if (this.state.view.panel !== 'lesson') this.state.view.returnPanel = this.state.view.panel;
    this.state.view.lesson = id;
    displayLesson(this.state, id, entry);
    this.state.view.panel = 'lesson';
    this.keys.clear();
    this.feedback = '';
    this.save();
    this.render();
  }
  private async importFile(file: File) {
    let raw = '';
    try {
      raw = await file.text();
      const next = readAdventure(raw);
      this.validatePosition(next);
      const deck = adventureDeck(next.location);
      syncDoors(deck, next, 1);
      if (!walkable(deck, next.player.x, next.player.y) || !walkable(deck, next.pet.x, next.pet.y))
        throw new Error('A saved actor is inside a wall or sealed room. Your current work is retained.');
      this.state = next;
      this.deck = deck;
      this.path = [];
      this.petPath = [];
      this.blockedSave = false;
      this.state.view.panel = 'journal';
      this.feedback = 'Adventure imported. Your scenario, evidence, and assistance state are restored.';
      this.save();
      this.render();
    } catch (error) {
      this.feedback =
        error instanceof Error
          ? error.message
          : 'The import could not be read. Your current work is retained.';
      if (raw.includes('contentVersion')) this.importedHistory = raw;
      this.render();
    }
  }
  private validatePosition(s: AdventureState) {
    settleFlightControlPosition(s);
    const deck = adventureDeck(s.location);
    syncDoors(deck, s, 1);
    if ([s.player, s.pet].some((p) => !walkable(deck, p.x, p.y) || !route(deck, deck.platform, p).length))
      throw new Error('A saved actor is inside a wall or an unearned room. Your current work is retained.');
  }
  private action(action: string, value: string, el: HTMLElement) {
    const s = this.state,
      v = s.view,
      id = v.task,
      w = workFor(s, id);
    if (action === 'field') {
      this.feedback = '';
      this.openPanel('field');
      return;
    }
    if (action.startsWith('field-')) {
      const f = (s.fieldTraining ??= freshFieldTraining());
      if (action === 'field-course') {
        startFieldCourse(f, value);
        this.feedback = '';
        this.applyFieldGuidance();
      }
      if (action === 'field-list') {
        f.activeCourse = null;
        f.stage = 'brief';
        this.feedback = '';
      }
      if (action === 'field-start') {
        f.stage = 'work';
        this.feedback = '';
        this.applyFieldGuidance();
      }
      if (action === 'field-next') {
        const c = fieldCourse(f);
        if (c && f.index < c.exercises.length - 1) {
          f.index++;
          f.stage = 'brief';
          this.applyFieldGuidance();
        } else {
          f.activeCourse = null;
          f.stage = 'brief';
        }
        this.feedback = '';
      }
      const q = fieldExercise(f);
      if (action === 'field-move' && q) {
        const order = [...fieldOrder(f, q)],
          [from, delta] = value.split(',').map(Number),
          to = from + delta;
        if (to >= 0 && to < order.length) {
          [order[from], order[to]] = [order[to], order[from]];
          f.responses[q.id] = order;
        }
        this.feedback = '';
      }
      if ((action === 'field-choice' || action === 'field-check') && q) {
        const out = submitFieldExercise(f, action === 'field-choice' ? [value] : fieldOrder(f, q));
        this.feedback = out.correct ? '' : out.text;
        this.decisionFeedback = !out.correct;
        this.recovery = undefined;
        this.announce(out.text);
        this.cue(out.correct ? 'evidence' : 'error');
        if (out.correct) {
          this.scene?.petAction('celebrate');
          this.scene?.fieldFeedback(f.activeCourse!);
        }
      }
      v.panel = 'field';
      this.render();
      this.save();
      return;
    }
    if (action === 'close') {
      this.closePanel();
      return;
    }
    if (action === 'resume-task') {
      this.decisionFeedback = false;
      this.feedback = '';
      this.render();
      return;
    }
    if (action === 'recover' || action === 'pip-guide') {
      const kind = (value || this.recovery || 'status') as Outcome['recovery'];
      if (v.panel === 'help') v.panel = this.helpReturn === 'task' ? 'task' : null;
      const current = workFor(s, v.task);
      if (kind === 'target' && current?.confirmed) openRecord(s, v.task, current.confirmed);
      if (kind === 'brief') {
        v.returnPanel = v.panel;
        v.panel = 'brief';
        if (current) current.briefViewed = true;
      } else if (v.panel === 'task') {
        v.detail = kind === 'record' ? 'identity' : 'result';
        if (kind === 'notifications') v.notifications = true;
      }
      this.feedback = '';
      this.decisionFeedback = false;
      this.recovery = undefined;
      this.render();
      this.save();
      const focus = this.panel.querySelector<HTMLElement>(
        kind === 'brief' ? 'h2' : kind === 'record' ? '[data-av=record]' : '.av-status',
      );
      focus?.focus({ preventScroll: false });
      if (!v.panel && action === 'pip-guide') {
        const goal = this.targetForGoal();
        if (goal) this.walkTo(goal, goal.id);
      }
      return;
    }
    if (action === 'install-update') {
      this.save();
      document.querySelector<HTMLButtonElement>('.update-banner')?.click();
      return;
    }
    if (action === 'help') {
      this.helpReturn = v.panel;
      this.feedback = '';
      this.scene?.petAction('offer');
      this.openPanel('help');
      return;
    }
    if (action === 'back-help') {
      v.panel = this.helpReturn;
      this.feedback = '';
      this.render();
      this.save();
      return;
    }
    if (action === 'journal' || action === 'map' || action === 'settings' || action === 'history') {
      if (action === 'journal' && value === 'records') v.journalTab = 'records';
      this.feedback = '';
      this.openPanel(action);
      return;
    }
    if (action === 'use') {
      this.use();
      return;
    }
    if (action === 'cycle') {
      const n = this.nearby().length;
      this.selectedTarget = (this.selectedTarget + 1) % Math.max(1, n);
      this.renderHud();
      return;
    }
    if (action === 'navigate') {
      const o = objects(s).find((o) => o.id === value);
      if (o) this.walkTo(o, o.id);
      return;
    }
    if (action === 'route-goal') {
      const o = this.targetForGoal();
      if (o) this.walkTo(o, o.id);
      else
        this.result({
          text:
            s.location === 'hub'
              ? 'The shuttle dock is at the south end.'
              : 'Open the map for the hub return dock.',
        });
      return;
    }
    if (action === 'choice') {
      this.result(decide(s, id, 'choice', value));
      return;
    }
    if (action === 'record') {
      const candidate = w?.candidateOrder[Number(value)];
      if (candidate) {
        openRecord(s, id, candidate);
        v.detail = 'identity';
        v.notifications = false;
        this.feedback = '';
        this.render();
        this.save();
      }
      return;
    }
    if (action === 'record-pane') {
      v.detail = value as 'identity' | 'result';
      this.feedback = '';
      this.render();
      this.save();
      return;
    }
    if (action === 'notifications') {
      v.notifications = !v.notifications;
      this.render();
      this.save();
      return;
    }
    if (action === 'brief') {
      if (w) w.briefViewed = true;
      v.returnPanel = v.panel;
      v.panel = 'brief';
      this.feedback = '';
      this.render();
      this.save();
      return;
    }
    if (action === 'confirm') {
      this.result(decide(s, id, 'confirm'));
      return;
    }
    if (action === 'save' || action === 'send' || action === 'duplicate' || action === 'verify') {
      if (action === 'verify' && id === 'F03')
        this.result(decide(s, id, 'evidence', (s.responses[id] as string[]) ?? []));
      else this.result(decide(s, id, action, undefined, this.visibleRecordFields()));
      if (id === 'F03' && s.completed.includes('F03')) {
        v.panel = 'complete';
        this.render();
        this.save();
      }
      return;
    }
    if (action === 'evidence') {
      this.result(decide(s, id, 'evidence', (s.responses[id] as string[]) ?? []));
      return;
    }
    if (action === 'next-task') {
      const next = id === 'R02' ? 'R03' : id === 'F01' ? 'F02' : null;
      if (next) {
        v.task = next;
        this.feedback = '';
        v.detail = 'result';
        this.render();
        this.save();
      } else this.closePanel();
      return;
    }
    if (action === 'sequence-move') {
      const [from, delta] = value.split(',').map(Number),
        order = [...((s.responses.P01 as string[]) ?? ['verify', 'send', 'check-records', 'save'])],
        to = from + delta;
      if (to >= 0 && to < 4) {
        [order[from], order[to]] = [order[to], order[from]];
        s.responses.P01 = order;
        this.render();
        this.save();
        this.panel
          .querySelector<HTMLElement>(`[data-av="sequence-move"][data-value="${to},${delta}"]`)
          ?.focus();
      }
      return;
    }
    if (action === 'sequence-check') {
      this.result(
        decide(
          s,
          'P01',
          'sequence',
          (s.responses.P01 as string[]) ?? ['verify', 'send', 'check-records', 'save'],
        ),
      );
      return;
    }
    if (action === 'accept' || action === 'retry') {
      this.result(startAttempt(s));
      v.task = 'F01';
      v.detail = null;
      v.notifications = false;
      v.panel = 'task';
      this.render();
      this.save();
      return;
    }
    if (action === 'hint') {
      const task = nextEncounter(s);
      const outcome = requestHint(s, task);
      this.feedback = s.hints[task] === 1 ? this.pipDirection().text : outcome.text;
      this.scene?.petAction('indicate');
      this.announce(outcome.text);
      if (s.hints[task] === 4) this.showLesson(encounter(task).lessonId as LessonId, 'hint 4');
      else {
        this.render();
        this.save();
      }
      return;
    }
    if (action === 'goal') {
      this.feedback = TITLES[nextEncounter(s)] + '. ' + this.goalText();
      this.render();
      return;
    }
    if (action === 'hello') {
      this.feedback = 'Pip: “I’m Pip, your space otter. Take your time. I’m here whenever you ask.”';
      this.scene?.petAction('pet');
      this.render();
      return;
    }
    if (action === 'lesson') {
      this.showLesson(value as LessonId, el.dataset.entry ?? 'Help');
      return;
    }
    if (action === 'lesson-step') {
      const max = lesson(v.lesson).steps.length - 1;
      s.journal.lessonSteps[v.lesson] = Math.max(
        0,
        Math.min(max, (s.journal.lessonSteps[v.lesson] ?? 0) + Number(value)),
      );
      displayLesson(s, v.lesson, 'lesson navigation');
      this.render();
      this.save();
      return;
    }
    if (action === 'lesson-replay') {
      s.journal.lessonSteps[v.lesson] = 0;
      displayLesson(s, v.lesson, 'media replay');
      this.render();
      this.save();
      return;
    }
    if (action === 'lesson-text') {
      displayLesson(s, v.lesson, 'text fallback');
      this.feedback = lesson(v.lesson).steps[s.journal.lessonSteps[v.lesson] ?? 0];
      this.render();
      this.save();
      return;
    }
    if (action === 'lesson-back') {
      v.panel = v.returnPanel;
      this.feedback = '';
      this.render();
      this.save();
      return;
    }
    if (action === 'sources') {
      this.feedback = '';
      this.openPanel('sources');
      return;
    }
    if (action === 'journal-tab') {
      v.journalTab = value as 'evidence' | 'resources' | 'records';
      this.feedback = '';
      this.render();
      this.save();
      return;
    }
    if (action === 'external-source') {
      if (value === 'home') displayLesson(s, 'referral-text', 'external procedure link');
      this.save();
      this.render();
      window.open(SOURCES[value].url, '_blank', 'noopener,noreferrer');
      return;
    }
    if (action === 'skip-travel') {
      advanceTravel(s, 8);
      this.arrival();
      return;
    }
    if (action === 'return-hub') {
      this.closePanel();
      this.walkTo(objects(s).find((o) => o.id === 'dock')!, 'dock');
      return;
    }
    if (action === 'review') {
      v.panel = 'journal';
      this.feedback = '';
      this.render();
      this.save();
      return;
    }
    if (action === 'decline') {
      s.nudge.declined.push(adventureRoom(s));
      this.offer = false;
      this.render();
      this.save();
      return;
    }
    if (action === 'offer-help') {
      this.offer = false;
      this.helpReturn = v.panel;
      this.feedback = '';
      this.openPanel('help');
      return;
    }
    if (action === 'export') {
      saveDownload(JSON.stringify(s, null, 2), 'orrbit-adventure.json');
      return;
    }
    if (action === 'export-original') {
      if (this.originalSave) saveDownload(this.originalSave, 'previous-adventure.json');
      return;
    }
    if (action === 'export-import') {
      if (this.importedHistory) saveDownload(this.importedHistory, 'historical-learning-record.json');
      return;
    }
    if (action === 'export-legacy') {
      try {
        const raw = localStorage.getItem(value);
        if (raw) saveDownload(raw, value + '.json');
      } catch {
        this.result({ text: 'The previous file is unavailable in this browser.' });
      }
      return;
    }
    if (action === 'title') {
      this.stop();
      this.onExit();
      return;
    }
    if (action === 'restart') {
      this.openPanel('restart');
      return;
    }
    if (action === 'restart-confirm') {
      const settings = s.settings;
      this.state = freshAdventure(settings);
      this.blockedSave = false;
      this.deck = adventureDeck('hub');
      this.lastLocation = 'hub';
      this.path = [];
      this.petPath = [];
      this.save();
      this.render();
      return;
    }
    if (action === 'transfer') {
      this.openPanel('transfer');
      return;
    }
    if (action === 'transfer-start') {
      this.result(startAttempt(s, true));
      v.panel = 'task';
      v.task = 'F01';
      v.detail = null;
      this.render();
      this.save();
      return;
    }
  }
  private goalText() {
    const id = nextEncounter(this.state);
    if (this.state.completed.includes('F03'))
      return 'Pilot complete. Review your mission or return to the hub.';
    if (id === 'H01') return 'Use the mission console north of the dock.';
    if (this.state.location === 'hub') return 'Board the direct shuttle at the south dock.';
    const instructions: Partial<Record<EncounterId, string>> = {
      R01: 'Use the source shelf in Records · northwest.',
      R02: 'Compare the brief and records at the Records console.',
      R03: 'Inspect the starting state at the Records console.',
      P01: 'Arrange the procedure at the Practice sequence bench.',
      P02: 'Complete the prepared handoff at the Practice console.',
      F01: 'Pick up your assignment at the Dispatch record console.',
      F02: 'Complete the handoff at the Dispatch record console.',
      F03: 'Check the result at the Dispatch verification console.',
    };
    return instructions[id] ?? '';
  }
  private goalTitle() {
    if (this.state.completed.includes('F03')) return 'Dispatch acknowledged';
    if (this.state.location === 'hub' && this.state.completed.includes('H01')) return 'Board Shuttle 01';
    return TITLES[nextEncounter(this.state)];
  }
  private applyFieldGuidance() {
    const f = this.state.fieldTraining,
      q = f && fieldExercise(f);
    if (q?.worked) recordWorkedGuidance(this.state, `Field practice: ${q.id}`);
  }
  private fieldFigure(q: FieldExercise, result = false) {
    const t = q.table;
    if (!t) return '';
    const rows = result && t.resultRows ? t.resultRows : t.rows;
    const columns = result && t.resultRows ? ['ZIP', 'Age band', 'Rows'] : t.columns;
    return `<figure class="av-field-data"><table><caption>${result && t.resultRows ? 'After transformation · ' : ''}${esc(t.caption)}</caption><thead><tr>${columns.map((c) => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead><tbody>${rows.map((row) => `<tr>${row.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></figure>`;
  }
  private fieldMarkup() {
    const s = this.state,
      f = (s.fieldTraining ??= freshFieldTraining()),
      course = fieldCourse(f),
      q = fieldExercise(f);
    if (!course || !q)
      return `<p class="av-prompt">Choose a field assignment. Learn from a short handbook, then apply it to fictional work.</p><div class="av-course-list">${FIELD_COURSES.map(
        (c) => {
          const done = c.exercises.filter((q) => f.completed.includes(q.id)).length;
          return btn(
            'field-course',
            `<span class="av-book-icon av-book-${c.id}" aria-hidden="true"></span><span><strong>${esc(c.title)}</strong><small>${esc(c.role)} · ${done} / ${c.exercises.length} practiced</small><span>${esc(c.intro)}</span></span>`,
            c.id,
          );
        },
      ).join(
        '',
      )}</div><p class="av-small">Supplied Horizon snapshots · received ${HORIZON_RECEIVED}. All people, records and dataset values are fictional. Field-practice results are separate from the prepared-referral assessment.</p>`;
    const heading = `<div class="av-field-heading"><span>${esc(course.role)} · ${f.index + 1} of ${course.exercises.length}</span>${btn('field-list', 'Assignments', '', 'class="av-text-button"')}</div>`;
    const guidance =
      !!s.attempt && !s.attempt.result && q.worked
        ? `<p class="av-assistance-note">Worked guidance · ${attemptLabel(s)}. This example supports the current prepared-referral attempt.</p>`
        : '';
    if (f.stage === 'brief')
      return `${heading}<h3>${esc(q.title)}</h3><p class="av-field-lesson">${esc(q.lesson)}</p>${q.diagram ? `<ol class="av-field-diagram" aria-label="Planned service and activity history">${q.diagram.map((n) => `<li>${esc(n)}</li>`).join('')}</ol>` : ''}<p class="av-small">${esc(q.source)} · supplied snapshot</p>${guidance}${btn('field-start', 'Take this work ticket', '', 'class="av-primary"')}`;
    if (f.stage === 'result') {
      const done = course.exercises.every((q) => f.completed.includes(q.id)),
        next = course.exercises[f.index + 1];
      return `${heading}<div class="av-field-result"><span class="av-field-stamp" aria-hidden="true"></span><div><h3>${done ? 'Field assignment complete' : esc(q.title) + ' · recorded'}</h3><p>${esc(q.result)}</p></div></div>${this.fieldFigure(q, true)}<p class="av-small">${esc(q.source)} · practice result saved</p>${next?.worked && s.attempt && !s.attempt.result ? '<p class="av-small">The next worked example records supported assistance for an active prepared-referral attempt.</p>' : ''}${btn('field-next', done ? 'Return to assignments' : 'Next work ticket', '', 'class="av-primary"')}`;
    }
    const evidence = `${heading}<h3>${esc(q.title)}</h3><p class="av-prompt">${esc(q.task)}</p><ul class="av-field-evidence">${q.evidence.map((line) => `<li>${esc(line)}</li>`).join('')}</ul>${this.fieldFigure(q)}<details class="av-handbook"><summary>Read the handbook</summary><p>${esc(q.lesson)}</p><p class="av-small">${esc(q.source)}</p></details>${guidance}`;
    if (q.kind === 'sequence') {
      const order = fieldOrder(f, q);
      return (
        evidence +
        `<ol class="av-sequence">${order
          .map((key, i) => {
            const label = q.options.find((o) => o.id === key)!.label;
            return `<li><span class="av-stage-number">${i + 1}</span><span>${esc(label)}</span><div>${btn('field-move', '↑', `${i},-1`, `aria-label="Move ${esc(label)} earlier" ${i === 0 ? 'disabled' : ''}`)}${btn('field-move', '↓', `${i},1`, `aria-label="Move ${esc(label)} later" ${i === order.length - 1 ? 'disabled' : ''}`)}</div></li>`;
          })
          .join(
            '',
          )}</ol><div class="av-task-action"><span class="av-small">Connect the documented dependencies.</span>${btn('field-check', 'Connect the work tickets', '', 'class="av-primary"')}</div>`
      );
    }
    return (
      evidence +
      `<div class="av-options av-field-choices">${fieldChoiceOrder(q)
        .map((o) =>
          btn('field-choice', esc(o.label), o.id, `aria-pressed="${f.responses[q.id]?.[0] === o.id}"`),
        )
        .join('')}</div>`
    );
  }
  private pipDirection() {
    const s = this.state,
      id = nextEncounter(s),
      w = workFor(s, id);
    if (this.helpReturn !== 'task')
      return { text: this.goalText(), kind: 'status' as const, label: 'Take me there' };
    if (w?.confirmed && w.selected !== w.confirmed)
      return {
        text: 'You’re comparing another file. Your confirmed target is still marked. Return to it when you’re ready to report.',
        kind: 'target' as const,
        label: 'Return to my confirmed file',
      };
    if (w && !w.selected)
      return {
        text: 'Open a case file. Its identifiers and current status appear beside the brief, so you can compare them.',
        kind: 'record' as const,
        label: 'Show the case files',
      };
    if (id === 'R03')
      return {
        text: 'The current status is on your case file, and the brief is above it. Pin the facts that explain the missing handoff, then check your report.',
        kind: 'status' as const,
        label: 'Show the current status',
      };
    if (w?.selected && w.records[w.selected].sent && !s.view.notifications)
      return {
        text: 'There is a notification-evidence control beside this record’s current status. Open it to inspect the receiving details.',
        kind: 'notifications' as const,
        label: 'Show notification evidence',
      };
    return {
      text: 'Your brief and current record are together in the case file. Read the facts, then use the action underneath them. I can offer a stronger hint if you want one.',
      kind: 'status' as const,
      label: 'Show the current record',
    };
  }
  private taskMarkup() {
    const s = this.state,
      v = s.view,
      id = v.task,
      e = encounter(id, s.attempt?.work.scenarioId),
      w = workFor(s, id);
    if (!prerequisites(s, id))
      return `<p>Finish ${esc(
        e.requires
          .filter((key) => !s.completed.includes(key as EncounterId))
          .map((key) => TITLES[key as EncounterId])
          .join(' and '),
      )} first.</p>${btn('route-goal', 'Go to my next task', '', 'class="av-primary"')}`;
    if (id.startsWith('F') && !s.attempt)
      return `<div class="av-assignment-intro"><p>A new prepared referral is waiting. Match its case file, complete the handoff, and show the receiving evidence.</p><p class="av-small">Compare freely. Confirm, Send and Verify commit decisions. Worked guidance makes this attempt supported; you can still finish and try a fresh case.</p></div>${btn('accept', 'Take the assignment', '', 'class="av-primary"')}`;
    const completed = s.completed.includes(id);
    if (completed && id !== 'F02')
      return `<p class="av-recorded">${esc(TITLES[id])} is in your journal.</p>${btn('next-task', id === 'R02' ? 'Inspect this case’s handoff' : id === 'F01' ? 'Continue this handoff' : 'Return to the station', '', 'class="av-primary"')}`;
    if (e.response.kind === 'choice') {
      const sourceKeys: Record<string, string> = {
        'referral-guide': 'home',
        'access-guide': 'access',
        'unrelated-update': 'release',
      };
      return `<p class="av-prompt">${esc(e.prompt)}</p><div class="av-options ${id === 'R01' ? 'av-handbooks' : 'av-departures'}">${e.response
        .options!.map((o, i) => {
          const source = id === 'R01' ? SOURCES[sourceKeys[o.id]] : null;
          return btn(
            'choice',
            `<span class="av-choice-art av-choice-art-${i}" aria-hidden="true"></span><span><strong>${esc(o.label)}</strong>${source ? `<small>${source.date} · ${esc(source.status)}</small>` : ''}</span>`,
            o.id,
            'class="av-choice"',
          );
        })
        .join('')}</div>`;
    }
    if (e.response.kind === 'sequence') {
      const order = (s.responses.P01 as string[]) ?? ['verify', 'send', 'check-records', 'save'],
        labels = e.response.labels!;
      return `<p class="av-prompt">Connect the four stages into a working procedure.</p><ol class="av-sequence">${order.map((token, i) => `<li><span class="av-stage-number">${i + 1}</span><span>${esc(labels[token as keyof typeof labels])}</span><div>${btn('sequence-move', '↑', `${i},-1`, `aria-label="Move ${esc(labels[token as keyof typeof labels])} earlier" ${i === 0 ? 'disabled' : ''}`)}${btn('sequence-move', '↓', `${i},1`, `aria-label="Move ${esc(labels[token as keyof typeof labels])} later" ${i === 3 ? 'disabled' : ''}`)}</div></li>`).join('')}</ol>${btn('sequence-check', 'Connect the procedure', '', 'class="av-primary"')}`;
    }
    if (!w) return '';
    const sc = scenario(w.scenarioId),
      record = sc.candidates.find((c) => c.id === w.selected),
      r = record ? w.records[record.id] : null;
    const confirmed = sc.candidates.find((c) => c.id === w.confirmed),
      comparison = !!confirmed && w.selected !== w.confirmed;
    const identify = e.response.kind === 'record-confirmation';
    let content = `<div class="av-case-heading"><span class="av-case-stamp" aria-hidden="true">${esc(w.scenarioId)}</span><div><strong>${identify ? 'Match this brief' : 'Prepared referral ' + esc(sc.referralId)}</strong><p>${esc(e.prompt)}</p></div></div>`;
    content += `<section class="av-case-brief av-brief" aria-label="Assignment brief"><div><strong>Brief ${esc(sc.briefId)}</strong><p>${esc(sc.subjectId)} · ${esc(sc.sponsorId)} · ${esc(sc.referralId)}</p></div><p>${id === 'R03' ? 'Receiving handoff is missing.' : 'Prepared and saved. Practice permission to send this referral only.'}</p>${btn('brief', 'Full brief', '', 'class="av-text-button"')}</section>`;
    if (confirmed)
      content += `<div class="av-confirmed" aria-label="Confirmed target"><span><strong>Confirmed target</strong> ${esc(confirmed.label)} · ${esc(confirmed.referralId)}</span>${comparison ? btn('recover', 'Return to confirmed target', 'target', 'class="av-text-button"') : '<span class="av-recorded">Viewing confirmed file</span>'}</div>`;
    content += `<div class="av-case-workspace ${identify || comparison ? 'av-comparing' : 'own-file'}"><details class="av-compare-records" ${identify || comparison ? 'open' : ''}><summary>${identify ? 'Case files' : 'Compare other case files'}</summary><nav class="av-records" aria-label="Case files">${w.candidateOrder
      .map((key, i) => {
        const c = sc.candidates.find((c) => c.id === key)!;
        return btn(
          'record',
          `<span class="av-file-mark" aria-hidden="true"></span><span><strong>${esc(c.label)}</strong><small>${esc(c.subjectId)} · ${esc(c.sponsorId)}</small>${w.confirmed === key ? '<em>Confirmed target</em>' : ''}</span>`,
          String(i),
          `aria-pressed="${w.selected === key}"`,
        );
      })
      .join('')}</nav></details>`;
    if (record && r) {
      content += `<section class="av-record-detail" aria-label="Selected record"><h3>${comparison ? 'Comparing' : 'Viewing'} ${esc(record.label)}</h3><dl class="av-fields"><div><dt>Subject</dt><dd data-observe="subjectId">${esc(record.subjectId)}</dd></div><div><dt>Sponsor</dt><dd data-observe="sponsorId">${esc(record.sponsorId)}</dd></div><div><dt>Existing referral</dt><dd data-observe="existingReferral">${esc(record.referralId)}</dd></div></dl><section class="av-status" tabindex="-1" aria-label="Current status"><div data-observe="status"><span>Current status</span><strong class="${r.sent ? 'av-pending' : 'av-not-sent'}">${r.status}</strong><small>Revision ${r.revision} · saved</small></div>${!identify ? btn('notifications', v.notifications ? 'Hide notification evidence' : 'Inspect notification evidence', '', `aria-expanded="${v.notifications}" class="av-text-button"`) : ''}</section>${v.notifications ? `<p class="av-notifications" data-observe="notifications">${r.sent ? `Dispatch ${esc(record.referralId)}, revision ${r.revision}. Notified: ${esc(sc.fictionalRecipients.join('; '))}.` : 'No handoff notification. This prepared referral has not been sent.'}</p>` : ''}</section>`;
    } else
      content +=
        '<div class="av-record-empty"><span class="av-large-file" aria-hidden="true"></span><p>Open a case file to inspect its identifiers and current status.</p></div>';
    content += '</div>';
    if (identify)
      content += `<div class="av-task-action"><span class="av-small">Compare all three identifiers with the brief.</span>${btn('confirm', 'Confirm this record', '', 'class="av-primary"')}</div>`;
    if (e.response.kind === 'workflow')
      content += `<div class="av-task-action"><div class="av-actions">${btn('save', 'Save', '', 'class="av-text-button"')}<details class="av-extra-actions"><summary>Other action</summary>${btn('duplicate', 'Create another referral')}</details></div><div class="av-actions">${btn('send', r?.sent ? 'Send · already dispatched' : 'Send', '', r?.sent ? 'class="av-text-button"' : 'class="av-primary"')}${id === 'P02' ? btn('verify', 'Verify handoff', '', r?.sent ? 'class="av-primary"' : '') : btn('navigate', 'Go to verification', 'verification', r?.sent ? 'class="av-primary"' : '')}</div></div>`;
    if (e.response.kind === 'evidence-selection') {
      const options =
        id === 'F03'
          ? w.evidenceOrder.map((key) => e.response.options!.find((o) => o.id === key)!)
          : e.response.options!;
      const selected = (s.responses[id] as string[]) ?? [];
      content += `<fieldset class="av-evidence"><legend>${id === 'R03' ? 'Pin evidence for the starting report' : 'Pin evidence for the result report'}</legend>${options.map((o) => `<label><input type="checkbox" name="evidence" value="${esc(o.id)}" ${selected.includes(o.id) ? 'checked' : ''}/><span>${esc(o.label)}</span></label>`).join('')}</fieldset><div class="av-task-action"><span class="av-small"><b data-evidence-count>${selected.length}</b> pinned · use evidence from the confirmed record</span>${btn(id === 'F03' ? 'verify' : 'evidence', id === 'F03' ? 'Verify result' : 'Check evidence', '', 'class="av-primary"')}</div>`;
    }
    return content;
  }

  private journalMarkup() {
    const s = this.state,
      tab = s.view.journalTab;
    const tabs = `<nav class="av-tabrow" aria-label="Journal sections">${(['evidence', 'resources', 'records'] as const).map((key) => btn('journal-tab', key === 'evidence' ? 'Mission evidence' : key === 'resources' ? 'Resources' : 'Record files', key, `aria-pressed="${tab === key}"`)).join('')}</nav></details>`;
    if (tab === 'resources')
      return (
        tabs +
        `<p>${s.journal.sources.includes('home') ? '✓ Referral guide collected.' : 'Find the applicable guide at the records shelf.'}</p><div class="av-options">${btn('field', 'Field assignments · 4 subjects')}${btn('lesson', 'Suite orientation', 'suite-text', 'data-entry="journal"')}${btn('lesson', 'Source selection', 'source-text', 'data-entry="journal"')}${btn('lesson', 'Record-identification example', 'identity-text', 'data-entry="resource card"')}${btn('lesson', 'Worked handoff lesson', 'referral-text', 'data-entry="journal"')}${btn('sources', 'Field guide & sources')}</div>`
      );
    if (tab === 'records')
      return (
        tabs +
        `<p>${esc(REVIEW.claim)}</p><h3>Prepared-referral results</h3>${
          s.history.length
            ? `<ul>${s.history
                .slice(-3)
                .map(
                  (a) =>
                    `<li>${esc(a.work.scenarioId)} · ${a.result === 'independent' ? 'Independent identification, completion, and verification' : a.result === 'exposed' ? 'Previously exposed practice' : 'Supported practice'}</li>`,
                )
                .join('')}</ul>`
            : '<p>No finished dispatch assignment yet.</p>'
        }<p class="av-small">${esc(s.contentVersion)} · ${s.history.length} historical results retained in export.</p><div class="av-actions">${btn('export', 'Export adventure')}${btn('history', 'Previous assignments')}${btn('transfer', 'Facilitated transfer probe')}</div><label class="av-file">Import adventure<input type="file" name="av-import" accept=".json,application/json"/></label>`
      );
    return (
      tabs +
      `<p>The missing handoff · General orientation</p><ul class="av-progress">${ENCOUNTERS.map((id) => `<li><span>${s.completed.includes(id) ? '✓' : '○'}</span>${esc(TITLES[id])}</li>`).join('')}</ul><p class="av-small">Application routing, guide selection, and procedure ordering receive practice credit. Independent results cover identifying, completing, and verifying this prepared fictional referral.</p>${btn('map', 'Find a workstation')}`
    );
  }
  private lessonMarkup() {
    const s = this.state,
      id = s.view.lesson,
      l = lesson(id),
      step = s.journal.lessonSteps[id] ?? 0;
    const title =
      id === 'referral-text'
        ? 'The missing handoff'
        : id === 'identity-text'
          ? 'Match the intended record'
          : id === 'source-text'
            ? 'Choose a dated source'
            : 'Find the right application';
    return `<p>${esc(title)} · ${step + 1} of ${l.steps.length}</p><div class="av-lesson-slide"><canvas class="av-lesson-art" width="320" height="120" role="img" aria-label="${['Compare the brief with the existing referral', 'Save preserves a Not sent referral', 'Send changes the prepared referral to Pending', 'Verify current status and notification evidence'][Math.min(step, 3)]}"></canvas><p>${esc(l.steps[step])}</p></div>
      <p class="av-small">${l.independenceImpact === 'supported' ? 'Worked example: viewing this during an active independent attempt makes that attempt Supported practice.' : 'Orientation resource: neutral for independent completion.'}</p>
      <div class="av-actions">${btn('lesson-step', 'Back', '-1', step === 0 ? 'disabled' : '')}${btn('lesson-step', 'Next', '1', step === l.steps.length - 1 ? 'disabled' : '')}${btn('lesson-replay', 'Replay')}${btn('lesson-text', 'Text fallback')}${btn('lesson-back', 'Return to task', '', 'class="av-primary"')}</div>`;
  }
  private sourceMarkup() {
    return `<p>Fictional practice. Operational review pending; required lessons work offline.</p><p class="av-small">Reviewed ${REVIEW.reviewed} · ${esc(REVIEW.responsible)}.</p><div class="av-source-grid">${PILOT.sources.map((source) => `<section class="av-source"><h3>${esc(source.title)}</h3><p>${source.date}</p><p>${esc(SOURCES[source.key].status)}</p>${btn('external-source', 'Open dated source', source.key)}</section>`).join('')}</div><details class="av-supplemental"><summary>Supplied Horizon field guide · received ${HORIZON_RECEIVED}</summary><p class="av-small">Supplied snapshots; live pages not independently verified. Receipt dates are not publication dates.</p>${HORIZON_GUIDES.map((g) => `<section><h3>${esc(g.short)}</h3><p>${esc(g.purpose)}</p><p class="av-small">${esc(g.boundary)}</p><p class="av-small">${esc(g.source)}</p></section>`).join('')}<p class="av-small">${esc(HORIZON_REFERRAL_NOTE)}</p></details>`;
  }
  private historyMarkup() {
    let match = '',
      learning = '';
    try {
      match = localStorage.getItem('last-stop-space-training-v1') ?? '';
      learning = localStorage.getItem('last-stop-academy-v1') ?? '';
    } catch {
      /* History is optional. */
    }
    let summary = '';
    try {
      const p = JSON.parse(learning);
      summary = `Historical ${p.track ?? 'learning'} track · content ${p.version ?? p.contentVersion ?? 'original version'}. Original seeker/hider labels remain in the export.`;
    } catch {
      /* Preserve raw historical bytes. */
    }
    return `<p>Previous hide-and-seek assignments and quiz records remain historical practice. They do not grant new practical evidence.</p>${match ? `<p>Previous orbital assignment found.</p>${btn('export-legacy', 'Export previous assignment', 'last-stop-space-training-v1')}` : '<p>No previous orbital assignment found.</p>'}${learning ? `<p>${esc(summary)}</p>${btn('export-legacy', 'Export historical learning record', 'last-stop-academy-v1')}` : ''}
      ${this.originalSave ? btn('export-original', 'Export original adventure file') : ''}${this.importedHistory ? `<p>Unapplied imported history retained for export. Identification, handoff, and verification require compatible content.</p>${btn('export-import', 'Export unapplied history')}` : ''}${this.blockedSave ? `<p>The existing adventure slot is protected. Export it before starting a replacement.</p>${btn('restart', 'New adventure')}` : ''}`;
  }
  private settingsMarkup() {
    const p = this.state.settings;
    return `<div class="av-pause-actions">${btn('close', 'Resume', '', 'class="av-primary"')}${btn('map', 'Station map')}${btn('journal', 'Journal')}</div><fieldset><legend>Text size</legend><div class="av-actions">${[1, 1.2, 1.4].map((v) => `<label class="av-setting"><input type="radio" name="av-text" data-setting="textScale" value="${v}" ${p.textScale === v ? 'checked' : ''}/>${Math.round(v * 100)}%</label>`).join('')}</div></fieldset>
      <div class="av-settings">${(
        [
          ['reducedMotion', 'Reduced motion'],
          ['sound', 'Sound'],
          ['quietPet', 'Quiet pet (settled poses)'],
          ['routeCue', 'Show walking route'],
        ] as const
      )
        .map(
          ([key, label]) =>
            `<label><input type="checkbox" data-setting="${key}" ${p[key] ? 'checked' : ''}/>${label}</label>`,
        )
        .join('')}</div>
      <fieldset><legend>Pip’s suggestions</legend>${(['automatic', 'ask-only'] as const).map((value) => `<label class="av-setting"><input type="radio" data-setting="suggestions" name="av-suggestions" value="${value}" ${p.suggestions === value ? 'checked' : ''}/>${value === 'automatic' ? 'Automatic suggestions' : 'Ask only'}</label>`).join('')}</fieldset>
      <details class="av-controls"><summary>Controls</summary><p>Move: WASD / arrows / left stick · Use: E / A · Cycle target: F / RB · Journal: J · Help: H / F1 · Map: M · Menu: Escape / Start. In windows use Tab or D-pad; Enter / A selects, B closes.</p></details>
      <div class="av-actions">${btn('export', 'Export save')}${btn('journal', 'Record files', 'records')}${btn('title', 'Main menu')}${btn('restart', 'New adventure', '', 'class="av-quiet"')}</div>${document.querySelector('.update-banner') ? `<div class="av-menu-update"><p>A game update is ready. Your adventure will be saved before restarting.</p>${btn('install-update', 'Save and restart to update')}</div>` : ''}`;
  }
  private mapMarkup() {
    const here = ACADEMY_PLANETS[this.state.location],
      destination = ACADEMY_PLANETS[this.state.location === 'hub' ? 'iccm' : 'hub'];
    return `<div class="av-orbit-route" aria-label="Shuttle route"><div><img src="${here.image}" alt="${here.name}"/><span><strong>${here.station}</strong><small>${here.name} orbit · You are here</small></span></div><span aria-hidden="true">→</span><div><img src="${destination.image}" alt="${destination.name}"/><span><strong>${destination.station}</strong><small>${destination.name} orbit · Shuttle 01</small></span></div></div><canvas class="av-map" width="576" height="384" role="img" aria-label="${this.state.location === 'hub' ? 'Academy hub' : 'ICCM: records northwest, practice southwest, dispatch east, return dock south'}"></canvas><div class="av-map-destinations">${objects(
      this.state,
    )
      .filter((o) => o.kind !== 'pilot' && o.kind !== 'pet' && o.kind !== 'note')
      .map((o) =>
        btn(
          'navigate',
          esc(o.label),
          o.id,
          roomOpen(this.state, o.room)
            ? ''
            : `disabled title="${o.room === 'practice' ? 'Complete records-bay evidence' : 'Verify the practice handoff'}"`,
        ),
      )
      .join(
        '',
      )}</div><p class="av-small">Solid walls block walking. Closed bays open when their required evidence is recorded. The south dock always returns to the hub.</p>`;
  }
  private bodyMarkup() {
    const s = this.state;
    switch (s.view.panel) {
      case 'field':
        return this.fieldMarkup();
      case 'task':
        return this.taskMarkup();
      case 'journal':
        return this.journalMarkup();
      case 'lesson':
        return this.lessonMarkup();
      case 'sources':
        return this.sourceMarkup();
      case 'brief':
        return `<p>${esc(scenario(workFor(s, s.view.task)?.scenarioId ?? 'A-104').brief)}</p><p>Fictional practice operator. Permission to send this existing prepared referral is supplied for this exercise only.</p>${btn('lesson-back', 'Return to record', '', 'class="av-primary"')}`;
      case 'history':
        return this.historyMarkup();
      case 'settings':
        return this.settingsMarkup();
      case 'map':
        return this.mapMarkup();
      case 'help': {
        const task = nextEncounter(s),
          e = encounter(task, s.attempt?.work.scenarioId),
          level = Math.min(4, (s.hints[task] ?? 0) + 1),
          direction = this.pipDirection(),
          activeAttempt = !!s.attempt && !s.attempt.result;
        return `<div class="av-pip-intro"><canvas class="av-pip-portrait" width="32" height="32" aria-label="Pip, a small space otter" role="img"></canvas><div><p class="av-pip-speech ${this.feedback ? 'av-feedback' : ''}" role="status">${esc(this.feedback || direction.text)}</p>${activeAttempt ? `<small>${e.hints[level - 1].independenceImpact === 'supported' ? 'The next stronger hint records supported assistance.' : 'Navigation guidance keeps independent credit.'}</small>` : ''}</div></div><div class="av-help-actions">${btn('pip-guide', direction.label, direction.kind, 'class="av-primary"')}${btn('hint', `Hint ${level}`)}${btn('lesson', `Worked lesson${activeAttempt ? '<small>Records supported assistance</small>' : ''}`, e.lessonId)}${btn('hello', 'Pet Pip')}</div>${this.helpReturn ? btn('back-help', 'Back to my case file', '', 'class="av-text-button"') : ''}`;
      }
      case 'pilot':
        return `<div class="av-crew-dialogue"><canvas class="av-crew-portrait" width="32" height="36" aria-label="Station crew member" role="img"></canvas><p>${esc(this.feedback || (s.location === 'hub' ? 'We have a prepared referral waiting at ICCM. Set your destination at the dispatch console, then bring Pip to the boarding hatch. The receiving crew needs your help with the missing handoff.' : s.view.task === 'F01' ? 'Your next prepared record is ready. Complete its handoff and show us the evidence. Pip can help if you ask.' : 'Start at the source shelf. Find the guide for this task and date, then compare the prepared record with its brief at the Records console.'))}</p></div><div class="av-actions">${btn('map', 'Find a workstation')}${btn('help', 'Talk to Pip')}</div>`;
      case 'complete':
        return `<p class="av-completion">✓ Dispatch acknowledged</p><p>${attemptLabel(s)} · ${esc(s.attempt?.work.scenarioId)}. The prepared referral’s handoff is verified.</p><p>${esc(REVIEW.claim)}</p><div class="av-actions">${btn('review', 'Review mission', '', 'class="av-primary"')}${btn('return-hub', 'Return to hub')}${btn('retry', s.history.some((a) => a.work.scenarioId === 'C-318') ? 'Repeat for practice' : 'Try a fresh assignment')}</div>`;
      case 'transfer':
        return `<p>Facilitator-only transfer probe. Use D-429 after the lesson without instruction or answer-revealing help. This record is excluded from ordinary play and practice generation.</p><p>Observe identification, Save/Send reasoning, completion, and verification. Ask the learner to explain their evidence. Export the adventure action record afterward.</p>${btn('transfer-start', 'Begin facilitated D-429 probe', '', 'class="av-primary"')}`;
      case 'restart':
        return `<p>This replaces your current Academy progress.</p><div class="av-confirm-actions">${btn('close', 'Keep playing', '', 'class="av-primary"')}${btn('restart-confirm', 'Start new adventure', '', 'class="av-danger"')}</div>`;
      default:
        return '';
    }
  }
  private render(revealCorrection = false) {
    if (!this.active) return;
    const s = this.state;
    this.root.style.setProperty('--av-scale', String(s.settings.textScale));
    this.root.classList.toggle('av-reduced', s.settings.reducedMotion);
    this.root.classList.toggle('av-reading', !!s.view.panel);
    this.renderHud();
    this.hud.inert = !!s.view.panel;
    const prior = this.panel.querySelector<HTMLElement>(':focus'),
      focusKey = prior?.dataset.av,
      focusValue = prior?.dataset.value,
      settingKey = prior?.dataset.setting;
    const previousScroll = this.panel.querySelector('.av-screen-' + s.view.panel)
      ? (this.panel.querySelector('.av-dialog-body')?.scrollTop ?? 0)
      : 0;
    const inputName = prior instanceof HTMLInputElement ? prior.name : undefined,
      inputValue = prior instanceof HTMLInputElement ? prior.value : undefined;
    if (!s.view.panel) {
      this.panel.innerHTML = '';
      this.panel.className = 'av-panel-host';
      this.world.inert = false;
      return;
    }
    this.world.inert = true;
    const panel = s.view.panel,
      conversation = ['help', 'pilot', 'complete'].includes(panel),
      learning = ['task', 'lesson', 'brief', 'field'].includes(panel);
    const taskTitles: Record<EncounterId, string> = {
      H01: 'Choose a destination',
      R01: 'Find your field guide',
      R02: 'Match the case file',
      R03: 'Find the missing handoff',
      P01: 'Connect the procedure',
      P02: 'Make the handoff',
      F01: s.attempt ? 'Match the new case file' : 'A new assignment',
      F02: 'Dispatch the referral',
      F03: 'Prove the handoff',
    };
    const titles: Record<string, string> = {
      field: 'Field assignments',
      task: taskTitles[s.view.task],
      help: 'Pip',
      pilot: this.speaker || 'Station crew',
      complete: 'Mission complete',
      lesson: 'Field lesson',
      journal: 'Case journal',
      sources: 'Field guide & sources',
      brief: 'Assignment brief',
      settings: 'Paused',
      map: s.location === 'hub' ? 'Flight control' : 'ICCM station',
      history: 'Previous assignments',
      transfer: 'Facilitated transfer probe',
      restart: 'Start a new adventure?',
    };
    this.panel.className = `av-panel-host ${conversation ? 'av-host-dialogue' : panel === 'restart' ? 'av-host-confirm' : panel === 'task' ? 'av-host-workbench' : 'av-host-reader'}`;
    const feedback =
      this.feedback && !['pilot', 'help', 'settings', 'restart', 'map'].includes(panel)
        ? `<div class="av-feedback ${this.decisionFeedback ? 'av-correction' : ''}" role="status"><p>${esc(this.feedback)}</p>${this.recovery ? btn('recover', { record: 'Open case files', target: 'Return to confirmed target', status: 'Inspect current status', brief: 'Read the brief', notifications: 'Inspect notification evidence' }[this.recovery], this.recovery) : this.decisionFeedback ? btn('resume-task', 'Keep working', '', 'class="av-text-button"') : ''}</div>`
        : '';
    let body = this.bodyMarkup();
    if (feedback) {
      const at = body.lastIndexOf('<div class="av-task-action">');
      body = at >= 0 ? body.slice(0, at) + feedback + body.slice(at) : body + feedback;
    }
    const progress =
      panel === 'task'
        ? `<div class="av-task-strip"><span>${s.view.task === 'H01' ? 'Flight control' : s.view.task.startsWith('R') ? 'Records' : s.view.task.startsWith('P') ? 'Practice' : 'Dispatch'} · ${ENCOUNTERS.indexOf(s.view.task) + 1} of 9</span><span class="av-attempt">${attemptLabel(s)}${s.attempt ? ' · ' + esc(s.attempt.work.scenarioId) : ''}</span></div>`
        : panel === 'lesson' && s.attempt
          ? `<p class="av-attempt av-small">${attemptLabel(s)} · ${esc(s.attempt.work.scenarioId)}</p>`
          : '';
    const tools =
      panel === 'task'
        ? `${btn('help', 'Ask Pip')}<details class="av-reference"><summary>Reference</summary><div>${btn('lesson', 'Worked lesson', encounter(s.view.task).lessonId, 'data-entry="response shortcut"')}${btn('sources', 'Sources')}</div></details>`
        : panel === 'lesson'
          ? btn('sources', 'Sources')
          : '';
    this.panel.innerHTML = `<section class="av-dialog av-screen-${panel}" role="dialog" aria-modal="true" aria-labelledby="av-dialog-title"><header><h2 id="av-dialog-title" tabindex="-1">${esc(titles[panel] ?? 'Case file')}</h2>${panel === 'restart' ? '' : btn('close', 'Close <kbd>Esc / B</kbd>', '', 'aria-label="Close window" class="av-window-close"')}</header>${progress}<div class="av-dialog-body">${body}</div>${learning ? `<footer><span>${panel === 'task' ? 'Fictional practice · 17 Nov 2026' : 'Offline learning resource'}</span><div>${tools}</div></footer>` : ''}${this.offer && panel === 'task' ? `<aside class="av-inline-nudge">Pip can point you to the next control. ${btn('offer-help', 'Ask Pip')}${btn('decline', 'No thanks')}</aside>` : ''}</section>`;
    const dialog = this.panel.querySelector('.av-dialog')!,
      scrollBody = dialog.querySelector<HTMLElement>('.av-dialog-body')!;
    const taskAction = panel === 'task' ? scrollBody.querySelector(':scope > .av-task-action') : null;
    if (taskAction) dialog.insertBefore(taskAction, dialog.querySelector('footer'));
    scrollBody.scrollTop = previousScroll;
    // A new correction is the last item in the reader. Reveal it without moving
    // the window, the fixed decision row or the learner's keyboard focus.
    if (revealCorrection && scrollBody.querySelector('.av-correction'))
      scrollBody.scrollTop = scrollBody.scrollHeight;
    if (focusKey)
      [...this.panel.querySelectorAll<HTMLElement>('[data-av]')]
        .find((n) => n.dataset.av === focusKey && n.dataset.value === focusValue)
        ?.focus({ preventScroll: true });
    else if (settingKey)
      [...this.panel.querySelectorAll<HTMLElement>('[data-setting]')]
        .find(
          (n) =>
            n.dataset.setting === settingKey && (!(n instanceof HTMLInputElement) || n.value === inputValue),
        )
        ?.focus({ preventScroll: true });
    else if (inputName)
      [...this.panel.querySelectorAll<HTMLInputElement>('input')]
        .find((n) => n.name === inputName && n.value === inputValue)
        ?.focus({ preventScroll: true });
    if (!this.panel.contains(document.activeElement))
      this.panel.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true });
    this.drawCanvases();
    this.observeVisible();
    this.panel
      .querySelector('.av-dialog-body')
      ?.addEventListener('scroll', () => this.observeVisible(), { passive: true });
  }

  private observeVisible() {
    if (this.state.view.panel !== 'task') return;
    const fields = this.visibleRecordFields();
    if (observe(this.state, this.state.view.task, fields)) this.save();
    const brief = this.panel.querySelector('.av-brief')?.getBoundingClientRect();
    const body = this.panel.querySelector('.av-dialog-body')?.getBoundingClientRect();
    if (
      brief &&
      brief.top >= Math.max(0, body?.top ?? 0) &&
      brief.bottom <= Math.min(window.innerHeight, body?.bottom ?? window.innerHeight) &&
      brief.width > 0
    ) {
      const w = workFor(this.state, this.state.view.task);
      if (w && !w.briefViewed) {
        w.briefViewed = true;
        this.save();
      }
    }
  }
  private visibleRecordFields() {
    return [...this.panel.querySelectorAll<HTMLElement>('[data-observe]')]
      .filter((node) => {
        const b = node.getBoundingClientRect();
        const container = this.panel.querySelector('.av-dialog-body')?.getBoundingClientRect();
        return (
          b.top >= Math.max(0, container?.top ?? 0) &&
          b.bottom <= Math.min(window.innerHeight, container?.bottom ?? window.innerHeight) &&
          b.width > 0
        );
      })
      .map((node) => node.dataset.observe as Field);
  }
  private drawCanvases() {
    const crew = this.panel.querySelector<HTMLCanvasElement>('.av-crew-portrait');
    const staff = this.scene?.textures?.get('adventure-staff').getSourceImage() as
      | CanvasImageSource
      | undefined;
    if (crew && staff) {
      const c = crew.getContext('2d')!;
      c.imageSmoothingEnabled = false;
      c.drawImage(staff, 192, this.speakerRole * 36 * 12, 32, 36, 0, 0, 32, 36);
    }
    const portrait = this.panel.querySelector<HTMLCanvasElement>('.av-pip-portrait');
    if (portrait)
      drawPip(portrait.getContext('2d')!, this.feedback.startsWith('Pip:') ? 'pet' : 'offer', 2, 0);
    const map = this.panel.querySelector<HTMLCanvasElement>('canvas.av-map');
    if (map) this.drawMap(map);
    const slide = this.panel.querySelector<HTMLCanvasElement>('.av-lesson-art');
    if (slide) {
      const c = slide.getContext('2d')!,
        step = this.state.journal.lessonSteps[this.state.view.lesson] ?? 0;
      c.imageSmoothingEnabled = false;
      c.fillStyle = '#152332';
      c.fillRect(0, 0, 320, 120);
      c.strokeStyle = '#94a8b5';
      c.lineWidth = 2;
      c.strokeRect(15, 15, 115, 90);
      c.strokeRect(190, 15, 115, 90);
      c.font = '16px Atkinson';
      c.fillStyle = '#e8ebd3';
      if (this.state.view.lesson !== 'referral-text') {
        const captions: Record<string, string[][]> = {
          'suite-text': [
            ['ORRbit suite', 'App Launcher', 'Open tools'],
            ['Library', 'ICCM', 'Guide / work'],
          ],
          'source-text': [
            ['Task & date', 'Source scope', 'Compare facts'],
            ['Nov 17, 2026', 'Referral guide', 'Dated task'],
          ],
          'identity-text': [
            ['Brief IDs', 'Record IDs', 'Compare all'],
            ['View fields', 'Confirm', 'Existing referral'],
          ],
        };
        const line = captions[this.state.view.lesson][Math.min(step, 1)];
        c.fillText(line[0], 25, 50);
        c.fillText(line[1], 200, 50);
        c.font = '13px Atkinson';
        c.fillText(line[2], 25, 80);
        c.fillStyle = '#d7b66b';
        c.fillRect(145, 55, 30, 6);
        return;
      }
      c.fillText(step === 0 ? 'BRIEF' : 'PREPARED', 25, 40);
      c.fillText(step < 2 ? 'Not sent' : 'Pending', 200, 65);
      c.fillStyle = '#d7b66b';
      c.fillRect(145, 55, 30, 6);
      c.fillRect(169, 49, 6, 18);
      c.fillStyle = '#e8ebd3';
      c.font = '13px Atkinson';
      c.fillText(['Match records', 'Save ≠ Send', 'Send handoff', 'Inspect both'][Math.min(step, 3)], 25, 75);
      if (step === 3) {
        c.fillStyle = '#6ac4cf';
        c.fillText('✓ Status', 200, 85);
        c.fillText('✓ Notifications', 200, 101);
      }
    }
  }
  private drawMap(canvas: HTMLCanvasElement) {
    drawAdventureMap(canvas, this.deck, this.state, this.path);
  }
  private renderHud() {
    const s = this.state,
      near = this.nearby();
    this.selectedTarget = Math.min(this.selectedTarget, Math.max(0, near.length - 1));
    const target = near[this.selectedTarget];
    const dockNeedsDestination =
      target?.kind === 'dock' && s.location === 'hub' && !s.completed.includes('H01');
    const place =
      s.location === 'hub'
        ? 'Academy · Flight control'
        : s.player.x >= 16 && s.player.x < 20
          ? 'ICCM · Concourse'
          : roomName(adventureRoom(s));
    const html = `<header class="av-top"><div class="av-location"><strong>${place}</strong><small>${s.location === 'hub' ? 'DEPARTURES / SHUTTLE 01' : 'ICCM / THE MISSING HANDOFF'}</small></div><nav aria-label="Adventure tools">${btn('journal', 'Journal <kbd>J</kbd>')}${btn('help', 'Pip <kbd>H</kbd>')}${btn('settings', 'Menu <kbd>Esc</kbd>')}</nav></header>
      ${!s.view.panel && !s.travel ? `<button class="av-minimap" data-av="map" aria-label="Open station map"><canvas width="180" height="120"></canvas><span>Map <kbd>M</kbd></span></button><div class="av-bottom"><button class="av-goal" data-av="route-goal"><span class="av-goal-count">${s.completed.length.toString().padStart(2, '0')} / 09</span><span><strong>${esc(this.goalTitle())}</strong><span>${esc(this.goalText())}</span></span><span class="av-goal-go">Go</span></button><div class="av-context">${target ? btn('use', dockNeedsDestination ? 'Shuttle · set destination at flight control' : `<span class="av-key">E / A</span> ${esc(target.label)}`, '', dockNeedsDestination ? 'disabled' : '') : '<span>Walk · WASD / arrows &nbsp; Interact · E</span>'}${near.length > 1 ? btn('cycle', 'Switch target <kbd>F</kbd>') : ''}</div></div>` : ''}
      ${s.travel && !s.view.panel ? `<section class="av-travel" aria-label="Shuttle journey"><div><strong>SHUTTLE 01 → ${s.travel.to === 'iccm' ? 'ICCM' : 'FLIGHT CONTROL'}</strong><p data-journey-phase>${journeyFrame(s.travel).label}</p></div>${btn('skip-travel', 'Arrive now', '', 'class="av-quiet"')}</section>` : ''}
      <div class="av-notices">${this.storageNotice ? `<aside class="av-storage" role="status">${esc(this.storageNotice)} ${btn('export', 'Export save')}</aside>` : ''}
      ${this.offer && !s.view.panel ? `<aside class="av-nudge" aria-label="Pip’s suggestion"><span>Need a hint? You can ask me.</span>${btn('offer-help', 'Ask Pip')}${btn('decline', 'No thanks')}</aside>` : ''}
      ${this.feedback && performance.now() < this.toastUntil && !s.view.panel && !s.travel ? `<p class="av-toast av-feedback" role="status">${esc(this.feedback)}</p>` : ''}</div>`;
    if (html === this.lastHud) return;
    this.lastHud = html;
    const focused = this.hud.querySelector<HTMLElement>(':focus')?.dataset.av;
    this.hud.innerHTML = html;
    if (focused)
      this.hud.querySelector<HTMLElement>(`[data-av="${focused}"]`)?.focus({ preventScroll: true });
    const map = this.hud.querySelector<HTMLCanvasElement>('.av-minimap canvas');
    if (map) this.drawMap(map);
    this.drawTravel();
  }
  private drawTravel() {
    const label = this.hud.querySelector('[data-journey-phase]');
    if (label && this.state.travel) {
      const text = journeyFrame(this.state.travel).label;
      if (label.textContent !== text) {
        label.textContent = text;
        this.announce(text);
      }
    }
  }
  private arrival() {
    this.deck = adventureDeck(this.state.location);
    syncDoors(this.deck, this.state, 1);
    this.path = [];
    this.petPath = [];
    this.pendingObject = undefined;
    this.feedback =
      this.state.location === 'iccm'
        ? 'Arrived at ICCM with Pip. The records bay is northwest; the return dock stays available.'
        : 'Welcome back to the Academy hub.';
    this.toastUntil = performance.now() + 6000;
    this.announce(this.feedback);
    this.lastLocation = this.state.location;
    this.save();
    this.render();
  }
  private keydown = (e: KeyboardEvent) => {
    if (!this.active || this.menu.active) return;
    this.input();
    if (e.code === 'F1') {
      e.preventDefault();
      this.action('help', '', this.root);
      return;
    }
    if (this.state.view.panel) {
      if (e.repeat && e.key === 'Enter') {
        e.preventDefault();
        return;
      }
      if (e.code === 'Escape') {
        e.preventDefault();
        this.closePanel();
        return;
      }
      if (e.key === 'Tab') {
        const nodes = this.focusables();
        const i = nodes.indexOf(document.activeElement as HTMLElement);
        if (e.shiftKey && i <= 0) {
          e.preventDefault();
          nodes.at(-1)?.focus();
        } else if (!e.shiftKey && (i === nodes.length - 1 || i < 0)) {
          e.preventDefault();
          nodes[0]?.focus();
        }
      }
      return;
    }
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (e.repeat && ['KeyE', 'KeyF', 'KeyH', 'KeyJ', 'KeyM', 'Escape'].includes(e.code)) return;
    if (e.code === 'KeyE') this.use();
    else if (e.code === 'KeyF') this.action('cycle', '', this.root);
    else if (e.code === 'KeyH') this.action('help', '', this.root);
    else if (e.code === 'KeyJ') this.openPanel('journal');
    else if (e.code === 'KeyM') this.openPanel('map');
    else if (e.code === 'Escape') this.openPanel('settings');
    else this.keys.add(e.code);
  };
  private focusables() {
    return [
      ...this.panel.querySelectorAll<HTMLElement>(
        'button:not(:disabled),input:not(:disabled),a[href],summary',
      ),
    ].filter((e) => e.getBoundingClientRect().width > 0);
  }
  private pad(now: number) {
    const p = navigator.getGamepads?.()[0];
    if (!p) return { x: 0, y: 0 };
    const buttons = [0, 1, 5, 9].filter((id) => p.buttons[id]?.pressed);
    if (buttons.length && !this.padHeld) {
      this.input();
      if (buttons.includes(9)) this.state.view.panel ? this.closePanel() : this.openPanel('settings');
      else if (buttons.includes(1) && this.state.view.panel) this.closePanel();
      else if (buttons.includes(5) && !this.state.view.panel) this.action('cycle', '', this.root);
      else if (buttons.includes(0)) {
        if (this.state.view.panel) (document.activeElement as HTMLElement)?.click();
        else this.use();
      }
    }
    this.padHeld = buttons.length > 0;
    const x =
        (p.axes[0] > 0.35 || p.buttons[15]?.pressed ? 1 : 0) -
        (p.axes[0] < -0.35 || p.buttons[14]?.pressed ? 1 : 0),
      y =
        (p.axes[1] > 0.35 || p.buttons[13]?.pressed ? 1 : 0) -
        (p.axes[1] < -0.35 || p.buttons[12]?.pressed ? 1 : 0);
    if (x || y) {
      this.input();
      if (this.state.view.panel && now > this.padAt) {
        const nodes = this.focusables(),
          i = nodes.indexOf(document.activeElement as HTMLElement);
        nodes[(i + (x < 0 || y < 0 ? -1 : 1) + nodes.length) % nodes.length]?.focus();
        this.padAt = now + 220;
      }
    }
    return this.state.view.panel ? { x: 0, y: 0 } : { x, y };
  }
  private frame = (now: number) => {
    if (!this.active) return;
    const dt = Math.min(0.05, (now - (this.last || now)) / 1000);
    this.last = now;
    if (this.menu.active || document.hidden) {
      this.raf = requestAnimationFrame(this.frame);
      return;
    }
    const s = this.state,
      pad = this.pad(now);
    let moved = 0;
    if (s.travel && !s.view.panel) {
      this.drawTravel();
      if (advanceTravel(s, dt)) this.arrival();
      else {
        const timer = this.hud.querySelector('[data-travel-seconds]');
        if (timer) timer.textContent = String(Math.ceil(8 - s.travel.elapsed));
      }
    } else if (!s.view.panel && !s.travel) {
      syncDoors(this.deck, s, dt);
      const dx =
          pad.x +
          (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0) -
          (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0),
        dy =
          pad.y +
          (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0) -
          (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0);
      const before = { ...s.player };
      if (dx || dy) {
        this.path = [];
        this.pendingObject = undefined;
        const len = Math.hypot(dx, dy),
          step = 3.8 * dt,
          nx = s.player.x + (dx / len) * step,
          ny = s.player.y + (dy / len) * step;
        if (walkable(this.deck, nx, s.player.y)) s.player.x = nx;
        if (walkable(this.deck, s.player.x, ny)) s.player.y = ny;
      } else moved = moveAlong(this.deck, s.player, this.path, 3.8 * dt);
      const mx = s.player.x - before.x,
        my = s.player.y - before.y;
      moved = Math.hypot(mx, my);
      if (moved > 0.001) s.player.facing = Math.abs(mx) > Math.abs(my) ? (mx > 0 ? 1 : 3) : my > 0 ? 2 : 0;
      if (this.pendingObject && this.path.length === 0) {
        const o = objects(s).find((o) => o.id === this.pendingObject);
        this.pendingObject = undefined;
        if (o) this.use(o);
      }
    }
    // Pet movement uses the very same walkable deck and pathfinder as the player.
    if (!s.travel) {
      this.petTick -= dt;
      if (this.petTick <= 0) {
        const goal = s.view.panel
          ? parkingPoint(this.deck, s)
          : Math.hypot(s.pet.x - s.player.x, s.pet.y - s.player.y) > 1.9
            ? s.player
            : parkingPoint(this.deck, s);
        this.petPath = route(this.deck, s.pet, goal);
        this.petTick = 0.35;
      }
      const distance = Math.hypot(s.pet.x - s.player.x, s.pet.y - s.player.y),
        before = { ...s.pet };
      if (s.view.panel || distance > 1.7)
        moveAlong(this.deck, s.pet, this.petPath, (distance > 3 ? 5 : 3.8) * dt);
      const dx = s.pet.x - before.x,
        dy = s.pet.y - before.y;
      if (Math.hypot(dx, dy) > 0.001)
        s.pet.facing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : dy > 0 ? 2 : 0;
    }
    this.scene?.setMoving(moved);
    const protectedPanel = s.view.panel !== null && s.view.panel !== 'task';
    if (
      nudgeEligible(
        s,
        adventureRoom(s),
        !protectedPanel &&
          !s.travel &&
          document.hasFocus() &&
          !(
            document.activeElement instanceof HTMLTextAreaElement ||
            (document.activeElement instanceof HTMLInputElement &&
              ['text', 'search', 'email', 'number', 'password'].includes(document.activeElement.type))
          ),
        now - this.lastInput <= 30_000,
        dt,
      )
    ) {
      this.offer = true;
      this.scene?.petAction('offer');
      this.render();
      this.save();
    }
    const near = this.nearby()
      .map((o) => o.id)
      .join();
    if (near !== this.lastTarget) {
      this.lastTarget = near;
      this.selectedTarget = 0;
      this.renderHud();
    }
    if (now - this.lastSave > 1000) {
      this.lastSave = now;
      this.save();
      this.renderHud();
      const map = this.hud.querySelector<HTMLCanvasElement>('.av-minimap canvas');
      if (map) this.drawMap(map);
    }
    this.raf = requestAnimationFrame(this.frame);
  };
}
