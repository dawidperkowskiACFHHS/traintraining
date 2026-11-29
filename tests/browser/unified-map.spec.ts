import { test, expect, menuAction } from './fixtures';
import { newGame, serialize } from '../../src/simulation';
import { configureSession } from '../../src/session';
import { mkdirSync } from 'node:fs';

test('map shows planning, itinerary, departures and notes together without tabs', async ({ page }) => {
  mkdirSync('artifacts/unified-map', { recursive: true });
  const s = newGame('unified-map', 20, 'seeker');
  configureSession(s, 'quick', 'standard');
  s.settings.textScale = 1.4;
  s.phase = 'search';
  s.time = s.searchAt = 130;
  s.committed = 9;
  s.actors.forEach((a) => (a.nextThink = 1e9));
  s.actors[1].station = 9;
  await page.goto('/');
  await page.getByRole('button', { name: 'Close panel' }).first().click();
  await page
    .locator('#save-file')
    .setInputFiles({ name: 'map.json', mimeType: 'application/json', buffer: Buffer.from(serialize(s)) });
  await page.waitForFunction(
    (seed) => JSON.parse(localStorage.getItem('last-stop-match-v1') ?? 'null')?.world.seed === seed,
    s.world.seed,
  );
  await page.keyboard.press('KeyM');
  await expect(page.locator('#overlay .modal-header h2')).toBeHidden();
  await expect(page.locator('#overlay .panel-clock')).toHaveCount(0);
  await page.locator('[data-action=select-station][data-index="12"]').click();
  await expect(page.locator('.map-detail-tabs')).toHaveCount(0);
  await expect(page.locator('.map-body select,.map-body details')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Your journey', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Next departures', exact: true })).toBeVisible();
  await expect(page.locator('.departure-row')).toHaveCount(
    s.world.edges.filter((e) => e.a === 12 || e.b === 12).length,
  );
  await page.locator('[data-disclosure=route-options] > summary').click();
  await page.locator('[data-action=route-delay][data-value="60"]').click();
  await expect(page.locator('[data-action=route-delay][data-value="60"]')).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.screenshot({ path: 'artifacts/unified-map/desktop.png', fullPage: true });
  await page.locator('#annotation').fill('Meet by the landmark.');
  await page.keyboard.press('Escape');
  await menuAction(page, 'save');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('last-stop-match-v1')!));
  expect(saved.notes[12]).toBe('Meet by the landmark.');
  await page.setViewportSize({ width: 880, height: 700 });
  await page.keyboard.press('KeyM');
  await page.locator('[data-action=select-station][data-index="12"]').click();
  await page.screenshot({ path: 'artifacts/unified-map/compact.png', fullPage: true });
  expect(
    await page.locator('.modal').evaluate((el) => ({
      width: el.scrollWidth <= el.clientWidth + 2,
      height: el.scrollHeight <= el.clientHeight + 2,
    })),
  ).toEqual({ width: true, height: true });
  expect(await page.locator('.modal').evaluate((el) => el.scrollWidth <= el.clientWidth + 2)).toBe(true);
  await page.getByRole('button', { name: 'Walk to platform & travel', exact: true }).scrollIntoViewIfNeeded();
  await page.getByRole('button', { name: 'Walk to platform & travel', exact: true }).click();
  await menuAction(page, 'save');
  const booked = await page.evaluate(() => JSON.parse(localStorage.getItem('last-stop-match-v1')!));
  expect(booked.actors[0].travelPlan.notBefore).toBeGreaterThanOrEqual(190);
});

