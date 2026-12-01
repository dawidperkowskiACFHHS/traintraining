import { test, expect, type Page } from './fixtures';
import { mkdirSync } from 'node:fs';
import { PREFERENCES_KEY } from '../../src/storage';
import { newGame, startRound, serialize } from '../../src/simulation';

const SAVE = 'last-stop-match-v1';

async function openSetup(page: Page) {
  await page.goto('/');
  await page.keyboard.press('Enter');
  await page.locator('[data-academy=select-classic]').click();
  await page.locator('[data-academy=menu-new]').click();
  await expect(page.getByRole('dialog', { name: 'New journey', exact: true })).toBeVisible();
}

test('visible choices survive customization and start the chosen practice rules', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await openSetup(page);
  await expect(page.locator('#new-form select')).toHaveCount(0);
  await expect(page.locator('#new-form [hidden]')).toHaveCount(0);
  await expect(page.locator('#new-form input[type=radio]')).toHaveCount(12);
  await page.locator('[name=seed]').fill('one-window-practice');
  await page.getByRole('radio', { name: 'Practice seeking', exact: true }).check();
  await page.getByRole('radio', { name: 'Classic match', exact: true }).check();
  await page.getByRole('radio', { name: 'Sharp', exact: true }).check();
  await page.getByRole('radio', { name: '40 stations', exact: true }).check();
  await page
    .locator('.journey-setup')
    .getByRole('button', { name: 'Customize character', exact: true })
    .click();
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(page.locator('[name=seed]')).toHaveValue('one-window-practice');
  for (const name of ['Practice seeking', 'Classic match', 'Sharp', '40 stations'])
    await expect(page.getByRole('radio', { name, exact: true })).toBeChecked();
  await page.getByRole('button', { name: 'Randomize seed', exact: true }).click();
  expect(await page.locator('[name=seed]').inputValue()).not.toBe('one-window-practice');
  await page.locator('[name=seed]').fill('one-window-practice');
  await page.getByRole('button', { name: 'Start game', exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  const saved = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), SAVE);
  expect(saved.world.seed).toBe('one-window-practice');
  expect(saved.world.stations).toHaveLength(40);
  expect(saved.mode).toBe('seeker');
  expect(saved.session).toEqual({ pace: 'classic', difficulty: 'sharp' });
  expect(saved.rules.searchCap).toBe(600);
  expect(saved.rules.seekerSpeed).toBe(1.12);
  expect(saved.rules.sightRange).toBe(8);
  expect(errors).toEqual([]);
});

test('new journey and Back retain the frame element, railway scene and draft', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('last-stop-preferences-v1', '{"reducedMotion":true}'));
  await page.goto('/');
  await page.keyboard.press('Enter');
  await page.locator('[data-academy=select-classic]').click();
  await page.waitForTimeout(80);
  const box = await page.locator('.shared-game-menu').boundingBox();
  await page.locator('.shared-game-menu').evaluate((el) => {
    (window as any).journeyMenuWindow = el;
  });
  await page.locator('.ac-title-canvas').evaluate((el) => {
    (window as any).journeyBackdrop = el;
  });
  await page.locator('[data-academy=menu-new]').click();
  await expect(page.locator('.shared-setup-host #new-form')).toBeVisible();
  await expect(page.locator('#main-menu')).toHaveAttribute('data-environment', 'classic');
  await expect(page.locator('#app')).toHaveAttribute('inert', '');
  await expect(page.locator('.shared-setup-host')).toHaveCSS('animation-name', 'none');
  await expect(page.locator('#journey-seed')).toBeInViewport();
  await page.locator('#journey-seed').fill('same-station-window');
  await page.getByRole('radio', { name: 'Practice hiding', exact: true }).check();
  await page.getByRole('button', { name: 'Back to games', exact: true }).click();
  await expect(page.locator('[data-academy=menu-new]')).toBeFocused();
  await expect(page.locator('#main-menu')).toHaveAttribute('data-environment', 'classic');
  expect(await page.locator('.shared-game-menu').boundingBox()).toEqual(box);
  expect(
    await page.locator('.shared-game-menu').evaluate((el) => (window as any).journeyMenuWindow === el),
  ).toBe(true);
  expect(
    await page.locator('.ac-title-canvas').evaluate((el) => (window as any).journeyBackdrop === el),
  ).toBe(true);
  await page.locator('[data-academy=menu-new]').click();
  await expect(page.locator('#journey-seed')).toHaveValue('same-station-window');
  await expect(page.getByRole('radio', { name: 'Practice hiding', exact: true })).toBeChecked();
  await expect(page.locator('#world canvas')).toHaveCount(0);
});

