import { test, expect, menuAction } from './fixtures';
import { newGame, startRound, serialize } from '../../src/simulation';
import { prepareSpaceTraining } from '../../src/space-training';
import { CHAPTERS } from '../../src/academy-content';

function orbital() {
  const s = newGame('orbital-mechanics-browser', 20, 'seeker');
  prepareSpaceTraining(s, 'free', 'seeker', 2);
  startRound(s);
  s.phase = 'search';
  s.time = s.phaseAt = s.searchAt = 130;
  s.committed = 9;
  s.questionReady = 0;
  s.actors[1].station = 9;
  Object.assign(s.actors[1], s.world.stations[9].local.platform);
  s.actors[0].station = 2;
  Object.assign(s.actors[0], s.world.stations[2].local.platform);
  s.actors[2].station = 0;
  s.actors.forEach((a) => (a.nextThink = 1e9));
  return s;
}
test('deck checks refill calls and sensor requests still use the learning gate', async ({ page }) => {
  test.setTimeout(75000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const state = orbital();
  state.investigation!.radio = 0;
  await page.goto('/');
  await page.locator('#save-file').setInputFiles({
    name: 'orbit.json',
    mimeType: 'application/json',
    buffer: Buffer.from(serialize(state)),
  });
  await expect(page.locator('body')).toHaveClass(/space-ready/, { timeout: 15000 });
  expect(errors).toEqual([]);
  await page.keyboard.press('KeyQ');
  await expect(page.locator('.question-summary')).toContainText('0 radio calls');
  await expect(page.locator('.visible-question')).toHaveCount(22);
  const photos = page.locator('.pictured-place img');
  await expect(photos).toHaveCount(3);
  const blue = await photos.first().evaluate(async (image: HTMLImageElement) => {
    await image.decode();
    const c = document.createElement('canvas');
    c.width = image.naturalWidth;
    c.height = image.naturalHeight;
    const context = c.getContext('2d')!;
    context.drawImage(image, 0, 0);
    const pixels = context.getImageData(0, 0, c.width, c.height).data;
    let count = 0;
    for (let i = 0; i < pixels.length; i += 4) if (pixels[i + 2] > pixels[i] * 1.05) count++;
    return count / (pixels.length / 4);
  });
  expect(blue).toBeGreaterThan(0.5);
  await page.screenshot({ path: 'artifacts/orbital-investigation.png', animations: 'disabled' });
  await page.getByRole('button', { name: 'Walk to dock manifest & check', exact: true }).click();
  await expect(page.locator('#overlay .modal')).toHaveCount(0);
  await expect(page.locator('#objective')).toContainText('Dock manifest');
  await expect(page.locator('#objective [data-action=cancel-research]')).toBeVisible();
  await expect(page.locator('#objective [data-action=cancel-research]')).toBeHidden({ timeout: 12000 });
  await menuAction(page, 'save');
  let saved = await page.evaluate(() => JSON.parse(localStorage.getItem('last-stop-space-training-v1')!));
  expect(saved.investigation.visited).toContain(2);
  expect(saved.investigation.radio).toBe(2);
  expect(saved.evidence.length).toBeGreaterThan(0);
  expect(saved.candidates).toContain(9);
  await page.keyboard.press('KeyQ');
  await page.locator('[data-action=inspect-question][data-value=zone]').click();
  const request = await page.locator('.selected-radio-question').textContent();
  await page.locator('[data-action=ask][data-id=zone]').click();
  await expect(page.locator('.ac-request-context')).toContainText(request!);
  await expect(page.locator('#objective')).toContainText('2 calls');
  const prompt = await page.locator('.ac-console h3').textContent();
  const question = CHAPTERS[2].questions.find((q) => q.prompt === prompt)!;
  await page.locator('.ac-answers button').filter({ hasText: question.correct }).click();
  await page.getByRole('button', { name: 'VIEW CLUE', exact: true }).click();
  await expect(page.locator('.notebook-reader')).toContainText(request!);
  await page.keyboard.press('Escape');
  await menuAction(page, 'save');
  saved = await page.evaluate(() => JSON.parse(localStorage.getItem('last-stop-space-training-v1')!));
  expect(saved.investigation.radio).toBe(1);
  expect(saved.training.chapter).toBe(2);
  expect(errors).toEqual([]);
});

test('upgraded orbital investigation and partner controls fit at enlarged text', async ({ page }) => {
  const state = orbital();
  delete state.training!.mechanicsVersion;
  delete state.investigation;
  state.rules.fieldInvestigation = false;
  state.settings.textScale = 1.4;
  await page.setViewportSize({ width: 880, height: 700 });
  await page.goto('/');
  await page.locator('#save-file').setInputFiles({
    name: 'older-orbit.json',
    mimeType: 'application/json',
    buffer: Buffer.from(serialize(state)),
  });
  await expect(page.locator('body')).toHaveClass(/space-ready/);
  await page.keyboard.press('KeyQ');
  await expect(page.locator('.question-summary')).toContainText('2 radio calls');
  await expect(page.locator('.place-check')).toContainText('Dock manifest');
  const fit = await page.locator('#overlay .modal').evaluate((el) => ({
    visible: el.getBoundingClientRect().bottom <= innerHeight + 1,
    clipped: el.scrollHeight > el.clientHeight + 2,
  }));
  expect(fit).toEqual({ visible: true, clipped: false });
  await page.screenshot({ path: 'artifacts/orbital-investigation-compact.png', animations: 'disabled' });
  await page.keyboard.press('Escape');
  await page.keyboard.press('KeyT');
  await expect(page.getByRole('button', { name: 'Check the concourse', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Watch the dock', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Search the compartments', exact: true })).toBeVisible();
});

test('all short challenge launches retain the orbital world and cast', async ({ page }) => {
  test.setTimeout(60000);
  await page.goto('/');
  for (const id of ['shopping-escape', 'three-questions', 'no-cards']) {
    const state = orbital();
    await page.locator('#save-file').setInputFiles({
      name: 'orbit-challenge.json',
      mimeType: 'application/json',
      buffer: Buffer.from(serialize(state)),
    });
    await expect(page.locator('body')).toHaveClass(/space-ready/);
    await menuAction(page, 'challenges');
    await expect(page.locator('.challenge-list')).toContainText('Escape the station');
    await page.locator('[data-action=start-challenge][data-value="' + id + '"]').click();
    await expect(page.locator('body')).toHaveClass(/space-ready/);
    await expect(page.locator('img[alt="Your ORRBI"]')).toBeVisible();
    await menuAction(page, 'save');
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('last-stop-space-training-v1')!));
    expect(saved.training).toBeTruthy();
    expect(saved.challenge.id).toBe(id);
    if (id === 'no-cards') expect(saved.hand).toHaveLength(0);
  }
});
