import { test, expect, type Page } from './fixtures';

async function openMenu(page: Page) {
  await page.addInitScript(() => {
    (window as any).menuCameraFrames = [];
    const original = CanvasRenderingContext2D.prototype.setTransform;
    CanvasRenderingContext2D.prototype.setTransform = function (...args: any[]) {
      if (this.canvas.classList.contains('ac-title-canvas') && typeof args[0] === 'number') {
        const frames = (window as any).menuCameraFrames;
        frames.push({ zoom: args[0], x: (480 - args[4]) / args[0], y: (300 - args[5]) / args[0] });
        if (frames.length > 600) frames.shift();
      }
      return (original as any).apply(this, args);
    };
  });
  await page.clock.install();
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  // The presentation may finish on its own; camera checks start at the real menu.
  await page.clock.runFor(3400);
  await expect(page.locator('#main-menu')).toBeVisible();
  await expect
    .poll(() =>
      page
        .locator('.shared-preview')
        .first()
        .evaluate((c: HTMLCanvasElement) => c.getContext('2d')!.getImageData(0, 0, 1, 1).data[3]),
    )
    .toBe(255);
}
const clearFrames = (page: Page) =>
  page.evaluate(() => {
    (window as any).menuCameraFrames = [];
  });
const lastApproach = (page: Page) =>
  page.evaluate(() => (window as any).menuCameraFrames.filter((f: any) => f.zoom > 1.3).at(-1));
const scenePixel = (page: Page) =>
  page
    .locator('.ac-title-canvas')
    .evaluate((c: HTMLCanvasElement) =>
      [...c.getContext('2d')!.getImageData(900, 200, 1, 1).data].slice(0, 3),
    );
// At the settled zoom, this samples the station frame or the railway sky.
const destinationPixel = { academy: [176, 176, 184], classic: [96, 64, 88] };

for (const world of ['academy', 'classic'] as const) {
  test(`hybrid flies ${world === 'academy' ? 'up to orbit' : 'down to town'} with a steady menu`, async ({
    page,
  }) => {
    await openMenu(page);
    const box = await page.locator('.shared-game-menu').boundingBox();
    const commands = await page.locator('.shared-command-area').boundingBox();
    await clearFrames(page);
    await page.locator(`[data-academy=select-${world}]`).click();
    await page.clock.runFor(350);
    const camera = await lastApproach(page);
    expect(camera.zoom).toBeGreaterThan(1.3);
    if (world === 'academy') expect(camera.y).toBeLessThan(300);
    else expect(camera.y).toBeGreaterThan(300);
    await page.screenshot({ path: `artifacts/menu-flight/hybrid-to-${world}-approach.png` });
    expect(await page.locator('.shared-game-menu').boundingBox()).toEqual(box);
    expect(await page.locator('.shared-command-area').boundingBox()).toEqual(commands);
    await page.clock.runFor(2200);
    expect(await scenePixel(page)).toEqual(destinationPixel[world]);
    await page.screenshot({ path: `artifacts/menu-flight/${world}-arrived.png` });
    await expect(page.locator('#world canvas, #adventure-world canvas')).toHaveCount(0);
  });
}

test('both reverse routes pull out through the hybrid view and fly into the other world', async ({
  page,
}) => {
  await openMenu(page);
  await page.locator('[data-academy=select-academy]').click();
  await page.clock.runFor(2500);
  for (const world of ['classic', 'academy'] as const) {
    await clearFrames(page);
    await page.locator(`[data-academy=select-${world}]`).click();
    await page.clock.runFor(200);
    const leaving = await lastApproach(page);
    if (world === 'classic') expect(leaving.y).toBeLessThan(300);
    else expect(leaving.y).toBeGreaterThan(300);
    await page.clock.runFor(400);
    const approaching = await lastApproach(page);
    if (world === 'classic') expect(approaching.y).toBeGreaterThan(300);
    else expect(approaching.y).toBeLessThan(300);
    await page.screenshot({ path: `artifacts/menu-flight/reverse-to-${world}.png` });
    await page.clock.runFor(2200);
    expect(await scenePixel(page)).toEqual(destinationPixel[world]);
  }
});

test('mid-flight switching settles on the latest destination and preserves keyboard focus', async ({
  page,
}) => {
  await openMenu(page);
  await page.locator('[data-academy=menu-new]').focus();
  for (const milliseconds of [140, 80, 120, 50, 90, 110, 40]) {
    await page.keyboard.press('ArrowRight');
    await page.clock.runFor(milliseconds);
    await expect(page.locator('[data-academy=menu-new]')).toBeFocused();
  }
  await page.clock.runFor(2500);
  await expect(page.locator('[data-academy=select-classic]')).toHaveAttribute('aria-pressed', 'true');
  expect(await scenePixel(page)).toEqual([96, 64, 88]);
  await expect(page.locator('[data-academy=menu-new]')).toBeFocused();
});

