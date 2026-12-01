import { test, expect } from './fixtures';
import { newGame, startRound, serialize } from '../../src/simulation';
import { prepareSpaceTraining } from '../../src/space-training';

test('training options preserve the new role, track and keyboard position', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.ac-game-title')).toBeVisible();
  await expect(page.locator('.shared-game-menu select, .shared-game-menu details')).toHaveCount(0);
  await expect(page.locator('.shared-game-menu [name=academy-role]')).toHaveCount(0);
  await page.locator('[data-academy=title-options]').click();
  await expect(page.getByRole('heading', { name: 'Training options' })).toBeFocused();
  const hider = page.getByRole('radio', { name: 'Hider', exact: false });
  await hider.check();
  await expect(hider).toBeFocused();
  await expect(hider).toBeChecked();
  const track = page.getByRole('radio', { name: 'Home Study & PRS', exact: true });
  await track.check();
  await expect(track).toBeFocused();
  await expect(track).toBeChecked();
  await page.keyboard.press('ArrowLeft');
  await expect(page.getByRole('radio', { name: 'Sponsorship & Vetting', exact: true })).toBeChecked();
  await expect(page.getByRole('radio', { name: 'Sponsorship & Vetting', exact: true })).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(track).toBeChecked();
  await expect(track).toBeFocused();
  await expect(page.locator('.shared-game-menu select, .shared-game-menu details')).toHaveCount(0);
  await expect(page.locator('[data-academy=challenges]')).toBeVisible();
  await expect(page.locator('.ac-training-note')).toContainText('Policy-owner review pending');
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-academy=title-options]')).toBeFocused();
  await page.locator('[data-academy=title-options]').click();
  await expect(hider).toBeChecked();
  await expect(track).toBeChecked();
  await page.keyboard.press('Escape');
  await page.locator('[data-academy=story]').click();
  await expect(page.locator('body')).toHaveClass(/space-ready/, { timeout: 15000 });
  await expect(page.locator('body')).toHaveAttribute('data-role', 'hider');
  await expect
    .poll(() =>
      page.evaluate(() => {
        const progress = JSON.parse(localStorage.getItem('last-stop-academy-v1')!);
        const assignment = JSON.parse(localStorage.getItem('last-stop-space-training-v1')!);
        return { track: progress.track, mode: assignment.training.mode };
      }),
    )
    .toEqual({ track: 'hsprs', mode: 'story' });
});

for (const viewport of [
  { width: 1440, height: 1000, scale: 1 },
  { width: 880, height: 700, scale: 1.4 },
  { width: 960, height: 600, scale: 1 },
  { width: 375, height: 812, scale: 1 },
]) {
  test(`saved and fresh title choices fit at ${viewport.width}px and ${viewport.scale * 100}% text`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    const s = newGame('academy-title-fit', 20, 'seeker');
    prepareSpaceTraining(s, 'free', 'seeker', 0);
    startRound(s);
    s.settings.textScale = viewport.scale;
    s.settings.reducedMotion = true;
    await page.addInitScript(
      ({ raw, settings }) => {
        localStorage.setItem('last-stop-space-training-v1', raw);
        localStorage.setItem('last-stop-preferences-v1', JSON.stringify(settings));
      },
      { raw: serialize(s), settings: s.settings },
    );
    await page.goto('/');
    await expect(page.locator('.ac-game-title')).toBeVisible();
    for (const view of ['saved', 'options', 'fresh']) {
      if (view === 'options') await page.locator('[data-academy=title-options]').click();
      if (view === 'fresh') {
        await page.evaluate(() => localStorage.removeItem('last-stop-space-training-v1'));
        await page.locator('[data-academy=title-play]').click();
      }
      const failures = await page.locator('.ac-game-menu').evaluate((root) => {
        const failures: string[] = [];
        for (const el of [root, ...root.querySelectorAll<HTMLElement>('button, select, p, h1, h2, dt, dd')]) {
          const r = el.getBoundingClientRect();
          if (!r.width || !r.height) continue;
          if ((el === root && (r.top < 0 || r.bottom > innerHeight)) || r.left < 0 || r.right > innerWidth)
            failures.push(`${el.tagName}: ${el.textContent?.trim()}`);
          if (el.scrollWidth > el.clientWidth + 1 || (el !== root && el.scrollHeight > el.clientHeight + 1))
            failures.push(`Overflow: ${el.tagName} ${el.textContent?.trim()}`);
        }
        return failures;
      });
      for (const control of await page
        .locator('.ac-game-menu button:visible, .ac-game-menu input:visible')
        .all()) {
        await control.scrollIntoViewIfNeeded();
        await expect(control).toBeInViewport();
      }
      await page.locator('.ac-game-menu').evaluate((el) => {
        el.scrollTop = 0;
      });
      await page.mouse.move(viewport.width - 4, 4);
      await expect
        .poll(() => page.locator('.ac-title-canvas').evaluate((el: HTMLCanvasElement) => el.width))
        .toBeGreaterThan(300);
      await page.screenshot({ path: `artifacts/menu-review/${view}-${viewport.width}.png` });
      expect(failures).toEqual([]);
    }
  });
}
