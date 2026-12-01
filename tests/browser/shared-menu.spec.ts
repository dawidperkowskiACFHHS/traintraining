import { test, expect, menuAction, type Page } from './fixtures';
import { newGame, startRound, serialize } from '../../src/simulation';
import { freshAdventure } from '../../src/academy-adventure-state';
import { writeFile } from 'node:fs/promises';

const world = (page: Page, name: 'academy' | 'classic') => page.locator(`[data-academy=select-${name}]`);
const command = (page: Page, name: string) => page.locator(`[data-academy=menu-${name}]`);
const pixels = (page: Page, selector = '.ac-title-canvas') =>
  page.locator(selector).evaluate((c: HTMLCanvasElement) => c.toDataURL());
async function artReady(page: Page) {
  await expect
    .poll(() =>
      page
        .locator('.shared-preview')
        .first()
        .evaluate((c: HTMLCanvasElement) => c.getContext('2d')!.getImageData(0, 0, 1, 1).data[3]),
    )
    .toBe(255);
}

test('one persistent box selects worlds without hover activation or layout shift', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await artReady(page);
  await expect(page.locator('#main-menu')).toHaveAttribute('data-environment', 'hybrid');
  await expect(command(page, 'continue')).toBeDisabled();
  await expect(page.locator('.shared-commands button')).toHaveText([
    'Continue adventure',
    'Start adventure',
    'How to play',
    'Game options',
  ]);
  const box = await page.locator('.shared-game-menu').boundingBox();
  const commands = await command(page, 'new').boundingBox();
  await page.locator('.shared-game-menu').evaluate((el) => {
    (window as any).originalMenuBox = el;
  });
  await world(page, 'classic').hover();
  await expect(world(page, 'academy')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#main-menu')).toHaveAttribute('data-environment', 'hybrid');
  await page.screenshot({ path: 'artifacts/shared-menu/hybrid.png' });
  await world(page, 'classic').click();
  await page.waitForTimeout(1400);
  await page.screenshot({ path: 'artifacts/shared-menu/railway.png' });
  await world(page, 'academy').click();
  await page.waitForTimeout(1400);
  await page.screenshot({ path: 'artifacts/shared-menu/orbital.png' });
  expect(await page.locator('.shared-game-menu').boundingBox()).toEqual(box);
  expect(await command(page, 'new').boundingBox()).toEqual(commands);
  expect(
    await page.locator('.shared-game-menu').evaluate((el) => (window as any).originalMenuBox === el),
  ).toBe(true);
  await expect(page.locator('.shared-game-menu')).toHaveCount(1);
  await expect(page.locator('.shared-commands')).toHaveCount(1);
  await expect(page.locator('#world canvas, #adventure-world canvas')).toHaveCount(0);
  const colors = await page.locator('.ac-title-canvas').evaluate((canvas: HTMLCanvasElement) => {
    const data = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height).data;
    const colors = new Set<string>();
    for (let i = 0; i < data.length; i += 4) colors.add(`${data[i]},${data[i + 1]},${data[i + 2]}`);
    return colors.size;
  });
  expect(colors).toBeLessThanOrEqual(17);
  await command(page, 'new').focus();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Shift+Tab');
  await expect(command(page, 'new')).toHaveCSS('outline-color', 'rgb(248, 152, 40)');
  await page.locator('.ac-game-title').evaluate((el: HTMLElement) => {
    el.style.filter = 'grayscale(1)';
  });
  await page.screenshot({ path: 'artifacts/shared-menu/values.png' });
});

