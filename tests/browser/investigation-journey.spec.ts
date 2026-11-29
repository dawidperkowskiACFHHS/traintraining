import { mkdirSync } from 'node:fs';
import { test, expect, menuAction, type Page } from './fixtures';
import { newGame, serialize, finishRound } from '../../src/simulation';
import { configureSession } from '../../src/session';
import type { State } from '../../src/types';

function seeking() {
  const s = newGame('field-interface', 20, 'seeker');
  configureSession(s, 'quick', 'standard');
  s.phase = 'search';
  s.time = s.searchAt = 130;
  s.committed = 9;
  s.actors[1].station = 9;
  Object.assign(s.actors[1], s.world.stations[9].local.platform);
  s.cardReady = 1e9;
  s.hand = [];
  s.actors.forEach((a) => (a.nextThink = 1e9));
  return s;
}
async function load(page: Page, s: State) {
  await page.goto('/');
  await page.locator('[data-action=close]').first().click();
  await page
    .locator('#save-file')
    .setInputFiles({ name: 'journey.json', mimeType: 'application/json', buffer: Buffer.from(serialize(s)) });
  await page.waitForFunction(
    (seed) => JSON.parse(localStorage.getItem('last-stop-match-v1') ?? 'null')?.world.seed === seed,
    s.world.seed,
  );
  await expect(page.locator('.title-screen')).toHaveCount(0);
}
async function fits(page: Page) {
  const problems = await page.locator('#overlay .modal').evaluate((root) => {
    const r = root.getBoundingClientRect();
    return {
      viewport: r.top >= 0 && r.bottom <= innerHeight + 1,
      clipped: root.scrollHeight > root.clientHeight + 2,
      outside: [...root.querySelectorAll<HTMLElement>('button,select,input,summary')]
        .filter(
          (el) =>
            el.getClientRects().length &&
            !el.closest('[hidden]') &&
            !(el.closest('details:not([open])') && !el.closest('summary')),
        )
        .filter((el) => {
          const b = el.getBoundingClientRect();
          return b.top < r.top - 2 || b.bottom > r.bottom + 2 || b.left < r.left - 2 || b.right > r.right + 2;
        })
        .map((el) => el.textContent?.trim()),
    };
  });
  expect(problems).toEqual({ viewport: true, clipped: false, outside: [] });
}
test.beforeEach(() => mkdirSync('artifacts/investigation', { recursive: true }));
test('one investigation view explains radio and walking checks at enlarged text', async ({ page }) => {
  const s = seeking();
  s.settings.textScale = 1.4;
  await page.setViewportSize({ width: 880, height: 700 });
  await load(page, s);
  await expect(page.locator('.search-remaining')).toContainText('Remaining');
  await page.keyboard.press('KeyQ');
  await expect(page.locator('[data-action=investigation-tab]')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Ask Mira by radio' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Get clues & calls' })).toBeVisible();
  await expect(page.locator('.place-check')).toContainText('check automatically');
  await expect(page.locator('.place-check')).toContainText('One check per district');
  await expect(page.locator('.place-check')).toContainText('refill your radio to 2 calls');
  await expect(page.locator('.place-check')).toContainText('Here: clue only');
  await expect(page.locator('.unified-investigation select')).toHaveCount(0);
  await expect(page.locator('.question-families button')).toHaveCount(6);
  await expect(page.locator('.visible-question')).toHaveCount(5);
  await expect(page.locator('.pictured-place img')).toHaveCount(3);
  await page.screenshot({ path: 'artifacts/investigation/unified-investigation.png' });
  const outside = await page.locator('.visible-question,.pictured-place img').evaluateAll((elements) =>
    elements
      .filter((el) => {
        const r = el.getBoundingClientRect();
        return r.top < 0 || r.bottom > innerHeight + 1 || r.left < 0 || r.right > innerWidth + 1;
      })
      .map((el) => el.getAttribute('aria-label') ?? el.getAttribute('alt')),
  );
  expect(outside).toEqual([]);
  await fits(page);
  await page.locator('[data-action=question-family][data-value=Photo]').click();
  await page.locator('[data-action=inspect-question][data-value=photo-landmark]').click();
  await expect(page.locator('.radio-check [data-action=ask]')).toBeDisabled();
  await expect(page.locator('.radio-check')).toContainText('Visit another district');
  await fits(page);
  await page.locator('[data-action=question-family][data-value=Radar]').click();
  await page.locator('[data-action=inspect-question][data-value=radar-25]').click();
  await expect(page.locator('.selected-radio-question')).toContainText('25 km');
  await expect(page.locator('.radio-check [data-action=ask]')).toHaveAttribute('data-id', 'radar-25');
  await expect(page.locator('.place-check')).toContainText('10s check');
  await fits(page);
  await page.getByRole('button', { name: 'Walk to station board & check', exact: true }).click();
  await expect(page.locator('#objective')).toContainText('Station board');
  await expect(page.locator('#overlay .modal')).toHaveCount(0);
  await page.screenshot({ path: 'artifacts/investigation/checking-board.png' });
  await expect(page.locator('#objective')).not.toContainText('Checking', { timeout: 15000 });
  await expect(page.locator('#game-notice')).toContainText('Reply:', { timeout: 15000 });
});