test('guided rules are honest and switching back keeps custom choices', async ({ page }) => {
  await openSetup(page);
  await page.getByRole('radio', { name: 'Classic match', exact: true }).check();
  await page.getByRole('radio', { name: 'Sharp', exact: true }).check();
  await page.getByRole('radio', { name: '40 stations', exact: true }).check();
  await page.getByRole('radio', { name: 'Guided introduction', exact: true }).check();
  await expect(page.locator('.setup-guided-note')).toContainText(['15-minute searches', '18% slower']);
  await expect(page.getByRole('radio', { name: '20 stations', exact: true })).toBeChecked();
  await expect(page.getByRole('radio', { name: '40 stations', exact: true })).toBeDisabled();
  await page.getByRole('radio', { name: 'Full journey', exact: true }).check();
  for (const name of ['Classic match', 'Sharp', '40 stations'])
    await expect(page.getByRole('radio', { name, exact: true })).toBeChecked();
  await page.getByRole('radio', { name: 'Guided introduction', exact: true }).check();
  await page.getByRole('button', { name: 'Start game', exact: true }).click();
  const saved = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), SAVE);
  expect(saved.mode).toBe('tutorial');
  expect(saved.world.stations).toHaveLength(20);
  expect(saved.session.difficulty).toBe('relaxed');
  expect(saved.rules.searchCap).toBe(900);
  expect(saved.coach.step).toBe(0);
});

test('an imported journey leaves the embedded menu and uses the existing save loader', async ({ page }) => {
  const saved = newGame('same-window-import', 20, 'hider');
  startRound(saved);
  await openSetup(page);
  const [chooser] = await Promise.all([
    page.waitForEvent('filechooser'),
    page.getByRole('button', { name: 'Import a saved journey', exact: true }).click(),
  ]);
  await chooser.setFiles({
    name: 'journey.json',
    mimeType: 'application/json',
    buffer: Buffer.from(serialize(saved)),
  });
  await expect(page.locator('#main-menu')).toBeHidden();
  await expect(page.locator('body')).toHaveClass(/town-ready/, { timeout: 15000 });
  expect(await page.locator('#overlay').evaluate((el) => !!el.closest('#app'))).toBe(true);
  expect(await page.locator('#save-file').evaluate((el) => !!el.closest('#app'))).toBe(true);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('last-stop-match-v1')!).world.seed)).toBe(
    'same-window-import',
  );
});

test('radio arrows retain focus and Escape returns to the title with the draft intact', async ({ page }) => {
  await openSetup(page);
  await page.keyboard.press('Shift+Tab');
  await expect(page.getByRole('button', { name: 'Start game', exact: true })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Back to games', exact: true })).toBeFocused();
  await page.getByRole('radio', { name: 'Full journey', exact: true }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('radio', { name: 'Practice hiding', exact: true })).toBeChecked();
  await expect(page.getByRole('radio', { name: 'Practice hiding', exact: true })).toBeFocused();
  await page.getByRole('radio', { name: 'Standard', exact: true }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('radio', { name: 'Sharp', exact: true })).toBeChecked();
  await expect(page.getByRole('radio', { name: 'Sharp', exact: true })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.locator('.shared-games')).toBeVisible();
  await page.locator('[data-academy=menu-new]').click();
  await expect(page.getByRole('radio', { name: 'Practice hiding', exact: true })).toBeChecked();
  await expect(page.getByRole('radio', { name: 'Sharp', exact: true })).toBeChecked();
});

test('controller selection changes the same native choices', async ({ page }) => {
  await openSetup(page);
  await page.getByRole('radio', { name: 'Practice seeking', exact: true }).focus();
  async function pad(button: number | null) {
    await page.evaluate((button) => {
      Object.defineProperty(navigator, 'getGamepads', {
        configurable: true,
        value: () => [
          {
            axes: [0, 0],
            buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: i === button })),
          },
        ],
      });
    }, button);
    await page.waitForTimeout(button === null ? 250 : 100);
  }
  await pad(0);
  await pad(null);
  await expect(page.getByRole('radio', { name: 'Practice seeking', exact: true })).toBeChecked();
  await expect(page.getByRole('radio', { name: 'Practice seeking', exact: true })).toBeFocused();
  await pad(13);
  await pad(null);
  await expect(page.getByRole('radio', { name: 'Guided introduction', exact: true })).toBeFocused();
  await pad(0);
  await pad(null);
  await expect(page.getByRole('radio', { name: 'Guided introduction', exact: true })).toBeChecked();
});

