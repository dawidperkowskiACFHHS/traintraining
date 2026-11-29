import { test, expect, menuAction } from './fixtures';
import { newGame, startRound, serialize } from '../../src/simulation';
import { prepareSpaceTraining } from '../../src/space-training';
import { beginStationAssignment } from '../../src/station-assignment';

test('station field practice walks real routes, resumes saved work and verifies the shared hatch', async ({
  page,
}) => {
  test.setTimeout(150000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const s = newGame('station-practice-walk', 20, 'seeker');
  prepareSpaceTraining(s, 'story', 'seeker', 0);
  startRound(s);
  beginStationAssignment(s);
  s.actors.forEach((a) => (a.nextThink = 1e9));
  await page.goto('/');
  await page.locator('#save-file').setInputFiles({
    name: 'field-practice.json',
    mimeType: 'application/json',
    buffer: Buffer.from(serialize(s)),
  });
  await expect(page.locator('body')).toHaveClass(/space-ready/);
  await expect(page.locator('.pocket-phase')).toHaveText('Station field practice');
  const speedUp = async () => {
    for (let i = 0; i < 3; i++) await page.keyboard.press('BracketRight');
  };
  await speedUp();
  const useTask = async (id: string, progress: string) => {
    await page.locator('#objective [data-action=station-task]').click();
    const prompt = page.locator(`#context-prompt [data-action=field-use][data-value="${id}"]`);
    await expect(prompt).toBeVisible({ timeout: 25000 });
    await prompt.click();
    await expect(page.locator('#objective')).toContainText(progress);
  };
  await useTask('space-alloy', '1 / 5');
  await useTask('space-wire', '2 / 5');
  await menuAction(page, 'save');
  await page.reload();
  await page.locator('.title-screen [data-action=academy]').click();
  await page.locator('[data-academy=resume]').click();
  await expect(page.locator('#objective')).toContainText('2 / 5');
  await speedUp();
  await useTask('space-workbench', '3 / 5');
  await useTask('space-hatch-cargo', '4 / 5');
  await page.locator('#objective [data-action=station-task]').click();
  await expect(page.locator('#objective [data-action=verify-station-assignment]')).toBeVisible({
    timeout: 25000,
  });
  await page.screenshot({ path: 'artifacts/station-field-verification.png' });
  await page.locator('#objective [data-action=verify-station-assignment]').click();
  await expect(page.locator('.pocket-phase')).toHaveText('Crew hiding');
  const progress = await page.evaluate(() => JSON.parse(localStorage.getItem('last-stop-academy-v1')!));
  expect(progress.fieldPractice.seeker).toBeTruthy();
  expect(progress.fieldPractice.hider).toBeUndefined();
  expect(progress.completed.seeker[0]).toBeUndefined();
  await page.keyboard.press('F1');
  await expect(page.locator('.ac-field-assignment')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('updated workshop and atlas show actions, role, current station and route order', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.setViewportSize({ width: 1440, height: 900 });
  const s = newGame('station-visual-review', 20, 'seeker');
  prepareSpaceTraining(s, 'free', 'seeker', 0);
  startRound(s);
  s.phase = 'search';
  s.time = s.phaseAt = s.searchAt = 130;
  s.committed = 9;
  s.actors.forEach((a) => (a.nextThink = 1e9));
  s.actors[1].station = 9;
  Object.assign(s.actors[0], { x: 35.5, y: 22.5, inside: 4 });
  await page.goto('/');
  await page.locator('#save-file').setInputFiles({
    name: 'workshop.json',
    mimeType: 'application/json',
    buffer: Buffer.from(serialize(s)),
  });
  await expect(page.locator('body')).toHaveClass(/space-ready/);
  await expect(page.locator('#role-compact')).toBeVisible();
  await expect(page.locator('#objective')).not.toBeEmpty();
  await expect(page.locator('#space-learning-objective')).toBeVisible();
  await expect(page.locator('body')).not.toHaveClass(/toast-open/, { timeout: 8000 });
  await page.screenshot({ path: 'artifacts/station-workshop-updated.png' });
  await page.keyboard.press('KeyM');
  await expect(page.locator('.station-current')).toHaveCount(1);
  await expect(page.locator('.atlas-current-label')).toHaveText('YOU ARE HERE');
  await page.locator('.station-node[data-index="9"]').click();
  await expect(page.locator('.atlas-route-order')).not.toHaveCount(0);
  await page.screenshot({ path: 'artifacts/station-atlas-updated.png' });
  await page.keyboard.press('Escape');
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'artifacts/station-workshop-compact.png' });
  expect(errors).toEqual([]);
});

test('crew pixels use the shipped atlas and field practice stays readable with enlarged text', async ({
  page,
}) => {
  await page.goto('/');
  const pixels = await page.evaluate(async () => {
    const modulePath = '/src/orrbi.ts';
    const { ORRBI_SOURCE, orrbiCrewCanvas } = await import(modulePath);
    const image = new Image();
    image.src = ORRBI_SOURCE;
    await image.decode();
    const edited = document.createElement('canvas');
    edited.width = image.width;
    edited.height = image.height;
    const c = edited.getContext('2d')!;
    c.drawImage(image, 0, 0);
    const alpha = c.getImageData(0, 0, edited.width, edited.height).data.filter((_v, i) => i % 4 === 3);
    c.fillStyle = '#ff00ff';
    c.fillRect(16, 20, 1, 1);
    const shown = Array.from(orrbiCrewCanvas(edited).getContext('2d')!.getImageData(16, 20, 1, 1).data);
    orrbiCrewCanvas(image);
    return {
      shown,
      hardEdges: alpha.every((v) => v === 0 || v === 255),
      width: image.width,
      height: image.height,
    };
  });
  expect(pixels).toEqual({ shown: [255, 0, 255, 255], hardEdges: true, width: 384, height: 2592 });
  await page.setViewportSize({ width: 880, height: 700 });
  await page.locator('.title-screen [data-action=academy]').click();
  await page.locator('[data-academy=story]').click();
  await page.keyboard.press('F1');
  await page.locator('[data-academy=settings]').click();
  await page.locator('[name=academy-scale]').selectOption('1.4');
  await page.locator('[data-academy=briefing]').click();
  await expect(page.locator('.ac-field-assignment')).toContainText('Open a maintenance route');
  await expect(page.locator('[data-academy=field-practice]')).toBeInViewport();
  await page.screenshot({ path: 'artifacts/station-practice-enlarged.png' });
  const fit = await page
    .locator('.ac-console-body')
    .evaluate((el) => ({ width: el.clientWidth, content: el.scrollWidth }));
  expect(fit.content).toBeLessThanOrEqual(fit.width + 1);
});
