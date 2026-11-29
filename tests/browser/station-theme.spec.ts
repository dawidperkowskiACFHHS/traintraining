import { test, expect, menuAction, openMenu } from './fixtures';
import { newGame, startRound, serialize } from '../../src/simulation';
import { prepareSpaceTraining } from '../../src/space-training';

/** Check actual rendered foregrounds against the composed opaque window surface. */
async function contrastIssues(page: import('@playwright/test').Page) {
  return page.locator('.modal,.tool-drawer,.ac-console').evaluateAll((roots) => {
    const rgba = (value: string) => {
      const parts = value.match(/[\d.]+/g)?.map(Number) ?? [];
      return [parts[0] ?? 0, parts[1] ?? 0, parts[2] ?? 0, parts[3] ?? 1];
    };
    const over = (top: number[], below: number[]) =>
      [0, 1, 2].map((i) => top[i] * top[3] + below[i] * (1 - top[3]));
    const lum = (rgb: number[]) =>
      rgb
        .map((v) => {
          v /= 255;
          return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
        })
        .reduce((v, n, i) => v + n * [0.2126, 0.7152, 0.0722][i], 0);
    const issues: { text: string; ratio: number; fg: string; bg: number[] }[] = [];
    for (const root of roots)
      for (const el of root.querySelectorAll<HTMLElement>(
        'h2,h3,h4,p,label,button,summary,th,td,small,strong,span',
      )) {
        if (
          !el.getClientRects().length ||
          !el.textContent?.trim() ||
          el.closest('[disabled],[aria-disabled=true]')
        )
          continue;
        const style = getComputedStyle(el);
        if (style.visibility === 'hidden' || Number(style.opacity) < 0.6) continue;
        let node: Element | null = el;
        const layers: number[][] = [];
        while (node) {
          const cs = getComputedStyle(node);
          layers.push(rgba(cs.backgroundColor));
          if (layers.at(-1)![3] === 1) break;
          node = node.parentElement;
        }
        let bg = [7, 17, 28];
        for (const layer of layers.reverse()) bg = over(layer, [...bg, 1]);
        const fg = over(rgba(style.color), [...bg, 1]),
          a = lum(fg),
          b = lum(bg);
        const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
        const large =
          parseFloat(style.fontSize) >= 24 ||
          (parseFloat(style.fontSize) >= 18.66 && Number(style.fontWeight) >= 700);
        if (ratio < (large ? 3 : 4.5) - 0.05)
          issues.push({
            text: el.textContent!.trim().replace(/\s+/g, ' ').slice(0, 80),
            ratio: Math.round(ratio * 100) / 100,
            fg: style.color,
            bg,
          });
      }
    return issues;
  });
}

test('station windows share a legible theme across game and training decisions', async ({ page }) => {
  test.setTimeout(90000);
  const state = newGame('station-theme-check', 20, 'seeker');
  prepareSpaceTraining(state, 'free', 'seeker', 0);
  startRound(state);
  state.phase = 'search';
  state.time = state.phaseAt = state.searchAt = 130;
  state.actors.forEach((a) => (a.nextThink = 1e9));
  state.committed = 2;
  state.actors[state.hider].station = 2;
  Object.assign(state.actors[state.hider], state.world.stations[2].local.platform);
  await page.goto('/');
  await page.locator('#save-file').setInputFiles({
    name: 'theme.json',
    mimeType: 'application/json',
    buffer: Buffer.from(serialize(state)),
  });
  await expect(page.locator('body')).toHaveClass(/space-ready/);
  for (const action of ['questions', 'notebook', 'settings', 'cards', 'credits']) {
    if (action === 'questions') await page.keyboard.press('KeyQ');
    else if (action === 'notebook') await page.keyboard.press('KeyN');
    else if (action === 'cards') await page.keyboard.press('KeyC');
    else if (action === 'credits') {
      await menuAction(page, 'settings');
      await page.locator('[data-action=settings-tab][data-value=help]').click();
      await page.locator('[data-action=credits]').click();
    } else await menuAction(page, action);
    await expect(page.locator('.modal')).toBeVisible();
    const issues = await contrastIssues(page);
    await page.screenshot({ path: 'artifacts/station-theme-' + action + '.png', animations: 'disabled' });
    expect(issues, action + ' contrast').toEqual([]);
    await page.keyboard.press('Escape');
  }
  await openMenu(page);
  expect(await contrastIssues(page), 'Field tools contrast').toEqual([]);
  await page.screenshot({ path: 'artifacts/station-theme-menu.png', animations: 'disabled' });
  await page.keyboard.press('Escape');
  await page.keyboard.press('F1');
  expect(await contrastIssues(page), 'Mission contrast').toEqual([]);
  await page.locator('[data-academy=practice]').click();
  expect(await contrastIssues(page), 'Practice contrast').toEqual([]);
  await page.screenshot({ path: 'artifacts/station-theme-practice.png', animations: 'disabled' });
});
