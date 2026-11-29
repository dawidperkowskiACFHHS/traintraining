import { test, expect, menuAction } from './fixtures';
import { newGame, startRound, serialize } from '../../src/simulation';
import { prepareSpaceTraining } from '../../src/space-training';
import { CHAPTERS } from '../../src/academy-content';

function session(size = 20) {
  const s = newGame('academy-quality', size, 'seeker');
  prepareSpaceTraining(s, 'free', 'seeker', 0);
  startRound(s);
  s.phase = 'search';
  s.time = s.phaseAt = s.searchAt = 130;
  s.committed = 9;
  s.actors.forEach((a) => (a.nextThink = 1e9));
  s.actors[0].station = 0;
  s.actors[0].x = 27.5;
  s.actors[0].y = 25.5;
  s.actors[1].station = 9;
  s.actors[2].station = 0;
  s.paused = true;
  return s;
}

async function load(page: import('@playwright/test').Page, s: ReturnType<typeof session>) {
  await page.goto('/');
  await page
    .locator('#save-file')
    .setInputFiles({ name: 'quality.json', mimeType: 'application/json', buffer: Buffer.from(serialize(s)) });
  await expect(page.locator('body')).toHaveClass(/space-ready/, { timeout: 30000 });
  await expect(page.locator('#location h1')).toHaveText('Concourse');
}

test.beforeEach(async ({ page }) => {
  await page.routeWebSocket(/.*/, () => {});
});

test('network labels fit, selection survives tools, and camera controls operate', async ({ page }) => {
  for (const size of [20, 40]) {
    await load(page, session(size));
    await page.keyboard.press('KeyM');
    await expect(page.locator('.orbital-network .station-node')).toHaveCount(size);
    expect(
      await page
        .locator('.orbital-network .railway-route')
        .first()
        .evaluate((el) => getComputedStyle(el).stroke),
    ).not.toBe('none');
    const labels = await page.locator('.orbital-stop-label').evaluateAll((els) =>
      els.map((el) => {
        const b = (el as unknown as SVGGraphicsElement).getBBox();
        return { x: b.x, y: b.y, w: b.width, h: b.height };
      }),
    );
    for (let i = 0; i < labels.length; i++)
      for (let j = i + 1; j < labels.length; j++) {
        const a = labels[i],
          b = labels[j];
        expect(a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y).toBe(false);
      }
    await page.locator('.station-node[data-index="7"]').click();
    await expect(page.locator('.station-detail h3')).toHaveText('Program Operations');
    const before = await page.locator('.orbital-network').getAttribute('viewBox');
    await page.getByRole('button', { name: 'Zoom network in', exact: true }).click();
    await expect(page.locator('.orbital-network')).not.toHaveAttribute('viewBox', before!);
    await page.getByRole('button', { name: 'Fit network', exact: true }).click();
    await page.keyboard.press('KeyN');
    await page.keyboard.press('KeyM');
    await expect(page.locator('.station-detail h3')).toHaveText('Program Operations');
    await expect(page.locator('.station-node[aria-pressed="true"]')).toHaveAttribute('data-index', '7');
    await page.screenshot({ path: `artifacts/academy-quality/network-${size}.png` });
  }
});

test('expanded deck shows real doors and only known crew', async ({ page }) => {
  await load(page, session());
  await page.getByRole('button', { name: 'Expand local deck map', exact: true }).click();
  await expect(page.locator('.deck-overview')).toBeVisible();
  await expect(page.locator('.deck-overview svg')).toContainText('Pressure door');
  await expect(page.locator('.deck-overview svg')).toContainText('Kit');
  await expect(page.locator('.deck-overview svg')).not.toContainText('Mira');
  await page.screenshot({ path: 'artifacts/academy-quality/local-deck.png' });
  await page.getByRole('button', { name: 'Assign teammate to Workshop', exact: true }).click();
  await menuAction(page, 'save');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('last-stop-space-training-v1')!));
  expect(saved.teamCommand).toBe('Search assigned room');
  expect(saved.actors[2].path.length).toBeGreaterThan(0);
});

test('live map updates preserve focused stations and zoom follows keyboard focus', async ({ page }) => {
  const s = session();
  s.paused = false;
  s.settings.panelPause = false;
  await load(page, s);
  await page.keyboard.press('KeyM');
  await page.getByRole('button', { name: 'Zoom network in', exact: true }).click();
  const stop = page.locator('.station-node[data-index="19"]');
  await stop.focus();
  await stop.evaluate((el) => Object.assign(window, { focusedNetworkStop: el }));
  await page.waitForTimeout(1200);
  expect(
    await stop.evaluate(
      (el) => el === (window as unknown as { focusedNetworkStop: Element }).focusedNetworkStop,
    ),
  ).toBe(true);
  await expect(stop).toBeFocused();
  const visible = await stop.evaluate((el) => {
    const svg = el.closest('svg')!;
    const box = svg.viewBox.baseVal;
    const circle = el.querySelector('circle')!;
    const x = Number(circle.getAttribute('cx')),
      y = Number(circle.getAttribute('cy'));
    return x >= box.x && x <= box.x + box.width && y >= box.y && y <= box.y + box.height;
  });
  expect(visible).toBe(true);
});

