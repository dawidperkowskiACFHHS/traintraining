import { test, expect, menuAction, type Page } from './fixtures';
import { newGame, startRound, serialize, deserialize } from '../../src/simulation';
import { prepareSpaceTraining } from '../../src/space-training';

function assignment(hider = false) {
  const s = newGame('academy-window-check', 20, hider ? 'hider' : 'seeker');
  prepareSpaceTraining(s, 'free', hider ? 'hider' : 'seeker', 0);
  startRound(s);
  s.phase = 'search';
  s.time = s.phaseAt = s.searchAt = 130;
  s.committed = 9;
  s.paused = true;
  s.actors.forEach((a) => {
    a.nextThink = 1e9;
    a.path = [];
    a.journey = [];
    a.destination = null;
  });
  s.actors[s.hider].station = 9;
  return s;
}
async function load(page: Page, s = assignment()) {
  expect(() => deserialize(serialize(s))).not.toThrow();
  await page.goto('/');
  await page.locator('#save-file').setInputFiles({
    name: 'academy-windows.json',
    mimeType: 'application/json',
    buffer: Buffer.from(serialize(s)),
  });
  await expect(page.locator('body')).toHaveClass(/space-ready/, { timeout: 30000 });
}
async function readable(page: Page, selector = '#overlay .modal') {
  const window = page.locator(selector);
  await expect(window).toHaveCSS('background-color', 'rgb(37, 43, 64)');
  const failures = await window.evaluate((root) => {
    const rgb = (v: string) => v.match(/[\d.]+/g)!.map(Number);
    const luminance = (c: number[]) =>
      c
        .slice(0, 3)
        .map((v) => {
          const n = v / 255;
          return n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4;
        })
        .reduce((n, v, i) => n + v * [0.2126, 0.7152, 0.0722][i], 0);
    const failures: string[] = [];
    for (const el of root.querySelectorAll<HTMLElement>('*')) {
      if (
        !el.checkVisibility() ||
        el.closest(':disabled, svg') ||
        !Array.from(el.childNodes).some((n) => n.nodeType === 3 && n.textContent?.trim())
      )
        continue;
      const cs = getComputedStyle(el);
      let bg: Element = root;
      for (let p: Element | null = el; p && root.contains(p); p = p.parentElement) {
        if ((rgb(getComputedStyle(p).backgroundColor)[3] ?? 1) === 1) {
          bg = p;
          break;
        }
      }
      const a = luminance(rgb(cs.color)),
        b = luminance(rgb(getComputedStyle(bg).backgroundColor));
      const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      const large =
        parseFloat(cs.fontSize) >= 24 || (parseFloat(cs.fontSize) >= 18.66 && Number(cs.fontWeight) >= 700);
      if (ratio < (large ? 3 : 4.5))
        failures.push(`${el.className}: ${el.textContent!.trim().slice(0, 55)} (${ratio.toFixed(2)})`);
    }
    return failures;
  });
  expect(failures).toEqual([]);
  const bounds = await window.boundingBox();
  expect(bounds!.x).toBeGreaterThanOrEqual(0);
  expect(bounds!.y).toBeGreaterThanOrEqual(0);
  expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(page.viewportSize()!.height);
}

test('Academy tools share the pause-menu palette, type and readable states', async ({ page }) => {
  test.setTimeout(120000);
  await page.setViewportSize({ width: 1280, height: 800 });
  await load(page);
  for (const action of [
    'questions',
    'notebook',
    'team',
    'settings',
    'cards',
    'tutorial',
    'challenges',
    'field',
    'deck',
  ]) {
    if (action === 'notebook') await page.keyboard.press('KeyN');
    else await menuAction(page, action);
    await expect(page.locator('#overlay .modal')).toBeVisible();
    await readable(page);
    await page.screenshot({ path: `artifacts/academy-windows/${action}.png` });
    await page.keyboard.press('Escape');
  }
  await page.keyboard.press('F1');
  await readable(page, '.ac-console');
  await page.screenshot({ path: 'artifacts/academy-windows/training.png' });
});

test('protected rewards and card readers retain the same readable window at enlarged text', async ({
  page,
}) => {
  await page.setViewportSize({ width: 880, height: 700 });
  const s = assignment(true);
  s.settings.textScale = 1.4;
  s.rewards = [{ cards: [0, 3, 10], keep: 1 }];
  await load(page, s);
  await expect(page.locator('.reward-body')).toBeVisible();
  await page.locator('[data-action=reward-pick]').first().click();
  await readable(page);
  await page.screenshot({ path: 'artifacts/academy-windows/reward-compact.png' });
  await expect(page.locator('[data-action=reward-take]')).toBeInViewport();
  await page.locator('[data-action=reward-take]').click();
  await menuAction(page, 'cards');
  await page.locator('[data-action=library-card]').first().click();
  await readable(page);
  await page.screenshot({ path: 'artifacts/academy-windows/card-compact.png' });
});