test('keyboard rapid switching keeps focus, settles on latest choice and remembers selection', async ({
  page,
}) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await artReady(page);
  await command(page, 'new').focus();
  for (let i = 0; i < 7; i++) await page.keyboard.press('ArrowRight');
  await expect(command(page, 'new')).toBeFocused();
  await expect(world(page, 'classic')).toHaveAttribute('aria-pressed', 'true');
  await page.waitForTimeout(1400);
  await expect(page.locator('#main-menu')).toHaveAttribute('data-environment', 'classic');
  await page.keyboard.press('ArrowDown');
  await expect(command(page, 'help')).toBeFocused();
  await page.keyboard.press('End');
  await page.keyboard.press('Tab');
  await expect(world(page, 'academy')).toBeFocused();
  await expect(world(page, 'classic')).toHaveAttribute('aria-pressed', 'true');
  await page.reload();
  await expect(world(page, 'classic')).toHaveAttribute('aria-pressed', 'true');
  await expect(world(page, 'classic')).toBeFocused();
  await expect(page.locator('#main-menu')).toHaveAttribute('data-environment', 'hybrid');
});

test('both actual saves resume independently and Academy new game retains confirmation', async ({ page }) => {
  test.setTimeout(90000);
  const classic = newGame('shared-classic', 20, 'hider');
  startRound(classic);
  const adventure = freshAdventure();
  adventure.seed = 'shared-adventure';
  await page.addInitScript(
    ({ classic, adventure }) => {
      localStorage.setItem('last-stop-match-v1', classic);
      localStorage.setItem('orrbit-academy-adventure-v1', JSON.stringify(adventure));
    },
    { classic: serialize(classic), adventure },
  );
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(command(page, 'continue')).toBeEnabled();
  await artReady(page);
  await page.screenshot({ path: 'artifacts/shared-menu/academy-saved.png' });
  await command(page, 'continue').click();
  await expect(page.locator('#adventure-world canvas')).toBeVisible({ timeout: 15000 });
  await page.keyboard.press('Escape');
  await page.locator('[data-av=title]').click();
  await expect(page.locator('#main-menu')).toBeVisible();
  await command(page, 'new').click();
  await expect(page.locator('#av-dialog-title')).toHaveText('New adventure');
  await page.getByRole('button', { name: 'Keep playing', exact: true }).click();
  await page.keyboard.press('Escape');
  await page.locator('[data-av=title]').click();
  await world(page, 'classic').click();
  await page.screenshot({ path: 'artifacts/shared-menu/classic-saved.png' });
  await command(page, 'continue').click();
  await expect(page.locator('body')).toHaveClass(/town-ready/, { timeout: 15000 });
  await expect(page.locator('body')).not.toHaveClass(/space-mode/);
  await menuAction(page, 'new-menu');
  await expect(world(page, 'classic')).toHaveAttribute('aria-pressed', 'true');
  expect(
    await page.evaluate(() => ({
      classic: JSON.parse(localStorage.getItem('last-stop-match-v1')!).world.seed,
      adventure: JSON.parse(localStorage.getItem('orrbit-academy-adventure-v1')!).seed,
    })),
  ).toEqual({ classic: 'shared-classic', adventure: 'shared-adventure' });
});

test('Continue follows selected save, includes backup recovery and never drops focus', async ({ page }) => {
  const classic = newGame('backup-menu', 20, 'hider');
  startRound(classic);
  await page.addInitScript(
    (saved) => localStorage.setItem('last-stop-match-v1-backup', saved),
    serialize(classic),
  );
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(command(page, 'continue')).toBeDisabled();
  await world(page, 'classic').click();
  await expect(command(page, 'continue')).toBeEnabled();
  await command(page, 'continue').focus();
  await page.keyboard.press('ArrowLeft');
  await expect(command(page, 'continue')).toBeDisabled();
  await expect(command(page, 'new')).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await command(page, 'continue').click();
  await expect(page.locator('body')).toHaveClass(/town-ready/, { timeout: 15000 });
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('last-stop-match-v1')!).world.seed)).toBe(
    'backup-menu',
  );
});

