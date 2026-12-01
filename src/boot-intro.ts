import type { MenuPreferences } from './main-menu';
import './boot-intro.css';

/** A short presentation on fresh launch only. It never creates a game or a save. */
export function playBootIntro(preferences: MenuPreferences, onComplete: () => void) {
  const root = document.createElement('div');
  root.id = 'boot-intro';
  root.className = 'boot-intro';
  root.dataset.phase = 'logo';
  root.tabIndex = -1;
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-label', 'Opening sequence');
  root.style.setProperty('--intro-scale', String(preferences.textScale));
  root.innerHTML = `<div class="boot-intro-stars" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
    <div class="boot-intro-stage">
      <div class="boot-intro-logo" aria-hidden="true"><img class="boot-intro-emblem" src="/brand/shared-mark.svg" width="192" height="192" alt=""/><div class="boot-intro-rail"></div><div class="boot-intro-train"></div><span class="boot-intro-spark"></span></div>
      <div class="boot-intro-title" aria-hidden="true"><img src="/brand/shared-mark.svg" width="64" height="64" alt=""/><h1>Horizon Discovery</h1><div class="boot-intro-title-rule" aria-hidden="true"></div></div>
    </div>
    <p class="boot-intro-status" role="status">Starting Horizon Discovery</p>`;
  document.body.append(root);
  document.querySelector('.boot-screen')?.remove();
  const app = document.getElementById('app')!;
  app.inert = true;
  root.focus({ preventScroll: true });

  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const applyMotion = () =>
    root.classList.toggle('boot-intro-reduced', preferences.reducedMotion || motion.matches);
  applyMotion();
  motion.addEventListener('change', applyMotion);
  const listeners = new AbortController();
  let frame = 0,
    elapsed = 0,
    last = 0,
    finished = false;
  const pressed = () =>
    [...(navigator.getGamepads?.() ?? [])].some(
      (pad) => pad?.connected && [0, 1, 9].some((button) => pad.buttons[button]?.pressed),
    );
  let padHeld = pressed();
  const finish = () => {
    if (finished) return;
    finished = true;
    cancelAnimationFrame(frame);
    listeners.abort();
    motion.removeEventListener('change', applyMotion);
    root.remove();
    app.inert = false;
    onComplete();
  };
  root.addEventListener(
    'click',
    (event) => {
      event.preventDefault();
      event.stopPropagation();
      finish();
    },
    { signal: listeners.signal },
  );
  window.addEventListener(
    'keydown',
    (event) => {
      if (
        event.ctrlKey ||
        event.altKey ||
        event.metaKey ||
        ['Shift', 'Control', 'Alt', 'Meta'].includes(event.key)
      )
        return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (event.key !== 'Tab' && !event.repeat) finish();
    },
    { capture: true, signal: listeners.signal },
  );
  const tick = (now: number) => {
    // A background tab must not consume the whole presentation before it is seen.
    if (last && !document.hidden) elapsed += Math.min(100, now - last);
    last = now;
    const held = pressed();
    if (held && !padHeld) {
      finish();
      return;
    }
    padHeld = held;
    const reduced = root.classList.contains('boot-intro-reduced');
    const titleAt = reduced ? 550 : 1250;
    const endAt = reduced ? 2100 : 3200;
    const phase = elapsed < titleAt ? 'logo' : elapsed < endAt - (reduced ? 0 : 180) ? 'title' : 'out';
    if (phase !== root.dataset.phase) {
      root.dataset.phase = phase;
      root.querySelector('.boot-intro-title')!.setAttribute('aria-hidden', String(phase !== 'title'));
    }
    if (elapsed >= endAt) {
      finish();
      return;
    }
    frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);
}
