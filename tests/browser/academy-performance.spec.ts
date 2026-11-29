import { test, expect, menuAction } from './fixtures';
import { newGame, startRound, serialize } from '../../src/simulation';
import { prepareSpaceTraining } from '../../src/space-training';
import { mkdir, writeFile } from 'node:fs/promises';

test('records repeatable Academy walking and map frame traces', async ({ page }, info) => {
  test.setTimeout(120000);
  await page.routeWebSocket(/.*/, () => {});
  const modelEnabled = process.env.ACADEMY_PROFILE_OLLAMA === '1';
  if (modelEnabled) await page.unroute('http://127.0.0.1:11434/**');
  await page.addInitScript(
    (enabled) =>
      localStorage.setItem('last-stop-ollama-v1', JSON.stringify({ enabled, model: 'granite3.3:2b' })),
    modelEnabled,
  );
  let modelRequests = 0;
  page.on('request', (request) => {
    if (request.url().endsWith('/api/chat')) modelRequests++;
  });
  const s = newGame('academy-frame-audit', 20, 'seeker');
  prepareSpaceTraining(s, 'free', 'seeker', 0);
  startRound(s);
  s.phase = 'search';
  s.time = s.phaseAt = s.searchAt = 130;
  s.committed = 9;
  Object.assign(s.actors[0], { x: 27.5, y: 25.5, station: 0 });
  Object.assign(s.actors[1], { station: 9, ...s.world.stations[9].local.platform });
  s.actors.forEach((a) => (a.nextThink = 1e9));
  await page.goto('/');
  await page
    .locator('#save-file')
    .setInputFiles({ name: 'profile.json', mimeType: 'application/json', buffer: Buffer.from(serialize(s)) });
  await expect(page.locator('body')).toHaveClass(/space-ready/, { timeout: 30000 });
  // Normal play has unlocked audio from the launch button before walking.
  await page.locator('.header-tools [data-action=tools]').click();
  await page.keyboard.press('Escape');
  await page.waitForTimeout(800);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Profiler.enable');
  await cdp.send('Profiler.start');
  await cdp.send('Tracing.start', {
    categories: 'devtools.timeline,v8,blink.user_timing',
    transferMode: 'ReturnAsStream',
  });
  await page.evaluate(() => {
    const samples: number[] = [];
    const tasks: number[] = [];
    let previous = performance.now();
    const observer = new PerformanceObserver((list) =>
      list.getEntries().forEach((e) => tasks.push(e.duration)),
    );
    observer.observe({ type: 'longtask', buffered: false });
    const frame = (now: number) => {
      samples.push(now - previous);
      previous = now;
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
    Object.assign(window, { academyFrames: samples, academyLongTasks: tasks });
  });
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(2400);
  await page.keyboard.up('KeyW');
  await page.keyboard.press('KeyM');
  await expect(page.locator('.regional-map')).toBeVisible();
  await page.locator('.station-node').nth(7).click();
  await page.waitForTimeout(1600);
  await page.keyboard.press('Escape');
  const result = await page.evaluate(() => {
    const w = window as unknown as { academyFrames: number[]; academyLongTasks: number[] };
    const sorted = [...w.academyFrames].sort((a, b) => a - b);
    return {
      samples: sorted.length,
      median: sorted[Math.floor(sorted.length * 0.5)],
      p95: sorted[Math.floor(sorted.length * 0.95)],
      p99: sorted[Math.floor(sorted.length * 0.99)],
      max: sorted.at(-1),
      framesOver50: sorted.filter((n) => n > 50).length,
      framesOver100: sorted.filter((n) => n > 100).length,
      longTasks: w.academyLongTasks,
    };
  });
  const ended = new Promise<{ stream?: string }>((resolve) => cdp.once('Tracing.tracingComplete', resolve));
  await cdp.send('Tracing.end');
  const { stream } = await ended;
  if (!stream) throw new Error('Performance trace did not provide a readable stream.');
  let trace = '';
  while (true) {
    const chunk = await cdp.send('IO.read', { handle: stream });
    trace += chunk.data;
    if (chunk.eof) break;
  }
  await cdp.send('IO.close', { handle: stream });
  const cpu = await cdp.send('Profiler.stop');
  const label = process.env.ACADEMY_PROFILE_LABEL ?? 'current';
  await mkdir('artifacts/academy-quality', { recursive: true });
  await writeFile(`artifacts/academy-quality/${label}.cpuprofile`, JSON.stringify(cpu.profile));
  await writeFile(`artifacts/academy-quality/${label}-trace.json`, trace);
  await writeFile(
    `artifacts/academy-quality/${label}-frames.json`,
    JSON.stringify({ ...result, modelEnabled, modelRequests }, null, 2),
  );
  await info.attach('frame-times', { body: JSON.stringify(result), contentType: 'application/json' });
  expect(result.samples).toBeGreaterThan(10);
  if (modelEnabled) expect(modelRequests).toBeGreaterThan(0);
  await menuAction(page, 'save');
});
