import { test, expect, menuAction, type Page } from './fixtures';
import { newGame, startRound, serialize } from '../../src/simulation';
import { prepareSpaceTraining } from '../../src/space-training';
import { useFeature } from '../../src/fieldcraft';
import { updateResidents } from '../../src/residents';
import { deckFeatureBounds } from '../../src/orbital-presentation';
import type { State } from '../../src/types';
import { walkable, lineOfSight, insideBuilding } from '../../src/local';

function game() {
  const s = newGame('physical-interactions-browser', 20, 'seeker');
  prepareSpaceTraining(s, 'free', 'seeker', 0);
  startRound(s);
  s.phase = 'search';
  s.time = s.phaseAt = s.searchAt = 130;
  s.committed = 9;
  s.actors.forEach((a) => (a.nextThink = 1e9));
  s.actors[1].station = s.actors[2].station = 9;
  updateResidents(s, 0);
  return s;
}
function approach(s: State, id: string) {
  const f = s.world.stations[0].local.features!.find((f) => f.id === id)!;
  Object.assign(s.actors[0], { x: f.x, y: f.y, inside: f.building ?? null, path: [] });
  s.time += 2;
  return f;
}
async function load(page: Page, s: State) {
  await page.goto('/');
  await page.locator('#save-file').setInputFiles({
    name: 'interaction.json',
    mimeType: 'application/json',
    buffer: Buffer.from(serialize(s)),
  });
  await expect(page.locator('body')).toHaveClass(/space-ready/);
  await expect(page.locator('body')).not.toHaveClass(/toast-open/, { timeout: 8000 });
  await page.mouse.move(20, 20);
}
async function saved(page: Page) {
  await menuAction(page, 'save');
  return page.evaluate(() => JSON.parse(localStorage.getItem('last-stop-space-training-v1')!) as State);
}

test('direct click collects into the visible bag; I explains the recipe and save preserves its contents', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.setViewportSize({ width: 1440, height: 900 });
  const s = game(),
    f = approach(s, 'space-alloy'),
    t = s.world.stations[0].local;
  await load(page, s);
  await expect(page.locator('.station-use')).toHaveAccessibleName('Collect cargo alloy bin');
  await expect(page.locator('#context-prompt .object-more')).toHaveCount(0);
  const c = (await page.locator('#world canvas').boundingBox())!;
  const b = deckFeatureBounds(t, f),
    zoom = s.settings.stationZoom ?? 4;
  const cx = Math.max(c.width / zoom / 2, Math.min(t.width * 16 - c.width / zoom / 2, s.actors[0].x * 16));
  const cy = Math.max(
    c.height / zoom / 2,
    Math.min((t.height + 8) * 16 - c.height / zoom / 2, s.actors[0].y * 16),
  );
  await page.mouse.click(
    c.x + c.width / 2 + ((b.x + b.w / 2) * 16 - cx) * zoom,
    c.y + c.height / 2 + ((b.y + b.h * 0.6) * 16 - cy) * zoom,
  );
  await expect(page.locator('#pouch-receipt')).toHaveText(/Alloy in Bag/);
  await page.waitForTimeout(160);
  await page.screenshot({ path: 'artifacts/interactions/collecting.png' });
  await expect(page.locator('.pouch-counts [title="Alloy: 1"]')).toBeVisible();
  await page.keyboard.press('KeyI');
  await expect(page.getByRole('heading', { name: 'Field pouch' })).toBeVisible();
  await expect(page.locator('.pouch-slot[data-item=alloy] strong')).toHaveText('Alloy 1');
  await expect(page.locator('.field-pouch')).toContainText('1 alloy + 1 wire');
  await expect(page.locator('.field-pouch')).toContainText('Cargo / Crew hatch');
  await page.screenshot({ path: 'artifacts/interactions/bag.png' });
  await page.keyboard.press('KeyI');
  await expect(page.locator('.field-pouch')).toHaveCount(0);
  await page.keyboard.press('KeyI');
  await page.getByRole('button', { name: 'Find wire in the Archive', exact: true }).click();
  await expect(page.locator('.field-pouch')).toHaveCount(0);
  const next = await saved(page);
  expect(next.training!.workshop!.alloy).toBe(1);
  expect(next.actors[0].path.length).toBeGreaterThan(0);
  await load(page, next);
  await expect(page.locator('#pouch-receipt')).toBeHidden();
  expect((await saved(page)).training!.workshop!.alloy).toBe(1);
  expect(errors).toEqual([]);
});

test('F and RB cycle one target at a time; a search animates and E cancels it', async ({ page }) => {
  const s = game();
  approach(s, 'space-wire');
  await load(page, s);
  const first = await page.locator('.station-use').getAttribute('aria-label');
  await page.keyboard.press('KeyF');
  await expect(page.locator('.station-use')).not.toHaveAttribute('aria-label', first!);
  await page.keyboard.press('Shift+KeyF');
  await expect(page.locator('.station-use')).toHaveAttribute('aria-label', first!);
  await page.locator('.station-next-target').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.station-next-target')).toBeFocused();
  await page.keyboard.press('Shift+KeyF');
  await page.keyboard.press('Tab');
  await expect(page.locator('.station-next-target')).not.toBeFocused();
  await page.evaluate(() => {
    (window as any).testPad = {
      axes: [0, 0],
      buttons: Array.from({ length: 16 }, () => ({ pressed: false })),
    };
    Object.defineProperty(navigator, 'getGamepads', {
      configurable: true,
      value: () => [(window as any).testPad],
    });
    (window as any).testPad.buttons[5].pressed = true;
  });
  await expect(page.locator('.station-use')).not.toHaveAttribute('aria-label', first!);
  const chosen = await page.locator('.station-use').getAttribute('aria-label');
  await page.waitForTimeout(350);
  await expect(page.locator('.station-use')).toHaveAttribute('aria-label', chosen!);
  await expect(page.locator('.station-next-target kbd')).toHaveText('RB');
  await page.evaluate(() => ((window as any).testPad.buttons[5].pressed = false));
  approach(s, 'space-locker');
  await load(page, s);
  await page.keyboard.press('KeyE');
  await expect(page.locator('.station-use strong')).toHaveText('Cancel search');
  await page.waitForTimeout(450);
  await page.screenshot({ path: 'artifacts/interactions/searching.png' });
  await page.keyboard.press('KeyE');
  await expect(page.locator('.station-use strong')).toHaveText('Inspect');
  expect((await saved(page)).actors[0].inspection).toBeUndefined();
});

