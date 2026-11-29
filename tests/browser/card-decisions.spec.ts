import { test, expect, menuAction, type Page } from './fixtures';
import { newGame, serialize } from '../../src/simulation';
import { CARDS } from '../../src/cards';
import type { State } from '../../src/types';
import { mkdirSync } from 'node:fs';

async function load(page: Page, s: State) {
  s.actors.forEach((a) => (a.nextThink = 1e9));
  await page.goto('/');
  await page.locator('#save-file').setInputFiles({
    name: 'card-decisions.json',
    mimeType: 'application/json',
    buffer: Buffer.from(serialize(s)),
  });
  await expect(page.locator('.title-screen')).toHaveCount(0);
  await expect(page.locator('.toast')).toHaveCount(0, { timeout: 6000 });
}
test.beforeEach(async () => {
  mkdirSync('artifacts/card-decisions', { recursive: true });
});

for (const scale of [1, 1.4])
  test(`reward inspection stays in place and makes the take action readable at ${scale}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: scale === 1 ? 1280 : 880, height: scale === 1 ? 800 : 700 });
    const s = newGame('reward-reader', 20, 'hider');
    s.settings.textScale = scale;
    s.settings.reducedMotion = true;
    s.hand = [];
    s.rewards = [{ cards: [2, 13, 20], keep: 1 }];
    await load(page, s);
    for (const card of await page.locator('.reward-cards .travel-card').all())
      await expect(card).toBeInViewport({ ratio: 0.95 });
    const before = await page.locator('.reward-cards').boundingBox();
    await page.locator('[data-action=reward-pick]').first().click();
    await expect(page.locator('.reward-detail')).toContainText(CARDS[2].rules);
    const after = await page.locator('.reward-cards').boundingBox();
    expect(Math.abs(after!.y - before!.y)).toBeLessThanOrEqual(2);
    await expect(page.locator('[data-action=reward-take]')).toBeInViewport();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: `artifacts/card-decisions/reward-${scale}.png` });
    await page.locator('[data-action=reward-take]').click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.locator('#hand .travel-card')).toHaveCount(1);
  });

test('card costs stay understandable and pay only the chosen additional discard', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  const s = newGame('clear-card-cost', 20, 'hider');
  s.phase = 'search';
  s.time = s.searchAt = 130;
  s.committed = 2;
  s.actors[0].station = 2;
  s.hand = [3, 20, 21];
  await load(page, s);
  await page.keyboard.press('KeyR');
  await page.locator('#hand [data-index="0"]').click();
  await expect(page.locator('.card-rule-text')).toHaveText(CARDS[3].rules);
  await expect(page.locator('[data-action=play-card]')).toBeDisabled();
  await expect(page.locator('.card-note blockquote')).toBeHidden();
  await page.locator('[data-action=extra][data-index="1"]').click();
  await expect(page.locator('[data-action=extra][data-index="1"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-action=play-card]')).toBeEnabled();
  await page.screenshot({ path: 'artifacts/card-decisions/card-cost.png' });
  await page.locator('[data-action=play-card]').click();
  await expect(page.locator('#effects')).toContainText('Wrong Platform');
  await menuAction(page, 'save');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('last-stop-match-v1')!));
  expect(saved.hand).toEqual([21]);
  expect(saved.discard).toContain(20);
  expect(saved.effects.some((effect: { card: number }) => effect.card === 3)).toBe(true);
});

test('bonus inspection offers keeping the card and scales to a small viewport', async ({ page }) => {
  await page.setViewportSize({ width: 880, height: 700 });
  const s = newGame('keep-the-bonus', 20, 'hider');
  s.hand = [20];
  s.settings.textScale = 1.4;
  s.settings.reducedMotion = true;
  await load(page, s);
  await page.keyboard.press('KeyR');
  await page.locator('#hand [data-index="0"]').click();
  await expect(page.getByRole('button', { name: 'Keep in hand', exact: true })).toBeInViewport();
  await expect(page.locator('[data-action=play-card]')).toHaveCount(0);
  await page.screenshot({ path: 'artifacts/card-decisions/bonus-140.png' });
  await page.getByRole('button', { name: 'Keep in hand', exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.locator('#hand .travel-card')).toHaveCount(1);
});

test('popup errors appear in the popup and title-screen errors stay visible', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const invalid = {
    name: 'invalid.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{"version":1}'),
  };
  await page.goto('/');
  await page.locator('#save-file').setInputFiles(invalid);
  await expect(page.locator('.title-content .modal-feedback')).toContainText('damaged');
  const s = newGame('inline-popup-error', 20, 'hider');
  s.hand = [3, 20, 21];
  await load(page, s);
  await page.keyboard.press('KeyR');
  await page.locator('#hand [data-index="0"]').click();
  await page.locator('#save-file').setInputFiles(invalid);
  await expect(page.locator('.modal .modal-feedback')).toContainText('damaged');
  await expect(page.locator('.modal-feedback')).toBeVisible();
  await expect(page.locator('.toast')).toHaveCount(0);
  await expect(page.locator('#game-notice')).toBeHidden();
  await page.screenshot({ path: 'artifacts/card-decisions/inline-error.png' });
  expect(errors).toEqual([]);
});

test('the card guide keeps every title, summary and cost readable and returns from details', async ({
  page,
}) => {
  for (const scale of [1, 1.4]) {
    await page.setViewportSize({ width: scale === 1 ? 1280 : 880, height: 800 });
    const s = newGame('readable-card-guide', 20, 'hider');
    s.settings.textScale = scale;
    await load(page, s);
    await menuAction(page, 'cards');
    await expect(page.locator('.card-index-entry')).toHaveCount(24);
    const clipped = await page
      .locator('.card-index-entry')
      .evaluateAll((cards) =>
        cards
          .filter(
            (card) => card.scrollHeight > card.clientHeight + 1 || card.scrollWidth > card.clientWidth + 1,
          )
          .map((card) => card.textContent),
      );
    expect(clipped).toEqual([]);
    await page.screenshot({ path: `artifacts/card-decisions/guide-${scale}.png` });
    await page.locator('[data-action=library-card][data-index="19"]').click();
    await expect(page.locator('.card-rule-text')).toHaveText(CARDS[19].rules);
    await page.locator('[data-action=library-back]').click();
    await expect(page.locator('.card-index-entry')).toHaveCount(24);
  }
});
