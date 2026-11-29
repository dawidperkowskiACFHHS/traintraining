import { test, expect, type Page } from './fixtures';
import { mkdirSync } from 'node:fs';
import { PREFERENCES_KEY } from '../../src/storage';

const SAVE = 'last-stop-match-v1';

async function openSetup(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'New journey', exact: true }).click();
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

test('radio arrows retain focus and Escape returns to the title with the draft intact', async ({ page }) => {
  await openSetup(page);
  await page.keyboard.press('Shift+Tab');
  await expect(page.getByRole('button', { name: 'Start game', exact: true })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Close panel', exact: true })).toBeFocused();
  await page.getByRole('radio', { name: 'Full journey', exact: true }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('radio', { name: 'Practice hiding', exact: true })).toBeChecked();
  await expect(page.getByRole('radio', { name: 'Practice hiding', exact: true })).toBeFocused();
  await page.getByRole('radio', { name: 'Standard', exact: true }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('radio', { name: 'Sharp', exact: true })).toBeChecked();
  await expect(page.getByRole('radio', { name: 'Sharp', exact: true })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.locator('.title-screen')).toBeVisible();
  await page.getByRole('button', { name: 'New journey', exact: true }).click();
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

for (const { width, height, scale } of [
  { width: 1280, height: 800, scale: 1 },
  { width: 1192, height: 599, scale: 1 },
  { width: 880, height: 700, scale: 1 },
  { width: 880, height: 700, scale: 1.4 },
  { width: 1280, height: 720, scale: 1.4 },
]) {
  test(`all setup choices fit at ${width}×${height} with ${scale * 100}% text`, async ({ page }) => {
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
      await page.getByRole('radio', { name: mode, exact: true }).check();
      const problems = await page.locator('.modal').evaluate((root) => {
        const rect = root.getBoundingClientRect();
        return {
          clipped: root.scrollHeight > root.clientHeight + 2 || root.scrollWidth > root.clientWidth + 2,
          outside: [...root.querySelectorAll<HTMLElement>('input,button,.setup-choice,small')]
            .filter((el) => {
              const b = el.getBoundingClientRect();
              return (
                b.width > 0 &&
                (b.top < rect.top || b.bottom > rect.bottom || b.left < rect.left || b.right > rect.right)
              );
            })
            .map((el) => el.id || el.textContent?.trim()),
          viewport: rect.top >= 0 && rect.bottom <= innerHeight && rect.left >= 0 && rect.right <= innerWidth,
        };
      });
      expect(problems, mode).toEqual({ clipped: false, outside: [], viewport: true });
      await expect(page.getByRole('button', { name: 'Start game', exact: true })).toBeInViewport();
    }
    await page.getByRole('radio', { name: 'Full journey', exact: true }).check();
    mkdirSync('artifacts/journey-setup', { recursive: true });
    await page.screenshot({
      path: `artifacts/journey-setup/setup-${width}-${height}-${scale}.png`,
      animations: 'disabled',
    });
  });
}
