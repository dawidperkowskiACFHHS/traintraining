import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';

const label = (process.argv[2] ?? 'current').replace(/[^a-z0-9-]/gi, '');
const url = process.env.STARTUP_PROFILE_URL ?? 'http://127.0.0.1:5191';
const browser = await chromium.launch({
  channel: 'msedge',
  ...(process.env.PLAYWRIGHT_EXECUTABLE_PATH
    ? { executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH }
    : {}),
  headless: true,
});
const runs = [];
try {
  for (let run = 0; run < 3; run++) {
    const context = await browser.newContext({
      serviceWorkers: 'block',
      viewport: { width: 1440, height: 1000 },
    });
    const page = await context.newPage();
    await page.route('http://127.0.0.1:11434/**', (route) =>
      route.fulfill({ status: 503, body: 'offline profile' }),
    );
    const cdp = await context.newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    await cdp.send('Performance.enable');
    await cdp.send('Profiler.enable');
    await cdp.send('Profiler.start');
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await page.locator('[data-academy=menu-new]').waitFor({ state: 'visible' });
    await page.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
    );
    const result = await page.evaluate(() => ({
      menuMs: performance.now(),
      worldCanvases: document.querySelectorAll('#world canvas').length,
      resources: performance.getEntriesByType('resource').map((r) => ({
        path: new URL(r.name).pathname,
        bytes: r.decodedBodySize,
        type: r.initiatorType,
      })),
    }));
    const metrics = (await cdp.send('Performance.getMetrics')).metrics;
    const { profile } = await cdp.send('Profiler.stop');
    const times = new Map();
    profile.samples?.forEach((id, index) =>
      times.set(id, (times.get(id) ?? 0) + (profile.timeDeltas?.[index] ?? 0)),
    );
    result.topFunctions = profile.nodes
      .map((node) => ({
        name: node.callFrame.functionName || '(anonymous)',
        file: node.callFrame.url ? new URL(node.callFrame.url, url).pathname : '',
        selfMs: Math.round((times.get(node.id) ?? 0) / 1000),
      }))
      .sort((a, b) => b.selfMs - a.selfMs)
      .slice(0, 15);
    result.scriptBytes = result.resources
      .filter((r) => r.path.endsWith('.js'))
      .reduce((sum, r) => sum + r.bytes, 0);
    result.taskMs = Math.round((metrics.find((m) => m.name === 'TaskDuration')?.value ?? 0) * 1000);
    result.heapMB = Math.round((metrics.find((m) => m.name === 'JSHeapUsedSize')?.value ?? 0) / 1048576);
    if (process.argv.includes('--play')) {
      const began = await page.evaluate(() => performance.now());
      await page.locator('[data-academy=menu-new]').click();
      await page.locator('#adventure-world canvas').waitFor({ state: 'visible' });
      await page.evaluate(
        () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
      );
      result.navigationToPlayMs = Math.round(await page.evaluate(() => performance.now()));
      result.playMs = Math.round(result.navigationToPlayMs - began);
    }
    runs.push(result);
    console.log(
      JSON.stringify({
        run: run + 1,
        menuMs: Math.round(result.menuMs),
        scriptBytes: result.scriptBytes,
        taskMs: result.taskMs,
        heapMB: result.heapMB,
        worldCanvases: result.worldCanvases,
        playMs: result.playMs,
        navigationToPlayMs: result.navigationToPlayMs,
      }),
    );
    await context.close();
  }
  const median = (key) => [...runs].sort((a, b) => a[key] - b[key])[1][key];
  const report = {
    url,
    coldCache: true,
    serviceWorkers: 'blocked',
    cpuThrottle: 4,
    runs,
    median: {
      menuMs: Math.round(median('menuMs')),
      scriptBytes: median('scriptBytes'),
      taskMs: median('taskMs'),
      heapMB: median('heapMB'),
      ...(process.argv.includes('--play')
        ? { playMs: median('playMs'), navigationToPlayMs: median('navigationToPlayMs') }
        : {}),
    },
  };
  await mkdir('artifacts/performance', { recursive: true });
  await writeFile(`artifacts/performance/startup-${label}.json`, JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report.median));
} finally {
  await browser.close();
}
