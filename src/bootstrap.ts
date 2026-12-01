import { MainMenu } from './main-menu';
import { installPlatform } from './platform';
import { playBootIntro } from './boot-intro';

let runtime: typeof import('./main') | undefined;
let loading: Promise<typeof import('./main')> | undefined;
let adventure: import('./academy-adventure').AcademyAdventure | undefined;
const menu = new MainMenu((action) => {
  void choose(action);
});

async function choose(action: string) {
  if (action === 'game-fullscreen') {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      menu.notifyMenu('Fullscreen is unavailable in this window.');
    }
    return;
  }
  if (action === 'adventure-new' || action === 'adventure-resume') {
    menu.setLoading(true);
    try {
      const { AcademyAdventure } = await import('./academy-adventure');
      adventure ??= new AcademyAdventure(menu, () => menu.open(adventure?.state.settings ?? preferences));
      runtime?.setAdventureActive(true);
      let saved = false;
      try { saved = !!localStorage.getItem('orrbit-academy-adventure-v1'); } catch { /* Session works without storage. */ }
      adventure.start(action === 'adventure-resume' || saved);
      if (action === 'adventure-new' && saved) adventure.requestRestart();
    } catch (error) {
      console.error(error);
      menu.loadFailed();
    }
    return;
  }
  adventure?.stop();
  runtime?.setAdventureActive(false);
  if (!runtime) {
    menu.setLoading(true);
    // Paint feedback before importing and evaluating the game runtime.
    await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
    try {
      runtime = await (loading ??= import('./main'));
      runtime.attachMainMenu(menu);
    } catch {
      loading = undefined;
      menu.loadFailed();
      return;
    }
  }
  if (action === 'classic-new') {
    menu.embedSetup();
    runtime.handleMainMenuAction(action);
    return;
  }
  if (action === 'game-settings' || action === 'game-credits') menu.showSharedBackdrop();
  else menu.close();
  runtime.handleMainMenuAction(action);
}

let preferences = { reducedMotion: false, textScale: 1 };
try {
  const saved = JSON.parse(localStorage.getItem('last-stop-preferences-v1') ?? 'null');
  preferences = {
    reducedMotion: saved?.reducedMotion === true,
    textScale: Number.isFinite(saved?.textScale) ? Math.max(1, Math.min(1.4, saved.textScale)) : 1,
  };
} catch {
  /* Default menu controls work without storage. */
}
playBootIntro(preferences, () => menu.open(preferences));
requestAnimationFrame(() =>
  requestAnimationFrame(() => {
    installPlatform(() => { adventure?.save(); runtime?.saveBeforeReload(); });
  }),
);