test('spent calls and an already checked district lead directly to choosing another stop', async ({
  page,
}) => {
  const s = seeking();
  s.investigation!.radio = 0;
  s.investigation!.visited = [0];
  await page.setViewportSize({ width: 1280, height: 800 });
  await load(page, s);
  await page.keyboard.press('KeyQ');
  await expect(page.locator('.radio-check [data-action=ask]')).toBeDisabled();
  await expect(page.locator('.radio-check')).toContainText('No calls left');
  await expect(page.locator('.place-check')).toContainText('another district');
  await fits(page);
  await page.screenshot({ path: 'artifacts/investigation/choose-another-stop.png' });
  await page.getByRole('button', { name: 'Choose another district', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Region map' })).toBeVisible();
});
test('map makes the actual departure versus clue tradeoff visible', async ({ page }) => {
  const s = seeking();
  s.settings.textScale = 1.4;
  await page.setViewportSize({ width: 880, height: 700 });
  await load(page, s);
  await page.keyboard.press('KeyM');
  await page.locator('[data-action=select-station][data-index="12"]').click();
  await page.locator('[data-disclosure=route-options] > summary').click();
  await page.locator('[data-action=route-first-kind][data-value=local]').click();
  await expect(page.locator('.route-decision')).toContainText('Leave now');
  await expect(page.locator('.route-decision')).toContainText('Clue first');
  await page.screenshot({ path: 'artifacts/investigation/travel-decision.png' });
  expect(await page.locator('.modal').evaluate((el) => el.scrollWidth <= el.clientWidth + 2)).toBe(true);
  await page.locator('.route-decision [data-action=research]').click();
  await expect(page.locator('#objective')).toContainText(/Walking|Checking/);
});

test('a pictured check in a new district really restores the calls promised on screen', async ({ page }) => {
  const s = seeking();
  s.investigation!.radio = 0;
  for (const actor of s.actors.filter((a) => a.id !== s.hider)) {
    actor.station = 2;
    Object.assign(actor, s.world.stations[2].local.platform);
  }
  await page.setViewportSize({ width: 1280, height: 800 });
  await load(page, s);
  await page.keyboard.press('KeyQ');
  await expect(page.locator('.place-check')).toContainText(
    'Finish one check here to refill your radio to 2 calls',
  );
  await page.getByRole('button', { name: 'Walk to station board & check', exact: true }).click();
  await expect(page.locator('#game-notice')).toContainText('Reply:', { timeout: 15000 });
  await menuAction(page, 'save');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('last-stop-match-v1')!));
  expect(saved.investigation.radio).toBe(2);
  expect(saved.investigation.visited).toEqual([2]);
  expect(saved.evidence.length).toBe(1);
  expect(saved.candidates).toContain(9);
});
test('practice results offer another practice, a full journey and the menu directly', async ({ page }) => {
  const s = seeking();
  s.time += 45;
  finishRound(s, 'Tagged by You');
  await page.setViewportSize({ width: 880, height: 700 });
  s.settings.textScale = 1.4;
  await load(page, s);
  await expect(page.getByRole('button', { name: 'Practice again' })).toBeVisible();
  await expect(page.locator('.practice-label')).toContainText('one turn');
  await expect(page.locator('.scoreboard')).toHaveCount(0);
  await fits(page);
  await page.screenshot({ path: 'artifacts/investigation/practice-results.png' });
  await page.getByRole('button', { name: 'Start full journey' }).click();
  await expect(page.locator('#new-form')).toBeVisible();
  await expect(page.getByRole('radio', { name: 'Full journey', exact: true })).toBeChecked();
  await page.getByRole('button', { name: 'Start game' }).click();
  await expect(page.locator('.title-screen')).toHaveCount(0);
  await expect(page.locator('#role-compact')).toContainText('HIDER');
});
test('timeout reveals the actual hiding place and lets the player skip to settled results', async ({
  page,
}) => {
  const s = seeking();
  s.time = s.searchAt + s.rules.searchCap - 2;
  await load(page, s);
  await expect(page.locator('.reunion-body')).toBeVisible({ timeout: 15000 });
  await expect(page.locator('.reunion-photo')).toBeVisible();
  await page.screenshot({ path: 'artifacts/investigation/reveal.png' });
  await page.keyboard.press('Enter');
  await expect(page.locator('.results-body')).toBeVisible();
  await expect(page.locator('.capture-banner')).toHaveCount(0);
  await expect(page.locator('.result-ticket')).toContainText('Search time limit reached');
});