test('reduced motion changes destination without a camera flight', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openMenu(page);
  for (const world of ['academy', 'classic'] as const) {
    await clearFrames(page);
    await page.locator(`[data-academy=select-${world}]`).click();
    await page.clock.runFor(50);
    const frames = await page.evaluate(() => (window as any).menuCameraFrames);
    expect(frames.length).toBeGreaterThan(0);
    expect(frames.every((f: any) => Math.abs(f.zoom - 1.12) < 0.001)).toBe(true);
    const before = await page.locator('.ac-title-canvas').evaluate((c: HTMLCanvasElement) => c.toDataURL());
    await page.clock.runFor(600);
    expect(await page.locator('.ac-title-canvas').evaluate((c: HTMLCanvasElement) => c.toDataURL())).toBe(
      before,
    );
    expect(await scenePixel(page)).toEqual(destinationPixel[world]);
  }
});

for (const reduced of [false, true]) {
  test(`shared controls return to hybrid and retain the game (${reduced ? 'reduced' : 'normal'} motion)`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: reduced ? 'reduce' : 'no-preference' });
    await openMenu(page);
    await page.locator('.ac-title-canvas').evaluate((canvas) => {
      (window as any).sharedBackdropCanvas = canvas;
      (window as any).sharedFullscreenCalls = 0;
      document.documentElement.requestFullscreen = async () => {
        (window as any).sharedFullscreenCalls++;
      };
    });
    const expectHybrid = async () => {
      await page.clock.runFor(reduced ? 80 : 2500);
      await expect(page.locator('#main-menu')).toHaveAttribute('data-environment', 'hybrid');
      expect(await page.evaluate(() => (window as any).menuCameraFrames.at(-1))).toEqual({
        zoom: 1,
        x: 480,
        y: 300,
      });
      expect(
        await page.locator('.ac-title-canvas').evaluate((c) => c === (window as any).sharedBackdropCanvas),
      ).toBe(true);
    };
    await page.locator('[data-academy=select-academy]').click();
    await page.clock.runFor(2500);
    await page.locator('[data-academy=game-settings]').hover();
    await expect(page.locator('#main-menu')).toHaveAttribute('data-environment', 'academy');
    await page.locator('[data-academy=game-fullscreen]').click();
    await expectHybrid();
    expect(await page.evaluate(() => (window as any).sharedFullscreenCalls)).toBe(1);
    await expect(page.locator('[data-academy=select-academy]')).toHaveAttribute('aria-pressed', 'true');

    for (const panel of ['settings', 'credits']) {
      const selected = panel === 'settings' ? 'academy' : 'classic';
      await page.locator(`[data-academy=select-${selected}]`).click();
      await page.clock.runFor(2500);
      if (panel === 'settings') await page.locator('[data-academy=menu-help]').click();
      const control = page.locator(`[data-academy=game-${panel}]`);
      if (panel === 'credits') {
        await control.focus();
        await page.evaluate(() => {
          const pad = {
            connected: true,
            axes: [0, 0],
            buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: i === 0 })),
          };
          (window as any).sharedPad = pad;
          Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => [pad] });
        });
      } else await control.click();
      await page.clock.runFor(150);
      await expect(page.locator(`.${panel}-body`)).toBeVisible();
      await expectHybrid();
      await expect(page.getByRole('dialog')).toHaveCount(1);
      await expect(page.locator('.shared-game-menu')).toBeHidden();
      await expect(page.locator('#app')).not.toHaveAttribute('inert');
      await expect(page.locator('#world canvas, #adventure-world canvas')).toHaveCount(0);
      await page.screenshot({ path: `artifacts/menu-flight/shared-${panel}-${reduced}.png` });
      if (panel === 'settings') {
        await page.getByRole('checkbox', { name: 'Reduce motion', exact: true }).check();
        await page.clock.runFor(80);
        const frozen = await page
          .locator('.ac-title-canvas')
          .evaluate((c: HTMLCanvasElement) => c.toDataURL());
        await page.clock.runFor(600);
        expect(await page.locator('.ac-title-canvas').evaluate((c: HTMLCanvasElement) => c.toDataURL())).toBe(
          frozen,
        );
        await page.locator('#text-scale').focus();
        await page.keyboard.press('End');
        await expect(page.locator('#text-scale')).toHaveValue('1.4');
        await expect(page.locator('label:has(#text-scale) output')).toHaveText('140%');
        await expect(page.locator('#main-menu')).toHaveCSS('--ac-scale', '1.4');
        await page.screenshot({ path: `artifacts/menu-flight/shared-settings-large-${reduced}.png` });
        await page.getByRole('checkbox', { name: 'Reduce motion', exact: true }).uncheck();
      }
      if (panel === 'credits') {
        await page.evaluate(() => {
          (window as any).sharedPad.buttons[0].pressed = false;
        });
        await page.clock.runFor(100);
        await page.evaluate(() => {
          (window as any).sharedPad.buttons[1].pressed = true;
        });
        await page.clock.runFor(100);
        await page.evaluate(() => {
          (window as any).sharedPad.buttons[1].pressed = false;
        });
      } else await page.keyboard.press('Escape');
      await expect(control).toBeFocused();
      await expect(page.locator(`[data-academy=select-${selected}]`)).toHaveAttribute('aria-pressed', 'true');
      await expect(page.locator('.shared-commands')).toBeVisible();
      await expect(page.locator('#app')).toHaveAttribute('inert', '');
      await expectHybrid();
    }
  });
}
