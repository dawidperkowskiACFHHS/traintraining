import { test, expect } from './fixtures';
import { writeFile } from 'node:fs/promises';
import { decide, freshAdventure } from '../../src/academy-adventure-state';

for (const [width, height, reducedMotion] of [
  [1440, 1000, false],
  [480, 800, true],
] as const) {
  test(`keeps one personnel ferry through every journey phase at ${width}px with reduced motion ${reducedMotion}`, async ({
    page,
  }, info) => {
    // Inspect the served scene in the test, keeping renderer diagnostics out of the game.
    await page.route('**/src/academy-adventure-scene.ts*', async (route) => {
      const response = await route.fetch();
      await route.fulfill({
        response,
        body:
          (await response.text()) +
          `
        const inspectJourney = AdventureScene.prototype.update;
        AdventureScene.prototype.update = function () {
          inspectJourney.call(this);
          window.testShuttleScene = this;
          const travel = this.state().travel;
          const phase = travel ? journeyFrame(travel).phase : 'docked';
          (window.testShuttlePhases ??= {})[phase] = this.children.list
            .filter(n => n.visible && ['adventure-shuttle', 'adventure-cabin'].includes(n.texture?.key))
            .map(n => ({ texture:n.texture.key, width:n.width, height:n.height,
              scaleX:n.scaleX, scaleY:n.scaleY, rotation:n.rotation }));
        };
      `,
      });
    });
    const s = freshAdventure({ sound: false, reducedMotion });
    decide(s, 'H01', 'choice', 'iccm');
    await page.addInitScript(
      (raw) => localStorage.setItem('orrbit-academy-adventure-v1', raw),
      JSON.stringify(s),
    );
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await page.locator('[data-academy=select-academy]').click();
    await page.locator('[data-academy=menu-continue]').click();
    await expect.poll(() => page.evaluate(() => !!(window as any).testShuttleScene)).toBe(true);
    const art = await page.evaluate(() => {
      const scene = (window as any).testShuttleScene;
      const closed = scene.textures.get('adventure-shuttle').getSourceImage() as HTMLCanvasElement;
      const cabin = scene.textures.get('adventure-cabin').getSourceImage() as HTMLCanvasElement;
      const a = closed.getContext('2d')!.getImageData(0, 0, closed.width, closed.height).data;
      const b = cabin.getContext('2d')!.getImageData(0, 0, cabin.width, cabin.height).data;
      let silhouetteDifferences = 0,
        exteriorDifferences = 0,
        interiorDifferences = 0;
      for (let i = 0; i < Math.max(a.length, b.length); i += 4) {
        const x = (i / 4) % closed.width,
          y = Math.floor(i / 4 / closed.width);
        if (a[i + 3] !== b[i + 3]) silhouetteDifferences++;
        if ([0, 1, 2, 3].some((channel) => a[i + channel] !== b[i + channel])) {
          if (x >= 35 && x < 222 && y >= 44 && y < 90) interiorDifferences++;
          else exteriorDifferences++;
        }
      }
      const sheet = document.createElement('canvas');
      sheet.width = 560;
      sheet.height = 560;
      const c = sheet.getContext('2d')!;
      c.imageSmoothingEnabled = false;
      c.fillStyle = '#111f35';
      c.fillRect(0, 0, 560, 560);
      c.drawImage(closed, 24, 10, closed.width * 2, closed.height * 2);
      c.drawImage(cabin, 24, 286, cabin.width * 2, cabin.height * 2);
      return {
        sizes: [closed.width, closed.height, cabin.width, cabin.height],
        silhouetteDifferences,
        exteriorDifferences,
        interiorDifferences,
        png: sheet.toDataURL().split(',')[1],
      };
    });
    expect(art.sizes).toEqual([256, 128, 256, 128]);
    expect(art.silhouetteDifferences).toBe(0);
    expect(art.exteriorDifferences).toBe(0);
    expect(art.interiorDifferences).toBeGreaterThan(1000);
    await writeFile(info.outputPath('same-hull.png'), Buffer.from(art.png, 'base64'));
    await page.screenshot({ path: info.outputPath('docked.png') });
    await page.keyboard.press('KeyE');
    await expect(page.locator('[data-journey-phase]')).toHaveText('Shuttle in flight', { timeout: 7000 });
    await page.screenshot({ path: info.outputPath('flight.png') });
    const hud = await page.locator('.av-top').boundingBox();
    expect(hud!.y).toBeGreaterThanOrEqual(10);
    expect(hud!.y + hud!.height).toBeLessThan(height);
    await expect(page.locator('.av-travel')).toBeHidden({ timeout: 10000 });
    await page.screenshot({ path: info.outputPath('arrived.png') });
    const phases = await page.evaluate(() => (window as any).testShuttlePhases);
    for (const phase of ['docked', 'boarding', 'departing', 'flight', 'arriving', 'disembarking']) {
      expect(phases[phase], phase).toEqual([
        {
          texture: phase === 'flight' ? 'adventure-cabin' : 'adventure-shuttle',
          width: 256,
          height: 128,
          scaleX: 0.5,
          scaleY: 0.5,
          rotation: 0,
        },
      ]);
    }
    const { png, ...comparison } = art;
    await writeFile(
      info.outputPath('hull-comparison.json'),
      JSON.stringify({ ...comparison, phases }, null, 2),
    );
  });
}
