import { test, expect, menuAction, type Page } from './fixtures';
import { newGame, serialize } from '../../src/simulation';
import type { State } from '../../src/types';
import { mkdirSync } from 'node:fs';

function arena(wardrobe = false) {
  const s = newGame('visible-pursuit', 20, 'hider'),
    t = s.world.stations[0].local;
  t.tiles.fill(1);
  t.buildings = [];
  t.props = [];
  t.cover = wardrobe ? [] : [{ kind: 'bush', x: 14.5, y: 10.5, hide: { x: 14.5, y: 10.5 } }];
  t.features = wardrobe ? [{ id: 'wardrobe', kind: 'wardrobe', label: 'Wardrobe', x: 14.5, y: 10.5 }] : [];
  t.spots = [
    { x: 8.5, y: 10.5 },
    { x: 14.5, y: 10.5 },
  ];
  s.phase = 'search';
  s.time = s.searchAt = 130;
  s.localAt = 130;
  s.locked = true;
  s.committed = 0;
  s.hand = [];
  s.rules.searchCap = 1000;
  s.actors.forEach((a) =>
    Object.assign(a, {
      station: 0,
      x: a.id ? 9.5 - a.id : 14.5,
      y: 10.5,
      path: [],
      journey: [],
      destination: null,
      inside: null,
      nextThink: 1e9,
    }),
  );
  return s;
}
async function load(page: Page, s: State) {
  await page.goto('/');
  await page
    .locator('#save-file')
    .setInputFiles({ name: 'pursuit.json', mimeType: 'application/json', buffer: Buffer.from(serialize(s)) });
  await expect(page.locator('.title-screen')).toHaveCount(0);
}
async function saved(page: Page) {
  await menuAction(page, 'save');
  return page.evaluate(() => JSON.parse(localStorage.getItem('last-stop-match-v1')!));
}
test.beforeEach(async ({ page }) => {
  mkdirSync('artifacts/pursuit', { recursive: true });
  await page.setViewportSize({ width: 1280, height: 800 });
});

test('seekers chase a witnessed hider instead of interrupting with questions', async ({ page }) => {
  const s = arena();
  s.rules.seekerSpeed = 0.15;
  s.actors[1].nextThink = s.actors[2].nextThink = s.time;
  await load(page, s);
  await page.keyboard.press('KeyH');
  await expect(page.locator('#movement-tools')).toHaveAttribute('data-stealth', 'spotted');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.waitForTimeout(1100);
  await page.screenshot({ path: 'artifacts/pursuit/witnessed-cover.png' });
  const state = await saved(page);
  expect(state.pending).toBeNull();
  expect(state.events.some((e: { type: string }) => e.type === 'question')).toBe(false);
  expect(state.actors.slice(1).every((a: { goal: string }) => a.goal === 'pursuing')).toBe(true);
});

test('a witnessed wardrobe entry warns that the hiding spot is known', async ({ page }) => {
  await load(page, arena(true));
  await page.keyboard.press('KeyH');
  await expect(page.locator('#movement-tools')).toHaveAttribute('data-stealth', 'tracked');
  await expect(page.locator('[data-action=hide]')).toContainText('Spot seen');
  await expect(page.locator('#stealth-announcement')).toContainText('They saw you hide');
  await page.screenshot({ path: 'artifacts/pursuit/known-wardrobe.png' });
  const state = await saved(page);
  expect(state.actors[1].pursuit.feature).toBe('wardrobe');
  expect(state.actors[0].hidingPlace).toBe('wardrobe');
});

test('turning behind a wall and hiding elsewhere loses the live sighting', async ({ page }) => {
  const s = arena(),
    t = s.world.stations[0].local;
  t.tiles[8 * t.width + 12] = t.tiles[9 * t.width + 12] = 3;
  t.cover!.push({ kind: 'bush', x: 14.5, y: 8.5, hide: { x: 14.5, y: 8.5 } });
  await load(page, s);
  await expect(page.locator('#movement-tools')).toHaveAttribute('data-stealth', 'spotted');
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(650);
  await page.keyboard.up('KeyW');
  await page.keyboard.press('KeyH');
  await expect(page.locator('#movement-tools')).toHaveAttribute('data-stealth', 'concealed');
  await page.screenshot({ path: 'artifacts/pursuit/broke-sight.png' });
  const state = await saved(page);
  expect(state.actors[1].pursuit.y).toBeGreaterThan(state.actors[0].y + 0.3);
  expect(state.actors[1].pursuit.witnessed).not.toBe(true);
});

test('question controls explain why a visible hider takes priority', async ({ page }) => {
  const s = arena();
  s.hider = 1;
  Object.assign(s.actors[0], { x: 8.5 });
  Object.assign(s.actors[1], { x: 14.5 });
  await load(page, s);
  await expect(page.locator('#objective')).toContainText('Chase active');
  await page.keyboard.press('KeyQ');
  await expect(page.locator('.question-row')).not.toHaveCount(0);
  await expect(page.locator('.question-row:not(:disabled)')).toHaveCount(0);
  await page.locator('.question-option').first().focus();
  await expect(page.locator('.question-preview:visible')).toContainText('active chase');
  await page.screenshot({ path: 'artifacts/pursuit/questions-paused.png' });
});
