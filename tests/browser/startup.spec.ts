import { test, expect, menuAction } from './fixtures';

test('animated menu, world selection and Academy information never load gameplay', async ({ page }) => {
  const requested: string[] = [];
  page.on('request', (request) => {
    if (/\/src\/(main|academy-adventure|simulation|shared-menu-art)\.ts|\/phaser[./]/.test(request.url()))
      requested.push(request.url());
  });
  await page.goto('/');
  await expect(page.locator('#main-menu')).toBeVisible();
  await page.locator('[data-academy=select-classic]').click();
  await page.locator('[data-academy=select-academy]').click();
  await page.locator('[data-academy=menu-help]').click();
  await page.keyboard.press('Escape');
  await page.locator('[data-academy=menu-options]').click();
  await page.getByRole('radio', { name: 'Hider', exact: true }).check();
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-academy=menu-options]')).toBeFocused();
  await expect(page.locator('#world canvas, #adventure-world canvas')).toHaveCount(0);
  expect(requested).toEqual([]);
});

test('runtime loads behind feedback, classic setup defers renderer and returning suspends drawing', async ({
  page,
}) => {
  test.setTimeout(90000);
  await page.addInitScript(() => {
    (window as any).worldDrawCalls = 0;
    for (const [prototype, method] of [
      [CanvasRenderingContext2D.prototype, 'drawImage'],
      [WebGLRenderingContext.prototype, 'drawElements'],
      [WebGLRenderingContext.prototype, 'drawArrays'],
      [WebGL2RenderingContext.prototype, 'drawElements'],
      [WebGL2RenderingContext.prototype, 'drawArrays'],
    ] as const) {
      const methods = prototype as unknown as Record<string, (...args: any[]) => any>;
      const original = methods[method];
      methods[method] = function (this: { canvas: HTMLCanvasElement }, ...args: any[]) {
        if (this.canvas.closest?.('#world')) (window as any).worldDrawCalls++;
        return original.apply(this, args);
      };
    }
  });
  let requested = 0;
  let release!: () => void;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(/\/src\/main\.ts(?:\?.*)?$/, async (route) => {
    requested++;
    await held;
    await route.continue();
  });
  try {
    await page.goto('/');
    await page.locator('[data-academy=select-classic]').click();
    await page.locator('[data-academy=menu-new]').click();
    await expect(page.locator('#main-menu')).toHaveAttribute('aria-busy', 'true');
    await expect(page.locator('.ac-menu-notice')).toContainText('Opening');
    await expect(page.locator('[data-academy=select-academy]')).toBeDisabled();
    await expect.poll(() => requested).toBe(1);
    await expect(page.locator('#world canvas')).toHaveCount(0);
  } finally {
    release();
  }
  await expect(page.getByRole('dialog', { name: 'New journey', exact: true })).toBeVisible();
  await expect(page.locator('#world canvas')).toHaveCount(0);
  await page.locator('#journey-seed').fill('lazy-renderer');
  await page.getByRole('button', { name: 'Start game', exact: true }).click();
  await expect(page.locator('body')).toHaveClass(/town-ready/, { timeout: 15000 });
  await expect.poll(() => page.evaluate(() => (window as any).worldDrawCalls)).toBeGreaterThan(0);
  await menuAction(page, 'new-menu');
  await expect(page.locator('#main-menu')).toBeVisible();
  const count = await page.evaluate(() => (window as any).worldDrawCalls);
  await page.waitForTimeout(200);
  expect(await page.evaluate(() => (window as any).worldDrawCalls)).toBe(count);
  await page.locator('[data-academy=select-academy]').click();
  await page.locator('[data-academy=menu-new]').click();
  await expect(page.locator('#adventure-world canvas')).toBeVisible();
});

test('a failed runtime request preserves saves and offers working reload', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => localStorage.setItem('last-stop-match-v1', 'retained-save'));
  const runtimePath = /\/src\/main\.ts(?:\?.*)?$/;
  await page.route(runtimePath, (route) => route.abort());
  await page.goto('/');
  await page.locator('[data-academy=select-classic]').click();
  await page.locator('[data-academy=menu-new]').click();
  await expect(page.locator('.ac-menu-notice')).toContainText('could not load');
  expect(await page.evaluate(() => localStorage.getItem('last-stop-match-v1'))).toBe('retained-save');
  await page.unroute(runtimePath);
  await page.getByRole('button', { name: 'Reload', exact: true }).click();
  await expect(page.locator('[data-academy=menu-new]')).toBeEnabled();
  await page.locator('[data-academy=menu-new]').click();
  await expect(page.getByRole('dialog', { name: 'New journey', exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});

test('Academy can launch first and returns current text and motion preferences', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await page.locator('[data-academy=menu-new]').click();
  await expect(page.locator('#adventure-world canvas')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.locator('[data-setting=textScale][value="1.4"]').check();
  await page.locator('[data-setting=reducedMotion]').check();
  await page.locator('[data-av=title]').click();
  await expect(page.locator('#main-menu')).toHaveClass(/ac-reduced/);
  expect(await page.locator('#main-menu').evaluate((el) => el.style.getPropertyValue('--ac-scale'))).toBe(
    '1.4',
  );
  await expect(page.locator('[data-academy=menu-continue]')).toBeEnabled();
  await expect(page.locator('#adventure-world canvas')).toHaveCount(0);
  expect(errors).toEqual([]);
});
