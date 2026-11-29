import { test, expect } from './fixtures';
import { newGame, serialize } from '../../src/simulation';
import { mkdirSync } from 'node:fs';
import type { State } from '../../src/types';

async function load(page: import('@playwright/test').Page, s: State) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Close panel' }).first().click();
  await page
    .locator('#save-file')
    .setInputFiles({ name: 'markers.json', mimeType: 'application/json', buffer: Buffer.from(serialize(s)) });
  await page.waitForFunction(
    (expected) => {
      const saved = JSON.parse(localStorage.getItem('last-stop-match-v1') ?? 'null');
      return saved?.world.seed === expected.seed && saved.time >= expected.time;
    },
    { seed: s.world.seed, time: s.time },
  );
  await page.keyboard.press('KeyM');
}
test('real character sprites have distinct names, separated badges and fixed last sightings', async ({
  page,
}) => {
  mkdirSync('artifacts/map-markers', { recursive: true });
  const s = newGame('map-marker-party', 20, 'hider');
  s.hider = 0;
  s.lastKnown = [
    { id: 1, station: 0, time: 0 },
    { id: 2, station: 0, time: 0 },
  ];
  s.actors.forEach((a) => (a.nextThink = 1e9));
  s.paused = true;
  await load(page, s);
  await expect(page.locator('.map-traveler')).toHaveCount(3);
  await expect(page.locator('.map-character-sprite')).toHaveCount(3);
  await expect(page.locator('.map-character-name')).toHaveText(['You', 'Mira', 'Kit']);
  expect(await page.locator('.map-traveler').allTextContents()).not.toContain('🧐');
  const urls = await page
    .locator('.map-character-sprite')
    .evaluateAll((els) => els.map((el) => el.getAttribute('href')));
  expect(new Set(urls).size).toBe(3);
  expect(urls.every((url) => url?.startsWith('data:image/png'))).toBe(true);
  const boxes = await page.locator('.map-character-nameplate').evaluateAll((els) =>
    els.map((el) => {
      const b = el.getBoundingClientRect();
      return { x: b.x, y: b.y, right: b.right, bottom: b.bottom };
    }),
  );
  for (let i = 0; i < boxes.length; i++)
    for (let j = i + 1; j < boxes.length; j++)
      expect(
        boxes[i].right <= boxes[j].x ||
          boxes[j].right <= boxes[i].x ||
          boxes[i].bottom <= boxes[j].y ||
          boxes[j].bottom <= boxes[i].y,
      ).toBe(true);
  await expect(page.locator('[data-actor="1"]')).toHaveAttribute('aria-label', /last seen/);
  const before = await page.locator('[data-actor="1"]').getAttribute('data-anchor-x');
  await page.waitForTimeout(350);
  await expect(page.locator('[data-actor="1"]')).toHaveAttribute('data-anchor-x', before!);
  await page.screenshot({ path: 'artifacts/map-markers/shared-station.png' });
  const crop = await page.locator('.map-traveler').evaluateAll((els) => {
    const boxes = els.map((el) => el.getBoundingClientRect());
    const x = Math.min(...boxes.map((b) => b.x)) - 6,
      y = Math.min(...boxes.map((b) => b.y)) - 6;
    return {
      x,
      y,
      width: Math.max(...boxes.map((b) => b.right)) - x + 6,
      height: Math.max(...boxes.map((b) => b.bottom)) - y + 6,
    };
  });
  await page.screenshot({ path: 'artifacts/map-markers/character-detail.png', clip: crop });
  await page.setViewportSize({ width: 880, height: 700 });
  await page.screenshot({ path: 'artifacts/map-markers/shared-station-compact.png' });
});

test('character markers retain identity and follow real transit positions away from the starting station', async ({
  page,
}) => {
  const s = newGame('map-marker-journey', 20, 'seeker');
  s.hider = 2;
  s.phase = 'search';
  s.time = s.searchAt = 130;
  s.committed = 12;
  s.paused = true;
  s.actors.forEach((a) => (a.nextThink = 1e9));
  const a = s.actors[0];
  a.station = 7;
  const e = s.world.edges.find((e) => e.a === 7 || e.b === 7)!;
  a.journey = [{ from: 7, to: e.a === 7 ? e.b : e.a, line: e.line, kind: e.kind, depart: 100, arrive: 200 }];
  await load(page, s);
  await expect(page.locator('.map-traveler')).toHaveCount(2);
  await expect(page.locator('[data-actor="2"]')).toHaveCount(0);
  const first = await page.locator('[data-actor="0"]').getAttribute('data-anchor-x');
  const firstY = await page.locator('[data-actor="0"]').getAttribute('data-anchor-y');
  s.time = 180;
  await load(page, s);
  const next = await page.locator('[data-actor="0"]').getAttribute('data-anchor-x');
  const nextY = await page.locator('[data-actor="0"]').getAttribute('data-anchor-y');
  expect([first, firstY]).not.toEqual([next, nextY]);
  await expect(page.locator('[data-actor="0"] .map-character-name')).toHaveText('You');
  await page.screenshot({ path: 'artifacts/map-markers/in-transit.png' });
});
