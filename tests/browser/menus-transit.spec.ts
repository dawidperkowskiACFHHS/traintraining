import { test, expect, menuAction, type Page } from './fixtures';
import { newGame, serialize, ask, answer, finishRound } from '../../src/simulation';
import { route } from '../../src/world';
import { mkdirSync } from 'node:fs';
import type { State } from '../../src/types';
async function load(page: Page, s: State) {
  s.actors.forEach((a) => (a.nextThink = 1e9));
  await page.goto('/');
  await page.locator('#save-file').setInputFiles({
    name: 'menu-check.json',
    mimeType: 'application/json',
    buffer: Buffer.from(serialize(s)),
  });
  await expect(page.locator('.title-screen')).toHaveCount(0);
}
async function fits(page: Page) {
  return page.locator('#overlay .modal,#overlay .tool-drawer').evaluate((root) => {
    const rect = root.getBoundingClientRect();
    const outside = [...root.querySelectorAll<HTMLElement>('button,input,select,textarea,summary')]
      .filter(
        (el) =>
          el.getBoundingClientRect().width > 0 &&
          !el.closest('[hidden]') &&
          !(el.closest('details:not([open])') && !el.closest('summary')),
      )
      .filter((el) => {
        const b = el.getBoundingClientRect();
        return (
          b.top < rect.top - 2 ||
          b.bottom > rect.bottom + 2 ||
          b.left < rect.left - 2 ||
          b.right > rect.right + 2
        );
      })
      .map((el) => el.textContent?.trim().slice(0, 50) || el.id);
    const scroll = [...root.querySelectorAll<HTMLElement>('*')]
      .filter(
        (el) =>
          ['auto', 'scroll'].includes(getComputedStyle(el).overflowY) &&
          el.scrollHeight > el.clientHeight + 2,
      )
      .map((el) => el.className);
    return {
      outside,
      scroll,
      clipped: root.scrollHeight > root.clientHeight + 2,
      inViewport: rect.top >= 0 && rect.bottom <= innerHeight + 1,
    };
  });
}
test.beforeEach(async ({ page }) => {
  mkdirSync('artifacts/transit', { recursive: true });
  await page.setViewportSize({ width: 880, height: 700 });
});
test('menus keep decisions visible without scrolling or pagination at 140 percent', async ({ page }) => {
  test.setTimeout(120000);
  const s = newGame('fitting-menus', 20, 'seeker');
  s.phase = 'search';
  s.time = s.searchAt = 130;
  s.committed = 3;
  s.actors[1].station = 3;
  s.settings.textScale = 1.4;
  s.cardReady = 1e9;
  await load(page, s);
  for (const action of ['questions', 'settings', 'team', 'cards', 'notebook', 'map', 'tutorial', 'field']) {
    if (action === 'notebook') await page.keyboard.press('KeyN');
    else await menuAction(page, action);
    await expect(page.locator('#overlay [role=dialog]')).toBeVisible();
    expect(await fits(page), action).toEqual({ outside: [], scroll: [], clipped: false, inViewport: true });
    await page.screenshot({ path: `artifacts/transit/menu-${action}.png` });
    await expect(page.locator('.menu-pager')).toHaveCount(0);
    await page.keyboard.press('Escape');
  }
});
test('question families fit and reveal only their focused question', async ({ page }) => {
  const s = newGame('question-pages', 20, 'seeker');
  s.phase = 'search';
  s.committed = 3;
  s.actors[1].station = 3;
  s.settings.textScale = 1.4;
  await load(page, s);
  await page.keyboard.press('KeyQ');
  for (const category of ['Matching', 'Measuring', 'Radar', 'Thermometer', 'Tentacles', 'Photo']) {
    await page.locator(`[data-action=category][data-value="${category}"]`).click();
    const tile = page.locator('.question-option').first();
    await tile
      .locator('button')
      .isEnabled()
      .then(async (enabled) => (enabled ? tile.locator('button').focus() : tile.focus()));
    await expect(page.locator('.question-preview:visible')).toHaveCount(1);
    expect(await fits(page), category).toEqual({ outside: [], scroll: [], clipped: false, inViewport: true });
  }
  await page.screenshot({ path: 'artifacts/transit/question-families.png' });
});
test('map names service modes, exposes real departure frequency and compares roles', async ({ page }) => {
  const s = newGame('transit-map', 30, 'hider');
  s.phase = 'headstart';
  await load(page, s);
  await page.keyboard.press('KeyM');
  await page.locator('[data-action=map-tab][data-value=departures]').click();
  await expect(page.locator('.departure-list')).toContainText('every');
  await page.locator('[data-action=departure-kind][data-value=express]').click();
  await expect(page.locator('.departure-list')).toContainText('Bullet train');
  await page.screenshot({ path: 'artifacts/transit/departures.png' });
  await page.locator('[data-action=map-tab][data-value=services]').click();
  await expect(page.locator('.transport-guide')).toContainText('traffic');
  await expect(page.locator('.transport-guide')).toContainText('Major city, market & railway stations');
  expect(await fits(page)).toEqual({ outside: [], scroll: [], clipped: false, inViewport: true });
  await page.screenshot({ path: 'artifacts/transit/services.png' });
});
test('vehicle exteriors and interiors are distinct, and station families differ', async ({ page }) => {
  const s = newGame('vehicle-identity', 30, 'hider');
  s.phase = 'headstart';
  s.time = 20;
  await page.setViewportSize({ width: 1280, height: 800 });
  await load(page, s);
  const samples = await page.evaluate(async () => {
    const { serviceCanvas } = await import('/src/' + 'service-art.ts');
    const { stationCanvas } = await import('/src/' + 'station-art.ts');
    const { newGame } = await import('/src/' + 'simulation.ts');
    const world = newGame('station-gallery', 40).world;
    return {
      vehicles: ['local', 'express', 'bus'].map((kind) => serviceCanvas(kind as 'local').toDataURL()),
      stations: ['city', 'market', 'rural', 'coast', 'rail'].map((kind) =>
        stationCanvas(world.stations.find((st: { kind: string }) => st.kind === kind)!).toDataURL(),
      ),
    };
  });
  await page.evaluate(({ vehicles, stations }) => {
    const gallery = document.createElement('section');
    gallery.id = 'transport-art-review';
    gallery.style.cssText =
      'position:fixed;inset:0;z-index:99999;padding:24px;background:#f3f2e8;color:#263d45;display:grid;grid-template-columns:1fr 1fr;gap:12px;font:16px sans-serif;';
    for (const [label, data] of [
      ...['Local train', 'Bullet train', 'Bus'].map((label, i) => [label, vehicles[i]]),
      ...['City terminal', 'Market station', 'Rural halt', 'Seaside station', 'Railway junction'].map(
        (label, i) => [label, stations[i]],
      ),
    ]) {
      const figure = document.createElement('figure');
      figure.style.cssText =
        'margin:0;display:flex;flex-direction:column;justify-content:end;gap:4px;border-bottom:1px solid #c7c9bc;padding-bottom:5px;';
      const img = document.createElement('img');
      img.src = data;
      img.style.cssText = 'image-rendering:pixelated;object-fit:contain;width:100%;height:125px;';
      const caption = document.createElement('figcaption');
      caption.textContent = label;
      figure.append(img, caption);
      gallery.append(figure);
    }
    document.body.append(gallery);
  }, samples);
  await page.screenshot({ path: 'artifacts/transit/vehicles-stations.png' });
  await page.locator('#transport-art-review').evaluate((el) => el.remove());
  expect(new Set(samples.vehicles).size).toBe(3);
  expect(new Set(samples.stations).size).toBe(5);
  for (const kind of ['local', 'express', 'bus'] as const) {
    s.actors[0].journey = [
      {
        from: 0,
        to: 1,
        depart: 10,
        arrive: 60,
        kind,
        line: kind === 'local' ? 0 : kind === 'express' ? 2 : 6,
      },
    ];
    await load(page, s);
    await expect(page.locator('#journey-view')).toHaveAttribute('data-vehicle', kind);
    await page.screenshot({ path: `artifacts/transit/interior-${kind}.png` });
  }
});

