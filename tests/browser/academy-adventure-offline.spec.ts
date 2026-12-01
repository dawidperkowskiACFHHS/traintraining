import { test, expect } from './fixtures';

test('production cache launches Academy and its complete local lesson with the network disconnected', async ({
  page,
  context,
}) => {
  test.skip(
    !process.env.PILOT_PRODUCTION_URL,
    'Run against the production preview with PILOT_PRODUCTION_URL.',
  );
  test.setTimeout(90000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(process.env.PILOT_PRODUCTION_URL!);
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await context.setOffline(true);
  await page.reload();
  await page.locator('[data-academy=select-academy]').click();
  await page.locator('[data-academy=menu-new]').click();
  await expect(page.locator('#adventure-world canvas')).toBeVisible();
  await page.keyboard.press('KeyJ');
  await page.locator('[data-av=journal-tab][data-value=resources]').click();
  await page.locator('[data-av=lesson][data-value=referral-text]').click();
  for (let step = 0; step < 4; step++) {
    await expect(page.locator('.av-lesson-slide')).toBeVisible();
    if (step < 3) await page.locator('[data-av=lesson-step][data-value="1"]').click();
  }
  await expect(page.locator('.av-lesson-slide')).toContainText('downstream work');
  await page.locator('[data-av=lesson-text]').click();
  await expect(page.locator('.av-feedback')).toContainText('Inspect the updated status');
  expect(errors).toEqual([]);
});