test('light switch and conversation have world feedback; bag stays readable at enlarged text', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const s = game(),
    f = approach(s, 'space-lights');
  await load(page, s);
  await expect(page.locator('.station-use strong')).toHaveText('Switch off');
  await page.keyboard.press('KeyE');
  await expect(page.locator('.station-use strong')).toHaveText('Switch on');
  await expect(page.locator('[data-action=orbital-workshop].pouch-received')).toHaveCount(0);
  await page.waitForTimeout(450);
  await page.screenshot({ path: 'artifacts/interactions/lights-off.png' });
  expect((await saved(page)).world.stations[0].local.buildings[f.building!].lightsOff).toBe(true);
  const r = s.residents!.find((r) => r.station === 0 && r.index === 0)!;
  const town = s.world.stations[0].local;
  const point = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ]
    .map(([x, y]) => ({ x: f.x + x, y: f.y + y }))
    .find(
      (p) => walkable(town, p.x, p.y) && lineOfSight(town, f, p) && insideBuilding(town, p) === f.building,
    )!;
  expect(point).toBeDefined();
  Object.assign(r, point, { indoors: false, path: [], talkUntil: s.time + 300 });
  s.settings.textScale = 1.4;
  await page.setViewportSize({ width: 880, height: 700 });
  await load(page, s);
  for (let i = 0; i < 8 && !(await page.locator('.station-use strong').textContent())?.includes('Talk'); i++)
    await page.keyboard.press('KeyF');
  await expect(page.locator('.station-use strong')).toHaveText('Talk');
  await page.keyboard.press('KeyE');
  await expect(page.locator('.speech-bubble')).toBeVisible();
  await page.screenshot({ path: 'artifacts/interactions/talking-880.png' });
  await page.keyboard.press('KeyI');
  await expect(page.locator('.pouch-slot')).toHaveCount(3);
  const fit = await page
    .locator('.modal')
    .evaluate((el) => ({ width: el.clientWidth, content: el.scrollWidth }));
  expect(fit.content).toBeLessThanOrEqual(fit.width + 1);
  await page.locator('.pouch-locations button').first().scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'artifacts/interactions/bag-880.png' });
  expect(errors).toEqual([]);
});

test('the pouch assembles exactly one kit at the bench and points it to the real shortcut', async ({
  page,
}) => {
  const s = game();
  for (const id of ['space-alloy', 'space-wire']) {
    approach(s, id);
    expect(useFeature(s, id)).toBeNull();
  }
  approach(s, 'space-workbench');
  await load(page, s);
  await page.keyboard.press('KeyI');
  await page.getByRole('button', { name: 'Assemble a bypass kit', exact: true }).click();
  await expect(page.locator('.field-pouch')).toHaveCount(0);
  await expect(page.locator('#pouch-receipt')).toHaveText(/Bypass kit in Bag/);
  await page.waitForTimeout(200);
  await page.screenshot({ path: 'artifacts/interactions/assembling.png' });
  await page.keyboard.press('Digit3');
  await expect(page.locator('.pouch-slot[data-item=kits] strong')).toHaveText('Bypass kits 1');
  await expect(page.locator('.pouch-missing')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Find the maintenance hatch', exact: true })).toBeVisible();
  await page.keyboard.press('Escape');
  const end = await saved(page);
  expect(end.training!.workshop).toMatchObject({ alloy: 0, wire: 0, kits: 1 });
});

test('pause freezes interaction pixels and reduced motion keeps the results without flight or pulsing', async ({
  page,
}) => {
  const s = game();
  approach(s, 'space-locker');
  await load(page, s);
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(150);
  await page.keyboard.press('Space');
  await expect(page.locator('.pocket-clock')).toHaveAttribute('aria-label', 'Resume');
  await page.waitForTimeout(600);
  const a = await page.locator('#world canvas').screenshot();
  await page.waitForTimeout(200);
  const b = await page.locator('#world canvas').screenshot();
  expect(a.equals(b)).toBe(true);
  await page.keyboard.press('Space');
  await page.waitForTimeout(300);
  expect(a.equals(await page.locator('#world canvas').screenshot())).toBe(false);
  s.settings.reducedMotion = true;
  approach(s, 'space-alloy');
  await load(page, s);
  await page.keyboard.press('KeyE');
  await expect(page.locator('#pouch-receipt')).toContainText('Alloy in Bag');
  await expect(page.locator('body')).toHaveClass(/reduced-motion/);
  expect(await page.locator('.pouch-received').evaluate((el) => getComputedStyle(el).animationName)).toBe(
    'none',
  );
  await page.screenshot({ path: 'artifacts/interactions/reduced-motion.png' });
});
