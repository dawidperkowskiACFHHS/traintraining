import { test, expect, menuAction } from './fixtures';
import { newGame, startRound, serialize } from '../../src/simulation';
import { prepareSpaceTraining } from '../../src/space-training';

test.beforeEach(async ({ page }) => {
  // Keep visual captures stable when another local preview rebuilds during verification.
  await page.routeWebSocket(/.*/, () => {});
});

function deck(x = 27.5, y = 24.5) {
  const s = newGame('orbital-visual-pass', 20, 'seeker');
  prepareSpaceTraining(s, 'free', 'seeker', 0);
  startRound(s);
  s.phase = 'search';
  s.time = s.phaseAt = s.searchAt = 130;
  s.committed = 9;
  Object.assign(s.actors[0], { station: 0, x, y, inside: null, dir: 0 });
  Object.assign(s.actors[1], { station: 9 });
  Object.assign(s.actors[2], { station: 2 });
  s.actors.forEach((a) => (a.nextThink = 1e9));
  s.evidence.push({
    time: 125,
    question: 'Same ring?',
    answer: 'Core ring confirmed.',
    category: 'Matching',
    origin: 0,
    previous: 0,
    excluded: [10, 11, 12],
    anchor: 'Station comparison',
  });
  s.candidates = s.candidates.filter((id) => ![10, 11, 12].includes(id));
  return s;
}

test('Academy rooms, rear-facing movement and field shortcuts use the playable deck', async ({ page }) => {
  test.setTimeout(120000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  for (const [name, x, y] of [
    ['workshop', 34.5, 25.5],
    ['operations', 36.5, 13.5],
    ['archive-garden', 16.5, 9.5],
  ] as const) {
    const s = deck(x, y);
    s.paused = true;
    await page
      .locator('#save-file')
      .setInputFiles({ name: 'deck.json', mimeType: 'application/json', buffer: Buffer.from(serialize(s)) });
    await expect(page.locator('body')).toHaveClass(/space-ready/, { timeout: 30000 });
    await expect(page.locator('#location')).toContainText(
      name === 'archive-garden' ? 'Archive garden' : name === 'operations' ? 'Operations' : 'Workshop',
    );
    await page.waitForTimeout(800);
    await expect(page.locator('#toast .toast')).toHaveCount(0, { timeout: 10000 });
    if (name === 'operations') {
      const prompt = await page.locator('#context-prompt').boundingBox();
      const world = await page.locator('#world canvas').boundingBox();
      expect(prompt!.y + prompt!.height).toBeLessThan(world!.y + world!.height / 2 - 70);
    }
    await page.screenshot({ path: `artifacts/orbital-upgrade/${name}.png` });
  }
  const s = deck();
  await page.locator('#save-file').setInputFiles({
    name: 'movement.json',
    mimeType: 'application/json',
    buffer: Buffer.from(serialize(s)),
  });
  await expect(page.locator('#location h1')).toHaveText('Concourse');
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(600);
  await page.keyboard.up('KeyW');
  await menuAction(page, 'save');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('last-stop-space-training-v1')!));
  expect(saved.actors[0].dir).toBe(0);
  expect(saved.actors[0].y).toBeLessThan(24.5);
  await page.keyboard.press('Digit2');
  await expect(page.getByRole('button', { name: 'Check the concourse', exact: true })).toBeVisible();
  await page.keyboard.press('Escape');
  await page.keyboard.press('Digit3');
  await expect(page.locator('.field-body')).toBeVisible();
  await page.keyboard.press('Escape');
  await menuAction(page, 'deck-zoom');
  await expect(page.getByRole('button', { name: 'Deck view · Close', exact: true })).toBeVisible();
  expect(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem('last-stop-space-training-v1')!).settings.stationZoom,
    ),
  ).toBe(6);
  await page.keyboard.press('Escape');
  await page.locator('[aria-label="Open clue history"]').click();
  await expect(page.locator('.notebook-reader')).toContainText('Core ring confirmed');
  expect(errors).toEqual([]);
});