test('shared settings and credits restore focus, classic options use existing setup', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await world(page, 'classic').click();
  for (const [action, panel] of [
    ['game-settings', '.settings-body'],
    ['game-credits', '.credits-body'],
  ]) {
    await page.locator(`[data-academy=${action}]`).click();
    await expect(page.locator(panel)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator(`[data-academy=${action}]`)).toBeFocused();
    await expect(world(page, 'classic')).toHaveAttribute('aria-pressed', 'true');
  }
  await command(page, 'options').click();
  await expect(page.getByRole('dialog', { name: 'New journey', exact: true })).toBeVisible();
  await expect(page.locator('#world canvas')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(command(page, 'options')).toBeFocused();
  await command(page, 'new').click();
  await page.locator('#journey-seed').fill('shared-new-town');
  await page.locator('#journey-size-20').check();
  await page.getByRole('button', { name: 'Start game', exact: true }).click();
  await expect(page.locator('body')).toHaveClass(/town-ready/, { timeout: 15000 });
});

test('help and Academy options expose the selected game context', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await command(page, 'help').click();
  await expect(page.locator('.shared-detail')).toContainText('Help the crew');
  await page.keyboard.press('Escape');
  await expect(command(page, 'help')).toBeFocused();
  await command(page, 'options').click();
  await page.getByRole('radio', { name: 'Hider', exact: true }).check();
  await page.getByRole('button', { name: 'Learning', exact: true }).click();
  await page.getByRole('radio', { name: 'Care & Casework', exact: true }).check();
  await page.getByRole('button', { name: 'Practice', exact: true }).click();
  await expect(page.getByRole('radio', { name: 'Hider', exact: true })).toBeChecked();
  await page.keyboard.press('Escape');
  await expect(command(page, 'options')).toBeFocused();
  await expect(page.locator('#world canvas, #adventure-world canvas')).toHaveCount(0);
  await world(page, 'classic').click();
  await command(page, 'help').click();
  await expect(page.locator('#main-menu')).toBeHidden();
  await expect(page.locator('#world canvas')).toHaveCount(1);
  await expect(page.locator('body')).not.toHaveClass(/space-mode/);
});

test('importing from shared Settings dismisses the hybrid backdrop and starts the saved journey', async ({
  page,
}) => {
  const saved = newGame('shared-settings-import', 20, 'hider');
  startRound(saved);
  await page.goto('/');
  await page.locator('[data-academy=game-settings]').click();
  await expect(page.locator('body')).toHaveClass(/shared-menu-overlay/);
  await page.locator('[data-action=settings-tab][data-value=saves]').click();
  const [chooser] = await Promise.all([
    page.waitForEvent('filechooser'),
    page.locator('[data-action=import]').click(),
  ]);
  await chooser.setFiles({
    name: 'journey.json',
    mimeType: 'application/json',
    buffer: Buffer.from(serialize(saved)),
  });
  await expect(page.locator('body')).toHaveClass(/town-ready/, { timeout: 15000 });
  await expect(page.locator('body')).not.toHaveClass(/shared-menu-overlay|training-open/);
  await expect(page.locator('#main-menu')).toBeHidden();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('last-stop-match-v1')!).world.seed)).toBe(
    'shared-settings-import',
  );
});

test('controller selects worlds, navigates commands and closes details', async ({ page }) => {
  await page.addInitScript(() => {
    const pad = {
      connected: true,
      axes: [0, 0],
      buttons: Array.from({ length: 16 }, () => ({ pressed: false })),
    };
    Object.defineProperty(navigator, 'getGamepads', { value: () => [null, pad] });
    (window as any).menuPad = pad;
  });
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#main-menu')).toBeVisible();
  const press = async (index: number) => {
    await page.evaluate((i) => {
      (window as any).menuPad.buttons[i].pressed = true;
    }, index);
    await page.waitForTimeout(70);
    await page.evaluate((i) => {
      (window as any).menuPad.buttons[i].pressed = false;
    }, index);
    await page.waitForTimeout(70);
  };
  await press(15);
  await expect(world(page, 'classic')).toHaveAttribute('aria-pressed', 'true');
  await press(14);
  await expect(world(page, 'academy')).toHaveAttribute('aria-pressed', 'true');
  await command(page, 'help').focus();
  await press(0);
  await expect(page.locator('.shared-detail')).toBeVisible();
  await press(1);
  await expect(command(page, 'help')).toBeFocused();
  await press(13);
  await expect(command(page, 'options')).toBeFocused();
});

