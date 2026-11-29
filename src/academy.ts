import './academy.css';
import { orbitalDeck } from './orbital-deck';
import { ORRBI_SOURCE, orrbiCrewCanvas, orrbiPortrait } from './orrbi';
import { fieldRewardMessage, type FieldReward } from './space-training';
import type { StationAssignmentSummary } from './station-assignment';
import { STATION_ART, stationDeckCanvas, type StationArt } from './station-kit';
import {
  CHAPTERS,
  KNOWLEDGE,
  SOURCES,
  PACK_VERSION,
  PACK_DATE,
  TRACKS,
  searchKnowledge,
  type CrewRole,
  type Track,
  type Question,
} from './academy-content';
import {
  ACADEMY_KEY,
  freshProgress,
  readProgress,
  unlocked,
  qualified,
  createAssessment,
  answerAssessment,
  finishAssessment,
  choices,
  campaignObjective,
  type AcademyProgress,
  type Assessment,
} from './academy-engine';
const esc = (v: unknown) =>
  String(v).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
  );
const button = (action: string, label: string, extra = '') =>
  `<button type="button" data-academy="${action}" ${extra}>${label}</button>`;
type Panel =
  | 'briefing'
  | 'ask'
  | 'lesson'
  | 'demo'
  | 'practice'
  | 'test'
  | 'result'
  | 'log'
  | 'files'
  | 'settings'
  | 'transmission';
