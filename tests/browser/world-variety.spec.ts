import { test, expect, type Page, menuAction } from './fixtures';
import { newGame, serialize } from '../../src/simulation';
import { CARDS } from '../../src/cards';
import { mkdirSync } from 'node:fs';
import type { State } from '../../src/types';

async function load(page: Page, state: State) {
  state.actors.forEach((a) => (a.nextThink = 1e9));
  await page.goto('/');
  await page.locator('#save-file').setInputFiles({
    name: 'world-variety.json',
    mimeType: 'application/json',
    buffer: Buffer.from(serialize(state)),
  });
  await expect(page.locator('.title-screen')).toHaveCount(0);
}
test.beforeEach(async ({ page }) => {
  mkdirSync('artifacts/world-variety', { recursive: true });
  await page.setViewportSize({ width: 1280, height: 800 });
});
test('choosing a hiding district gives a lasting confirmation', async ({ page }) => {
  const state = newGame('district-choice', 20, 'hider');
  state.phase = 'headstart';
  state.time = state.phaseAt = 0;
  Object.assign(state.actors[0], { station: 2, ...state.world.stations[2].local.platform });
  await load(page, state);
  const button = page.locator('[data-action=commit]');
  await expect(button).toHaveText('Hide in ' + state.world.stations[2].name);
  await expect(button).toHaveCSS('background-color', 'rgb(241, 244, 235)');
  expect(await button.evaluate((node) => getComputedStyle(node, '::before').content)).toBe('none');
  await button.click();
  await expect(page.locator('#objective')).toContainText(state.world.stations[2].name + ' chosen');
  await expect(page.locator('#objective')).toContainText('Find cover');
  await expect(page.locator('.toast')).toContainText('head start is still running');
  await page.screenshot({ path: 'artifacts/world-variety/district-chosen.png' });
});
for (const keep of [1, 2])
  test(`clicking reward cards reveals rules and takes ${keep} without a separate keep step`, async ({
    page,
  }) => {
    const state = newGame('direct-cards', 20, 'hider');
    state.hand = [];
    state.rewards = [{ cards: [10, 20, 21], keep }];
    await load(page, state);
    for (let i = 0; i < keep; i++) {
      await page.locator(`.reward-cards [data-index="${i}"]`).click();
      await expect(page.locator('.reward-detail')).toContainText(CARDS[state.rewards[0].cards[i]].rules);
      await page.locator('[data-action=reward-take]').click();
    }
    await expect(page.getByRole('dialog', { name: 'Choose your reward' })).toHaveCount(0);
    await expect(page.locator('#hand .travel-card')).toHaveCount(keep);
    await expect(page.locator('.toast')).toContainText('Added to your hand');
  });
test('map shows expressive known positions without exposing the hidden seeker', async ({ page }) => {
  const state = newGame('atlas-gallery', 40, 'hider');
  state.lastKnown = [{ id: 1, station: 3, time: 0 }];
  await load(page, state);
  await page.keyboard.press('KeyM');
  await expect(page.locator('.map-traveler')).toHaveCount(2);
  await expect(page.locator('.map-traveler[data-actor="1"] .map-character-sprite')).toHaveCount(1);
  await expect(page.locator('.map-traveler[data-actor="2"]')).toHaveCount(0);
  await expect(page.locator('.atlas-landscape')).toHaveCount(1);
  await page.screenshot({ path: 'artifacts/world-variety/region-map.png' });
});
test('different buildings render their own usable floor plans', async ({ page }) => {
  const state = newGame('interior-gallery', 20, 'hider');
  for (const kind of ['cafe', 'mall', 'home', 'library']) {
    const index = state.world.stations[0].local.buildings.findIndex((b) => b.kind === kind);
    const building = state.world.stations[0].local.buildings[index];
    Object.assign(state.actors[0], building.interior, { inside: index });
    await load(page, state);
    await expect(page.locator('#world canvas')).toBeVisible();
    await page.waitForTimeout(300);
    await page.screenshot({ path: `artifacts/world-variety/interior-${kind}.png` });
  }
});

test('walking crosses an open doorway and stops against interior furniture', async ({ page }) => {
  const state = newGame('doorway-walk', 20, 'hider');
  state.phase = 'headstart';
  const building = state.world.stations[0].local.buildings[0];
  Object.assign(state.actors[0], building.door);
  await load(page, state);
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(750);
  await page.keyboard.up('KeyW');
  await menuAction(page, 'save');
  let actor = await page.evaluate(() => JSON.parse(localStorage.getItem('last-stop-match-v1')!).actors[0]);
  expect(actor.inside).toBe(0);
  await page.keyboard.down('KeyS');
  await page.waitForTimeout(850);
  await page.keyboard.up('KeyS');
  await menuAction(page, 'save');
  actor = await page.evaluate(() => JSON.parse(localStorage.getItem('last-stop-match-v1')!).actors[0]);
  expect(actor.inside).toBeNull();
  const table = building.furnishings!.find((f) => f.kind === 'table')!;
  Object.assign(state.actors[0], {
    x: building.x + table.x + 0.5,
    y: building.y + table.y + table.h + 0.6,
    inside: 0,
  });
  await load(page, state);
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(800);
  await page.keyboard.up('KeyW');
  await menuAction(page, 'save');
  actor = await page.evaluate(() => JSON.parse(localStorage.getItem('last-stop-match-v1')!).actors[0]);
  expect(actor.y).toBeGreaterThanOrEqual(building.y + table.y + table.h + 0.18);
  await page.screenshot({ path: 'artifacts/world-variety/furniture-collision.png' });
});
