import { test, expect } from './fixtures';
import { newGame, serialize, startRound } from '../../src/simulation';
import type { TownScene } from '../../src/scene';
import { mkdirSync } from 'node:fs';

for (const reducedMotion of [false, true])
  test(`town crowds keep their artwork through every routine phase (reduced motion: ${reducedMotion})`, async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    const state = newGame('platform-artwork', 20, 'hider');
    startRound(state);
    state.paused = true;
    state.settings.reducedMotion = reducedMotion;
    await page.goto('/');
    await page.locator('#save-file').setInputFiles({
      name: 'platform-artwork.json',
      mimeType: 'application/json',
      buffer: Buffer.from(serialize(state)),
    });
    await expect(page.locator('#location h1')).toHaveText(state.world.stations[0].name);
    await expect(page.locator('.toast')).toHaveCount(0, { timeout: 6000 });

    const rendered = await page.evaluate(async () => {
      // Observe the running scene without adding a game debug API.
      const enginePath = performance
        .getEntriesByType('resource')
        .find((entry) => new URL(entry.name).pathname.endsWith('/phaser.js'))!.name;
      const engine: typeof Phaser = (await import(enginePath)).default;
      const scene = await new Promise<TownScene>((resolve) => {
        const systems = engine.Scenes.Systems.prototype;
        const step = systems.step;
        systems.step = function (time, delta) {
          step.call(this, time, delta);
          if (this.settings.key === 'town') {
            systems.step = step;
            resolve(this.scene as TownScene);
          }
        };
      });
      const s = scene.getState();
      s.paused = true;
      const missing = new Set<string>();
      const requested = new Set<string>();
      const get = scene.textures.get;
      scene.textures.get = function (key) {
        if (typeof key === 'string') {
          requested.add(key);
          if (!this.exists(key)) missing.add(key);
        }
        return get.call(this, key);
      };
      const frames: { time: number; crowds: number; placeholders: number }[] = [];
      try {
        for (const time of [0, 1, 3, 9, 16, 18, 24, 31, 34]) {
          s.time = time;
          scene.update();
          const images = scene.children.list.filter(
            (child): child is Phaser.GameObjects.Image =>
              child.type === 'Image' && (child as Phaser.GameObjects.Image).visible,
          );
          frames.push({
            time,
            crowds: images.filter((image) => image.texture.key.startsWith('resident-') && image.scaleX < 1)
              .length,
            placeholders: images.filter((image) => image.texture.key === '__MISSING').length,
          });
        }
      } finally {
        scene.textures.get = get;
      }
      return { missing: [...missing], requested: [...requested], frames };
    });

    mkdirSync('artifacts/town-assets', { recursive: true });
    await page.locator('#world').screenshot({
      path: `artifacts/town-assets/platform-${reducedMotion ? 'still' : 'animated'}.png`,
    });
    expect(rendered.requested.some((key) => /resident-\d-wait-/.test(key))).toBe(true);
    expect(rendered.missing).toEqual([]);
    for (const frame of rendered.frames) {
      expect(frame.crowds, `crowd at ${frame.time}s`).toBeGreaterThan(0);
      expect(frame.placeholders, `placeholders at ${frame.time}s`).toBe(0);
    }
    expect(errors).toEqual([]);
  });
