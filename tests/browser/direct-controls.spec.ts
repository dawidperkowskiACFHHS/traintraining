import { mkdirSync } from 'node:fs';
import { test, expect, menuAction, type Page } from './fixtures';
import { newGame, serialize, ask, answer, finishRound } from '../../src/simulation';
import { configureSession } from '../../src/session';
import type { State } from '../../src/types';

function seeking() {
  const s = newGame('direct-controls', 20, 'seeker');
  configureSession(s, 'quick', 'standard');
  s.phase = 'search';
  s.time = s.searchAt = 130;
  s.committed = 9;
  s.actors[1].station = 9;
  Object.assign(s.actors[1], s.world.stations[9].local.platform);
  s.actors.forEach((a) => (a.nextThink = 1e9));
  s.cardReady = 1e9;
  return s;
}
async function load(page: Page, s: State) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Close panel' }).first().click();
  await page.locator('#save-file').setInputFiles({
    name: 'direct-controls.json',
    mimeType: 'application/json',
    buffer: Buffer.from(serialize(s)),
  });
  await page.waitForFunction(
    (seed) => JSON.parse(localStorage.getItem('last-stop-match-v1') ?? 'null')?.world.seed === seed,
    s.world.seed,
  );
}
async function fit(page: Page) {
  const issues = await page.locator('#overlay .modal').evaluate((root) => {
    const r = root.getBoundingClientRect();
    return {
      clipped: root.scrollHeight > root.clientHeight + 2,
      outside: [...root.querySelectorAll<HTMLElement>('button,input,select,summary')]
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
        .map((el) => el.textContent?.trim().slice(0, 50)),
    };
  });
  expect(issues).toEqual({ clipped: false, outside: [] });
  await expect(page.locator('#overlay select')).toHaveCount(0);
}
test.beforeEach(() => mkdirSync('artifacts/direct-controls', { recursive: true }));

test('map service and time buttons remain visible and book the chosen journey', async ({ page }) => {
  const s = seeking();
  s.settings.textScale = 1.4;
  await page.setViewportSize({ width: 880, height: 700 });
  await load(page, s);
  await page.keyboard.press('KeyM');
  await page.locator('[data-action=select-station][data-index="12"]').click();
  await page.locator('[data-disclosure=route-options] > summary').click();
  await page.locator('[data-action=route-first-kind][data-value=local]').click();
  await page.screenshot({ path: 'artifacts/direct-controls/map-service-buttons.png' });
  expect(await page.locator('.modal').evaluate((el) => el.scrollWidth <= el.clientWidth + 2)).toBe(true);
  await page.locator('[data-action=route-strategy][data-value=buffered]').click();
  await page.locator('[data-action=route-delay][data-value="60"]').click();
  await expect(page.locator('[data-action=route-delay][data-value="60"]')).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.screenshot({ path: 'artifacts/direct-controls/map-timing-buttons.png' });
  expect(await page.locator('.modal').evaluate((el) => el.scrollWidth <= el.clientWidth + 2)).toBe(true);
  await page.locator('[data-action=select-station][data-index="0"]').click();
  await expect(page.locator('.departure-list [aria-label="Bullet train"]')).not.toHaveCount(0);
  expect(await page.locator('.modal').evaluate((el) => el.scrollWidth <= el.clientWidth + 2)).toBe(true);
  await page.locator('[data-action=select-station][data-index="12"]').click();
  await page.locator('[data-action=travel]').click();
  await menuAction(page, 'save');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('last-stop-match-v1')!));
  expect(saved.actors[0].travelPlan).toMatchObject({ strategy: 'buffered', firstKind: 'local' });
  expect(saved.actors[0].travelPlan.notBefore).toBeGreaterThanOrEqual(190);
});

