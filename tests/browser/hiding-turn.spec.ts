import { test, expect, menuAction, type Page } from './fixtures';
import { newGame, serialize } from '../../src/simulation';
import { configureSession } from '../../src/session';
import type { State } from '../../src/types';
import { mkdirSync } from 'node:fs';

function hiding() {
  const s = newGame('hiding-turn-review', 20, 'hider'),
    t = s.world.stations[0].local;
  configureSession(s, 'quick', 'standard');
  t.tiles.fill(1);
  t.buildings = [];
  t.props = [];
  t.features = [{ id: 'wardrobe', kind: 'wardrobe', label: 'Wardrobe', x: 14.5, y: 10.5 }];
  t.cover = [8.5, 14.5, 20.5].map((x) => ({ kind: 'bush', x, y: 10.5, hide: { x, y: 10.5 } }));
  t.spots = t.cover.map((c) => c.hide);
  s.phase = 'search';
  s.time = s.searchAt = 130;
  s.committed = 0;
  s.locked = true;
  s.localAt = 130;
  s.hand = [0, 17, 19, 20, 21];
  s.actors.forEach((a) =>
    Object.assign(a, {
      station: a.id ? 1 : 0,
      x: 14.5,
      y: 10.5,
      path: [],
      journey: [],
      inside: null,
      nextThink: 1e9,
    }),
  );
  s.actors[0].hiding = true;
  s.actors[0].hidingPlace = 'wardrobe';
  s.settings.reducedMotion = true;
  return s;
}
async function load(page: Page, s: State) {
  await page.goto('/');
  await page.locator('#save-file').setInputFiles({
    name: 'hiding-turn.json',
    mimeType: 'application/json',
    buffer: Buffer.from(serialize(s)),
  });
  await expect(page.locator('.title-screen')).toHaveCount(0);
}
async function fits(page: Page) {
  const clipped = await page.locator('#overlay .modal').evaluate((root) => {
    const b = root.getBoundingClientRect();
    return (
      b.top < 0 ||
      b.bottom > innerHeight + 1 ||
      root.scrollHeight > root.clientHeight + 2 ||
      [...root.querySelectorAll<HTMLElement>('button, summary')].some((el) => {
        if (!el.checkVisibility()) return false;
        const r = el.getBoundingClientRect();
        return r.top < b.top || r.bottom > b.bottom + 1 || r.right > b.right + 1;
      })
    );
  });
  if (clipped) {
    await page.screenshot({ path: 'artifacts/hiding-turn/fit-problem.png' });
    const layout = await page.locator('#overlay .modal').evaluate((root) => ({
      height: root.clientHeight,
      scroll: root.scrollHeight,
      viewport: innerHeight,
      bounds: root.getBoundingClientRect().toJSON(),
      buttons: [...root.querySelectorAll<HTMLElement>('button,summary')]
        .filter((el) => el.checkVisibility())
        .map((el) => ({ text: el.textContent?.trim(), bounds: el.getBoundingClientRect().toJSON() })),
    }));
    expect(clipped, JSON.stringify(layout)).toBe(false);
  }
  expect(clipped).toBe(false);
}
test.beforeEach(() => {
  mkdirSync('artifacts/hiding-turn', { recursive: true });
});

for (const scale of [1, 1.4])
  test(`hiding plan keeps card and relocation decisions visible at ${scale}`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.setViewportSize({ width: scale === 1 ? 1280 : 880, height: scale === 1 ? 800 : 700 });
    const s = hiding();
    s.settings.textScale = scale;
    await load(page, s);
    await expect(page.locator('.hiding-pressure')).toHaveAttribute('data-danger', 'district');
    await expect(page.locator('#hand-heading')).toContainText('5/5 cards');
    await page.locator('[data-action=hiding-plan]').click();
    await expect(page.getByRole('dialog', { name: 'Your hiding plan' })).toBeVisible();
    await expect(page.locator('.hiding-card-options button')).toHaveCount(5);
    await expect(page.locator('.hiding-routes button')).toHaveCount(2);
    await fits(page);
    await page.screenshot({ path: `artifacts/hiding-turn/plan-${scale}.png` });
    await page.locator('[data-action=hiding-route]').first().click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await menuAction(page, 'save');
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('last-stop-match-v1')!));
    expect(saved.actors[0].hiding).toBe(false);
    expect(saved.actors[0].hidingPlace).toBeUndefined();
    expect(saved.actors[0].path.length).toBeGreaterThan(0);
    expect(errors).toEqual([]);
  });

