import { test, expect, menuAction, type Page } from './fixtures';
import { newGame, serialize } from '../../src/simulation';
import { townFeatures } from '../../src/fieldcraft';
import { updateResidents } from '../../src/residents';
import type { State } from '../../src/types';
import { mkdirSync, writeFileSync } from 'node:fs';

async function load(page: Page, state: State) {
  state.actors.forEach((a) => (a.nextThink = 1e9));
  state.rules.headStart = 3600;
  state.time = 30;
  await page.goto('/');
  await page.locator('#save-file').setInputFiles({
    name: 'town-details.json',
    mimeType: 'application/json',
    buffer: Buffer.from(serialize(state)),
  });
  await expect(page.locator('.title-screen')).toHaveCount(0);
  await expect(page.locator('#world canvas')).toBeVisible();
  await expect(page.locator('.toast')).toHaveCount(0, { timeout: 10000 });
  await page.waitForTimeout(350);
}
test.beforeEach(async ({ page }) => {
  mkdirSync('artifacts/town-details', { recursive: true });
  await page.setViewportSize({ width: 1440, height: 1000 });
});

test('districts, connected interiors, and station life render without errors', async ({ page }) => {
  test.setTimeout(180000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  for (const kind of ['market', 'rail', 'forest'] as const) {
    const s = newGame('town-details-gallery', 40, 'hider');
    s.phase = 'headstart';
    s.settings.reducedMotion = true;
    const station = s.world.stations.find((st) => st.kind === kind)!;
    const b = station.local.buildings[0];
    Object.assign(s.actors[0], { station: station.id, ...b.door, inside: null });
    await load(page, s);
    await page.screenshot({ path: `artifacts/town-details/${kind}-street.png` });
  }
  for (const kind of ['cafe', 'library', 'home', 'mall']) {
    const s = newGame('town-details-gallery', 20, 'hider');
    s.phase = 'headstart';
    s.settings.reducedMotion = true;
    const station = s.world.stations[0],
      index = station.local.buildings.findIndex((b) => b.kind === kind);
    const b = station.local.buildings[index];
    Object.assign(s.actors[0], { ...b.interior, inside: index });
    updateResidents(s, 0.1);
    await load(page, s);
    await page.screenshot({ path: `artifacts/town-details/${kind}-interior.png` });
  }
  const station = newGame('station-life', 20, 'hider');
  station.phase = 'headstart';
  Object.assign(station.actors[0], station.world.stations[0].local.platform);
  await load(page, station);
  await page.screenshot({ path: 'artifacts/town-details/station-life.png' });
  expect(errors).toEqual([]);
});

test('pausing freezes town activity and character animation', async ({ page }) => {
  const s = newGame('paused-town', 20, 'hider');
  s.phase = 'headstart';
  Object.assign(s.actors[0], s.world.stations[0].local.platform);
  await load(page, s);
  await page.keyboard.press('Space');
  await expect(page.getByRole('button', { name: 'Resume', exact: true })).toBeVisible();
  await page.waitForTimeout(500);
  const before = await page.locator('#world canvas').screenshot();
  await page.waitForTimeout(350);
  expect(await page.locator('#world canvas').screenshot()).toEqual(before);
});

test('object-state and action frames are visibly different', async ({ page }) => {
  await page.goto('/');
  const result = await page.evaluate(async () => {
    const source = '/src/';
    const { fieldObjectCanvas } = await import(source + 'field-art.ts');
    const { playerCanvas } = await import(source + 'art.ts');
    const { DEFAULT_APPEARANCE } = await import(source + 'appearance.ts');
    const sheet = document.createElement('canvas');
    sheet.width = 720;
    sheet.height = 390;
    const c = sheet.getContext('2d')!;
    c.fillStyle = '#ddd7bd';
    c.fillRect(0, 0, sheet.width, sheet.height);
    c.imageSmoothingEnabled = false;
    c.font = '16px sans-serif';
    const values: string[] = [];
    ['gate', 'window', 'blinds', 'lights'].forEach((kind, row) => {
      c.fillStyle = '#293e3a';
      c.fillText(kind, 8, row * 90 + 25);
      for (const [col, state] of (kind === 'blinds'
        ? ['open', 'closed']
        : kind === 'lights'
          ? ['default', 'off']
          : ['default', 'open']
      ).entries()) {
        const canvas = fieldObjectCanvas(kind, state);
        values.push(canvas.toDataURL());
        c.drawImage(canvas, 90 + col * 110, row * 90, 64, 72);
      }
    });
    for (const [row, pose] of ['peek', 'rummage', 'inspect', 'squeeze', 'wait'].entries()) {
      c.fillStyle = '#293e3a';
      c.fillText(pose, 350, row * 74 + 25);
      for (const frame of [0, 1]) {
        const canvas = playerCanvas(DEFAULT_APPEARANCE, 2, frame, pose);
        values.push(canvas.toDataURL());
        c.drawImage(canvas, 460 + frame * 90, row * 74, 48, 64);
      }
    }
    return { values, image: sheet.toDataURL().split(',')[1] };
  });
  for (let i = 0; i < result.values.length; i += 2) expect(result.values[i]).not.toBe(result.values[i + 1]);
  writeFileSync('artifacts/town-details/states-and-actions.png', Buffer.from(result.image, 'base64'));
});

test('opening blinds and moving furniture update actual saved state through the controls', async ({
  page,
}) => {
  const s = newGame('objects-browser', 20, 'hider');
  s.phase = 'headstart';
  s.settings.reducedMotion = true;
  const t = s.world.stations[0].local;
  for (const kind of ['blinds', 'obstacle'] as const) {
    const f = townFeatures(t).find((f) => f.kind === kind)!;
    Object.assign(s.actors[0], { x: f.x, y: f.y, inside: f.building, path: [] });
    await load(page, s);
    await menuAction(page, 'field');
    await page.locator(`#overlay [data-action=field-use][data-value="${f.id}"]`).click();
    await page.waitForTimeout(150);
    await page.screenshot({ path: `artifacts/town-details/used-${kind}.png` });
    await menuAction(page, 'save');
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('last-stop-match-v1')!));
    if (kind === 'blinds')
      expect(saved.world.stations[0].local.buildings[f.building!].blindsClosed).toBe(true);
    else
      expect(
        saved.world.stations[0].local.features.find((other: { id: string }) => other.id === f.id).moved,
      ).toBe(true);
  }
});
