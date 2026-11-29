import { test, expect } from './fixtures';

test('reviews furnishings beside the same crew scale and photographs live doors', async ({ page }) => {
  await page.goto('/');
  const result = await page.evaluate(async () => {
    const kitPath = '/src/station-kit.ts',
      crewPath = '/src/orrbi.ts',
      deckPath = '/src/orbital-deck.ts';
    const { STATION_ART, stationFixtureCanvas, stationDeckCanvas } = await import(kitPath);
    const { ORRBI_SOURCE, orrbiCrewCanvas, orrbiStill } = await import(crewPath);
    const { orbitalDeck } = await import(deckPath);
    const load = async (src: string) => {
      const image = new Image();
      image.src = src;
      await image.decode();
      return image;
    };
    const entries = await Promise.all(
      Object.entries(STATION_ART).map(async ([key, file]) => [
        key,
        await load('/art/space/station-kit/' + file),
      ]),
    );
    const art = Object.fromEntries(entries);
    const atlas = await load('/art/space/tiles.png');
    orrbiCrewCanvas(await load(ORRBI_SOURCE));
    const sheet = document.createElement('canvas');
    sheet.width = 1152;
    sheet.height = 1360;
    const c = sheet.getContext('2d')!;
    c.imageSmoothingEnabled = false;
    c.fillStyle = '#354350';
    c.fillRect(0, 0, sheet.width, sheet.height);
    c.font = 'bold 22px Atkinson,sans-serif';
    c.fillStyle = '#eef2ed';
    c.fillText('Academy asset standard · one source grid, one crew scale', 24, 36);
    const fixtures = [
      { kind: 'station-bed', w: 2, h: 1 },
      { kind: 'station-chair', w: 1, h: 1 },
      { kind: 'station-locker', w: 1, h: 1 },
      { kind: 'station-computer', w: 1, h: 1 },
      { kind: 'station-shelf', w: 1, h: 1 },
      { kind: 'station-workbench', w: 4, h: 2 },
      { kind: 'station-container', w: 2, h: 2 },
      { kind: 'station-rack', w: 2, h: 1 },
      { kind: 'station-generator', w: 2, h: 2 },
      { kind: 'station-plant', w: 1, h: 1 },
      { kind: 'station-dolly', w: 2, h: 1 },
      { kind: 'station-chart', w: 4, h: 2 },
      { kind: 'station-repair', w: 2, h: 2 },
      { kind: 'station-wire-spool', w: 1, h: 1 },
    ];
    fixtures.forEach((p, i) => {
      const x = 24 + (i % 3) * 376,
        y = 78 + Math.floor(i / 3) * 244;
      c.fillStyle = '#253544';
      c.fillRect(x, y, 352, 216);
      const furnishing = stationFixtureCanvas({ ...p, x: 0, y: 0 }, art);
      c.drawImage(furnishing, x + 16, y + 160 - p.h * 64, p.w * 64, p.h * 64);
      c.drawImage(orrbiStill(0), x + 288, y + 88, 64, 72);
      c.fillStyle = '#eef2ed';
      c.font = '18px Atkinson,sans-serif';
      c.fillText(p.kind.slice(8) + ' · ' + p.w + '×' + p.h + ' cells', x + 16, y + 192);
    });
    sheet.id = 'academy-asset-sheet';
    sheet.style.cssText = 'position:fixed;inset:0;z-index:999999';
    document.body.append(sheet);
    const town = orbitalDeck();
    const doorPixels = () =>
      Array.from(
        stationDeckCanvas(town, art, atlas)
          .getContext('2d')!
          .getImageData(24 * 32, 9 * 32, 32, 64).data,
      ).join(',');
    const closed = doorPixels();
    town.doors[0].openness = 1;
    return { photosDiffer: closed !== doorPixels(), fixtures: fixtures.length };
  });
  expect(result.photosDiffer).toBe(true);
  expect(result.fixtures).toBe(14);
  await page
    .locator('#academy-asset-sheet')
    .screenshot({ path: 'artifacts/academy-quality/asset-sheet.png' });
});
