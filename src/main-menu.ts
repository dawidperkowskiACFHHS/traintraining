import { PACK_DATE, TRACKS, type CrewRole, type Track } from './academy-content';
import { ACADEMY_KEY, freshProgress, readProgress } from './academy-engine';
import { MenuScene, type MenuWorld } from './menu-scene';
import './shared-menu.css';
import './menu-setup.css';

const esc = (v: unknown) =>
  String(v).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
  );
const button = (action: string, label: string, extra = '') =>
  `<button type="button" data-academy="${action}" ${extra}>${label}</button>`;
const SELECTION_KEY = 'last-stop-menu-world-v1';
export interface MenuPreferences {
  reducedMotion: boolean;
  textScale: number;
}

/** The title needs no world, renderer, audio context or running match. */
export class MainMenu {
  active = false;
  role: CrewRole = 'seeker';
  onOpen = () => {};
  onClose = () => {};
  private root = document.createElement('div');
  private progress = freshProgress();
  private selected: MenuWorld = 'academy';
  private scene?: MenuScene;
  private backdropActive = false;
  private panel: 'options' | 'help' | null = null;
  private optionsView: 'practice' | 'learning' | 'records' = 'practice';
  private lastCommand = '';
  private busy = false;
  private failed = false;
  private raf = 0;
  private padHeld = false;
  private padDirection = '';
  private padAt = 0;
  private motion = matchMedia('(prefers-reduced-motion: reduce)');
  private preferences: MenuPreferences = { reducedMotion: false, textScale: 1 };
  private setupNodes: { node: HTMLElement; parent: Node; next: ChildNode | null }[] = [];
  get setupActive() {
    return this.setupNodes.length > 0;
  }
  get sharedActive() {
    return this.backdropActive;
  }
  constructor(private onAction: (action: string) => void) {
    this.root.id = 'main-menu';
    this.root.className = 'academy ac-launcher';
    this.root.hidden = true;
    this.root.tabIndex = -1;
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-modal', 'true');
    this.root.setAttribute('aria-label', 'Main menu');
    document.body.append(this.root);
    try {
      const saved = localStorage.getItem(SELECTION_KEY);
      if (saved === 'academy' || saved === 'classic') this.selected = saved;
    } catch {
      /* Selection remains available for the session. */
    }
    this.motion.addEventListener('change', () => this.applyPreferences());
    this.root.addEventListener('click', (e) => {
      const target = (e.target as Element).closest<HTMLElement>('[data-academy]');
      if (!target || this.busy || target.matches(':disabled')) return;
      e.preventDefault();
      e.stopPropagation();
      this.act(target.dataset.academy!);
    });
    this.root.addEventListener('change', (e) => {
      const input = e.target as HTMLInputElement;
      if (input.name === 'academy-role' && (input.value === 'seeker' || input.value === 'hider'))
        this.role = input.value;
      else if (input.name === 'academy-track' && Object.hasOwn(TRACKS, input.value)) {
        this.progress.track = input.value as Track;
        try {
          localStorage.setItem(ACADEMY_KEY, JSON.stringify(this.progress));
        } catch {
          this.notifyMenu('Storage is unavailable. Your learning track will last for this session.');
        }
      }
    });
    this.root.addEventListener('keydown', (e) => {
      if (!this.active) return;
      if (this.setupActive) return; // The existing journey form owns its native input and Back action.
      e.stopPropagation();
      if ((e.target as HTMLElement).matches('input') && e.key !== 'Tab' && e.key !== 'Escape') return;
      if (e.key === 'Escape') {
        e.preventDefault();
        if (!this.busy && this.panel) this.showPanel(null);
      } else if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.key)) {
        e.preventDefault();
        if (!this.busy) this.navigate(e.key);
      } else if (e.key === 'Tab') {
        const nodes = this.focusables();
        if (!nodes.length) e.preventDefault();
        else if (e.shiftKey && document.activeElement === nodes[0]) {
          e.preventDefault();
          nodes.at(-1)?.focus();
        } else if (!e.shiftKey && document.activeElement === nodes.at(-1)) {
          e.preventDefault();
          nodes[0]?.focus();
        }
      }
    });
    window.addEventListener('storage', () => {
      if (this.active) this.updateCommands();
    });
  }
  open(settings: MenuPreferences, focusAction?: string) {
    const wasOpen = this.active || this.backdropActive;
    const returningFromShared = this.backdropActive;
    this.backdropActive = false;
    this.root.inert = false;
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-modal', 'true');
    this.root.setAttribute('aria-label', 'Main menu');
    this.root.classList.remove('shared-backdrop-only');
    document.body.classList.remove('shared-menu-overlay');
    const returningFromSetup = this.setupActive;
    this.busy = this.failed = false;
    this.panel = null;
    try {
      this.progress = readProgress(localStorage.getItem(ACADEMY_KEY));
    } catch {
      /* Optional history. */
    }
    this.preferences = settings;
    this.active = true;
    this.root.hidden = false;
    document.body.classList.add('training-open');
    document.getElementById('app')!.inert = true;
    if (returningFromSetup || returningFromShared) {
      this.restoreSetup();
      if (returningFromShared) this.showPanel(null, false);
      this.applyPreferences();
      this.updateCommands();
      this.notifyMenu('');
      this.focusMenu(focusAction);
      return;
    }
    this.onOpen();
    this.root.innerHTML = this.markup();
    this.scene = new MenuScene(this.root);
    this.root.dataset.environment = 'hybrid';
    this.applyPreferences();
    this.updateCommands();
    this.notifyMenu('');
    this.focusMenu(focusAction);
    if (!wasOpen) this.raf = requestAnimationFrame(this.frame);
    performance.mark('main-menu-ready');
  }
  /** Keep the decorative camera running behind the runtime's shared dialogs. */
  showSharedBackdrop() {
    this.setLoading(false);
    this.showHybrid();
    this.active = false;
    this.backdropActive = true;
    this.root.inert = true;
    this.root.setAttribute('role', 'presentation');
    this.root.removeAttribute('aria-modal');
    this.root.removeAttribute('aria-label');
    this.root.classList.add('shared-backdrop-only');
    document.body.classList.add('shared-menu-overlay');
    document.getElementById('app')!.inert = false;
  }
  updatePreferences(settings: MenuPreferences) {
    this.preferences = settings;
    this.applyPreferences();
  }
  private focusMenu(focusAction?: string) {
    const aliases: Record<string, string> = {
      'classic-new': 'menu-new',
      'adventure-new': 'menu-new',
      'classic-resume': 'menu-continue',
      'adventure-resume': 'menu-continue',
      'classic-learn': 'menu-help',
      'title-options': 'menu-options',
    };
    const focus =
      focusAction === 'classic-new' && this.lastCommand === 'menu-options'
        ? 'menu-options'
        : focusAction
          ? (aliases[focusAction] ?? focusAction)
          : `select-${this.selected}`;
    this.root
      .querySelector<HTMLElement>(`[data-academy="${focus}"]:not(:disabled)`)
      ?.focus({ preventScroll: true });
    if (!this.root.contains(document.activeElement)) this.focusables()[0]?.focus();
    this.padHeld = true;
    this.padDirection = '';
  }
  /** Host the real setup overlay in the existing window, keeping the scenery and frame alive. */
  embedSetup() {
    if (this.setupActive) return;
    this.setLoading(false);
    const menuWindow = this.root.querySelector<HTMLElement>('.shared-game-menu')!;
    const host = this.root.querySelector<HTMLElement>('.shared-setup-host')!;
    for (const id of ['overlay', 'save-file']) {
      const node = document.getElementById(id)!;
      this.setupNodes.push({ node, parent: node.parentNode!, next: node.nextSibling });
      host.append(node);
    }
    host.hidden = false;
    menuWindow.classList.add('shared-setup');
    this.root.querySelector('.shared-menu-heading')!.textContent = 'LAST STOP';
    this.root.setAttribute('role', 'presentation');
    this.root.removeAttribute('aria-modal');
    this.root.removeAttribute('aria-label');
  }
  private restoreSetup() {
    if (!this.setupActive) return;
    for (const { node, parent, next } of this.setupNodes)
      parent.insertBefore(node, next?.parentNode === parent ? next : null);
    this.setupNodes = [];
    this.root.querySelector<HTMLElement>('.shared-setup-host')!.hidden = true;
    this.root.querySelector('.shared-game-menu')!.classList.remove('shared-setup');
    this.root.querySelector('.shared-menu-heading')!.textContent = 'GAME SELECT';
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-modal', 'true');
    this.root.setAttribute('aria-label', 'Main menu');
  }
  close() {
    this.restoreSetup();
    this.active = false;
    this.backdropActive = false;
    this.root.inert = false;
    this.root.classList.remove('shared-backdrop-only');
    document.body.classList.remove('shared-menu-overlay');
    cancelAnimationFrame(this.raf);
    if (this.root.contains(document.activeElement)) (document.activeElement as HTMLElement).blur();
    this.root.hidden = true;
    this.root.innerHTML = '';
    this.scene = undefined;
    this.busy = false;
    this.root.setAttribute('aria-busy', 'false');
    document.body.classList.remove('training-open');
    document.getElementById('app')!.inert = false;
    this.onClose();
  }
  setLoading(loading: boolean) {
    this.busy = loading;
    this.root.setAttribute('aria-busy', String(loading));
    this.root.querySelectorAll<HTMLInputElement>('button,input').forEach((el) => {
      el.disabled = loading;
    });
    if (!loading) this.updateCommands();
    this.notifyMenu(loading ? 'Opening…' : '');
  }
  loadFailed() {
    this.failed = true;
    this.setLoading(false);
    this.notifyMenu('The game could not load. Reload to try again; your saves are kept.');
    this.root.querySelector<HTMLElement>('[data-academy=reload]')?.focus();
  }
  notifyMenu(message: string) {
    if (!this.active) return false;
    const notice = this.root.querySelector<HTMLElement>('.ac-menu-notice')!;
    notice.innerHTML = `${esc(message)}${this.failed ? button('reload', 'Reload', 'class="ac-quiet"') : ''}`;
    notice.hidden = !message;
    return true;
  }
  private applyPreferences() {
    const reduced = this.preferences.reducedMotion || this.motion.matches;
    this.root.style.setProperty('--ac-scale', String(this.preferences.textScale));
    this.root.classList.toggle('ac-reduced', reduced);
    if (this.scene) this.scene.reduced = reduced;
  }
  private select(world: MenuWorld) {
    this.selected = world;
    try {
      localStorage.setItem(SELECTION_KEY, world);
    } catch {
      /* Session selection still works. */
    }
    this.root.dataset.environment = world;
    this.scene?.select(world);
    if (this.panel) this.showPanel(null, false);
    this.updateCommands();
    if (!this.root.contains(document.activeElement))
      this.root.querySelector<HTMLElement>(`[data-academy=select-${world}]`)?.focus();
  }
  private showHybrid() {
    this.root.dataset.environment = 'hybrid';
    this.scene?.select('hybrid');
  }
  private hasSave() {
    try {
      return this.selected === 'academy'
        ? !!localStorage.getItem('orrbit-academy-adventure-v1')
        : !!(localStorage.getItem('last-stop-match-v1') || localStorage.getItem('last-stop-match-v1-backup'));
    } catch {
      return false;
    }
  }
  private updateCommands() {
    for (const world of ['academy', 'classic'] as const)
      this.root
        .querySelector(`[data-academy=select-${world}]`)
        ?.setAttribute('aria-pressed', String(this.selected === world));
    const name = this.selected === 'academy' ? 'ORRbit Academy' : 'Last Stop';
    this.root.querySelector('.shared-commands')?.setAttribute('aria-label', `${name} commands`);
    const resume = this.root.querySelector<HTMLButtonElement>('[data-academy=menu-continue]');
    if (resume) {
      const focused = document.activeElement === resume;
      resume.disabled = this.busy || !this.hasSave();
      resume.textContent = this.selected === 'academy' ? 'Continue adventure' : 'Continue';
      // Keep the shared command positions stable while omitting an absent Academy save action.
      resume.style.visibility = this.selected === 'academy' && !this.hasSave() ? 'hidden' : '';
      if (focused && resume.disabled)
        this.root.querySelector<HTMLElement>('[data-academy=menu-new]')?.focus();
    }
    const newGame = this.root.querySelector<HTMLButtonElement>('[data-academy=menu-new]');
    if (newGame)
      newGame.textContent =
        this.selected === 'academy' ? (this.hasSave() ? 'New adventure' : 'Start adventure') : 'New game';
    const note = this.root.querySelector('.shared-save-note');
    if (note)
      note.textContent = this.hasSave() ? `${name} · Saved game available` : `${name} · No saved game yet`;
  }
  private act(action: string) {
    if (action === 'options-practice' || action === 'options-learning' || action === 'options-records') {
      this.optionsView = action.slice(8) as typeof this.optionsView;
      this.showPanel('options', false);
      this.root.querySelector<HTMLElement>(`[data-academy="${action}"]`)?.focus({ preventScroll: true });
      return;
    }
    if (action === 'select-academy' || action === 'select-classic') {
      this.select(action === 'select-academy' ? 'academy' : 'classic');
      return;
    }
    if (action === 'reload') {
      location.reload();
      return;
    }
    if (action === 'title-play') {
      this.showPanel(null);
      return;
    }
    if (action === 'menu-help' && this.selected === 'academy') {
      this.showPanel('help');
      return;
    }
    if (action === 'menu-options' && this.selected === 'academy') {
      this.showPanel('options');
      return;
    }
    if (action === 'export-previous' || action === 'export-history') {
      try {
        const key = action === 'export-previous' ? 'last-stop-space-training-v1' : ACADEMY_KEY;
        const raw = localStorage.getItem(key);
        if (!raw) {
          this.notifyMenu('No previous record is available.');
          return;
        }
        const url = URL.createObjectURL(new Blob([raw], { type: 'application/json' }));
        const link = document.createElement('a');
        link.href = url;
        link.download = key + '.json';
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      } catch {
        this.notifyMenu('The previous record could not be exported.');
      }
      return;
    }
    const routes: Record<string, string> =
      this.selected === 'academy'
        ? { 'menu-continue': 'adventure-resume', 'menu-new': 'adventure-new' }
        : {
            'menu-continue': 'classic-resume',
            'menu-new': 'classic-new',
            'menu-help': 'classic-learn',
            'menu-options': 'classic-new',
          };
    if (['game-settings', 'game-fullscreen', 'game-credits'].includes(action)) this.showHybrid();
    this.lastCommand = action;
    this.onAction(routes[action] ?? action);
  }
  private showPanel(panel: 'options' | 'help' | null, focus = true) {
    const previous = this.panel;
    this.panel = panel;
    this.root.querySelector('.shared-game-menu')!.classList.toggle('shared-information', !!panel);
    this.root.querySelector('.shared-menu-hint')!.firstChild!.textContent =
      panel === 'options' ? '← / → Categories ' : '← / → Choose game ';
    this.root.querySelector<HTMLElement>('.shared-commands')!.hidden = !!panel;
    const detail = this.root.querySelector<HTMLElement>('.shared-detail')!;
    detail.hidden = !panel;
    detail.innerHTML = panel
      ? `<div class="shared-detail-heading"><h2 tabindex="-1">${panel === 'help' ? 'How to play' : 'Academy options'}</h2>${button('title-play', 'Back', 'class="ac-quiet"')}</div>${
          panel === 'help'
            ? '<p>Help the crew complete a missing handoff. Visit the mission console, board the shuttle to ICCM, compare the prepared record with its brief, send it and verify the result.</p><p>Move: WASD / arrows / left stick. Use: E / A. Cycle nearby targets: F / RB. Journal: J. Map: M. Help with Pip: H. Menu: Escape / Start.</p><p>There is no time limit. Pip can offer reminders and hints. Progress saves after actions.</p>'
            : this.optionsMarkup()
        }`
      : '';
    if (focus)
      (panel
        ? detail.querySelector<HTMLElement>('h2')
        : this.root.querySelector<HTMLElement>(
            `[data-academy=menu-${previous === 'help' ? 'help' : 'options'}]`,
          )
      )?.focus({ preventScroll: true });
  }
  private optionsMarkup() {
    const views = { practice: 'Practice', learning: 'Learning', records: 'Records' };
    const content =
      this.optionsView === 'practice'
        ? `<p>Previous station practice. These assignments keep their own saves.</p><fieldset><legend>Field role</legend><div class="shared-option-choices">${(['seeker', 'hider'] as const).map((role) => `<label><input type="radio" name="academy-role" value="${role}" ${this.role === role ? 'checked' : ''}/> ${role === 'seeker' ? 'Seeker' : 'Hider'}</label>`).join('')}</div></fieldset><div class="shared-option-actions">${button('free', 'Explore stations', 'class="ac-quiet"')}${button('challenges', 'Short exercises', 'class="ac-quiet"')}</div>`
        : this.optionsView === 'learning'
          ? `<p>Choose a learning track for previous practice.</p><fieldset><legend>Learning track</legend><div class="shared-option-choices">${Object.entries(
              TRACKS,
            )
              .map(
                ([id, track]) =>
                  `<label><input type="radio" name="academy-track" value="${id}" ${this.progress.track === id ? 'checked' : ''}/> ${esc(track.name)}</label>`,
              )
              .join(
                '',
              )}</div></fieldset><p class="ac-small">Fictional practice · ${esc(PACK_DATE)} sources. Policy-owner review pending.</p>`
          : `<p>Earlier assignments and learning records are kept separately. They do not grant new practical evidence.</p><div class="shared-option-actions shared-record-actions">${button('resume', 'Continue previous assignment', 'class="ac-quiet"')}${button('export-previous', 'Export previous assignment', 'class="ac-quiet"')}${button('export-history', 'Export historical learning record', 'class="ac-quiet"')}</div>`;
    return `<nav class="shared-options-nav" aria-label="Academy options">${Object.entries(views)
      .map(([id, label]) => button(`options-${id}`, label, `aria-pressed="${this.optionsView === id}"`))
      .join('')}</nav><div class="shared-options-content">${content}</div>`;
  }
  private focusables() {
    return [...this.root.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled)')].filter(
      (el) => el.getBoundingClientRect().width > 0 && el.getClientRects().length > 0,
    );
  }
  private navigate(key: string) {
    if (key === 'ArrowLeft' || key === 'ArrowRight') {
      if (this.panel === 'options') {
        const views = ['practice', 'learning', 'records'];
        const index = views.indexOf(this.optionsView);
        this.act(`options-${views[(index + (key === 'ArrowLeft' ? 2 : 1)) % views.length]}`);
        return;
      }
      this.select(this.selected === 'academy' ? 'classic' : 'academy');
      if ((document.activeElement as HTMLElement)?.dataset.academy?.startsWith('select-'))
        this.root.querySelector<HTMLElement>(`[data-academy=select-${this.selected}]`)?.focus();
      return;
    }
    const nodes = this.focusables();
    const index = nodes.indexOf(document.activeElement as HTMLElement);
    const next =
      key === 'Home'
        ? nodes[0]
        : key === 'End'
          ? nodes.at(-1)
          : nodes[(index + (key === 'ArrowUp' ? -1 : 1) + nodes.length) % nodes.length];
    next?.focus();
    next?.scrollIntoView({ block: 'nearest' });
  }
  private markup() {
    return `<main class="ac-game-title"><canvas class="ac-title-canvas" width="960" height="600" aria-hidden="true"></canvas><div class="ac-game-menu shared-game-menu">
      <header class="shared-menu-header"><img src="/brand/shared-mark.svg" width="32" height="32" alt=""/><h1 class="shared-menu-heading">GAME SELECT</h1></header>
      <div class="shared-games" role="group" aria-label="Choose game world">
        ${(['academy', 'classic'] as const).map((world) => button(`select-${world}`, `<span class="shared-world-name">${world === 'academy' ? 'ORRbit Academy' : 'Last Stop'}</span><canvas class="shared-preview" data-preview="${world}" width="320" height="144" aria-hidden="true"></canvas>`, `class="shared-world" aria-pressed="${this.selected === world}"`)).join('')}
      </div>
      <div class="shared-command-area"><nav class="shared-commands" aria-label="Game commands">
        ${button('menu-continue', 'Continue', 'aria-describedby="shared-save-note"')}${button('menu-new', 'New game')}${button('menu-help', 'How to play')}${button('menu-options', 'Game options')}
        <p id="shared-save-note" class="shared-save-note" role="status"></p>
      </nav><section class="shared-detail" aria-label="Game information" hidden></section></div>
      <p class="ac-menu-notice" role="status" hidden></p>
      <footer class="ac-title-footer">${button('game-settings', 'Settings', 'class="ac-quiet"')}${button('game-fullscreen', 'Fullscreen', 'class="ac-quiet"')}${button('game-credits', 'Credits', 'class="ac-quiet"')}</footer>
      <p class="shared-menu-hint">← / → Choose game <span>↑ / ↓ Move</span><span>Enter / A Select</span></p>
      <div class="shared-setup-host" hidden></div>
    </div></main>`;
  }
  private frame = (now: number) => {
    if (!this.active && !this.backdropActive) return;
    if (!document.hidden) this.scene?.draw(now);
    if (this.setupActive || this.backdropActive) {
      this.raf = requestAnimationFrame(this.frame);
      return;
    }
    const pad = [...(navigator.getGamepads?.() ?? [])].find((pad) => pad?.connected);
    if (pad && !this.busy) {
      const a = pad.buttons[0]?.pressed,
        b = pad.buttons[1]?.pressed;
      if ((a || b) && !this.padHeld) {
        if (b && this.panel) this.showPanel(null);
        else if (a) (document.activeElement as HTMLElement)?.click();
      }
      this.padHeld = !!(a || b);
      const direction =
        pad.axes[0] > 0.5 || pad.buttons[15]?.pressed
          ? 'ArrowRight'
          : pad.axes[0] < -0.5 || pad.buttons[14]?.pressed
            ? 'ArrowLeft'
            : pad.axes[1] > 0.5 || pad.buttons[13]?.pressed
              ? 'ArrowDown'
              : pad.axes[1] < -0.5 || pad.buttons[12]?.pressed
                ? 'ArrowUp'
                : '';
      if (direction && (direction !== this.padDirection || now > this.padAt)) {
        this.navigate(direction);
        this.padAt = now + 220;
      }
      this.padDirection = direction;
    } else if (!pad) {
      this.padHeld = false;
      this.padDirection = '';
    }
    if (this.active || this.backdropActive) this.raf = requestAnimationFrame(this.frame);
  };
}
