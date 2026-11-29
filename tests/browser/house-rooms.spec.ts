import { test, expect, menuAction, type Page } from './fixtures';
import { newGame, serialize } from '../../src/simulation';
import { townFeatures } from '../../src/fieldcraft';
import { mkdirSync } from 'node:fs';

function fixture(inside = false) {
  const s = newGame('roomy-homes', 20, 'hider');
  const st = s.world.stations.find((st) => st.local.buildings.some((b) => b.room))!;
  const b = st.local.buildings.find((b) => b.room)!,
    index = st.local.buildings.indexOf(b);
  s.phase = 'headstart';
  s.rules.headStart = 3600;
  s.time = 10;
  s.hand = [];
  s.settings.reducedMotion = true;
  s.actors.forEach((a) =>
    Object.assign(a, {
      station: st.id,
      ...st.local.platform,
      path: [],
      journey: [],
      destination: null,
      nextThink: 1e9,
    }),
  );
  Object.assign(s.actors[0], inside ? b.interior : b.door, { inside: inside ? index : null });
  townFeatures(st.local);
  return { s, b, st, index };
}
async function load(page: Page, s: ReturnType<typeof newGame>) {
  await page.goto('/');
  await page
    .locator('#save-file')
    .setInputFiles({ name: 'house.json', mimeType: 'application/json', buffer: Buffer.from(serialize(s)) });
  await expect(page.locator('.title-screen')).toHaveCount(0);
  await expect(page.locator('#world canvas')).toBeVisible();
  await page.waitForTimeout(400);
}
async function saved(page: Page) {
  await menuAction(page, 'save');
  return page.evaluate(() => JSON.parse(localStorage.getItem('last-stop-match-v1')!));
}
test.beforeEach(async ({ page }) => {
  mkdirSync('artifacts/house-rooms', { recursive: true });
  await page.setViewportSize({ width: 1280, height: 800 });
});

test('the small street house opens into a larger furnished home and exits to the same doorstep', async ({
  page,
}) => {
  const { s, b, index } = fixture();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await load(page, s);
  await page.screenshot({ path: 'artifacts/house-rooms/exterior.png' });
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(300);
  await page.keyboard.up('KeyW');
  await page.waitForTimeout(250);
  await page.screenshot({ path: 'artifacts/house-rooms/interior.png' });
  let state = await saved(page);
  expect(state.actors[0].inside).toBe(index);
  expect(state.actors[0].y).toBeGreaterThan(44);
  await page.keyboard.down('KeyS');
  await page.waitForTimeout(1050);
  await page.keyboard.up('KeyS');
  state = await saved(page);
  expect(state.actors[0].inside).toBeNull();
  expect(Math.abs(state.actors[0].x - b.door.x)).toBeLessThan(0.1);
  expect(state.actors[0].y).toBeLessThan(44);
  expect(errors).toEqual([]);
});

test('an occupied room reloads correctly and its partition blocks actual movement', async ({ page }) => {
  const { s, b, index } = fixture(true);
  Object.assign(s.actors[0], { x: b.room!.x + 9.5, y: b.room!.y + 3.5 });
  await load(page, s);
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(700);
  await page.keyboard.up('KeyD');
  const state = await saved(page);
  expect(state.actors[0].inside).toBe(index);
  expect(state.actors[0].x).toBeLessThan(b.room!.x + 10);
  await page.screenshot({ path: 'artifacts/house-rooms/bedroom.png' });
  await page.reload();
  await page.locator('[data-action=resume]').click();
  await expect(page.locator('.title-screen')).toHaveCount(0);
  await page.waitForTimeout(350);
  const reloaded = await saved(page);
  expect(reloaded.actors[0].inside).toBe(index);
});

test('larger house remains readable at a narrow window size', async ({ page }) => {
  const { s } = fixture(true);
  await page.setViewportSize({ width: 880, height: 700 });
  await load(page, s);
  await page.screenshot({ path: 'artifacts/house-rooms/compact.png' });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