test('named settings, long trips and retained clues stay complete without paging', async ({ page }) => {
  test.setTimeout(120000);
  const s = newGame('long-regional-trip', 40, 'seeker');
  s.phase = 'search';
  s.time = s.searchAt = 130;
  s.committed = 3;
  s.actors[1].station = 3;
  s.cardReady = 1e9;
  s.settings.textScale = 1.4;
  const longest = [...s.world.stations].sort(
    (a, b) => route(s.world, 0, b.id, s.time).length - route(s.world, 0, a.id, s.time).length,
  )[0];
  ask(s, 'photo-station');
  answer(s);
  await load(page, s);
  await menuAction(page, 'settings');
  for (const tab of ['general', 'sound', 'controls', 'ai', 'saves', 'help']) {
    await page.locator('[data-action=settings-tab][data-value=' + tab + ']').click();
    expect(await fits(page), tab).toEqual({ outside: [], scroll: [], clipped: false, inViewport: true });
  }
  await page.screenshot({ path: 'artifacts/transit/settings-distilled.png' });
  await page.keyboard.press('Escape');
  await page.keyboard.press('KeyM');
  await page.locator('[data-action=select-station][data-index="' + longest.id + '"]').click();
  await expect(page.locator('[data-action=travel]')).toBeVisible();
  await expect(page.locator('.route-stops')).toBeVisible();
  expect(await fits(page), 'long trip').toEqual({
    outside: [],
    scroll: [],
    clipped: false,
    inViewport: true,
  });
  await expect(page.locator('.menu-pager')).toHaveCount(0);
  await page.screenshot({ path: 'artifacts/transit/map-distilled.png' });
  await page.keyboard.press('Escape');
  await page.keyboard.press('KeyN');
  await expect(page.locator('.postcard img')).toBeVisible();
  expect(await fits(page), 'photo clue').toEqual({
    outside: [],
    scroll: [],
    clipped: false,
    inViewport: true,
  });
  for (const tab of ['notes', 'diary']) {
    await page.locator('[data-action=notebook-tab][data-value=' + tab + ']').click();
    expect(await fits(page), tab).toEqual({ outside: [], scroll: [], clipped: false, inViewport: true });
  }
});

