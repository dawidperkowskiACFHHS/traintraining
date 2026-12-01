import { chromium } from 'playwright';
import { writeFile } from 'node:fs/promises';

// Run the local preview first; the source renderer is shared with the playable game.
const origin = process.argv[2] ?? 'http://127.0.0.1:5187';
if (!/^http:\/\/127\.0\.0\.1:\d+$/.test(origin)) throw new Error('Use the local preview origin.');
const browser = await chromium.launch({
  ...(process.env.PLAYWRIGHT_EXECUTABLE_PATH
    ? { executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH }
    : { channel: 'msedge' }),
  headless: true,
});
try {
  const page = await browser.newPage();
  await page.goto(origin);
  const data = await page.evaluate(async () => {
    const path = '/src/orrbi.ts';
    const { authoredCrewAtlas } = await import(path);
    const rolePath = '/src/station-crew-art.ts';
    const { authoredStationCrewAtlas } = await import(rolePath);
    const crew = authoredCrewAtlas();
    return {
      crew: crew.toDataURL('image/png').split(',')[1],
      roles: authoredStationCrewAtlas(crew).toDataURL('image/png').split(',')[1],
    };
  });
  await writeFile(
    new URL('../public/art/space/orrbi/crew-field.png', import.meta.url),
    Buffer.from(data.crew, 'base64'),
  );
  await writeFile(
    new URL('../public/art/space/orrbi/station-roles.png', import.meta.url),
    Buffer.from(data.roles, 'base64'),
  );
  process.stdout.write('Exported the 32×36 crew and station-role atlases.\n');
} finally {
  await browser.close();
}
