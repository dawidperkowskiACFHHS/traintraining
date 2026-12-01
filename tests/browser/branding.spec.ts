import { test, expect } from './fixtures';
import { mkdirSync } from 'node:fs';

test('browser and install icons load at their declared sizes with safe maskable artwork', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page).toHaveTitle('Horizon Discovery');
  await expect(page.getByRole('button', { name: 'ORRbit Academy', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Last Stop', exact: true })).toBeVisible();
  const result = await page.evaluate(async () => {
    const manifestUrl = new URL(document.querySelector<HTMLLinkElement>('link[rel=manifest]')!.href);
    const manifest = await (await fetch(manifestUrl)).json();
    const rows = [];
    for (const icon of manifest.icons) {
      const img = new Image();
      img.src = new URL(icon.src, manifestUrl).href;
      await img.decode();
      let opaque = true,
        safe = true;
      if (icon.purpose === 'maskable') {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = img.width;
        const c = canvas.getContext('2d')!;
        c.drawImage(img, 0, 0);
        const rgba = c.getImageData(0, 0, img.width, img.height).data;
        for (let y = 0; y < img.height; y++)
          for (let x = 0; x < img.width; x++) {
            const i = (y * img.width + x) * 4;
            if (rgba[i + 3] !== 255) opaque = false;
            if (
              Math.hypot(x + 0.5 - img.width / 2, y + 0.5 - img.height / 2) > img.width * 0.4 &&
              (rgba[i] !== 24 || rgba[i + 1] !== 24 || rgba[i + 2] !== 32)
            )
              safe = false;
          }
      }
      rows.push({ expected: icon.sizes, actual: `${img.width}x${img.height}`, opaque, safe });
    }
    const apple = new Image();
    apple.src = document.querySelector<HTMLLinkElement>('link[rel=apple-touch-icon]')!.href;
    await apple.decode();
    const ico = await fetch(document.querySelector<HTMLLinkElement>('link[rel=icon][sizes=any]')!.href);
    return { rows, apple: apple.width, ico: ico.status, background: manifest.background_color, name: manifest.name, shortName: manifest.short_name };
  });
  expect(result.rows).toHaveLength(4);
  expect(result.rows.every((icon) => icon.expected === icon.actual && icon.opaque && icon.safe)).toBe(true);
  expect(result.apple).toBe(180);
  expect(result.ico).toBe(200);
  expect(result.background).toBe('#181820');
  expect(result.name).toBe('Horizon Discovery');
  expect(result.shortName).toBe('Horizon Discovery');
});

test('initial loading identifies Horizon Discovery before the game module arrives', async ({ page }) => {
  let releaseModule!: () => void;
  const held = new Promise<void>((resolve) => {
    releaseModule = resolve;
  });
  await page.route(/\/src\/bootstrap\.ts(?:\?.*)?$/, async (route) => {
    await held;
    await route.continue();
  });
  try {
    await page.goto('/', { waitUntil: 'commit' });
    const loading = page.locator('.boot-screen');
    await expect(loading).toContainText('Horizon Discovery');
    await expect(loading.locator('img')).toHaveAttribute('src', '/brand/shared-mark.svg');
    await expect
      .poll(() =>
        loading.locator('img').evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0),
      )
      .toBe(true);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(loading.locator('img')).toHaveCSS('animation-name', 'none');
    await page.screenshot({ path: 'artifacts/brand/shared-loading.png', animations: 'disabled' });
  } finally {
    releaseModule();
  }
  await expect(page.getByRole('dialog', { name: 'Main menu', exact: true })).toBeVisible();
});

test('the title branding stays readable at normal and large text sizes', async ({ page }) => {
  mkdirSync('artifacts/brand', { recursive: true });
  await page.addInitScript(() =>
    localStorage.setItem('last-stop-preferences-v1', JSON.stringify({ textScale: 1.4 })),
  );
  for (const width of [1280, 880]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/');
    const start = page.locator('[data-academy=menu-new]');
    await expect(start).toBeVisible();
    for (const name of ['ORRbit Academy', 'Last Stop']) {
      const heading = (await page.getByRole('button', { name, exact: true }).boundingBox())!;
      expect(heading.x).toBeGreaterThanOrEqual(0);
      expect(heading.x + heading.width).toBeLessThanOrEqual(width);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: `artifacts/brand/title-${width}.png`, animations: 'disabled' });
  }
});