test('shuttle contains the traveling crew, transfer information and useful controls', async ({ page }) => {
  const s = session();
  s.paused = false;
  const edge = s.world.edges.find((e) => e.a === 0 || e.b === 0)!;
  const leg = {
    from: 0,
    to: edge.a === 0 ? edge.b : edge.a,
    kind: edge.kind,
    line: edge.line,
    depart: 120,
    arrive: 190,
  };
  s.actors[0].journey = [leg];
  s.actors[2].journey = [{ ...leg }];
  await page.goto('/');
  await page
    .locator('#save-file')
    .setInputFiles({ name: 'shuttle.json', mimeType: 'application/json', buffer: Buffer.from(serialize(s)) });
  await expect(page.locator('#location h1')).toHaveText('Aboard shuttle');
  await expect(page.locator('body')).toHaveClass(/space-ready/);
  await page.waitForTimeout(200);
  await expect(page.locator('#journey-caption')).toContainText('Final leg');
  await expect(page.locator('#journey-caption')).toContainText('Crew aboard');
  await expect(page.getByRole('button', { name: 'Fast-forward to arrival', exact: true })).toBeVisible();
  const bluePixels = await page.locator('#journey-canvas').evaluate((el: HTMLCanvasElement) => {
    const { data } = el.getContext('2d')!.getImageData(0, 220, 460, 110);
    let count = 0;
    for (let i = 0; i < data.length; i += 4)
      if (data[i + 2] > 150 && data[i + 2] > data[i] * 1.5 && data[i + 2] > data[i + 1] * 1.1) count++;
    return count;
  });
  expect(bluePixels).toBeGreaterThan(100);
  await page.screenshot({ path: 'artifacts/academy-quality/shuttle.png' });
  await page.getByRole('button', { name: 'Fast-forward to arrival', exact: true }).click();
  await expect(page.locator('.pocket-rate')).toContainText('8×');
});

test('procedure reopens at the saved step and UI audio has its own control', async ({ page }) => {
  await load(page, session());
  await page.keyboard.press('F2');
  await page.locator('#ac-question-input').fill('Let me try a Home Study referral');
  await page.locator('#academy-ask button[type=submit]').click();
  const first = CHAPTERS[5].procedure.steps[0];
  await page.locator('.ac-answers button').filter({ hasText: first.correct }).click();
  await page.locator('[data-academy=practice-next]').click();
  await expect(page.locator('.ac-procedure-work')).toContainText('STEP 2');
  await page.keyboard.press('Escape');
  await page.keyboard.press('F2');
  await page.locator('#ac-question-input').fill('Let me try a Home Study referral');
  await page.locator('#academy-ask button[type=submit]').click();
  await expect(page.locator('.ac-procedure-work')).toContainText('STEP 2');
  await page.keyboard.press('Escape');
  await menuAction(page, 'settings');
  await page.locator('[data-action=settings-tab][data-value=sound]').click();
  await expect(page.getByRole('slider', { name: 'Interface volume', exact: true })).toBeVisible();
});

test('crew cosmetics persist and stamina is visible only while spent or recovering', async ({ page }) => {
  const s = session();
  s.actors[0].stamina = 0.18;
  s.actors[0].winded = true;
  await load(page, s);
  await page.keyboard.press('Space');
  await expect(page.locator('#player-condition')).toContainText(/recovering/i);
  await expect(page.getByRole('meter', { name: 'Sprint stamina' })).toBeVisible();
  const before = await page.locator('#player-avatar img').getAttribute('src');
  await page.keyboard.press('KeyV');
  await page.getByRole('combobox', { name: 'ORRBI accessory', exact: true }).selectOption('5');
  await expect(page.locator('#player-avatar img')).not.toHaveAttribute('src', before!);
  await page.keyboard.press('Escape');
  await menuAction(page, 'save');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('last-stop-space-training-v1')!));
  expect(saved.settings.orrbiAccessory).toBe(5);
  expect(saved.actors[0].stamina).toBeGreaterThanOrEqual(0.18);
  expect(saved.actors[0].stamina).toBeLessThan(1);
  await page.screenshot({ path: 'artifacts/academy-quality/cosmetics-stamina.png' });
});

test('onboard paperwork places stamp instructions beside working controls', async ({ page }) => {
  const s = session();
  s.paused = false;
  s.time = 145;
  const edge = s.world.edges.find((e) => e.a === 0 || e.b === 0)!;
  s.actors[0].journey = [
    {
      from: 0,
      to: edge.a === 0 ? edge.b : edge.a,
      kind: edge.kind,
      line: edge.line,
      depart: 120,
      arrive: 190,
    },
  ];
  s.effects.push({
    card: 2,
    slot: 'investigation',
    until: 170,
    progress: 0,
    charges: 0,
    cleared: false,
    puzzle: [0, 1, 2],
    input: [],
  });
  await page.goto('/');
  await page
    .locator('#save-file')
    .setInputFiles({ name: 'stamps.json', mimeType: 'application/json', buffer: Buffer.from(serialize(s)) });
  await expect(page.locator('#shuttle-activity')).toContainText('Match the three stamps');
  for (const name of ['triangle', 'circle', 'diamond'])
    await page.getByRole('button', { name: 'Cabin stamp ' + name, exact: true }).click();
  await expect(page.locator('#shuttle-activity .stamped')).toHaveCount(3);
  await page.screenshot({ path: 'artifacts/academy-quality/shuttle-activity.png' });
});
