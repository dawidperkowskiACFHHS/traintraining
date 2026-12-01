import { test, expect, menuAction, type Page } from './fixtures';
import { newGame, startRound, serialize } from '../../src/simulation';
import { prepareSpaceTraining } from '../../src/space-training';

function session() {
  const s = newGame('academy-readability', 20, 'seeker');
  prepareSpaceTraining(s, 'free', 'seeker', 0);
  startRound(s);
  s.phase = 'search';
  s.time = s.phaseAt = s.searchAt = 130;
  s.committed = 9;
  s.actors.forEach((a) => (a.nextThink = 1e9));
  Object.assign(s.actors[0], { x: 25.7, y: 17.5, dir: 3 });
  s.actors[1].station = 9;
  s.actors[2].station = 2;
  s.paused = true;
  return s;
}
async function load(page: Page, s = session()) {
  await page.goto('/');
  await page.locator('#save-file').setInputFiles({
    name: 'academy.json',
    mimeType: 'application/json',
    buffer: Buffer.from(serialize(s)),
  });
  await expect(page.locator('body')).toHaveClass(/space-ready/);
}

test('a paused investigation restriction offers recovery and really expires after resuming', async ({
  page,
}) => {
  const s = session();
  s.effects.push({ card: 6, slot: 'investigation', until: 133, progress: 0, charges: 0, cleared: false });
  await load(page, s);
  await expect(page.locator('#objective')).toContainText('Investigation restricted');
  await expect(page.locator('#objective')).not.toContainText('Ask a question');
  await page.keyboard.press('KeyQ');
  await expect(page.locator('.investigation-restriction')).toContainText('3s');
  await expect(page.locator('[data-action=ask]')).toBeDisabled();
  await page.screenshot({ path: 'artifacts/academy-quality/restriction-recovery.png' });
  await page.getByRole('button', { name: 'Close and resume — restriction ends in 3s', exact: true }).click();
  await expect(page.locator('#overlay .modal')).toHaveCount(0);
  await expect(page.locator('#objective')).not.toContainText('Investigation restricted', { timeout: 8000 });
  await page.keyboard.press('KeyQ');
  await expect(page.locator('.investigation-restriction')).toHaveCount(0);
  await expect(page.locator('[data-action=ask]')).toBeEnabled();
});

test('orbital questions show their full wording, map effect and optional advanced choices', async ({
  page,
}) => {
  await load(page);
  await page.keyboard.press('KeyQ');
  await expect(page.locator('.starter-questions .visible-question')).toHaveCount(3);
  await expect(page.locator('.visible-question:visible')).toHaveCount(3);
  await expect(page.locator('.field-lead-options')).not.toHaveAttribute('open');
  await page.getByText('Browse all question types', { exact: true }).click();
  const questions = new Set<string>();
  for (const category of ['Matching', 'Measuring', 'Radar', 'Thermometer', 'Tentacles', 'Photo']) {
    await page
      .locator(`.all-radio-questions [data-action=question-family][data-value="${category}"]`)
      .click();
    for (const id of await page
      .locator('.family-questions [data-action=inspect-question]')
      .evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-value')!)))
      questions.add(id);
  }
  expect(questions.size).toBe(22);
  const words = await page.locator('.visible-question').allTextContents();
  expect(words.join(' ')).not.toMatch(/district|coastline|Lake Lumen|Mount Button|Oldwood|\bkm\b|roof/i);
  await page.locator('.all-radio-questions [data-action=question-family][data-value=Radar]').click();
  await page.locator('.family-questions [data-action=inspect-question][data-value=radar-12]').click();
  await expect(page.locator('.selected-radio-question')).toContainText('12 navigation units');
  await expect(page.locator('.question-effect')).toContainText('inside or outside a circle');
  await page.getByText('Browse all question types', { exact: true }).click();
  await page.screenshot({ path: 'artifacts/academy-quality/investigation.png' });
});

test('doors retract, preserve the crew silhouette and allow crossing into cargo', async ({ page }) => {
  const s = session();
  s.paused = false;
  await load(page, s);
  await page.keyboard.down('KeyA');
  await page.waitForTimeout(550);
  await page.screenshot({ path: 'artifacts/academy-quality/door-crossing.png' });
  await page.waitForTimeout(450);
  await page.keyboard.up('KeyA');
  await menuAction(page, 'save');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('last-stop-space-training-v1')!));
  expect(saved.actors[0].x).toBeLessThan(24);
  expect(saved.world.stations[0].local.doors[1].openness).toBeGreaterThan(0.9);
});

test('new-session role choices leave the saved assignment role intact', async ({ page }) => {
  await page.addInitScript(
    (raw) => localStorage.setItem('last-stop-space-training-v1', raw),
    serialize(session()),
  );
  await page.goto('/');
  await expect(page.locator('.ac-game-title')).toBeVisible();
  await expect(page.locator('.ac-saved-assignment')).toContainText('Saved Seeker');
  await page.locator('[data-academy=title-options]').click();
  await page.getByRole('radio', { name: 'Hider', exact: false }).check();
  await page.keyboard.press('Escape');
  await expect(page.locator('.ac-saved-assignment')).toContainText('Saved Seeker');
  await page.screenshot({ path: 'artifacts/academy-quality/title.png' });
  await page.locator('[data-academy=resume]').click();
  await expect(page.locator('body')).toHaveClass(/space-ready/);
  await expect(page.locator('body')).toHaveAttribute('data-role', 'seeker');
});
