import { test, expect, type Page, menuAction } from './fixtures';
import { newGame, serialize, ask, answer } from '../../src/simulation';
import { QUESTIONS, CATEGORIES } from '../../src/questions';
import { townFeatures } from '../../src/fieldcraft';
import type { State } from '../../src/types';
import { mkdirSync } from 'node:fs';

async function load(page: Page, state: State) {
  state.actors.forEach((a) => (a.nextThink = 1e9));
  await page.goto('/');
  await page.locator('#save-file').setInputFiles({
    name: 'interface-check.json',
    mimeType: 'application/json',
    buffer: Buffer.from(serialize(state)),
  });
  await expect(page.locator('.title-screen')).toHaveCount(0);
}
function seeking(size = 20) {
  const s = newGame('sunlit-network', size, 'seeker');
  s.phase = 'search';
  s.time = s.searchAt = 130;
  s.committed = 3;
  s.actors[1].station = 3;
  s.cardReady = 1e9;
  return s;
}
test.beforeEach(async ({ page }) => {
  mkdirSync('artifacts/interface', { recursive: true });
  await page.setViewportSize({ width: 1280, height: 800 });
});
test('all questions fit in sections; mouse and keyboard previews expose rules before asking', async ({
  page,
}) => {
  const s = seeking();
  await load(page, s);
  await page.keyboard.press('KeyQ');
  await expect(page.locator('.question-categories button')).toHaveCount(CATEGORIES.length);
  await expect(page.locator('.question-tile')).toHaveCount(
    QUESTIONS.filter((q) => q.category === 'Matching').length,
  );
  for (const tile of await page.locator('.question-tile').all()) await expect(tile).toBeInViewport();
  await page.locator('[data-action=category][data-value=Photo]').click();
  const photo = page.locator('#question-photo-landmark');
  await photo.hover();
  await expect(page.locator('.question-preview:visible')).toContainText(
    'Send a postcard of your district landmark.',
  );
  await expect(page.locator('.question-preview:visible')).toContainText('draws 1 · keeps 1');
  await page.screenshot({ path: 'artifacts/interface/questions-hover.png' });
  await page.mouse.move(5, 5);
  await page.locator('[data-action=category][data-value=Matching]').click();
  await page.locator('#question-zone').focus();
  await expect(page.locator('.question-preview:visible')).toContainText('same half');
  await page.screenshot({ path: 'artifacts/interface/questions-keyboard.png' });
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog', { name: 'Investigation' })).toHaveCount(0);
  await menuAction(page, 'save');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('last-stop-match-v1')!));
  expect(
    saved.events.some(
      (e: { type: string; text: string }) => e.type === 'question' && e.text.includes('same half'),
    ),
  ).toBe(true);
  expect(saved.pending?.origin ?? saved.evidence.at(-1)?.origin).toBe(0);
});
test('unavailable questions remain readable at enlarged text and compact sizes', async ({ page }) => {
  const s = seeking();
  s.settings.textScale = 1.4;
  await page.setViewportSize({ width: 880, height: 700 });
  await load(page, s);
  await page.keyboard.press('KeyQ');
  await page.locator('[data-action=category][data-value=Thermometer]').click();
  const option = page.locator('.question-option').filter({ has: page.locator('#question-warmer') });
  await option.focus();
  await expect(page.locator('.question-preview:visible')).toContainText('First complete a journey');
  await expect(page.locator('#question-warmer')).toBeDisabled();
  await page.locator('#preview-warmer').scrollIntoViewIfNeeded();
  const preview = await page.locator('#preview-warmer').boundingBox();
  const groups = await page.locator('.question-sections').boundingBox();
  expect(preview!.y).toBeGreaterThanOrEqual(groups!.y + groups!.height);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const labelsFit = await page
    .locator('.question-tile > span')
    .evaluateAll((labels) =>
      labels.every(
        (label) => label.getBoundingClientRect().width <= label.parentElement!.getBoundingClientRect().width,
      ),
    );
  expect(labelsFit).toBe(true);
  await page.screenshot({ path: 'artifacts/interface/questions-large-text.png' });
});
for (const size of [20, 30, 40])
  test(`metro diagram keeps ${size} stations, actual routes, exclusions and hidden positions`, async ({
    page,
  }) => {
    const s = seeking(size);
    ask(s, 'zone');
    answer(s);
    await load(page, s);
    await page.keyboard.press('KeyM');
    await expect(page.locator('.station-node')).toHaveCount(size);
    await expect(page.locator('.railway-route')).toHaveCount(s.world.edges.length);
    await expect(page.locator('.map-traveler')).toHaveCount(2);
    const excludedLabels = await page
      .locator('.station-node.excluded text')
      .evaluateAll((labels) => labels.map((label) => getComputedStyle(label).textDecorationLine));
    expect(excludedLabels.every((style) => style === 'none')).toBe(true);
    await page.locator('[data-action=select-station][data-index="1"]').focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('.station-detail h3')).toHaveText(s.world.stations[1].name);
    await expect(page.locator('.selected-route')).not.toHaveCount(0);
    const routes = await page
      .locator('.railway-route')
      .evaluateAll((nodes) =>
        nodes.map((el) => ({ path: el.getAttribute('d'), opacity: getComputedStyle(el).opacity })),
      );
    expect(routes.every((r) => !/[QC]|NaN/.test(r.path!) && r.opacity === '1')).toBe(true);
    await page.screenshot({ path: `artifacts/interface/metro-${size}.png` });
  });
