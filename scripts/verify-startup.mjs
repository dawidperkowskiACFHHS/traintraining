import { chromium, expect } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';

const browser = await chromium.launch({
  channel: 'msedge',
  headless: true,
  ...(process.env.PLAYWRIGHT_EXECUTABLE_PATH
    ? { executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH }
    : {}),
});
try {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    serviceWorkers: 'allow',
  });
  const page = await context.newPage();
  const errors = [];
  let heartbeats = 0;
  page.on('pageerror', (error) => errors.push(error.message));
  await page.route('**/__desktop', (route) =>
    route.fulfill({ contentType: 'application/json', body: '{"app":"last-stop"}' }),
  );
  await page.route('**/__alive', (route) => {
    heartbeats++;
    return route.fulfill({ body: 'ok' });
  });
  await page.route('http://127.0.0.1:11434/**', (route) =>
    route.fulfill({ status: 503, body: 'offline verification' }),
  );
  await page.goto(process.env.STARTUP_PROFILE_URL ?? 'http://127.0.0.1:5191');
  await expect(page.locator('#main-menu')).toBeVisible();
  await expect(page.locator('#world canvas')).toHaveCount(0);
  await expect.poll(() => heartbeats).toBeGreaterThan(0);
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null, null, { timeout: 45000 });
  const cachedFiles = await page.evaluate(async () => {
    const key = (await caches.keys()).find((key) => key.startsWith('last-stop-'));
    return key ? (await (await caches.open(key)).keys()).length : 0;
  });
  await context.setOffline(true);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.locator('[data-academy=menu-new]')).toBeVisible();
  await page.locator('[data-academy=select-classic]').click();
  await page.locator('[data-academy=select-academy]').click();
  await page.locator('[data-academy=menu-new]').click();
  await expect(page.locator('#adventure-world canvas')).toBeVisible({ timeout: 15000 });
  await page.screenshot({ path: 'artifacts/performance/offline-academy.png' });
  await page.keyboard.press('Escape');
  await page.locator('[data-av=title]').click();
  await expect(page.locator('#main-menu')).toBeVisible();
  await page.screenshot({ path: 'artifacts/performance/return-menu.png' });
  await page.setViewportSize({ width: 375, height: 812 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.locator('[data-academy=game-credits]').scrollIntoViewIfNeeded();
  await expect(page.locator('[data-academy=game-credits]')).toBeInViewport();
  expect(errors).toEqual([]);
  const report = {
    menuWithoutRenderer: true,
    heartbeatBeforePlay: true,
    cachedFiles,
    offlineMenu: true,
    offlineAcademy: true,
    returnMenu: true,
    compactReturnMenu: true,
    errors,
  };
  await mkdir('artifacts/performance', { recursive: true });
  await writeFile('artifacts/performance/startup-verification.json', JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report));
} finally {
  await browser.close();
}