test('clues use a timeline and district notes are chosen on the map', async ({ page }) => {
  const s = seeking();
  ask(s, 'zone');
  answer(s);
  s.questionReady = 0;
  ask(s, 'name');
  answer(s);
  s.settings.textScale = 1.4;
  await page.setViewportSize({ width: 880, height: 700 });
  await load(page, s);
  await page.keyboard.press('KeyN');
  await page.locator('#evidence-select').focus();
  await page.keyboard.press('Home');
  await expect(page.locator('.evidence h4')).toHaveText(s.evidence[0].question);
  const setPadButton = async (button: number) => {
    await page.evaluate((pressed) => {
      Object.defineProperty(navigator, 'getGamepads', {
        configurable: true,
        value: () => [
          {
            axes: [0, 0],
            buttons: Array.from({ length: 16 }, (_, index) => ({
              pressed: index === pressed,
              value: index === pressed ? 1 : 0,
            })),
          },
        ],
      });
    }, button);
    await page.waitForTimeout(120);
  };
  await setPadButton(0);
  await setPadButton(-1);
  await setPadButton(15);
  await setPadButton(-1);
  await expect(page.locator('#evidence-select')).toHaveValue('1');
  await expect(page.locator('.evidence h4')).toHaveText(s.evidence[1].question);
  await setPadButton(0);
  await setPadButton(-1);
  await page.screenshot({ path: 'artifacts/direct-controls/clue-timeline.png' });
  await fit(page);
  await page.locator('[data-action=notebook-tab][data-value=notes]').click();
  await page.locator('[data-action=choose-note-station]').click();
  await page.locator('[data-action=select-station][data-index="5"]').click();
  await expect(page.locator('.map-pick')).toContainText(s.world.stations[5].name);
  await page.locator('#annotation').fill('Check the courtyard after the next train.');
  await fit(page);
  await page.keyboard.press('Escape');
  await menuAction(page, 'save');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('last-stop-match-v1')!));
  expect(saved.notes[5]).toBe('Check the courtyard after the next train.');
});

test('card categories and distraction targets are direct gameplay actions', async ({ page }) => {
  const s = newGame('direct-card-controls', 20, 'hider');
  s.phase = 'search';
  s.time = s.searchAt = 130;
  s.committed = 2;
  s.actors[0].station = 2;
  Object.assign(s.actors[0], s.world.stations[2].local.platform);
  s.actors.forEach((a) => (a.nextThink = 1e9));
  s.hand = [5, 20, 21];
  s.settings.textScale = 1.4;
  await page.setViewportSize({ width: 880, height: 700 });
  await load(page, s);
  await page.keyboard.press('KeyR');
  await page.locator('#hand [data-index="0"]').click();
  await expect(page.locator('.category-choices button')).toHaveCount(6);
  await page.locator('[data-action=category][data-value=Radar]').click();
  await page.locator('[data-action=extra][data-index="1"]').click();
  await page.screenshot({ path: 'artifacts/direct-controls/card-category-buttons.png' });
  await fit(page);
  await page.locator('[data-action=play-card]').click();
  await menuAction(page, 'field');
  await page.locator('[data-action=field-tab][data-value=distractions]').click();
  await fit(page);
  await page.locator('[data-action=field-decoy-ground]').first().click();
  await menuAction(page, 'save');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('last-stop-match-v1')!));
  expect(
    saved.effects.some((e: { card: number; category: string }) => e.card === 5 && e.category === 'Radar'),
  ).toBe(true);
  expect(saved.fieldcraft.noises.some((n: { decoy?: boolean }) => n.decoy)).toBe(true);
});

test('replay events use a timeline instead of an event dropdown', async ({ page }) => {
  const s = seeking();
  ask(s, 'zone');
  answer(s);
  s.time += 20;
  finishRound(s, 'Search time limit reached');
  const last = s.results[0].events.filter((e) => e.type !== 'position').at(-1)!;
  await load(page, s);
  await page.locator('summary').filter({ hasText: 'Review this practice' }).click();
  await page.getByRole('button', { name: 'Review the journey', exact: true }).click();
  await page.locator('#replay-event').focus();
  await page.keyboard.press('End');
  await expect(page.locator('.replay-event-caption')).toContainText(last.text);
  await fit(page);
});
