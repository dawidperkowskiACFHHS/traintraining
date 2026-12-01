import { test, expect } from './fixtures';

test('Academy is the single entry and a new learner completes the in-world ICCM orientation', async ({
  page,
}) => {
  test.setTimeout(150000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await expect(page).toHaveTitle('Horizon Discovery');
  await expect(page.locator('.ac-game-title')).toBeVisible();
  await expect(page.locator('.title-screen')).not.toBeVisible();
  await expect(page.getByRole('button', { name: /START TRAINING/ })).toBeVisible();
  await page.screenshot({ path: 'artifacts/academy-learning/main-menu.png' });
  await page.locator('[data-academy=story]').click();
  await expect(page.locator('body')).toHaveClass(/space-ready/);
  await expect(page.locator('#objective')).toContainText('Meet your ORRBI instructor');
  await page.locator('#objective [data-action=station-task]').click();
  await expect(page.locator('#objective [data-action=station-task]')).toHaveText('Meet your guide', {
    timeout: 20000,
  });
  await page.locator('#objective [data-action=station-task]').click();
  await expect(page.locator('.ac-console')).toContainText('suite of connected applications');
  await page.locator('[data-academy=learn-introduce]').click();
  for (let i = 0; i < 3; i++) await page.locator('[data-academy=learn-demo-next]').click();
  await expect(page.locator('.ac-record-status')).toHaveText('Pending · recipients checked');
  await page.screenshot({ path: 'artifacts/academy-learning/instructor-demo.png' });
  await page.locator('[data-academy=field-practice]').click();
  await page.locator('#objective [data-action=station-task]').click();
  await expect(page.locator('.station-use')).toHaveAccessibleName(/Read practice brief/, { timeout: 40000 });
  await page.locator('.station-use').click();
  await expect(page.locator('.ac-console')).toContainText('A-104');
  await page.locator('[data-academy=learn-read-brief]').click();
  await page.locator('[data-academy=back]').click();
  await page.locator('#objective [data-action=station-task]').click();
  await expect(page.locator('.station-use')).toHaveAccessibleName(/Practice ICCM/, { timeout: 45000 });
  await page.locator('.station-use').click();
  await page.locator('[data-academy=learn-save]').click();
  await expect(page.locator('.ac-notice')).toContainText('has not sent');
  await page.locator('[data-academy=learn-check]').click();
  await expect(page.locator('.ac-record-status')).toHaveText('Not sent');
  await expect(page.locator('.ac-notice')).toContainText('Which action sends');
  await page.locator('[data-academy=learn-send]').click();
  await expect(page.locator('.ac-record-status')).toHaveText('Pending');
  await page.locator('[data-academy=learn-check]').click();
  await expect(page.locator('.ac-console')).toContainText('Status and recipients checked');
  await page.screenshot({ path: 'artifacts/academy-learning/independent-practice.png' });
  await page.locator('[data-academy=back]').click();
  await page.locator('#objective [data-action=station-task]').click();
  await expect(page.locator('[data-action=verify-station-assignment]')).toBeVisible({ timeout: 40000 });
  await page.locator('[data-action=verify-station-assignment]').click();
  await expect(page.locator('#objective')).not.toContainText('ORRbit orientation');
  await page.reload();
  await expect(page.locator('[data-academy=resume]')).toBeVisible();
  await page.locator('[data-academy=resume]').click();
  await expect(page.locator('body')).toHaveClass(/space-ready/);
  await expect(page.locator('#objective')).not.toContainText('ORRbit orientation');
  expect(errors).toEqual([]);
});

for (const viewport of [
  { width: 1440, height: 900 },
  { width: 960, height: 600 },
  { width: 375, height: 812 },
]) {
  test(`Academy menu and classic entry remain usable at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/');
    const menu = page.locator('.ac-game-menu');
    await expect(menu).toBeVisible();
    const box = (await menu.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(viewport.width + 1);
    expect(box.y + box.height).toBeLessThanOrEqual(viewport.height + 1);
    await page.screenshot({ path: `artifacts/academy-learning/menu-${viewport.width}.png` });
    await page.locator('[data-academy=classic-new]').click();
    await expect(page.getByRole('dialog', { name: 'New journey', exact: true })).toBeVisible();
    await expect(page.locator('.title-screen')).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(page.locator('.ac-game-title')).toBeVisible();
  });
}

test('seeded station hulls render as visibly different furnished decks', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(async () => {
    const deckPath = '/src/orbital-deck.ts',
      artPath = '/src/station-kit.ts';
    const { orbitalDeck } = await import(deckPath),
      { stationDeckCanvas, STATION_ART } = await import(artPath);
    const load = async (src: string) => {
      const image = new Image();
      image.src = src;
      await image.decode();
      return image;
    };
    const atlas = await load('/art/space/tiles.png');
    const art = Object.fromEntries(
      await Promise.all(
        Object.entries(STATION_ART).map(async ([key, file]) => [
          key,
          await load('/art/space/station-kit/' + file),
        ]),
      ),
    );
    const canvas = document.createElement('canvas');
    canvas.id = 'station-review';
    canvas.width = 1440;
    canvas.height = 1000;
    canvas.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;z-index:4000;background:#060d17';
    const c = canvas.getContext('2d')!;
    c.imageSmoothingEnabled = false;
    c.fillStyle = '#060d17';
    c.fillRect(0, 0, 1440, 1000);
    for (let i = 0; i < 6; i++) {
      const town = orbitalDeck(i, 'visible-deck-review'),
        image = stationDeckCanvas(town, art, atlas, i);
      const scale = Math.min(450 / image.width, 450 / image.height);
      const x = (i % 3) * 480,
        y = Math.floor(i / 3) * 500;
      c.drawImage(
        image,
        x + (480 - image.width * scale) / 2,
        y + 30,
        image.width * scale,
        image.height * scale,
      );
      c.font = '16px sans-serif';
      c.fillStyle = '#efdfb7';
      c.fillText(`Deck ${i + 1} · ${town.width} × ${town.height}`, x + 25, y + 26);
    }
    document.body.append(canvas);
  });
  await page
    .locator('#station-review')
    .screenshot({ path: 'artifacts/academy-learning/station-variety.png' });
  await page.locator('#station-review').evaluate((el) => {
    el.style.filter = 'grayscale(1)';
  });
  await page.locator('#station-review').screenshot({ path: 'artifacts/academy-learning/station-values.png' });
});
