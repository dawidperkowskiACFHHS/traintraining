import { test, expect, type Page } from './fixtures';
import {
  freshAdventure,
  decide,
  openRecord,
  observe,
  beginTravel,
  type AdventureState,
} from '../../src/academy-adventure-state';
import { scenario } from '../../src/academy-adventure-content';
import { writeFile } from 'node:fs/promises';

test('reviews six material families beside ORRBI and two preserved seeded exploration decks', async ({
  page,
}, info) => {
  await page.goto('/');
  const pictures = await page.evaluate(async () => {
    const kitPath = '/src/academy-station-kit.ts',
      artPath = '/src/academy-adventure-art.ts',
      crewPath = '/src/orrbi.ts';
    const { ACADEMY_STATION_ART, academyMaterial } = await import(kitPath);
    const { academyFixtureCanvas } = await import(artPath);
    const { ORRBI_SOURCE } = await import(crewPath);
    const load = async (url: string) => {
      const image = new Image();
      image.src = url;
      await image.decode();
      return image;
    };
    const art = Object.fromEntries(
      await Promise.all(
        Object.entries(ACADEMY_STATION_ART).map(async ([name, file]) => [
          name,
          academyMaterial(await load('/art/space/station-kit/' + file)),
        ]),
      ),
    );
    const crew = await load(ORRBI_SOURCE);
    const sheet = document.createElement('canvas');
    sheet.width = 960;
    sheet.height = 500;
    const c = sheet.getContext('2d')!;
    c.imageSmoothingEnabled = false;
    c.fillStyle = '#435c70';
    c.fillRect(0, 0, sheet.width, sheet.height);
    const fixtures = [
      ['shelf', 3],
      ['terminal', 3],
      ['verification', 3],
      ['seat', 1],
      ['cargo', 2],
      ['plant', 1],
    ] as const;
    fixtures.forEach(([kind, w], i) => {
      const x = (i % 3) * 320 + 18,
        y = Math.floor(i / 3) * 240 + 28;
      c.fillStyle = '#263e55';
      c.fillRect(x, y, 284, 208);
      const fixture = academyFixtureCanvas({ kind: 'station-' + kind, x: 0, y: 0, w, h: 1 }, art);
      c.drawImage(fixture, x + 12, y + 90, w * 64, 64);
      c.drawImage(crew, 192, 0, 32, 36, x + 204, y + 82, 64, 72);
      c.font = '18px Atkinson';
      c.fillStyle = '#f3f6e9';
      c.fillText(kind, x + 12, y + 185);
    });
    const oldKitPath = '/src/station-kit.ts',
      deckPath = '/src/orbital-deck.ts';
    const { STATION_ART, stationDeckCanvas } = await import(oldKitPath),
      { orbitalDeck } = await import(deckPath);
    const oldArt = Object.fromEntries(
      await Promise.all(
        Object.entries(STATION_ART).map(async ([name, file]) => [
          name,
          await load('/art/space/station-kit/' + file),
        ]),
      ),
    );
    const atlas = await load('/art/space/tiles.png');
    return [
      { name: 'materials-orrbi', png: sheet.toDataURL().split(',')[1] },
      ...['verdant-run', 'glacier-run'].map((seed) => ({
        name: 'exploration-' + seed,
        png: stationDeckCanvas(orbitalDeck(2, seed), oldArt, atlas).toDataURL().split(',')[1],
      })),
    ];
  });
  for (const picture of pictures)
    await writeFile(info.outputPath(picture.name + '.png'), Buffer.from(picture.png, 'base64'));
  expect(pictures).toHaveLength(3);
});