test('deck HUD fits at enlarged text and preserves static reduced-motion scenes', async ({ page }) => {
  test.setTimeout(90000);
  await page.setViewportSize({ width: 880, height: 700 });
  const s = deck();
  s.paused = true;
  s.settings.reducedMotion = true;
  s.settings.textScale = 1.4;
  await page.goto('/');
  await page
    .locator('#save-file')
    .setInputFiles({ name: 'compact.json', mimeType: 'application/json', buffer: Buffer.from(serialize(s)) });
  await expect(page.locator('body')).toHaveClass(/space-ready/, { timeout: 30000 });
  await page.keyboard.press('Space');
  await expect(page.locator('.pocket-phase')).toContainText('Paused');
  const bounds = await page
    .locator(
      '.party-plaque,.journey-clock,.header-tools,.deck-map,.deck-tools,.deck-clue,#objective,.rail-nav',
    )
    .evaluateAll((nodes) =>
      nodes.map((el) => {
        const b = el.getBoundingClientRect();
        return {
          name: el.className,
          left: b.left,
          right: b.right,
          top: b.top,
          bottom: b.bottom,
          clipped: el.scrollWidth > el.clientWidth + 2 || el.scrollHeight > el.clientHeight + 2,
        };
      }),
    );
  for (const b of bounds) {
    expect(b, b.name).toMatchObject({ clipped: false });
    expect(b.left, b.name).toBeGreaterThanOrEqual(0);
    expect(b.right, b.name).toBeLessThanOrEqual(881);
    expect(b.bottom, b.name).toBeLessThanOrEqual(701);
  }
  const clock = bounds.find((b) => b.name.includes('journey-clock'))!;
  const objective = await page.locator('#objective').boundingBox();
  expect(objective!.y).toBeGreaterThan(clock.top);
  expect(objective!.y + objective!.height).toBeLessThanOrEqual(clock.bottom);
  await expect(page.locator('#toast .toast')).toHaveCount(0, { timeout: 10000 });
  await page.waitForTimeout(800);
  const before = await page.locator('#world canvas').screenshot();
  await page.waitForTimeout(400);
  expect(await page.locator('#world canvas').screenshot()).toEqual(before);
  await page.screenshot({ path: 'artifacts/orbital-upgrade/compact.png' });
});

test('creatures have consistent tapered shells and alternating feet in every direction', async ({ page }) => {
  test.setTimeout(90000);
  await page.goto('/');
  const stats = await page.evaluate(async () => {
    const path = '/src/orrbi.ts';
    const { orrbiCrewCanvas, ORRBI_SOURCE } = await import(path);
    const image = new Image();
    image.src = ORRBI_SOURCE;
    await image.decode();
    const sheet = orrbiCrewCanvas(image) as HTMLCanvasElement;
    const c = sheet.getContext('2d')!;
    const pixels = (dir: number, frame: number) =>
      Array.from(c.getImageData((dir * 3 + frame) * 32, 36, 32, 36).data);
    const facePixels = (dir: number) => {
      const data = pixels(dir, 0);
      let count = 0;
      for (let i = 0; i < data.length; i += 4)
        if (data[i] > 180 && data[i + 1] > 190 && data[i + 2] > 190 && data[i + 3] > 200) count++;
      return count;
    };
    const gallery = document.createElement('canvas');
    gallery.width = 768;
    gallery.height = 180;
    gallery.id = 'direction-gallery';
    gallery.style.cssText = 'position:fixed;inset:0;z-index:999999;background:#354350';
    const g = gallery.getContext('2d')!;
    g.imageSmoothingEnabled = false;
    g.fillStyle = '#e4e9df';
    g.font = '14px sans-serif';
    ['Back', 'Right profile', 'Front', 'Left profile'].forEach((name, dir) =>
      g.fillText(name, dir * 192 + 12, 22),
    );
    for (let dir = 0; dir < 4; dir++)
      for (let frame = 0; frame < 3; frame++)
        g.drawImage(sheet, (dir * 3 + frame) * 32, 36, 32, 36, dir * 192 + frame * 64, 30, 64, 72);
    document.body.append(gallery);
    const colors = { white: 0, blue: 0, yellow: 0, pink: 0 };
    const front = pixels(2, 0);
    for (let i = 0; i < front.length; i += 4) {
      const [r, g, b, a] = front.slice(i, i + 4);
      if (a < 180) continue;
      if (r > 215 && g > 215 && b > 215) colors.white++;
      if (b > 150 && b > r * 1.4 && b > g * 1.1) colors.blue++;
      if (r > 220 && g > 170 && b < 80) colors.yellow++;
      if (r > 170 && r > g * 1.15 && b > g * 1.03 && r > b * 1.05) colors.pink++;
    }
    let yellowAtFeet = 0;
    for (let dir = 0; dir < 4; dir++)
      for (let frame = 0; frame < 3; frame++) {
        const data = pixels(dir, frame);
        for (let i = 29 * 32 * 4; i < data.length; i += 4)
          if (data[i] > 150 && data[i + 1] > 100 && data[i + 2] < 100 && data[i + 3] > 20) yellowAtFeet++;
      }
    return {
      yellowAtFeet,
      colors,
      north: facePixels(0),
      front: facePixels(2),
      distinct: [0, 1, 2, 3].map((dir) => new Set([0, 1, 2].map((f) => pixels(dir, f).join(','))).size),
    };
  });
  expect(stats.north).toBeLessThan(stats.front / 2);
  expect(stats.distinct).toEqual([3, 3, 3, 3]);
  expect(stats.colors.white).toBeGreaterThan(20);
  expect(stats.colors.blue).toBeGreaterThan(80);
  expect(stats.colors.yellow).toBeGreaterThan(4);
  expect(stats.colors.pink).toBeGreaterThan(1);
  expect(stats.yellowAtFeet).toBe(0);
  await page.locator('#direction-gallery').screenshot({ path: 'artifacts/orbital-upgrade/directions.png' });
});
