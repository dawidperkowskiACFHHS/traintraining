import { test, expect, menuAction, type Page } from './fixtures';
import { newGame, serialize } from '../../src/simulation';
import type { State } from '../../src/types';
import { mkdirSync } from 'node:fs';

function fixture() {
  const s = newGame('town-minimap-browser', 20, 'seeker');
  s.phase = 'search';
  s.time = s.searchAt = 130;
  s.hider = 2;
  s.committed = 9;
  s.actors[2].station = 9;
  s.actors.forEach((a) => (a.nextThink = 1e9));
  s.cardReady = 1e9;
  s.settings.reducedMotion = true;
  return s;
}
async function load(page: Page, s: State) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Close panel' }).first().click();
  await page
    .locator('#save-file')
    .setInputFiles({ name: 'minimap.json', mimeType: 'application/json', buffer: Buffer.from(serialize(s)) });
  await page.waitForFunction(
    (seed) => JSON.parse(localStorage.getItem('last-stop-match-v1') ?? 'null')?.world.seed === seed,
    s.world.seed,
  );
}
async function fits(page: Page) {
  const result = await page.locator('#town-minimap').evaluate((root) => {
    const r = root.getBoundingClientRect(),
      c = root.querySelector('canvas')!.getBoundingClientRect();
    const location = document.querySelector('.party-plaque')!.getBoundingClientRect();
    const overlaps = [
      ...document.querySelectorAll<HTMLElement>(
        '.party-plaque,.journey-clock,.header-tools,#objective,#context-prompt,#player-condition,#movement-tools,.rail-nav,#game-notice > *,#toast > *',
      ),
    ]
      .filter((el) => el.getClientRects().length)
      .filter((el) => {
        const b = el.getBoundingClientRect();
        return (
          b.width > 0 &&
          b.height > 0 &&
          r.left < b.right &&
          r.right > b.left &&
          r.top < b.bottom &&
          r.bottom > b.top
        );
      })
      .map((el) => el.id || el.className);
    const outside = [...root.querySelectorAll<HTMLElement>('canvas,.town-minimap-heading,.town-minimap-key')]
      .filter((el) => {
        const b = el.getBoundingClientRect();
        return (
          b.left < r.left + 6 ||
          b.right > r.right - 6 + 0.5 ||
          b.top < r.top + 6 ||
          b.bottom > r.bottom - 6 + 0.5
        );
      })
      .map((el) => el.className || el.tagName);
    return {
      outside,
      small: r.width <= 180 && r.height <= 180,
      viewport: r.right <= innerWidth && r.bottom <= innerHeight,
      belowLocation: r.top >= location.bottom + 8,
      leftSide: r.left <= 24,
      overlaps,
      canvasInside: c.width <= r.width - 12,
    };
  });
  expect(result).toEqual({
    outside: [],
    small: true,
    viewport: true,
    belowLocation: true,
    leftSide: true,
    overlaps: [],
    canvasInside: true,
  });
}
test('town minimap stays in its frame on the left without overlapping HUD information', async ({ page }) => {
  mkdirSync('artifacts/town-minimap', { recursive: true });
  const s = fixture();
  s.settings.textScale = 1.4;
  await load(page, s);
  await expect(page.locator('#town-minimap')).toBeVisible();
  for (const [width, height] of [
    [1848, 1000],
    [1280, 800],
    [880, 700],
  ]) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(150);
    await fits(page);
    await page.screenshot({ path: `artifacts/town-minimap/play-${width}.png` });
    await page.locator('#town-minimap').screenshot({ path: `artifacts/town-minimap/frame-${width}.png` });
  }
  await page.locator('.party-plaque').evaluate(el=>{el.style.minHeight='180px';});
  await page.waitForTimeout(150);
  await fits(page);
  await page.locator('.party-plaque').evaluate(el=>{el.style.minHeight='';});
  await page.waitForTimeout(150);
  await fits(page);
});
test('minimap follows actual movement, hides behind panels and remembers the visibility setting', async ({
  page,
}) => {
  const s = fixture();
  await load(page, s);
  await expect(page.locator('#town-minimap')).toBeVisible();
  const before = await page.locator('#town-minimap canvas').evaluate((c: HTMLCanvasElement) => c.toDataURL());
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(450);
  await page.keyboard.up('KeyD');
  const after = await page.locator('#town-minimap canvas').evaluate((c: HTMLCanvasElement) => c.toDataURL());
  expect(after).not.toBe(before);
  await page.keyboard.press('KeyM');
  await expect(page.locator('#town-minimap')).toBeHidden();
  await page.keyboard.press('Escape');
  await expect(page.locator('#town-minimap')).toBeVisible();
  await menuAction(page, 'settings');
  await page.locator('[data-action=settings-tab][data-value=general]').click();
  await page.getByRole('checkbox', { name: 'Town minimap', exact: true }).uncheck();
  await page.keyboard.press('Escape');
  await expect(page.locator('#town-minimap')).toBeHidden();
  await page.reload();
  await page.getByRole('button', { name: 'Resume saved match', exact: true }).click();
  await expect(page.locator('#town-minimap')).toBeHidden();
  await menuAction(page, 'settings');
  await page.locator('[data-action=settings-tab][data-value=general]').click();
  await page.getByRole('checkbox', { name: 'Town minimap', exact: true }).check();
  await page.keyboard.press('Escape');
  await expect(page.locator('#town-minimap')).toBeVisible();
});
test('indoors shows the occupied room and exit, and vehicle travel hides the town map', async ({ page }) => {
  const s = fixture(),
    station = s.world.stations.find((st) => st.local.buildings.some((b) => b.room))!;
  const inside = station.local.buildings.findIndex((b) => b.room),
    b = station.local.buildings[inside];
  Object.assign(s.actors[0], { station: station.id, inside, x: b.interior.x, y: b.interior.y });
  s.actors[2].station = (station.id + 5) % 20;
  s.committed = s.actors[2].station;
  await load(page, s);
  await expect(page.locator('.town-minimap-heading')).toContainText('Indoors');
  await expect(page.locator('.minimap-platform')).toContainText('Exit');
  await fits(page);
  await page.locator('#town-minimap').screenshot({ path: 'artifacts/town-minimap/indoors.png' });
  const ride = fixture();
  ride.world.seed = 'minimap-vehicle';
  const e = ride.world.edges.find((e) => e.a === 0 || e.b === 0)!;
  ride.actors[0].journey = [
    { from: 0, to: e.a === 0 ? e.b : e.a, line: e.line, kind: e.kind, depart: 100, arrive: 200 },
  ];
  await load(page, ride);
  await expect(page.locator('#journey-view')).toBeVisible();
  await expect(page.locator('#town-minimap')).toBeHidden();
});