test('busy and distant stations fit without scrolling or clipped actions at enlarged text', async ({
  page,
}) => {
  test.setTimeout(90000);
  const s = newGame('map-density', 40, 'seeker');
  configureSession(s, 'quick', 'standard');
  s.settings.textScale = 1.4;
  s.phase = 'search';
  s.time = s.searchAt = 130;
  s.committed = 9;
  s.actors.forEach((a) => (a.nextThink = 1e9));
  const busy = [...s.world.stations].sort(
    (a, b) =>
      s.world.edges.filter((e) => e.a === b.id || e.b === b.id).length -
      s.world.edges.filter((e) => e.a === a.id || e.b === a.id).length,
  )[0].id;
  await page.goto('/');
  await page.getByRole('button', { name: 'Close panel' }).first().click();
  await page
    .locator('#save-file')
    .setInputFiles({ name: 'density.json', mimeType: 'application/json', buffer: Buffer.from(serialize(s)) });
  await page.waitForFunction(
    (seed) => JSON.parse(localStorage.getItem('last-stop-match-v1') ?? 'null')?.world.seed === seed,
    s.world.seed,
  );
  await page.keyboard.press('KeyM');
  for (const [width, height] of [
    [1836, 1000],
    [1280, 800],
    [880, 700],
  ]) {
    await page.setViewportSize({ width, height });
    for (const station of [0, busy, 39]) {
      await page.locator(`[data-action=select-station][data-index="${station}"]`).click();
      await expect(page.locator('.departure-row')).toHaveCount(
        s.world.edges.filter((e) => e.a === station || e.b === station).length,
      );
      const issues = await page.locator('.modal').evaluate((root) => {
        const box = root.getBoundingClientRect();
        return {
          overflow: root.scrollHeight > root.clientHeight + 2 || root.scrollWidth > root.clientWidth + 2,
          outside: [...root.querySelectorAll<HTMLElement>('button,textarea,.departure-row,.route-stops li')]
            .filter((e) => e.getClientRects().length)
            .filter((e) => {
              const b = e.getBoundingClientRect();
              return b.bottom > box.bottom + 2 || b.right > box.right + 2 || b.left < box.left - 2;
            })
            .map((e) => e.textContent?.slice(0, 50)),
        };
      });
      await page.screenshot({ path: `artifacts/unified-map/density-${width}-${station}.png` });
      expect(issues, `${width}×${height}, station ${station}`).toEqual({ overflow: false, outside: [] });
    }
  }
});

test('station details and transport pictograms are readable at default text size', async ({ page }) => {
  const s = newGame('map-density', 40, 'seeker');
  s.phase = 'search';
  s.time = s.searchAt = 130;
  s.committed = 9;
  s.cardReady = 1e9;
  s.actors.forEach((a) => (a.nextThink = 1e9));
  await page.setViewportSize({ width: 1848, height: 1000 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Close panel' }).first().click();
  await page.locator('#save-file').setInputFiles({
    name: 'readability.json',
    mimeType: 'application/json',
    buffer: Buffer.from(serialize(s)),
  });
  await page.waitForFunction(
    (seed) => JSON.parse(localStorage.getItem('last-stop-match-v1') ?? 'null')?.world.seed === seed,
    s.world.seed,
  );
  await page.keyboard.press('KeyM');
  for (const selector of [
    '.station-kind',
    '.candidate-status',
    '.landmark-note b',
    '.departure-row strong',
    '.departure-row td',
  ]) {
    expect(
      await page
        .locator(selector)
        .first()
        .evaluate((el) => parseFloat(getComputedStyle(el).fontSize)),
      selector,
    ).toBeGreaterThanOrEqual(12);
  }
  await expect(page.locator('.map-controls .icon-bullet')).toBeVisible();
  await expect(page.locator('.map-controls .icon-walk')).toBeVisible();
  await expect(page.locator('.candidate-status')).toContainText('Possible hiding district');
  await expect(page.locator('.landmark-note')).toContainText('Landmark');
  await page.screenshot({ path: 'artifacts/unified-map/readability-1848.png' });
  await page.locator('.service-choices').screenshot({ path: 'artifacts/unified-map/transport-icons.png' });
  await page.locator('.station-node[data-index="39"]').click();
  const footerSizes = await page
    .locator(
      '.map-dock button,.map-dock legend,.map-route b,.map-route small,.journey-total strong,.journey-total span',
    )
    .evaluateAll((els) =>
      els
        .filter((el) => el.getClientRects().length)
        .map((el) => ({
          text: el.textContent?.slice(0, 40),
          size: parseFloat(getComputedStyle(el).fontSize),
        })),
    );
  expect(footerSizes.filter((item) => item.size < 12)).toEqual([]);
  await page.screenshot({ path: 'artifacts/unified-map/journey-readable-1848.png' });
  await page.locator('.map-dock').screenshot({ path: 'artifacts/unified-map/journey-strip.png' });
});
