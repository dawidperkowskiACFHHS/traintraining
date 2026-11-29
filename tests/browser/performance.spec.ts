import { test, expect } from './fixtures';
import { newGame, serialize } from '../../src/simulation';
import { prepareSpaceTraining } from '../../src/space-training';
import { mkdirSync } from 'node:fs';

test('travel keeps buffers stable and preserves pixels across a fresh canvas', async ({ page }) => {
  test.setTimeout(90000);
  mkdirSync('artifacts/performance', { recursive: true });
  for (const kind of ['local', 'express', 'bus', 'ferry', 'walk', 'orbital'] as const) {
    const s = newGame('buffer-' + kind, 20, 'seeker');
    if (kind === 'orbital') prepareSpaceTraining(s, 'free', 'seeker', 0);
    s.phase = 'search';
    s.time = s.searchAt = 130;
    s.paused = true;
    s.settings.reducedMotion = true;
    s.actors[0].journey = [
      { from: 0, to: 1, depart: 100, arrive: 160, kind: kind === 'orbital' ? 'local' : kind, line: 0 },
    ];
    await page.goto('/');
    await page.getByRole('button', { name: 'Close panel' }).first().click();
    await page.locator('#save-file').setInputFiles({
      name: 'travel.json',
      mimeType: 'application/json',
      buffer: Buffer.from(serialize(s)),
    });
    await expect(page.locator('#journey-view')).toBeVisible();
    if (kind === 'orbital') {
      await expect(page.locator('body')).toHaveClass(/space-ready/, { timeout: 30000 });
      if (!(await page.locator('.clock-label').innerText()).includes('PAUSED'))
        await page.keyboard.press('Space');
      await expect(page.locator('.clock-label')).toContainText('PAUSED');
    } else {
      const pause = page.getByRole('button', { name: 'Pause', exact: true });
      if (await pause.isVisible()) await pause.click();
    }
    await page.waitForTimeout(200);
    const result = await page.evaluate(async () => {
      const canvas = document.getElementById('journey-canvas') as HTMLCanvasElement;
      const context = canvas.getContext('2d')!;
      const before = context.getImageData(0, 0, 640, 360).data;
      const caption = document.querySelector('#journey-caption h2');
      let writes = 0;
      const width = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, 'width')!;
      Object.defineProperty(canvas, 'width', {
        configurable: true,
        get: () => width.get!.call(canvas),
        set: (v) => {
          writes++;
          width.set!.call(canvas, v);
        },
      });
      await new Promise((resolve) => setTimeout(resolve, 250));
      const stableWrites = writes;
      canvas.width = 640;
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const after = context.getImageData(0, 0, 640, 360).data;
      return {
        stableWrites,
        stableCaption: caption === document.querySelector('#journey-caption h2'),
        identical: before.every((v, i) => v === after[i]),
      };
    });
    expect(result, kind).toEqual({ stableWrites: 0, stableCaption: true, identical: true });
    await page.screenshot({ path: `artifacts/performance/travel-${kind}.png` });
  }
});
