import { test, expect } from './fixtures';

test('ORRBI cast has visible poses, distinct shells and matching portraits', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.routeWebSocket(/.*/, () => {});
  await page.goto('/');
  const stats = await page.evaluate(async () => {
    const modulePath = '/src/orrbi.ts';
    const { ORRBI_SOURCE, orrbiCrewCanvas, orrbiPortrait } = await import(modulePath);
    const source = new Image();
    source.src = ORRBI_SOURCE;
    await source.decode();
    const sheet = orrbiCrewCanvas(source) as HTMLCanvasElement;
    const context = sheet.getContext('2d')!;
    const silhouettes: number[] = [];
    const shells: string[] = [];
    for (let member = 0; member < 6; member++) {
      for (let pose = 0; pose < 12; pose++)
        for (let direction = 0; direction < 4; direction++)
          for (let frame = 0; frame < 3; frame++) {
            const { data } = context.getImageData(
              (direction * 3 + frame) * 32,
              (member * 12 + pose) * 36,
              32,
              36,
            );
            silhouettes.push(data.filter((alpha, i) => i % 4 === 3 && alpha > 200).length);
            if (pose === 0 && direction === 2 && frame === 0) shells.push(Array.from(data).join(','));
          }
    }
    const gallery = document.createElement('canvas');
    gallery.width = 960;
    gallery.height = 680;
    const c = gallery.getContext('2d')!;
    c.fillStyle = '#111f2d';
    c.fillRect(0, 0, 960, 680);
    c.imageSmoothingEnabled = false;
    c.fillStyle = '#e2ebf1';
    c.font = '20px sans-serif';
    c.fillText('ORRBI crew · tapered shells, clear faces and planted steps', 24, 34);
    const poses = [0, 1, 4, 5, 6, 9];
    ['Blue', 'Teal', 'Coral', 'Gold', 'Violet', 'Cyan'].forEach((name, member) => {
      c.fillText(name, member * 160 + 45, 70);
      poses.forEach((pose, row) =>
        c.drawImage(
          sheet,
          7 * 32,
          (member * 12 + pose) * 36,
          32,
          36,
          member * 160 + 32,
          row * 96 + 82,
          80,
          90,
        ),
      );
    });
    gallery.id = 'orrbi-cast';
    gallery.style.cssText = 'position:fixed;inset:0;z-index:999999';
    document.body.append(gallery);
    return {
      frames: silhouettes.length,
      smallest: Math.min(...silhouettes),
      distinct: new Set(shells).size,
      portraits: Array.from({ length: 6 }, (_, id) => orrbiPortrait(id).startsWith('data:image/png')),
    };
  });
  expect(stats.frames).toBe(864);
  expect(stats.smallest).toBeGreaterThan(100);
  expect(stats.distinct).toBe(6);
  expect(stats.portraits).toEqual([true, true, true, true, true, true]);
  await page.locator('#orrbi-cast').screenshot({ path: 'artifacts/orrbi-cast.png' });
  expect(errors).toEqual([]);
});