function cleared() {
  const s = freshAdventure();
  decide(s, 'H01', 'choice', 'iccm');
  decide(s, 'R01', 'choice', 'referral-guide');
  openRecord(s, 'R02', scenario('A-104').targetRecordId);
  observe(s, 'R02', ['subjectId', 'sponsorId', 'existingReferral']);
  decide(s, 'R02', 'confirm');
  s.guided.briefViewed = true;
  observe(s, 'R03', ['status']);
  decide(s, 'R03', 'evidence', ['not-sent', 'handoff-missing']);
  decide(s, 'P01', 'sequence', ['check-records', 'save', 'send', 'verify']);
  decide(s, 'P02', 'send');
  observe(s, 'P02', ['status', 'notifications']);
  decide(s, 'P02', 'verify');
  return s;
}
async function resume(page: Page, s: AdventureState) {
  await page.addInitScript((raw) => {
    if (!localStorage.getItem('orrbit-academy-adventure-v1'))
      localStorage.setItem('orrbit-academy-adventure-v1', raw);
  }, JSON.stringify(s));
  await page.goto('/');
  await page.locator('[data-academy=select-academy]').click();
  await page.locator('[data-academy=menu-continue]').click();
  await expect(page.locator('#adventure-world canvas')).toHaveAttribute('aria-label', /Walkable Academy/);
}
for (const [room, x, y] of [
  ['records', 10.5, 6.5],
  ['practice', 10.5, 16.5],
  ['dispatch', 26.5, 12.5],
] as const) {
  test(`shows ${room} furnishings and the true hull map`, async ({ page }, info) => {
    const s = cleared();
    s.location = 'iccm';
    s.settings.sound = false;
    s.player = { x, y, facing: 2 };
    s.pet = { x: x + 1, y, facing: 3 };
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await resume(page, s);
    await page.waitForTimeout(500);
    await page.screenshot({ path: info.outputPath(room + '.png') });
    if (room === 'records') {
      await page.keyboard.press('KeyM');
      await expect(page.locator('.av-orbit-route img')).toHaveCount(2);
      await expect(page.locator('.av-orbit-route')).toContainText('Glacier orbit');
      const exterior = await page
        .locator('.av-map')
        .evaluate((node) => [...(node as HTMLCanvasElement).getContext('2d')!.getImageData(2, 2, 1, 1).data]);
      expect(exterior).toEqual([16, 29, 50, 255]);
      await page.screenshot({ path: info.outputPath('station-map.png') });
    }
    expect(errors).toEqual([]);
  });
}
test('keeps the enlarged HUD, notices and handheld windows usable on a narrow display', async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 480, height: 800 });
  const s = freshAdventure({ textScale: 1.4, sound: false, reducedMotion: true });
  await resume(page, s);
  const goal = page.locator('.av-goal strong');
  expect(parseFloat(await goal.evaluate((el) => getComputedStyle(el).fontSize))).toBeGreaterThan(25);
  const a = (await page.locator('.av-bottom').boundingBox())!,
    n = (await page.locator('.av-notices').boundingBox())!;
  expect(n.y + n.height).toBeLessThan(a.y);
  await page.screenshot({ path: info.outputPath('narrow-hud-140.png') });
  await page.keyboard.press('Escape');
  await page.locator('[data-av=export]').focus();
  const button = (await page.locator('[data-av=export]').boundingBox())!;
  expect(button.y + button.height).toBeLessThan(800);
  expect(await page.locator('.av-dialog').evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  await page.screenshot({ path: info.outputPath('narrow-settings-140.png') });
});
test('bundles planetary landmarks and resumes a seated flight with the production network offline', async ({
  page,
  context,
}, info) => {
  test.skip(!process.env.PILOT_PRODUCTION_URL, 'Requires the production offline cache.');
  const s = freshAdventure({ sound: false, reducedMotion: true });
  decide(s, 'H01', 'choice', 'iccm');
  beginTravel(s);
  s.travel!.elapsed = 3.2;
  await page.goto(process.env.PILOT_PRODUCTION_URL!);
  await page.evaluate(async (raw) => {
    localStorage.setItem('orrbit-academy-adventure-v1', raw);
    await navigator.serviceWorker.ready;
  }, JSON.stringify(s));
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  expect(await page.evaluate(async () => !!(await caches.match('/art/space/planets/glacier.png')))).toBe(
    true,
  );
  await context.setOffline(true);
  await page.reload();
  await page.locator('[data-academy=select-academy]').click();
  await page.locator('[data-academy=menu-continue]').click();
  await expect(page.locator('[data-journey-phase]')).toHaveText('Shuttle in flight');
  await page.screenshot({ path: info.outputPath('offline-seated-flight.png') });
  await page.keyboard.press('KeyJ');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('orrbit-academy-adventure-v1')!));
  await page.reload();
  await page.locator('[data-academy=select-academy]').click();
  await page.locator('[data-academy=menu-continue]').click();
  await expect(page.locator('.av-screen-journal')).toBeVisible();
  const resumed = await page.evaluate(() => JSON.parse(localStorage.getItem('orrbit-academy-adventure-v1')!));
  expect(resumed.travel.elapsed).toBeCloseTo(saved.travel.elapsed, 1);
  await page.locator('.av-window-close').click();
  await page.locator('[data-av=skip-travel]').click();
  await expect(page.locator('.av-location')).toContainText('Concourse');
  await page.keyboard.press('KeyM');
  await expect(page.locator('.av-orbit-route img').first()).toHaveJSProperty('complete', true);
  await page.screenshot({ path: info.outputPath('offline-arrival-map.png') });
});
