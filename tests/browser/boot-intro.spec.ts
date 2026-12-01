import { test, expect } from './fixtures';

test('launch plays logo, titles, then menu without loading gameplay', async ({ page }) => {
  const gameplay: string[] = [],
    errors: string[] = [];
  page.on('request', (r) => {
    if (/\/src\/(main|academy-adventure|simulation|shared-menu-art)\.ts|\/phaser[./]/.test(r.url()))
      gameplay.push(r.url());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#boot-intro')).toHaveAttribute('data-phase', 'logo');
  await expect(page.locator('#main-menu')).toBeHidden();
  await expect(page.locator('.boot-intro-emblem')).toBeVisible();
  const arrival = await page.locator('.boot-intro-emblem').evaluate((el) => getComputedStyle(el).transform);
  await page.waitForTimeout(450);
  expect(await page.locator('.boot-intro-emblem').evaluate((el) => getComputedStyle(el).transform)).not.toBe(
    arrival,
  );
  await page.screenshot({ path: 'artifacts/boot-intro/logo.png' });
  await expect(page.locator('#boot-intro')).toHaveAttribute('data-phase', 'title');
  await page.waitForTimeout(240);
  await expect(page.getByRole('heading', { name: 'Horizon Discovery', exact: true })).toBeVisible();
  await page.screenshot({ path: 'artifacts/boot-intro/titles.png' });
  await expect(page.locator('#boot-intro')).toHaveCount(0);
  await expect(page.locator('#main-menu')).toBeVisible();
  await expect(page.locator('[data-academy=select-academy]')).toBeFocused();
  expect(gameplay).toEqual([]);
  expect(errors).toEqual([]);
  await expect(page.locator('#world canvas, #adventure-world canvas')).toHaveCount(0);
});

for (const key of ['Enter', 'Space', 'Escape']) {
  test(`${key} skips once without activating the menu underneath`, async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#boot-intro')).toBeVisible();
    await page.keyboard.press(key);
    await expect(page.locator('#boot-intro')).toHaveCount(0);
    await expect(page.locator('#main-menu')).toBeVisible();
    await expect(page.locator('#main-menu')).toHaveAttribute('data-environment', 'hybrid');
    await page.locator('[data-academy=menu-help]').click();
    await expect(page.locator('.shared-detail')).toBeVisible();
  });
}

test('pointer dismissal and reload work, returning from settings does not replay the intro', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#boot-intro button')).toHaveCount(0);
  await page.locator('#boot-intro').click({ position: { x: 8, y: 8 } });
  await expect(page.locator('#main-menu')).toHaveAttribute('data-environment', 'hybrid');
  await page.locator('[data-academy=game-settings]').click();
  await expect(page.locator('.settings-body')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#boot-intro')).toHaveCount(0);
  await expect(page.locator('[data-academy=game-settings]')).toBeFocused();
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.locator('#boot-intro')).toHaveAttribute('data-phase', 'logo');
  await page.locator('#boot-intro').click({ position: { x: 8, y: 8 } });
  await expect(page.locator('#main-menu')).toBeVisible();
});

test('controller skip waits for release and does not select a world with the same press', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const pad = {
      connected: true,
      buttons: Array.from({ length: 16 }, () => ({ pressed: false })),
      axes: [0, 0],
    };
    Object.defineProperty(navigator, 'getGamepads', { value: () => [null, pad] });
    (window as any).introPad = pad;
  });
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#boot-intro')).toBeVisible();
  await page.evaluate(() => {
    (window as any).introPad.buttons[0].pressed = true;
  });
  await expect(page.locator('#main-menu')).toBeVisible();
  await page.waitForTimeout(100);
  await expect(page.locator('#main-menu')).toHaveAttribute('data-environment', 'hybrid');
  await page.evaluate(() => {
    (window as any).introPad.buttons[0].pressed = false;
  });
  await page.waitForTimeout(50);
  await page.evaluate(() => {
    (window as any).introPad.buttons[0].pressed = true;
  });
  await expect(page.locator('#main-menu')).toHaveAttribute('data-environment', 'academy');
});

for (const system of [false, true]) {
  test(`reduced motion uses static logo and titles (${system ? 'system' : 'game'} preference)`, async ({
    page,
  }) => {
    if (system) await page.emulateMedia({ reducedMotion: 'reduce' });
    else
      await page.addInitScript(() =>
        localStorage.setItem('last-stop-preferences-v1', '{"reducedMotion":true}'),
      );
    await page.clock.install();
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#boot-intro')).toHaveClass(/boot-intro-reduced/);
    await expect(page.locator('.boot-intro-emblem')).toHaveCSS('animation-name', 'none');
    await expect(page.locator('.boot-intro-logo')).toHaveCSS('transition-duration', '0s');
    await expect(page.locator('.boot-intro-train')).toBeHidden();
    await page.clock.runFor(700);
    await expect(page.locator('#boot-intro')).toHaveAttribute('data-phase', 'title');
    await page.screenshot({ path: `artifacts/boot-intro/reduced-${system}.png` });
    await page.clock.runFor(1500);
    await expect(page.locator('#main-menu')).toBeVisible();
  });
}

for (const viewport of [
  { width: 880, height: 700 },
  { width: 375, height: 812 },
]) {
  test(`titles fit ${viewport.width}px with enlarged text and keyboard skip`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.addInitScript(() => localStorage.setItem('last-stop-preferences-v1', '{"textScale":1.4}'));
    await page.clock.install();
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await page.clock.runFor(1600);
    await expect(page.locator('#boot-intro')).toHaveAttribute('data-phase', 'title');
    expect(await page.locator('.boot-intro-title').evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
      true,
    );
    await expect(page.locator('.boot-intro-title h1')).toBeInViewport();
    await page.screenshot({ path: `artifacts/boot-intro/title-${viewport.width}-140.png` });
    await page.keyboard.press('Tab');
    await expect(page.locator('#boot-intro')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('#main-menu')).toBeVisible();
  });
}
