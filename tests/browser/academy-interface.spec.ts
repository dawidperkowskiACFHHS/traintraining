import { test, expect, type Page } from './fixtures';

async function start(page: Page) {
  // Observe the exact module URL Vite serves (including its update timestamp),
  // without adding a test API or renderer diagnostics to the shipped game.
  await page.route('**/src/academy-adventure-scene.ts*', async (route) => {
    const response = await route.fetch();
    const source = await response.text();
    await route.fulfill({
      response,
      body:
        source +
        `\n
      const inspectUpdate = AdventureScene.prototype.update;
      AdventureScene.prototype.update = function () {
        inspectUpdate.call(this);
        const c = this.cameras.main;
        const player = this.children.list.find(n => n.texture?.key === 'adventure-crew');
        window.testAcademyView = { x:c.x, y:c.y, width:c.width, height:c.height,
          zoom:c.zoom, scrollX:c.scrollX, scrollY:c.scrollY, sourceScale:player?.scaleX*c.zoom };
      };
    `,
    });
  });
  await page.goto('/');
  await page.locator('[data-academy=select-academy]').click();
  await page.locator('[data-academy=menu-new]').click();
  await expect(page.locator('#adventure-world canvas')).toHaveAttribute('aria-label', /Walkable Academy/);
  await expect.poll(async () => (await camera(page))?.zoom).toBeGreaterThanOrEqual(4);
}
const camera = (page: Page) => page.evaluate(() => (window as any).testAcademyView);
async function fits(page: Page) {
  const b = await page.locator('.av-dialog').boundingBox(),
    v = page.viewportSize()!;
  expect(b!.x).toBeGreaterThanOrEqual(10);
  expect(b!.y).toBeGreaterThanOrEqual(10);
  expect(b!.x + b!.width).toBeLessThanOrEqual(v.width - 10);
  expect(b!.y + b!.height).toBeLessThanOrEqual(v.height - 10);
  expect(Math.abs(b!.x + b!.width / 2 - v.width / 2)).toBeLessThan(2);
  expect(await page.locator('.av-dialog').evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
}
for (const [width, height] of [
  [1440, 1000],
  [880, 700],
  [480, 800],
]) {
  test(`keeps a dark centered confirmation and unchanged full-screen camera at ${width}x${height}`, async ({
    page,
  }, info) => {
    await page.setViewportSize({ width, height });
    await start(page);
    const before = await camera(page);
    expect([before.x, before.y, before.width, before.height]).toEqual([0, 0, width, height]);
    expect(before.sourceScale).toBe(width >= 1200 ? 3 : 2);
    await page.screenshot({ path: info.outputPath('play.png') });
    await page.keyboard.press('Escape');
    await expect(page.locator('.av-screen-settings')).toBeVisible();
    await page.locator('[data-setting=textScale][value="1.4"]').check();
    await fits(page);
    await page.locator('[data-setting=reducedMotion]').check();
    await expect(page.locator('[data-setting=reducedMotion]')).toBeFocused();
    expect(await camera(page)).toEqual(before);
    await page.screenshot({ path: info.outputPath('pause-140.png') });
    await page.locator('[data-av=restart]').click();
    await fits(page);
    await expect(page.locator('.av-screen-restart')).toHaveAccessibleName('Start a new adventure?');
    await expect(page.locator('.av-screen-restart button')).toHaveCount(2);
    await expect(page.locator('.av-screen-restart')).not.toContainText('slot');
    await expect(page.locator('.av-screen-restart .av-feedback')).toHaveCount(0);
    const background = await page
      .locator('.av-dialog')
      .evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(background).toBe('rgb(17, 31, 53)');
    await page.screenshot({ path: info.outputPath('restart-140.png') });
    await page.keyboard.press('Escape');
    await expect(page.locator('.av-dialog')).toBeHidden();
    expect(await camera(page)).toEqual(before);
  });
}
test('opens a centered workstation without shrinking or moving the world', async ({ page }, info) => {
  await start(page);
  await page.locator('[data-av=route-goal]').click();
  await expect(page.locator('.av-screen-task')).toBeVisible({ timeout: 15000 });
  await fits(page);
  const during = await camera(page);
  expect([during.x, during.y, during.width, during.height, during.zoom]).toEqual([0, 0, 1440, 1000, 6]);
  await page.screenshot({ path: info.outputPath('workstation.png') });
  await page.keyboard.press('Escape');
  expect(await camera(page)).toEqual(during);
  await page.keyboard.press('KeyH');
  await expect(page.locator('.av-screen-help')).toBeVisible();
  await page.screenshot({ path: info.outputPath('pip-dialogue.png') });
});
