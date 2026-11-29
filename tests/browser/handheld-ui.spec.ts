import { test, expect, menuAction, type Page } from './fixtures';
import { newGame, startRound, serialize } from '../../src/simulation';
import { prepareSpaceTraining } from '../../src/space-training';

function assignment(size = 20, head = false) {
  const s = newGame('handheld-atlas', size, 'seeker');
  prepareSpaceTraining(s, 'free', 'seeker', 0);
  startRound(s);
  s.phase = head ? 'headstart' : 'search';
  s.time = s.phaseAt = s.searchAt = 130;
  s.committed = 9;
  s.actors.forEach((a) => {
    a.nextThink = 1e9;
    a.path = [];
    a.journey = [];
    a.destination = null;
  });
  Object.assign(s.actors[0], { station: 0, x: 27.5, y: 25.5 });
  s.actors[1].station = 9;
  s.actors[2].station = 2;
  s.hand = [];
  return s;
}
async function load(page: Page, size = 20, head = false, scale = 1) {
  const s = assignment(size, head);
  s.settings.textScale = scale;
  await page.goto('/');
  await page.locator('#save-file').setInputFiles({
    name: 'handheld.json',
    mimeType: 'application/json',
    buffer: Buffer.from(serialize(s)),
  });
  await expect(page.locator('body')).toHaveClass(/space-ready/);
}

test('the playfield keeps a quiet status strip and keeps the deck visible and expands it on demand', async ({
  page,
}) => {
  await load(page, 20, true);
  await expect(page.locator('.pocket-clock')).toBeVisible();
  await expect(page.locator('.deck-clock-objective')).toHaveCount(0);
  await expect(page.locator('#space-minimap .local-deck-svg')).toBeVisible();
  const clock = await page.locator('.journey-clock').boundingBox();
  expect(clock!.height).toBeLessThan(58);
  const equipment = await page.locator('.pocket-loadout').boundingBox();
  expect(equipment!.width).toBeLessThan(440);
  expect(equipment!.height).toBeLessThan(55);
  await page.screenshot({ path: 'artifacts/handheld/head-start.png' });
  await page.getByRole('button', { name: 'Begin search', exact: true }).click();
  await expect(page.locator('.pocket-phase')).toHaveText('Search');
  const objective = await page.locator('#objective').boundingBox();
  if (objective) expect(objective.y).toBeGreaterThan(page.viewportSize()!.height * 0.65);
  await page.keyboard.press('KeyL');
  await expect(page.locator('.deck-overview')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('.deck-overview')).toHaveCount(0);
  await page.screenshot({ path: 'artifacts/handheld/search.png' });
});

test('the pocket menu keeps every tool reachable at enlarged text', async ({ page }) => {
  await page.setViewportSize({ width: 880, height: 700 });
  await load(page, 20, false, 1.4);
  await page.locator('.header-tools [data-action=tools]').click();
  await expect(page.locator('.pocket-menu')).toBeVisible();
  await expect(page.locator('.pocket-more [data-action=challenges]')).toBeHidden();
  await page.screenshot({ path: 'artifacts/handheld/menu-compact.png' });
  const rect = await page.locator('.pocket-menu').boundingBox();
  expect(rect!.y + rect!.height).toBeLessThanOrEqual(700);
  await page.locator('.pocket-more summary').click();
  await expect(page.locator('[data-action=challenges]')).toBeVisible();
  await page.keyboard.press('Escape');
  await menuAction(page, 'settings');
  await expect(page.locator('.settings-body')).toBeVisible();
});

test('the star atlas uses a space environment, scattered stations and focused routes', async ({ page }) => {
  test.setTimeout(120000);
  for (const size of [20, 40]) {
    await load(page, size);
    await page.keyboard.press('KeyM');
    const atlas = page.locator('.orbital-network');
    await expect(atlas.locator('.station-node')).toHaveCount(size);
    await expect(atlas.locator('image[href="/art/space/atlas-backdrop.png"]')).toHaveCount(1);
    const positions = await atlas
      .locator('.station-hit')
      .evaluateAll((nodes) => nodes.map((n) => ({ x: n.getAttribute('cx'), y: n.getAttribute('cy') })));
    expect(new Set(positions.map((p) => p.x)).size).toBeGreaterThan(15);
    expect(new Set(positions.map((p) => p.y)).size).toBeGreaterThan(15);
    await expect(page.locator('.atlas-station-more')).not.toHaveAttribute('open');
    const labels = await atlas.locator('.orbital-stop-label').evaluateAll((nodes) =>
      nodes.map((n) => {
        const b = (n as unknown as SVGGraphicsElement).getBBox();
        return { x: b.x, y: b.y, w: b.width, h: b.height };
      }),
    );
    for (let i = 0; i < labels.length; i++)
      for (let j = i + 1; j < labels.length; j++) {
        const a = labels[i],
          b = labels[j];
        expect(a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y).toBe(false);
      }
    await page.screenshot({ path: `artifacts/handheld/atlas-${size}.png` });
    await atlas.locator('.station-node[data-index="7"]').click();
    await expect(page.locator('.station-detail h3')).toHaveText('Program Operations');
    await expect(atlas.locator('.selected-route').first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Walk to dock and board', exact: true })).toBeEnabled();
    await page.screenshot({ path: `artifacts/handheld/atlas-route-${size}.png` });
  }
});

test('evidence, loadout tips and critical actions occupy separate layout rows', async ({ page }) => {
  const s = assignment();
  s.evidence.push({
    time: s.time,
    question: 'Are we in the same orbital band?',
    answer: 'Yes',
    category: 'Matching',
    origin: 0,
    previous: 0,
    anchor: 'district',
    excluded: [],
  });
  await page.goto('/');
  await page.locator('#save-file').setInputFiles({
    name: 'evidence.json',
    mimeType: 'application/json',
    buffer: Buffer.from(serialize(s)),
  });
  await expect(page.locator('body')).toHaveClass(/space-ready/);
  const clue = page.locator('.pocket-evidence');
  await expect(clue).toBeVisible();
  await page.getByRole('button', { name: 'Partner', exact: true }).hover();
  const tip = page.locator('#pocket-tip-1');
  await expect(tip).toBeVisible();
  const a = await tip.boundingBox(),
    b = await clue.boundingBox(),
    c = await page.locator('.pocket-loadout').boundingBox();
  expect(a!.y + a!.height).toBeLessThanOrEqual(b!.y);
  expect(b!.y + b!.height).toBeLessThanOrEqual(c!.y);
  await page.screenshot({ path: 'artifacts/handheld/evidence-tooltip.png' });
});

test('seekers can open pressure doors and cross into cargo before the search starts', async ({ page }) => {
  const s = assignment(20, true);
  Object.assign(s.actors[0], { x: 25.6, y: 17.5, dir: 3 });
  await page.goto('/');
  await page.locator('#save-file').setInputFiles({
    name: 'headstart-door.json',
    mimeType: 'application/json',
    buffer: Buffer.from(serialize(s)),
  });
  await expect(page.locator('body')).toHaveClass(/space-ready/);
  await page.keyboard.down('KeyA');
  await page.waitForTimeout(1000);
  await page.keyboard.up('KeyA');
  await expect(page.locator('#location h1')).toHaveText('Cargo bay');
  await page.screenshot({ path: 'artifacts/handheld/headstart-door.png' });
});