for (const system of [false, true]) {
  test(`reduced motion freezes scenes and previews (${system ? 'system' : 'game'} preference)`, async ({
    page,
  }) => {
    if (system) await page.emulateMedia({ reducedMotion: 'reduce' });
    else
      await page.addInitScript(() =>
        localStorage.setItem('last-stop-preferences-v1', '{"reducedMotion":true}'),
      );
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await artReady(page);
    for (const choice of [null, 'academy', 'classic'] as const) {
      if (choice) await world(page, choice).click();
      await page.waitForTimeout(70);
      const before = await pixels(page);
      const preview = await pixels(page, '.shared-preview >> nth=0');
      await page.waitForTimeout(120);
      expect(await pixels(page)).toBe(before);
      expect(await pixels(page, '.shared-preview >> nth=0')).toBe(preview);
      await page.screenshot({ path: `artifacts/shared-menu/reduced-${system}-${choice ?? 'hybrid'}.png` });
    }
    const settled = await pixels(page);
    await command(page, 'new').focus();
    for (let i = 0; i < 8; i++) await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(70);
    expect(await pixels(page)).toBe(settled);
    await expect(command(page, 'new')).toBeFocused();
  });
}

test('decorative layers animate and selections travel between worlds', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await artReady(page);
  const before = await pixels(page);
  await page.waitForTimeout(180);
  expect(await pixels(page)).not.toBe(before);
  await world(page, 'classic').click();
  await page.waitForTimeout(1400);
  await world(page, 'academy').evaluate((el: HTMLButtonElement) => el.click());
  await page.waitForTimeout(70);
  const midway = await pixels(page);
  await page.screenshot({ path: 'artifacts/shared-menu/transition.png' });
  await page.waitForTimeout(260);
  expect(await pixels(page)).not.toBe(midway);
  await expect(world(page, 'academy')).toHaveAttribute('aria-pressed', 'true');
});

test('Academy exterior traffic animates without starting gameplay', async ({ page }) => {
  await page.clock.install();
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.keyboard.press('Enter');
  await world(page, 'academy').click();
  await page.clock.runFor(500);
  await artReady(page);
  const before = await pixels(page);
  // Capture a complete approach/docking interval and an occasional meteor pass.
  const untilMeteor = await page.evaluate(
    () => ((14 + 0.9 - ((performance.now() / 1000 + 3) % 14)) % 14) * 1000,
  );
  await page.clock.runFor(untilMeteor);
  const after = await pixels(page);
  expect(after).not.toBe(before);
  await page.screenshot({ path: 'artifacts/shared-menu/station-traffic.png' });
  await writeFile('artifacts/shared-menu/station-exterior.png', Buffer.from(after.split(',')[1], 'base64'));
  await expect(page.locator('#world canvas, #adventure-world canvas')).toHaveCount(0);
  await expect(world(page, 'academy')).toHaveAttribute('aria-pressed', 'true');
});

for (const viewport of [
  { width: 1440, height: 1000, scale: 1 },
  { width: 880, height: 700, scale: 1.4 },
  { width: 375, height: 812, scale: 1.4 },
]) {
  test(`worlds and commands fit ${viewport.width}px / ${viewport.scale * 100}% text`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.addInitScript(
      (scale) => localStorage.setItem('last-stop-preferences-v1', JSON.stringify({ textScale: scale })),
      viewport.scale,
    );
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await artReady(page);
    const menu = page.locator('.shared-game-menu');
    expect(await menu.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    for (const choice of ['academy', 'classic'] as const) {
      await world(page, choice).click();
      await page.waitForTimeout(1400);
      const box = await menu.boundingBox();
      for (const button of await page.locator('.shared-game-menu button:visible').all()) {
        await button.scrollIntoViewIfNeeded();
        await expect(button).toBeInViewport();
      }
      await menu.evaluate((el) => {
        el.scrollTop = 0;
      });
      expect(await menu.boundingBox()).toEqual(box);
      await page.screenshot({
        path: `artifacts/shared-menu/${choice}-${viewport.width}-${viewport.scale}.png`,
      });
    }
  });
}