test('holding controller A through setup entry does not immediately go Back', async ({ page }) => {
  await page.addInitScript(() => {
    const pad = {
      connected: true,
      axes: [0, 0],
      buttons: Array.from({ length: 16 }, () => ({ pressed: false })),
    };
    Object.defineProperty(navigator, 'getGamepads', { value: () => [pad] });
    (window as any).setupPad = pad;
  });
  await page.goto('/');
  await page.keyboard.press('Enter');
  await page.locator('[data-academy=select-classic]').click();
  await page.waitForTimeout(80);
  await page.locator('[data-academy=menu-new]').focus();
  await page.evaluate(() => {
    (window as any).setupPad.buttons[0].pressed = true;
  });
  await expect(page.getByRole('dialog', { name: 'New journey', exact: true })).toBeVisible();
  await page.waitForTimeout(120);
  await expect(page.locator('.shared-setup-host #new-form')).toBeVisible();
  await page.evaluate(() => {
    (window as any).setupPad.buttons[0].pressed = false;
  });
  await page.waitForTimeout(80);
  await page.evaluate(() => {
    (window as any).setupPad.buttons[1].pressed = true;
  });
  await expect(page.locator('[data-academy=menu-new]')).toBeFocused();
  await expect(page.locator('#main-menu')).toHaveAttribute('data-environment', 'classic');
});

for (const { width, height, scale } of [
  { width: 1280, height: 800, scale: 1 },
  { width: 1192, height: 599, scale: 1 },
  { width: 880, height: 700, scale: 1 },
  { width: 880, height: 700, scale: 1.4 },
  { width: 1280, height: 720, scale: 1.4 },
  { width: 375, height: 812, scale: 1.4 },
]) {
  test(`all setup choices stay reachable at ${width}×${height} with ${scale * 100}% text`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.addInitScript(
      ({ key, scale }) => {
        localStorage.setItem(key, JSON.stringify({ textScale: scale }));
      },
      { key: PREFERENCES_KEY, scale },
    );
    await openSetup(page);
    expect(
      await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--text-scale')),
    ).toBe(String(scale));
    for (const mode of ['Full journey', 'Practice hiding', 'Guided introduction']) {
      await page.locator('[data-action=setup-view][data-value=journey]').click();
      await page.getByRole('radio', { name: mode, exact: true }).check();
      const problems = await page.locator('.shared-game-menu').evaluate((root) => {
        const rect = root.getBoundingClientRect();
        return {
          clipped: root.scrollHeight > root.clientHeight + 2 || root.scrollWidth > root.clientWidth + 2,
          viewport: rect.top >= 0 && rect.bottom <= innerHeight && rect.left >= 0 && rect.right <= innerWidth,
        };
      });
      expect(problems, mode).toEqual({ clipped: false, viewport: true });
      await expect(page.getByRole('button', { name: 'Start game', exact: true })).toBeInViewport();
      for (const view of ['journey', 'rules', 'world']) {
        await page.locator(`[data-action=setup-view][data-value=${view}]`).click();
        for (const input of await page.locator('#new-form input:visible:not(:disabled)').all())
          await expect(input).toBeInViewport();
        expect(await page.locator('.setup-fields').evaluate((el) => el.scrollHeight <= el.clientHeight + 2)).toBe(true);
      }
      expect(await page.locator('.setup-fields').evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(
        true,
      );
    }
    await page.locator('[data-action=setup-view][data-value=journey]').click();
    await page.getByRole('radio', { name: 'Full journey', exact: true }).check();
    await page.locator('.setup-fields').evaluate((el) => {
      el.scrollTop = 0;
    });
    mkdirSync('artifacts/journey-setup', { recursive: true });
    await page.screenshot({
      path: `artifacts/journey-setup/setup-${width}-${height}-${scale}.png`,
      animations: 'disabled',
    });
  });
}