export class Academy {
  active = false;
  private root = document.createElement('div');
  private progress: AcademyProgress = freshProgress();
  private mode: 'free' | 'story' = 'free';
  private role: CrewRole = 'seeker';
  private chapter = 0;
  private launcher = true;
  private launcherOptions = false;
  private panel: Panel = 'briefing';
  private step = 0;
  private practiceAnswer: boolean | null = null;
  private hint = false;
  private question = '';
  private message = '';
  private assessment: Assessment | null = null;
  private pendingAssessments = new Map<string, Assessment>();
  private practiced = new Set<string>();
  private incoming: Question | null = null;
  private fieldRequest = '';
  private fieldComplete: (() => void) | null = null;
  private priorFocus: HTMLElement | null = null;
  private reduced = false;
  private textScale = 1;
  private padHeld = false;
  private padAt = 0;
  constructor(
    private onOpen: () => void,
    private onClose: () => void,
    private onLaunch: (mode: 'free' | 'story', role: CrewRole, chapter: number) => void,
    private onReward: () => FieldReward,
    private onResume: () => void,
    private onPreferences: (settings: { reducedMotion: boolean; textScale: number }) => void,
    private onChallenges: () => void,
    private onFieldAssignment: (verify: boolean) => StationAssignmentSummary,
  ) {
    this.root.id = 'academy';
    this.root.className = 'academy';
    this.root.hidden = true;
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-modal', 'true');
    this.root.setAttribute('aria-label', 'ORRbit field training');
    document.body.append(this.root);
    try {
      this.progress = readProgress(localStorage.getItem(ACADEMY_KEY));
    } catch {
      this.message = 'The Academy record could not be read. Earlier travel saves are separate.';
    }
    this.root.addEventListener('click', (e) => {
      const el = (e.target as Element).closest<HTMLElement>('[data-academy]');
      if (!el || el.matches(':disabled')) return;
      e.preventDefault();
      e.stopPropagation();
      this.act(el.dataset.academy!, el);
    });
    this.root.addEventListener('submit', (e) => {
      if ((e.target as HTMLElement).id !== 'academy-ask') return;
      e.preventDefault();
      e.stopPropagation();
      this.ask(String(new FormData(e.target as HTMLFormElement).get('question') ?? ''));
    });
    this.root.addEventListener('change', (e) => {
      const el = e.target as HTMLInputElement;
      if (el.name === 'academy-track' && Object.hasOwn(TRACKS, el.value)) {
        this.progress.track = el.value as Track;
        this.chapter = this.nextChapter();
        this.save();
        this.render();
        this.root.querySelector<HTMLSelectElement>('[name="academy-track"]')?.focus();
      }
      if (el.name === 'academy-motion') {
        this.reduced = el.checked;
        this.onPreferences({ reducedMotion: this.reduced, textScale: this.textScale });
        this.render();
      }
      if (el.name === 'academy-scale') {
        this.textScale = Number(el.value);
        this.onPreferences({ reducedMotion: this.reduced, textScale: this.textScale });
        this.render();
      }
      if (el.id === 'academy-import' && el.files?.[0]) void this.import(el.files[0]);
    });
    this.root.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        e.preventDefault();
        if (this.launcher && this.launcherOptions) this.act('title-play', this.root);
        else this.close();
      }
      if (e.key === 'Tab') {
        const n = this.focusables();
        if (e.shiftKey && document.activeElement === n[0]) {
          e.preventDefault();
          n.at(-1)?.focus();
        } else if (!e.shiftKey && document.activeElement === n.at(-1)) {
          e.preventDefault();
          n[0]?.focus();
        }
      }
    });
  }
  open(settings: { reducedMotion: boolean; textScale: number }) {
    this.launcher = true;
    this.launcherOptions = false;
    this.begin(settings);
  }
  openTerminal(
    settings: { reducedMotion: boolean; textScale: number },
    mode: 'free' | 'story',
    role: CrewRole,
    chapter: number,
    panel: Panel = 'briefing',
  ) {
    this.launcher = false;
    this.mode = mode;
    this.role = role;
    this.chapter = mode === 'story' && panel === 'briefing' ? this.objective(role) : chapter;
    this.panel = panel;
    this.message = '';
    this.fieldComplete = null;
    this.begin(settings);
  }
  openFieldChallenge(
    settings: { reducedMotion: boolean; textScale: number },
    mode: 'free' | 'story',
    role: CrewRole,
    chapter: number,
    complete: () => void,
    request = '',
  ) {
    this.launcher = false;
    this.mode = mode;
    this.role = role;
    this.chapter = mode === 'story' ? this.objective(role) : chapter;
    this.panel = 'transmission';
    this.message = '';
    this.practiceAnswer = null;
    this.fieldComplete = complete;
    this.fieldRequest = request;
    const pool = CHAPTERS[this.chapter].questions.length
      ? CHAPTERS[this.chapter].questions
      : CHAPTERS[5].questions;
    this.incoming = pool[Math.floor(Math.random() * pool.length)];
    this.begin(settings);
  }
  private begin(settings: { reducedMotion: boolean; textScale: number }) {
    this.priorFocus = document.activeElement as HTMLElement;
    this.reduced = settings.reducedMotion;
    this.textScale = settings.textScale;
    this.active = true;
    document.body.classList.add('training-open');
    this.root.hidden = false;
    document.getElementById('app')!.inert = true;
    this.onOpen();
    this.render();
  }
  close() {
    this.active = false;
    document.body.classList.remove('training-open');
    this.root.hidden = true;
    document.getElementById('app')!.inert = false;
    this.onClose();
    this.priorFocus?.focus();
  }
  private focusables() {
    return [
      ...this.root.querySelectorAll<HTMLElement>('button:not(:disabled),a,input,select,summary'),
    ].filter((el) => el.getBoundingClientRect().width > 0);
  }
  private nextChapter() {
    return campaignObjective(this.progress, this.role);
  }
  objective(role: CrewRole) {
    return campaignObjective(this.progress, role);
  }
  fieldPracticeComplete(role: CrewRole) {
    return !!this.progress.fieldPractice?.[role];
  }
  recordFieldPractice(role: CrewRole, legacy = false) {
    (this.progress.fieldPractice ??= {})[role] = {
      at: new Date().toISOString(),
      ...(legacy ? { legacy: true } : {}),
    };
    this.save();
  }
  private canResume() {
    try {
      return !!localStorage.getItem('last-stop-space-training-v1');
    } catch {
      return false;
    }
  }
  private save() {
    try {
      localStorage.setItem(ACADEMY_KEY, JSON.stringify(this.progress));
    } catch {
      this.message = 'Storage is unavailable. Export your training record to keep it.';
    }
  }
  private async import(file: File) {
    try {
      if (file.size > 200000) throw new Error('Choose an Academy record smaller than 200 KB.');
      const p = readProgress(await file.text());
      for (const role of ['seeker', 'hider'] as CrewRole[])
        Object.assign(p.completed[role], this.progress.completed[role]);
      Object.assign((p.fieldPractice ??= {}), this.progress.fieldPractice);
      this.progress = p;
      this.save();
      this.message = 'Training record imported.';
    } catch (e) {
      this.message = e instanceof Error ? e.message : 'The record could not be read.';
    }
    this.render();
  }
  private source(id: string) {
    const s = SOURCES[id];
    return `<details class="ac-source"><summary>Reference: ${esc(s.title)} · ${s.date}</summary><p>${esc(s.status)}</p><a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">Open source</a></details>`;
  }
  private track() {
    return `<label class="ac-track">Learning track<select name="academy-track">${Object.entries(TRACKS)
      .map(
        ([id, t]) =>
          `<option value="${id}" ${id === this.progress.track ? 'selected' : ''}>${t.name}</option>`,
      )
      .join('')}</select></label>`;
  }
  private answers(q: Question, action: string, disabled = false, seed = 0) {
    return `<div class="ac-answers">${choices(q, seed)
      .map((text) => button(action, esc(text), `data-answer="${esc(text)}" ${disabled ? 'disabled' : ''}`))
      .join('')}</div>`;
  }
  private assessmentStart(mixed = false) {
    this.message = '';
    if (this.mode === 'story' && !unlocked(this.progress, this.role, this.chapter)) {
      this.message =
        'Complete the preceding chapter in this role first. Free Flight lets you practice any topic.';
      this.render();
      return;
    }
    const attemptKey = `${this.mode}-${this.progress.track}-${this.role}-${mixed ? 9 : this.chapter}`;
    this.assessment =
      this.pendingAssessments.get(attemptKey) ??
      createAssessment(
        this.progress,
        this.role,
        mixed ? 9 : this.chapter,
        !!this.progress.completed[this.role][this.chapter],
      );
    this.pendingAssessments.set(attemptKey, this.assessment);
    this.panel = 'test';
    this.save();
    this.render();
  }
  private ask(text: string) {
    this.message = '';
    this.question = text.trim().slice(0, 600);
    const hits = searchKnowledge(this.question);
    if (/\b(test|quiz|challenge)\b/i.test(text)) {
      if (hits[0] && !/everything|mixed|all/i.test(text)) this.chapter = hits[0].chapter;
      this.assessmentStart(/everything|mixed|all/i.test(text));
      return;
    }
    if (/show|walk me|let me try|practice/i.test(text) && hits[0]) {
      this.chapter = hits[0].chapter;
      this.panel = /practice|let me try/i.test(text) ? 'practice' : 'demo';
      const draft = this.progress.practice?.[`${this.role}-${this.chapter}-${this.panel}`];
      this.step = draft?.step ?? 0;
      this.practiceAnswer = draft?.answer ?? null;
      this.hint = draft?.hint ?? false;
    } else this.panel = 'ask';
    this.render();
  }
  private act(action: string, el: HTMLElement) {
    if (action === 'field-practice') {
      this.close();
      return;
    }
    if (action === 'verify-field-practice') {
      const result = this.onFieldAssignment(true);
      this.message =
        result.error ??
        'Station field practice verified. The shared maintenance route is open. Your curriculum assessment remains separate.';
      this.render();
      return;
    }
    if (
      [
        'chapter',
        'ask',
        'lesson',
        'log',
        'files',
        'settings',
        'briefing',
        'demo',
        'practice',
        'next-chapter',
      ].includes(action)
    )
      this.message = '';
    if (action === 'resume') {
      this.close();
      this.onResume();
      return;
    }
    if (action === 'exit' || action === 'back') {
      this.close();
      return;
    }
    if (action === 'title-options' || action === 'title-play') {
      this.launcherOptions = action === 'title-options';
      this.render();
      if (!this.launcherOptions)
        this.root.querySelector<HTMLElement>('[data-academy="title-options"]')?.focus();
      return;
    }
    if (action === 'role') {
      this.role = el.dataset.value === 'hider' ? 'hider' : 'seeker';
      this.chapter = this.nextChapter();
      this.render();
      this.root.querySelector<HTMLElement>(`[data-academy="role"][data-value="${this.role}"]`)?.focus();
      return;
    }
    if (action === 'free' || action === 'story') {
      this.mode = action;
      this.chapter = this.nextChapter();
      this.close();
      this.onLaunch(action, this.role, this.chapter);
      return;
    }
    if (action === 'challenges') {
      this.close();
      this.onLaunch('free', this.role, this.nextChapter());
      this.onChallenges();
      return;
    }
    if (action === 'chapter') {
      const id = Number(el.dataset.value);
      if (CHAPTERS[id]) {
        this.chapter = id;
        this.panel = 'briefing';
        this.render();
      }
      return;
    }
    if (action === 'ask') {
      this.question = '';
      this.panel = 'ask';
      this.render();
      return;
    }
    if (action === 'ask-example') {
      this.ask(el.dataset.question ?? '');
      return;
    }
    if (['lesson', 'log', 'files', 'settings', 'briefing'].includes(action)) {
      if (action === 'briefing' && this.mode === 'story') this.chapter = this.nextChapter();
      this.panel = action as Panel;
      this.render();
      return;
    }
    if (action === 'demo' || action === 'practice') {
      const draft = this.progress.practice?.[`${this.role}-${this.chapter}-${action}`];
      this.step = draft?.step ?? 0;
      this.practiceAnswer = draft?.answer ?? null;
      this.hint = draft?.hint ?? false;
      this.panel = action;
      this.render();
      return;
    }
    if (action === 'hint') {
      this.hint = true;
      this.render();
      return;
    }
    if (action === 'retry') {
      this.practiceAnswer = null;
      this.hint = false;
      this.render();
      return;
    }
    if (action === 'practice-answer') {
      this.practiceAnswer = el.dataset.answer === CHAPTERS[this.chapter].procedure.steps[this.step].correct;
      this.render();
      return;
    }
    if (action === 'practice-next') {
      if (this.panel === 'practice' && this.practiceAnswer !== true) return;
      if (this.step < CHAPTERS[this.chapter].procedure.steps.length - 1) {
        this.step++;
        this.practiceAnswer = null;
        this.hint = false;
      } else {
        const independent = this.panel === 'practice';
        if (independent) this.practiced.add(`${this.role}-${this.chapter}`);
        delete this.progress.practice?.[`${this.role}-${this.chapter}-${this.panel}`];
        this.save();
        const reward = independent ? fieldRewardMessage(this.onReward()) : '';
        this.panel = 'briefing';
        this.message = independent
          ? `Practice complete. ${reward} Independent assessment records chapter mastery.`
          : 'Walkthrough complete. Try the procedure independently when you are ready.';
      }
      this.render();
      return;
    }
    if (action === 'test' || action === 'mixed') {
      this.assessmentStart(action === 'mixed');
      return;
    }
    if (action === 'answer' && this.assessment) {
      answerAssessment(this.assessment, el.dataset.answer ?? '');
      this.render();
      return;
    }
    if (action === 'test-next' && this.assessment?.answered) {
      const a = this.assessment;
      if (a.index < a.questions.length - 1) {
        a.index++;
        a.answered = false;
      } else {
        if (a.clean) {
          if (this.mode === 'story') finishAssessment(this.progress, a);
          this.message = fieldRewardMessage(this.onReward());
        }
        this.pendingAssessments.delete(`${this.mode}-${this.progress.track}-${a.role}-${a.chapter}`);
        this.save();
        this.panel = 'result';
      }
      this.render();
      return;
    }
    if (action === 'next-chapter') {
      this.chapter = this.nextChapter();
      this.panel = 'briefing';
      this.render();
      return;
    }
    if (action === 'transmission-answer' && this.incoming && this.practiceAnswer !== true) {
      this.practiceAnswer = el.dataset.answer === this.incoming.correct;
      if (this.practiceAnswer) {
        const callback = this.fieldComplete;
        this.fieldComplete = null;
        callback?.();
      }
      this.render();
      return;
    }
    if (action === 'review') {
      const n = TRACKS[this.progress.track].chapters.find(
        (i) => this.progress.completed[this.role][i] && !this.progress.reviewed[`${this.role}-${i}`],
      );
      if (n !== undefined) this.chapter = n;
      this.assessmentStart();
      return;
    }
    if (action === 'export') {
      const url = URL.createObjectURL(
          new Blob([JSON.stringify(this.progress, null, 2)], { type: 'application/json' }),
        ),
        a = document.createElement('a');
      a.href = url;
      a.download = `orrbit-training-${PACK_VERSION}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      this.message = 'Practice record exported.';
      this.render();
    }
  }
  private launcherMarkup() {
    const resume = this.canResume();
    let savedRole = 'Saved assignment';
    try {
      const saved = JSON.parse(localStorage.getItem('last-stop-space-training-v1') ?? 'null');
      if (saved)
        savedRole = `Saved ${saved.hider === 0 ? 'Hider' : 'Seeker'} · ${saved.training?.mode === 'story' ? 'Story Campaign' : 'Free Flight'}`;
    } catch {
      /* The save loader reports unreadable saves when opened. */
    }
    const content = this.launcherOptions
      ? `<section class="ac-title-options" aria-labelledby="ac-options-heading">${button('title-play', 'Back to play', 'class="ac-quiet"')}${this.track()}<p class="ac-small">Standard difficulty · Quick match format</p><h2>Controls</h2><dl class="ac-title-bindings"><div><dt>WASD</dt><dd>Move</dd></div><div><dt>E</dt><dd>Interact</dd></div><div><dt>H</dt><dd>Hide</dd></div><div><dt>M</dt><dd>Map</dd></div><div><dt>F1</dt><dd>Field manual</dd></div><div><dt>F2</dt><dd>Ask a question</dd></div><div><dt>Esc</dt><dd>Back / close</dd></div></dl><p class="ac-small ac-training-note">Fictional records · ${PACK_DATE} snapshot<br/>Policy-owner review pending.</p></section>`
      : `${resume ? `<div class="ac-saved-assignment">${button('resume', 'CONTINUE ASSIGNMENT<small>' + esc(savedRole) + '</small>', 'class="ac-primary"')}</div>` : ''}<section class="ac-new-assignment" aria-labelledby="ac-new-heading"><div class="ac-assignment-role"><h2 id="ac-new-heading">New assignment</h2><div class="ac-role-switch" role="group" aria-label="New assignment role" aria-describedby="ac-role-description">${button('role', 'SEEKER', `data-value="seeker" aria-pressed="${this.role === 'seeker'}"`)}${button('role', 'HIDER', `data-value="hider" aria-pressed="${this.role === 'hider'}"`)}</div></div><p id="ac-role-description" class="ac-role-help">${this.role === 'seeker' ? 'Follow clues. Find the hidden crew.' : 'Choose a station. Stay out of sight.'}</p><div class="ac-title-actions">${button('story', '<span>STORY CAMPAIGN</span><small>Learn through guided missions</small>', resume ? '' : 'class="ac-primary"')}${button('free', '<span>FREE FLIGHT</span><small>Explore and practice at your pace</small>')}${button('challenges', '<span>CHALLENGES</span><small>Short exercises, each with a set role</small>')}</div></section><footer class="ac-title-footer">${button('title-options', 'Training options', 'class="ac-quiet"')}${button('exit', 'Return to Last Stop', 'class="ac-quiet ac-exit"')}</footer><p class="ac-small ac-title-disclaimer">Fictional records only</p>`;
    return `<main class="ac-game-title"><canvas class="ac-title-canvas" aria-hidden="true"></canvas><div class="ac-title-crew" aria-hidden="true"><img src="${orrbiPortrait(0)}" width="128" height="144" alt=""/><img src="${orrbiPortrait(1)}" width="128" height="144" alt=""/><img src="${orrbiPortrait(2)}" width="128" height="144" alt=""/></div><div class="ac-game-menu">${this.launcherOptions ? '<h1 class="ac-options-heading" id="ac-options-heading" tabindex="-1">Training options</h1>' : '<h1>ORRBIT<span>ACADEMY</span></h1>'}${content}</div></main>`;
  }
  private async renderTitleArt() {
    const target = this.root.querySelector<HTMLCanvasElement>('.ac-title-canvas');
    if (!target) return;
    const image = (src: string) =>
      new Promise<HTMLImageElement | null>((resolve) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => resolve(null);
        img.src = src;
      });
    const entries = Object.entries(STATION_ART);
    const loaded = await Promise.all([
      image('/art/space/tiles.png'),
      ...entries.map(([, file]) => image('/art/space/station-kit/' + file)),
    ]);
    if (!target.isConnected || loaded.some((img) => !img)) return;
    const art = Object.fromEntries(entries.map(([key], i) => [key, loaded[i + 1]!])) as StationArt;
    const deck = stationDeckCanvas(orbitalDeck(), art, loaded[0]!, 0);
    target.width = deck.width;
    target.height = deck.height;
    target.getContext('2d')!.drawImage(deck, 0, 0);
    const crew = await image(ORRBI_SOURCE);
    if (crew && target.isConnected) {
      orrbiCrewCanvas(crew);
      this.root.querySelectorAll<HTMLImageElement>('.ac-title-crew img').forEach((el, i) => {
        el.src = orrbiPortrait(i);
      });
    }
  }
  private body() {
    const c = CHAPTERS[this.chapter];
    let title = c.title,
      body = '';
    if (this.panel === 'briefing') {
      const ready = this.practiced.has(`${this.role}-${this.chapter}`);
      body = `<p class="ac-chapter">Assignment ${this.chapter + 1} · ${this.role}</p><p>${esc(c.briefing)}</p><p class="ac-learning-route">Practice first. Pass the assessment to complete this assignment.</p><div class="ac-console-actions">${button('practice', ready ? 'PRACTICE AGAIN' : 'PRACTICE ASSIGNMENT', ready ? '' : 'class="ac-primary"')}${button('test', 'ASSESSMENT', ready ? 'class="ac-primary"' : '')}</div><details class="ac-study-menu"><summary>Study aids</summary><div class="ac-study-actions">${button('demo', 'Watch walkthrough', 'class="ac-quiet"')}${button('lesson', 'Read procedure', 'class="ac-quiet"')}</div></details>${this.source(c.source)}`;
    }
    if (this.panel === 'briefing' && this.mode === 'story' && !this.fieldPracticeComplete(this.role)) {
      const field = this.onFieldAssignment(false);
      body = `<section class="ac-field-assignment"><p class="ac-chapter">Station field practice · no time limit</p><h3>Open a maintenance route</h3><p>Collect parts, build a bypass kit and open the shared hatch. Return to the dock terminal to verify the passage. This practices station tools; the curriculum assessment is recorded separately.</p><ol>${field.steps.map((step) => `<li class="${step.done ? 'complete' : ''}">${step.done ? '✓ ' : ''}${esc(step.label)}</li>`).join('')}</ol><div class="ac-console-actions">${button('field-practice', 'RETURN TO STATION', 'class="ac-primary"')}${button('verify-field-practice', 'VERIFY OPEN ROUTE', field.nearby && field.steps.slice(0, 4).every((step) => step.done) ? '' : 'disabled')}</div></section><details class="ac-field-study"><summary>Curriculum study &amp; assessment</summary>${body}</details>`;
    }
    if (this.panel === 'lesson') {
      title = `Field guide: ${c.station}`;
      body =
        c.knowledge
          .map(
            (k) =>
              `<article class="ac-lesson"><h3>${esc(k.title)}</h3><p>${esc(k.text)}</p>${this.source(k.source)}</article>`,
          )
          .join('') + button('practice', 'PRACTICE THIS PROCEDURE');
    }
    if (this.panel === 'ask') {
      title = 'Field computer';
      const hits = searchKnowledge(this.question);
      body = `<form id="academy-ask"><label for="ac-question-input">Search the bundled field manual. Use fictional details only.</label><div class="ac-ask-input"><input id="ac-question-input" name="question" maxlength="600" autocomplete="off" value="${esc(this.question)}" placeholder="How do I send a Home Study referral?" required/><button class="ac-primary" type="submit">ASK</button></div></form>${this.question ? '' : `<details class="ac-examples"><summary>Example questions</summary><div class="ac-example-questions">${['What is ORRbit?', 'ICCM versus Portal', 'Walk me through a Home Study referral', 'Test me on permissions', 'Challenge me on everything'].map((q) => button('ask-example', esc(q), `data-question="${esc(q)}"`)).join('')}</div></details>`}${this.question ? `<section class="ac-answer-results" aria-live="polite"><h3>${hits.length ? 'Related guidance' : 'No supported answer in this pack'}</h3>${hits.length ? hits.map((k) => `<article class="ac-lesson"><h3>${esc(k.title)}</h3><p>${esc(k.text)}</p>${this.source(k.source)}</article>`).join('') : '<p>Try the application name or task. For an unresolved rule, check the current published guidance and ask its owner.</p>'}</section>` : `<details><summary>Browse the field manual</summary><div class="ac-topic-index">${KNOWLEDGE.map((k) => button('ask-example', esc(k.title), `data-question="${esc(k.title)}"`)).join('')}</div></details>`}`;
    }
    if (this.panel === 'demo' || this.panel === 'practice') {
      const p = c.procedure,
        q = p.steps[this.step],
        demo = this.panel === 'demo',
        effective = this.step + (demo || this.practiceAnswer === true ? 1 : 0);
      title = p.title;
      const response = demo
        ? `<div class="ac-demo-action"><strong>${esc(q.correct)}</strong><p>${esc(q.why)}</p></div>`
        : this.practiceAnswer === null
          ? this.answers(q, 'practice-answer', false, this.step + this.chapter)
          : this.practiceAnswer
            ? `<p class="ac-selected-answer">${esc(q.correct)}</p>`
            : '';
      const advance =
        demo || this.practiceAnswer === true
          ? button(
              'practice-next',
              this.step === p.steps.length - 1 ? 'FINISH PRACTICE' : 'NEXT STEP',
              'class="ac-primary"',
            )
          : this.practiceAnswer === false
            ? button('retry', 'TRY AGAIN', 'class="ac-primary"')
            : '';
      body = `<details class="ac-assignment-brief"><summary>Fictional assignment brief</summary><p>${esc(p.intro)}</p></details><div class="ac-procedure-work">${this.chapter === 5 ? `<dl class="ac-referral-record"><div><dt>Record</dt><dd>SIM-104</dd></div><div><dt>Sponsor</dt><dd>Training Sponsor B</dd></div><div><dt>Referral status</dt><dd>${effective >= 3 ? 'Pending' : effective >= 2 ? 'Not sent' : 'Preparation (simulation)'}</dd></div></dl>` : ''}<small>STEP ${this.step + 1} / ${p.steps.length}</small><h3>${esc(q.prompt)}</h3>${response}${!demo && this.practiceAnswer === null && !this.hint ? button('hint', 'Show hint', 'class="ac-quiet"') : ''}${this.hint && this.practiceAnswer === null ? `<p class="ac-hint">${esc(q.why)}</p>` : ''}${!demo && this.practiceAnswer !== null ? `<div class="ac-feedback ${this.practiceAnswer ? 'correct' : 'retry'}" role="status"><strong>${this.practiceAnswer ? 'STEP COMPLETE' : 'TRY ANOTHER ACTION'}</strong><p>${esc(q.why)}</p></div>` : ''}${advance}</div>${this.source(q.source)}`;
    }
    if (this.panel === 'test' && this.assessment) {
      const a = this.assessment,
        q = a.questions[a.index];
      title = 'Independent assignment';
      body = `<p class="ac-chapter">${this.role} · Check ${a.index + 1} of ${a.questions.length}</p><progress value="${a.index}" max="${a.questions.length}" aria-label="Assessment progress"></progress><h3 class="ac-question">${esc(q.prompt)}</h3>${a.answered ? '' : this.answers(q, 'answer', false, (this.progress.attempts[`${a.role}-${a.chapter}`] ?? 1) * 13 + a.index * 7)}${a.answered ? `<div class="ac-feedback ${a.lastCorrect ? 'correct' : 'retry'}" role="status"><strong>${a.lastCorrect ? 'CORRECT' : 'REVIEW THIS DECISION'}</strong><p>Supported action: ${esc(q.correct)}</p><p>${esc(q.why)}</p></div>${button('test-next', a.index === a.questions.length - 1 ? 'ASSIGNMENT RESULT' : 'CONTINUE', 'class="ac-primary"')}${this.source(q.source)}` : `<p class="ac-small">Finish independently without errors to record mastery.</p>${button('practice', 'Return to practice', 'class="ac-quiet"')}`}`;
    }
    if (this.panel === 'result' && this.assessment) {
      const a = this.assessment;
      title = a.clean
        ? this.mode === 'story' && !this.fieldPracticeComplete(this.role)
          ? 'Assessment passed · field practice remains'
          : 'Assignment complete'
        : 'Further practice required';
      body = `<p>${a.clean ? (this.mode === 'story' ? `Independent mastery recorded for ${esc(CHAPTERS[a.chapter].title)} as ${this.role}.` : 'Free Flight practice complete. Story Campaign records chapter mastery.') : 'This attempt has not recorded mastery. Review the decisions below and take a fresh assessment.'}</p>${!a.clean ? `<ul>${a.missed.map((m) => `<li>${esc(m)}</li>`).join('')}</ul>` : ''}<p class="ac-small">${qualified(this.progress) ? 'Both roles completed for your selected track. ' : ''}Practice record only. Covered content and role, not official certification.</p><div class="ac-console-actions">${a.clean ? (this.mode === 'story' && !this.fieldPracticeComplete(this.role) ? button('field-practice', 'CONTINUE STATION FIELD PRACTICE', 'class="ac-primary"') : button('next-chapter', 'NEXT ASSIGNMENT', 'class="ac-primary"')) : button('test', 'FRESH ASSESSMENT', 'class="ac-primary"')}${button('practice', 'FOCUSED PRACTICE')}${button('back', 'RETURN TO STATION', 'class="ac-quiet"')}</div>`;
    }
    if (this.panel === 'transmission' && this.incoming) {
      const q = this.incoming;
      title = this.role === 'hider' ? 'Incoming crew request' : 'Training check';
      body = `${this.fieldRequest ? `<p class="ac-request-context"><strong>${this.role === 'seeker' ? 'Clue requested' : 'Crew request'}</strong><span>${esc(this.fieldRequest)}</span></p>` : ''}<p class="ac-small">${this.role === 'seeker' ? 'Answer to send this clue request.' : 'Answer to reply and receive cards.'}</p><h3>${esc(q.prompt)}</h3>${this.practiceAnswer === null ? this.answers(q, 'transmission-answer', false, this.chapter) : this.practiceAnswer ? `<p class="ac-selected-answer">${esc(q.correct)}</p>` : ''}${this.practiceAnswer !== null ? `<div class="ac-feedback ${this.practiceAnswer ? 'correct' : 'retry'}" role="status"><strong>${this.practiceAnswer ? 'REQUEST RESOLVED' : 'REVIEW THE GUIDANCE'}</strong><p>${esc(q.why)}</p></div>${button(this.practiceAnswer ? 'back' : 'retry', this.practiceAnswer ? (this.role === 'seeker' ? 'VIEW CLUE' : 'CONTINUE') : 'TRY AGAIN', 'class="ac-primary"')}${this.source(q.source)}` : ''}`;
    }
    if (this.panel === 'log') {
      title = 'Training record';
      body = `<p class="ac-small">${esc(TRACKS[this.progress.track].name)}: complete the required chapters in both roles. Local practice record only.</p><div class="ac-record-table"><table><thead><tr><th scope="col">Assignment</th><th scope="col">Seeker</th><th scope="col">Hider</th></tr></thead><tbody>${CHAPTERS.map((c, i) => `<tr><th scope="row">${i + 1}. ${esc(c.title)}</th>${(['seeker', 'hider'] as CrewRole[]).map((role) => `<td>${this.progress.completed[role][i] ? 'MASTERED' : 'TO PRACTICE'}</td>`).join('')}</tr>`).join('')}</tbody></table></div><div class="ac-study-actions">${button('files', 'Import / export record', 'class="ac-quiet"')}${Object.keys(this.progress.completed[this.role]).length ? button('review', 'Review completed work', 'class="ac-quiet"') : ''}</div>`;
    }
    if (this.panel === 'log') {
      const field = this.progress.fieldPractice?.[this.role];
      body =
        `<p class="ac-small">Station field practice: ${field?.legacy ? 'carried forward from an earlier assignment' : field ? 'verified at the dock terminal' : 'not completed'}.</p>` +
        body;
    }
    if (this.panel === 'files') {
      title = 'Training record files';
      body = `<p>Keep a copy of your local practice record or import an earlier copy.</p>${button('export', 'EXPORT RECORD', 'class="ac-primary"')}<label class="ac-import-label">Import training record<input id="academy-import" type="file" accept=".json,application/json"/></label><p class="ac-small">Content ${PACK_VERSION}. Local editable practice record. Prior versions: ${this.progress.previousVersions.map(esc).join(', ') || 'none'}.</p>${button('log', 'View chapter progress', 'class="ac-quiet"')}`;
    }
    if (this.panel === 'settings') {
      title = 'Terminal settings';
      body = `<label class="ac-setting">Reduce motion<input type="checkbox" name="academy-motion" ${this.reduced ? 'checked' : ''}/></label><label class="ac-setting">Text size<select name="academy-scale">${[1, 1.2, 1.4].map((v) => `<option value="${v}" ${v === this.textScale ? 'selected' : ''}>${v * 100}%</option>`).join('')}</select></label>${this.track()}<p>WASD: move. E: interact. H: hide. M: transit map. F1: field manual. F2: ask a question. Tab and Enter operate this terminal. Escape closes it.</p><p class="ac-small">Research snapshot ${PACK_DATE}. Linked sources may require work sign-in. No live connection to work systems; no real case records.</p>`;
    }
    return { title, body };
  }
  private render() {
    if (this.panel === 'practice' || this.panel === 'demo') {
      const key = `${this.role}-${this.chapter}-${this.panel}`;
      const draft = { step: this.step, answer: this.practiceAnswer, hint: this.hint };
      this.progress.practice ??= {};
      if (JSON.stringify(this.progress.practice[key]) !== JSON.stringify(draft)) {
        this.progress.practice[key] = draft;
        this.save();
      }
    }
    this.root.classList.toggle('ac-reduced', this.reduced);
    this.root.classList.toggle('ac-launcher', this.launcher);
    this.root.style.setProperty('--ac-scale', String(this.textScale));
    if (this.launcher) {
      this.root.innerHTML = this.launcherMarkup();
      void this.renderTitleArt();
    } else {
      const { title, body } = this.body();
      const selected =
        this.panel === 'files'
          ? 'log'
          : ['ask', 'log', 'settings'].includes(this.panel)
            ? this.panel
            : 'briefing';
      const focused = ['practice', 'demo', 'test', 'result'].includes(this.panel);
      this.root.innerHTML = `<div class="ac-console-shade"><section class="ac-console ${this.panel === 'transmission' || focused ? 'ac-decision' : ''} ${focused ? 'ac-task' : ''}" aria-label="${esc(title)}"><header><h2 tabindex="-1"><img class="pocket-window-crew" src="${orrbiPortrait()}" alt="" width="26" height="30"/>${esc(title)}</h2>${button('back', this.panel === 'transmission' && this.practiceAnswer !== true ? 'CANCEL' : 'CLOSE')}</header>${
        this.panel === 'transmission'
          ? '<div class="ac-decision-status">Game paused</div>'
          : focused
            ? `<div class="ac-decision-nav">${button('briefing', 'Back to mission', 'class="ac-quiet"')}<span class="ac-pause-state">Game paused</span></div>`
            : `<nav class="ac-terminal-tabs" aria-label="Training sections">${[
                ['briefing', 'MISSION'],
                ['ask', 'ASK'],
                ['log', 'RECORD'],
                ['settings', 'SETTINGS'],
              ]
                .map(([action, label]) => button(action, label, `aria-pressed="${selected === action}"`))
                .join('')}<span class="ac-pause-state">Game paused</span></nav>`
      }<div class="ac-console-body">${this.message ? `<p class="ac-notice" role="status">${esc(this.message)}</p>` : ''}${body}</div></section></div>`;
    }
    this.root.querySelector<HTMLElement>('.ac-options-heading, h2')?.focus({ preventScroll: true });
    if (!this.root.contains(document.activeElement))
      this.root.querySelector<HTMLElement>('button')?.focus({ preventScroll: true });
  }
  tick(_dt: number) {
    if (!this.active) return;
    const p = navigator.getGamepads?.()[0];
    if (!p) return;
    const a = p.buttons[0]?.pressed,
      b = p.buttons[1]?.pressed;
    if ((a || b) && !this.padHeld) {
      if (b) {
        if (this.launcher && this.launcherOptions) this.act('title-play', this.root);
        else this.close();
      } else (document.activeElement as HTMLElement)?.click();
    }
    this.padHeld = !!(a || b);
    const d =
      p.axes[1] > 0.5 || p.buttons[13]?.pressed ? 1 : p.axes[1] < -0.5 || p.buttons[12]?.pressed ? -1 : 0;
    if (d && performance.now() > this.padAt) {
      const n = this.focusables(),
        i = n.indexOf(document.activeElement as HTMLElement);
      n[(i + d + n.length) % n.length]?.focus();
      this.padAt = performance.now() + 220;
    }
  }
}
