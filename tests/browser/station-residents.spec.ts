import { test, expect, menuAction } from './fixtures';
import { newGame, startRound, serialize } from '../../src/simulation';
import { prepareSpaceTraining } from '../../src/space-training';
import { updateResidents } from '../../src/residents';
import { stationRole } from '../../src/station-residents';
import { insideBuilding, walkable } from '../../src/local';

test('station uniforms have eight complete directional casts on the same pixel grid', async ({ page }) => {
  await page.goto('/');
  const stats = await page.evaluate(async () => {
    const rolePath = '/src/orrbi-roles.ts',
      artPath = '/src/station-crew-art.ts';
    const { ORRBI_ROLES } = await import(rolePath),
      { STATION_CREW_SOURCE } = await import(artPath);
    const image = new Image();
    image.src = STATION_CREW_SOURCE;
    await image.decode();
    const sheet = document.createElement('canvas');
    sheet.width = image.width;
    sheet.height = image.height;
    const c = sheet.getContext('2d')!;
    c.drawImage(image, 0, 0);
    const alpha = c.getImageData(0, 0, sheet.width, sheet.height).data.filter((_v, i) => i % 4 === 3);
    let minimum = Infinity;
    const fronts = [];
    for (let role = 0; role < 8; role++)
      for (let pose = 0; pose < 12; pose++)
        for (let dir = 0; dir < 4; dir++)
          for (let frame = 0; frame < 3; frame++) {
            const pixels = c.getImageData((dir * 3 + frame) * 32, (role * 12 + pose) * 36, 32, 36).data;
            minimum = Math.min(minimum, pixels.filter((a, i) => i % 4 === 3 && a > 0).length);
            if (pose === 0 && dir === 2 && frame === 0) fronts.push(Array.from(pixels).join(','));
          }
    const gallery = document.createElement('canvas');
    gallery.width = 1000;
    gallery.height = 884;
    const g = gallery.getContext('2d')!;
    g.imageSmoothingEnabled = false;
    g.fillStyle = '#263541';
    g.fillRect(0, 0, gallery.width, gallery.height);
    g.font = '20px sans-serif';
    g.fillStyle = '#f1edce';
    g.fillText('Station ORRBI · uniforms, equipment and directional silhouettes', 24, 34);
    ['Front', 'Right', 'Back', 'Left', 'Walking', 'Working'].forEach((label, col) =>
      g.fillText(label, 180 + col * 134, 68),
    );
    ORRBI_ROLES.forEach((role: { label: string }, row: number) => {
      g.fillStyle = '#dbe7df';
      g.fillText(role.label, 24, row * 98 + 123);
      [2, 1, 0, 3, 2, 1].forEach((dir, col) => {
        const pose = col === 4 ? 1 : col === 5 ? 5 : 0,
          frame = col > 3 ? 2 : 0;
        g.drawImage(
          image,
          (dir * 3 + frame) * 32,
          (row * 12 + pose) * 36,
          32,
          36,
          180 + col * 134,
          row * 98 + 84,
          64,
          72,
        );
      });
    });
    gallery.id = 'station-cast';
    gallery.style.cssText = 'position:fixed;inset:0;z-index:999999';
    document.body.append(gallery);
    return {
      width: image.width,
      height: image.height,
      minimum,
      distinct: new Set(fronts).size,
      hardEdges: alpha.every((v) => v === 0 || v === 255),
    };
  });
  expect(stats).toEqual({
    width: 384,
    height: 3456,
    minimum: expect.any(Number),
    distinct: 8,
    hardEdges: true,
  });
  expect(stats.minimum).toBeGreaterThan(100);
  await page.setViewportSize({ width: 1100, height: 920 });
  await page.locator('#station-cast').screenshot({ path: 'artifacts/orrbi-station-roles.png' });
});

for (const job of ['security', 'trader'] as const)
  test(`talking to a ${job} uses their visible job and survives a reload`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const s = newGame('station-job-' + job, 20, 'hider');
    prepareSpaceTraining(s, 'free', 'hider', 0);
    startRound(s);
    s.rules.headStart = 3600;
    s.actors.forEach((a) => (a.nextThink = 1e9));
    updateResidents(s, 0.1);
    s.residents!.forEach((p) => (p.until = 1e9));
    const st = s.world.stations[0],
      person = s.residents!.find((p) => stationRole(st, p.index).id === job)!;
    const point = [
      { x: person.x + 0.9, y: person.y },
      { x: person.x, y: person.y + 0.9 },
    ].find((p) => walkable(st.local, p.x, p.y))!;
    Object.assign(s.actors[0], point, { inside: insideBuilding(st.local, point) });
    await page.goto('/');
    await page.locator('#save-file').setInputFiles({
      name: 'station-jobs.json',
      mimeType: 'application/json',
      buffer: Buffer.from(serialize(s)),
    });
    await expect(page.locator('body')).toHaveClass(/space-ready/);
    await expect(page.locator('#context-prompt')).toContainText(stationRole(st, person.index).label);
    await expect(page.locator('body')).not.toHaveClass(/toast-open/, { timeout: 8000 });
    await page.keyboard.press('KeyE');
    const bubble = page.locator(`.speech-bubble[data-speaker="${person.index + 3}"]`);
    await expect(bubble).toBeVisible();
    await expect(bubble.locator('strong')).toContainText(stationRole(st, person.index).label);
    await page.screenshot({ path: `artifacts/orrbi-${job}-station.png` });
    await menuAction(page, 'save');
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('last-stop-space-training-v1')!));
    expect(saved.events.at(-1).text).toContain(stationRole(st, person.index).label + ':');
    expect(saved.residents).toHaveLength(8);
    await page.keyboard.press('Escape');
    await page.reload();
    await page.locator('.title-screen [data-action=academy]').click();
    await page.locator('[data-academy=resume]').click();
    await expect(page.locator('#context-prompt')).toContainText(stationRole(st, person.index).label);
    expect(errors).toEqual([]);
  });
