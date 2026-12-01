import { test, expect, menuAction, type Page } from './fixtures';
import { newGame, startRound, serialize } from '../../src/simulation';
import { prepareSpaceTraining } from '../../src/space-training';
import { nextService } from '../../src/service-conditions';

function station() {
  const s = newGame('shuttle-hud-repair', 20, 'seeker');
  prepareSpaceTraining(s, 'free', 'seeker', 0);
  startRound(s);
  s.paused = true;
  s.actors.forEach((a) => (a.nextThink = 1e9));
  s.actors[1].station = 9;
  Object.assign(s.actors[0], { x: 35.5, y: 22.5, inside: 4, stamina: 0.99 });
  s.effects.push({
    card: 6,
    slot: 'investigation',
    until: s.time + 45,
    progress: 0,
    charges: 0,
    cleared: false,
  });
  while (s.hand.length < 3) s.hand.push(s.deck.shift()!);
  return s;
}
async function load(page: Page, s = station()) {
  await page.goto('/');
  await page.locator('#save-file').setInputFiles({
    name: 'shuttle-hud.json',
    mimeType: 'application/json',
    buffer: Buffer.from(serialize(s)),
  });
  await expect(page.locator('body')).toHaveClass(/space-ready/);
}
test('left minimap and stacked stamina, goal and tools clear the right-side curses and header', async ({
  page,
}) => {
  test.setTimeout(90000);
  for (const [width, height, scale] of [
    [1440, 900, 1],
    [1280, 800, 1.4],
    [880, 700, 1.4],
  ]) {
    await page.setViewportSize({ width, height });
    const s = station();
    s.settings.textScale = scale;
    await load(page, s);
    await expect(page.locator('#player-condition')).toBeVisible();
    const failures = await page.evaluate(() => {
      const selectors = [
        '.party-plaque',
        '.journey-clock',
        '.header-tools',
        '#space-minimap',
        '#effects',
        '#player-condition',
        '#objective',
        '#space-equipment',
        '.tray-toggle',
        '#context-prompt',
        '.toast',
      ];
      const boxes = selectors
        .map((selector) => ({ selector, el: document.querySelector<HTMLElement>(selector)! }))
        .filter((v) => v.el.checkVisibility() && v.el.getBoundingClientRect().width > 0)
        .map((v) => ({ ...v, box: v.el.getBoundingClientRect() }));
      const fail: string[] = [];
      for (const a of boxes) {
        if (a.box.left < 0 || a.box.right > innerWidth + 1 || a.box.top < 0 || a.box.bottom > innerHeight + 1)
          fail.push('Outside: ' + a.selector);
        for (const b of boxes) {
          if (a.selector >= b.selector) continue;
          if (
            a.box.left < b.box.right - 1 &&
            a.box.right > b.box.left + 1 &&
            a.box.top < b.box.bottom - 1 &&
            a.box.bottom > b.box.top + 1
          )
            fail.push(a.selector + ' overlaps ' + b.selector);
        }
      }
      if (document.getElementById('space-minimap')!.getBoundingClientRect().left > innerWidth / 2)
        fail.push('Map is on right');
      if (document.getElementById('effects')!.getBoundingClientRect().left < innerWidth / 2)
        fail.push('Curses on left');
      return fail;
    });
    expect(failures).toEqual([]);
    await page.mouse.move(width - 10, height / 2);
    await page.screenshot({ path: `artifacts/shuttle-repair/hud-${width}.png` });
  }
});

test('Investigation and Training use centered pause-style windows with readable choices', async ({
  page,
}) => {
  test.setTimeout(120000);
  for (const [width, height, scale] of [
    [1280, 800, 1],
    [880, 700, 1.4],
  ]) {
    await page.setViewportSize({ width, height });
    const s = station();
    s.effects = [];
    s.phase = 'search';
    s.phaseAt = s.searchAt = s.time = 130;
    s.committed = 9;
    s.settings.textScale = scale;
    await load(page, s);
    await page.keyboard.press('KeyQ');
    const dialog = page.locator('#overlay .modal');
    await expect(dialog).toHaveCSS('background-color', 'rgb(37, 43, 64)');
    await expect(page.locator('.starter-questions .visible-question:visible')).toHaveCount(3);
    await page.screenshot({ path: `artifacts/shuttle-repair/investigation-${width}.png` });
    await page.locator('.all-radio-questions > summary').click();
    for (const family of ['Matching', 'Measuring', 'Radar', 'Thermometer', 'Tentacles', 'Photo']) {
      const tab = page.locator(`.all-radio-questions [data-action=question-family][data-value="${family}"]`);
      if (!(await tab.count())) continue;
      await tab.click();
      expect(await page.locator('.visible-question:visible').count()).toBeLessThanOrEqual(6);
      const fit = await dialog.evaluate((el) => ({
        y: el.getBoundingClientRect().top,
        bottom: el.getBoundingClientRect().bottom,
        overflow: el.scrollWidth - el.clientWidth,
      }));
      expect(fit.y).toBeGreaterThanOrEqual(0);
      expect(fit.bottom).toBeLessThanOrEqual(height);
      expect(fit.overflow).toBeLessThanOrEqual(1);
    }
    await page.screenshot({ path: `artifacts/shuttle-repair/investigation-advanced-${width}.png` });
    await page.keyboard.press('Escape');
    await page.keyboard.press('F1');
    await expect(page.locator('.ac-console')).toHaveCSS('background-color', 'rgb(37, 43, 64)');
    await expect(page.locator('[data-academy=practice]')).toBeInViewport();
    await page.screenshot({ path: `artifacts/shuttle-repair/training-${width}.png` });
    await page.keyboard.press('Escape');
  }
});

