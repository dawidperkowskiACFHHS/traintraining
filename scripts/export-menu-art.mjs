import { createServer } from 'vite';
import { chromium } from '@playwright/test';
import { writeFile } from 'node:fs/promises';

const server = await createServer({ server: { host: '127.0.0.1', port: 0, strictPort: false } });
let browser;
try {
  await server.listen();
  const origin = server.resolvedUrls.local[0];
  browser = await chromium.launch({
    channel: 'msedge',
    headless: true,
    ...(process.env.PLAYWRIGHT_EXECUTABLE_PATH
      ? { executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH }
      : {}),
  });
  const page = await browser.newPage();
  // The exporter needs only a same-origin document, not the application bootstrap.
  await page.route('**/__menu-art', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Menu artwork</title>' }),
  );
  await page.goto(origin + '__menu-art', { waitUntil: 'domcontentloaded' });
  const png = await page.evaluate(async () => {
    const { sharedMenuCanvas, menuSceneAtlas } = await import('/src/shared-menu-art.ts');
    return [sharedMenuCanvas(), menuSceneAtlas()].map((canvas) => canvas.toDataURL().split(',')[1]);
  });
  const bytes = Buffer.from(png[0], 'base64');
  await writeFile('public/art/shared-menu.png', bytes);
  await writeFile('public/art/menu-scenes.png', Buffer.from(png[1], 'base64'));
  console.log(`Exported the 960×600 shared menu backdrop (${bytes.length} bytes).`);
} finally {
  await browser?.close();
  await server.close();
}
