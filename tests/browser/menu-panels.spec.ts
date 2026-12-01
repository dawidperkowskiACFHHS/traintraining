import { test, expect, type Page } from './fixtures';

async function expectFits(page: Page, selector: string) {
  const problems = await page.locator(selector).evaluateAll((nodes) =>
    nodes
      .filter((el) => el.getClientRects().length)
      .flatMap((el) => {
        const r = el.getBoundingClientRect();
        return el.scrollHeight > el.clientHeight + 2 ||
          el.scrollWidth > el.clientWidth + 2 ||
          r.top < 0 ||
          r.bottom > innerHeight + 1 ||
          r.left < 0 ||
          r.right > innerWidth + 1
          ? [el.className]
          : [];
      }),
  );
  expect(problems).toEqual([]);
}

for (const [width, height, scale] of [
  [1280, 582, 1],
  [880, 700, 1.4],
  [375, 812, 1.4],
]) {
  test(`menu panels fit at ${width}×${height}, ${scale * 100}% text`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.addInitScript((textScale) => {
      localStorage.setItem('last-stop-preferences-v1', JSON.stringify({ textScale }));
    }, scale);
    await page.goto('/');
    await page.locator('[data-academy=game-settings]').click();
    const modal = page.locator('#overlay .modal');
    await expect(modal).toHaveCSS('color-scheme', 'dark');
    for (const tab of ['General', 'Sound', 'Controls', 'NPCs', 'Saves', 'Help']) {
      await page.getByRole('button', { name: tab, exact: true }).click();
      await expectFits(page, '#overlay .modal, .settings-body, .settings-content');
    }
    await page.keyboard.press('Escape');
    await expect(page.locator('[data-academy=game-settings]')).toBeFocused();
    await page.locator('[data-academy=game-credits]').click();
    await expect(modal).toHaveCSS('color-scheme', 'dark');
    await expect(page.getByRole('link', { name: 'station art credits' })).toHaveAttribute(
      'href',
      /ATTRIBUTION/,
    );
    await page.keyboard.press('Escape');
    await page.locator('[data-academy=menu-options]').click();
    for (const view of ['Practice', 'Learning', 'Records']) {
      await page.getByRole('button', { name: view, exact: true }).click();
      await expectFits(page, '.shared-game-menu, .shared-detail, .shared-options-content');
    }
    await page.keyboard.press('Escape');
    await expect(page.locator('[data-academy=menu-options]')).toBeFocused();
    await page.locator('[data-academy=select-classic]').click();
    await page.locator('[data-academy=menu-options]').click();
    for (const view of ['journey', 'rules', 'world']) {
      await page.locator(`[data-action=setup-view][data-value=${view}]`).click();
      if (view === 'rules') {
        for (const name of ['Relaxed', 'Standard', 'Sharp', 'Classic match']) {
          await page.getByRole('radio', { name, exact: true }).check();
          await expectFits(page, '.setup-fields');
        }
      }
      await expectFits(page, '.shared-game-menu, #overlay .modal, .setup-fields');
      for (const control of await page.locator('#new-form input:visible, #new-form button:visible').all())
        await expect(control).toBeInViewport();
    }
    await page.keyboard.press('Escape');
    await expect(page.locator('[data-academy=menu-options]')).toBeFocused();
  });
}