test('questions expose category, complete prompt, consequence, price, prerequisite and evidence', async ({
  page,
}) => {
  await page.setViewportSize({ width: 880, height: 700 });
  const s = hiding();
  s.hider = 1;
  s.settings.textScale = 1.4;
  s.actors[2].station = 2;
  s.actors[0].hiding = false;
  s.actors[0].hidingPlace = undefined;
  await load(page, s);
  await page.keyboard.press('KeyQ');
  await expect(page.locator('.question-families button')).toHaveCount(6);
  await page.locator('[data-action=question-family][data-value=Thermometer]').click();
  await expect(page.locator('.action-unavailable')).toContainText('journey');
  await expect(page.locator('[data-action=ask]')).toBeDisabled();
  await page.locator('[data-action=question-family][data-value=Radar]').click();
  await expect(page.locator('.selected-radio-question')).toContainText('12');
  await expect(page.locator('.question-effect')).toContainText('circle');
  await expect(page.locator('.radio-action')).toContainText('Costs 1 radio call');
  await expect(page.locator('.investigation-evidence')).toContainText('No verified replies');
  await fits(page);
  await page.screenshot({ path: 'artifacts/hiding-turn/investigation-140.png' });
});

test('restriction copy contrasts with the warning surface and resumes real time', async ({ page }) => {
  const s = hiding();
  s.hider = 1;
  s.actors[0].hiding = false;
  s.actors[2].station = 2;
  s.effects = [{ card: 6, slot: 'investigation', until: 150, progress: 0, charges: 0, cleared: false }];
  await load(page, s);
  await page.keyboard.press('KeyQ');
  await expect(page.locator('.investigation-restriction')).toBeVisible();
  const colors = await page.locator('.investigation-restriction p').evaluate((el) => ({
    text: getComputedStyle(el).color,
    background: getComputedStyle(el.parentElement!).backgroundColor,
  }));
  expect(colors).toEqual({ text: 'rgb(255, 242, 207)', background: 'rgb(68, 55, 32)' });
  await page.screenshot({ path: 'artifacts/hiding-turn/restriction.png' });
  await page.locator('[data-action=resume-investigation]').click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.locator('.clock-label')).toContainText('Search elapsed');
});

test('a complete short hiding turn at normal speed preserves the score and result route', async ({
  page,
}) => {
  const s = hiding();
  s.rules.searchCap = 8;
  await load(page, s);
  await expect(page.locator('[data-action=speed][data-value="1"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('dialog', { name: 'Search complete', exact: true })).toBeVisible({
    timeout: 20000,
  });
  await page.locator('#overlay [data-action=results]').click();
  await expect(page.locator('.result-ticket')).toContainText('Search time limit reached');
  await expect(page.locator('.result-actions [data-action=play-again]')).toBeVisible();
  await page.screenshot({ path: 'artifacts/hiding-turn/normal-speed-result.png' });
});

test('a real capture explains the cause on the banner and the result recap', async ({ page }) => {
  const s = hiding();
  s.settings.reducedMotion = false;
  Object.assign(s.actors[0], { hiding: false, hidingPlace: undefined });
  Object.assign(s.actors[1], { station: 0, x: 13.5, nextThink: 130 });
  await load(page, s);
  await expect(page.locator('.capture-cause')).toContainText('clear sightline');
  await page.locator('#capture-continue').click();
  await expect(page.locator('.capture-recap')).toContainText('Mira');
  await fits(page);
  await page.screenshot({ path: 'artifacts/hiding-turn/capture-recap.png' });
});