test('card, reward, answer and appearance views retain their complete decision at enlarged text', async ({
  page,
}) => {
  test.setTimeout(120000);
  const s = newGame('decision-layouts', 20, 'hider');
  s.phase = 'search';
  s.time = s.searchAt = 130;
  s.committed = 3;
  s.actors[0].station = 3;
  s.settings.textScale = 1.4;
  s.hand = [0, 13, 20];
  s.rewards = [{ cards: [0, 6, 13, 20], keep: 1 }];
  await load(page, s);
  await page.locator('[data-action=reward-pick]').first().click();
  expect(await fits(page), 'reward').toEqual({ outside: [], scroll: [], clipped: false, inViewport: true });
  await page.screenshot({ path: 'artifacts/transit/reward-distilled.png' });
  s.rewards = [];
  s.pending = { id: 'zone', origin: 0, previous: 0, askedBy: 1, changed: false };
  await load(page, s);
  expect(await fits(page), 'answer').toEqual({ outside: [], scroll: [], clipped: false, inViewport: true });
  await page.locator('[data-action=prepare-answer]').click();
  expect(await fits(page), 'prepared answer').toEqual({
    outside: [],
    scroll: [],
    clipped: false,
    inViewport: true,
  });
  s.pending = null;
  await load(page, s);
  await menuAction(page, 'cards');
  await page.locator('[data-action=library-card][data-index="6"]').click();
  expect(await fits(page), 'card reader').toEqual({
    outside: [],
    scroll: [],
    clipped: false,
    inViewport: true,
  });
  await page.keyboard.press('Escape');
  await page.locator('#player-avatar button').click();
  expect(await fits(page), 'appearance').toEqual({
    outside: [],
    scroll: [],
    clipped: false,
    inViewport: true,
  });
});

test('setup, help, challenges, results and replay fit their purpose without paging', async ({ page }) => {
  test.setTimeout(120000);
  const s = newGame('remaining-windows', 20, 'hider');
  s.settings.textScale = 1.4;
  s.phase = 'search';
  s.time = s.searchAt = 130;
  s.committed = 3;
  await load(page, s);
  await menuAction(page, 'new-menu');
  await page.locator('[data-action=setup-journey]').click();
  for (const tab of ['play', 'world']) {
    await page.locator('[data-action=setup-tab][data-value=' + tab + ']').click();
    expect(await fits(page), tab).toEqual({ outside: [], scroll: [], clipped: false, inViewport: true });
  }
  await page.screenshot({ path: 'artifacts/transit/setup-distilled.png' });
  await load(page, s);
  await menuAction(page, 'challenges');
  expect(await fits(page), 'challenges').toEqual({
    outside: [],
    scroll: [],
    clipped: false,
    inViewport: true,
  });
  await page.keyboard.press('Escape');
  await menuAction(page, 'settings');
  await page.locator('[data-action=settings-tab][data-value=help]').click();
  await page.locator('[data-action=credits]').click();
  expect(await fits(page), 'credits').toEqual({ outside: [], scroll: [], clipped: false, inViewport: true });
  finishRound(s, 'Time ran out.');
  await load(page, s);
  expect(await fits(page), 'results').toEqual({ outside: [], scroll: [], clipped: false, inViewport: true });
  await page.locator('[data-action=replay]').click();
  expect(await fits(page), 'replay').toEqual({ outside: [], scroll: [], clipped: false, inViewport: true });
  await page.screenshot({ path: 'artifacts/transit/replay-distilled.png' });
});

test('route planning compares departure choices and books the selected plan without scrolling', async ({
  page,
}) => {
  const s = newGame('route-decisions', 40, 'seeker');
  s.phase = 'search';
  s.time = s.searchAt = 130;
  s.settings.textScale = 1.4;
  await load(page, s);
  await page.keyboard.press('KeyM');
  await page.locator('.station-node[data-index="39"]').click();
  await page.locator('[data-action=map-tab][data-value=plan]').click();
  await page.locator('[data-action=route-strategy][data-value=buffered]').click();
  await page.locator('[data-action=route-delay][data-value="60"]').click();
  await expect(page.locator('.station-detail')).toContainText('Estimated incident-free');
  await expect(page.locator('[data-action=route-delay][data-value="60"]')).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.screenshot({ path: 'artifacts/transit/route-planning.png' });
  expect(await fits(page)).toEqual({ outside: [], scroll: [], clipped: false, inViewport: true });
  await page.locator('.map-detail-tabs [data-action=map-tab][data-value=journey]').click();
  expect(await fits(page)).toEqual({ outside: [], scroll: [], clipped: false, inViewport: true });
  await page.locator('[data-action=travel]').click();
  await expect(page.locator('#overlay .modal')).toHaveCount(0);
});