function flight(hider = false, stage: 'boarding' | 'riding' = 'riding') {
  const s = station();
  if (hider) {
    s.hider = 0;
    s.training!.role = 'hider';
  }
  s.effects = [];
  s.phase = 'search';
  s.committed = 9;
  const edge = s.world.edges.find((e) => (e.a === 0 || e.b === 0) && e.kind !== 'walk')!,
    to = edge.a === 0 ? edge.b : edge.a;
  const leg = nextService(s.world, edge, 0, to, 130);
  s.actors[0].journey = [{ ...leg }];
  s.actors[2].journey = [{ ...leg }];
  s.actors[0].inside = null;
  s.time = stage === 'boarding' ? leg.depart + 0.1 : (leg.depart + leg.arrive) / 2;
  s.searchAt = s.phaseAt = s.time;
  return { s, leg };
}
test('crew walk aboard, sit at their scale and arrive on the actual shared flight', async ({ page }) => {
  test.setTimeout(90000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.setViewportSize({ width: 1280, height: 800 });
  await load(page, flight(false, 'boarding').s);
  await expect(page.locator('#journey-view')).toHaveAttribute('data-stage', 'boarding');
  await page.screenshot({ path: 'artifacts/shuttle-repair/boarding.png' });
  const { s, leg } = flight();
  await load(page, s);
  await expect(page.locator('#journey-view')).toHaveAttribute('data-passengers', '0,2');
  await expect(page.locator('.shuttle-manifest')).toContainText('Seated');
  await page.screenshot({ path: 'artifacts/shuttle-repair/seated.png' });
  await page.locator('.shuttle-more > summary').click();
  await expect(page.locator('.shuttle-more [data-action=map]')).toBeVisible();
  await page.locator('.shuttle-more > summary').click();
  await page.locator('.pocket-clock[data-action=pause]').click();
  await page.locator('[data-action=shuttle-forward]').click();
  await expect(page.locator('#journey-view')).toBeHidden({ timeout: 20000 });
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'artifacts/shuttle-repair/docked.png' });
  await menuAction(page, 'save');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('last-stop-space-training-v1')!));
  expect(saved.actors[0].station).toBe(leg.to);
  expect(saved.actors[2].station).toBe(leg.to);
  expect(errors).toEqual([]);
});
test('a solo traveler and enlarged cabin controls stay readable', async ({ page }) => {
  await page.setViewportSize({ width: 880, height: 700 });
  const { s } = flight(true);
  s.settings.textScale = 1.4;
  s.settings.reducedMotion = true;
  await load(page, s);
  await expect(page.locator('#journey-view')).toHaveAttribute('data-passengers', '0');
  await expect(page.locator('.shuttle-manifest')).toContainText('Travelling alone');
  await expect(page.locator('[data-action=shuttle-forward]')).toBeInViewport();
  const fit = await page.locator('#journey-caption').evaluate((el) => ({
    right: el.getBoundingClientRect().right,
    bottom: el.getBoundingClientRect().bottom,
    width: el.scrollWidth - el.clientWidth,
  }));
  expect(fit.right).toBeLessThanOrEqual(880);
  expect(fit.bottom).toBeLessThanOrEqual(700);
  expect(fit.width).toBeLessThanOrEqual(1);
  await page.screenshot({ path: 'artifacts/shuttle-repair/solo-compact.png' });
});
test('station role sprites recover when the PNG request fails', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**/art/space/orrbi/station-roles.png', (r) => r.abort());
  const s = station();
  s.paused = false;
  s.effects = [];
  await load(page, s);
  await page.waitForTimeout(700);
  await page.screenshot({ path: 'artifacts/shuttle-repair/role-fallback.png' });
  expect(errors).toEqual([]);
});