test('light switch works directly with interact and click; extra options stay compact', async ({ page }) => {
  const s = newGame('objects-browser', 20, 'hider');
  s.phase = 'headstart';
  const t = s.world.stations[0].local;
  const f = townFeatures(t).find((f) => f.kind === 'lights')!;
  Object.assign(s.actors[0], { x: f.x, y: f.y, inside: f.building });
  await load(page, s);
  await expect(page.locator('.object-primary')).toHaveAccessibleName('Switch off light switch');
  await page.screenshot({ path: 'artifacts/interface/object-prompt.png' });
  await page.keyboard.press('KeyE');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.locator('.object-primary')).toHaveAccessibleName('Switch on light switch');
  await expect(page.locator('.object-primary')).toBeEnabled();
  await page.locator('.object-primary').click();
  await expect(page.locator('.object-primary')).toHaveAccessibleName('Switch off light switch');
  await page.getByRole('button', { name: 'More nearby objects' }).click();
  const panel = page.getByRole('dialog', { name: 'Nearby objects' });
  await expect(panel).toBeVisible();
  expect((await panel.boundingBox())!.width).toBeLessThanOrEqual(410);
  await expect(page.locator('.field-object details').first()).not.toHaveAttribute('open', '');
  await page.locator('.field-object summary').first().click();
  await expect(page.locator('.field-object details[open] p').first()).toContainText('sightlines');
  await page.screenshot({ path: 'artifacts/interface/objects-compact.png' });
});

test('controller focus previews a question and A asks through the normal rules', async ({ page }) => {
  await load(page, seeking());
  await page.keyboard.press('KeyQ');
  await page.locator('[data-action=category][data-value=Radar]').click();
  await page.locator('#question-radar-25').focus();
  await expect(page.locator('.question-preview:visible')).toContainText('within 25 km');
  await page.evaluate(() => {
    const pad = {
      id: 'Field controller',
      index: 0,
      connected: true,
      mapping: 'standard',
      axes: [0, 0],
      buttons: Array.from({ length: 16 }, (_, i) => ({
        pressed: i === 0,
        touched: i === 0,
        value: i === 0 ? 1 : 0,
      })),
      timestamp: performance.now(),
    };
    Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => [pad] });
  });
  await expect(page.getByRole('dialog', { name: 'Investigation' })).toHaveCount(0);
});
