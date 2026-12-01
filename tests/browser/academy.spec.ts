import { test, expect, menuAction } from './fixtures';
import { CHAPTERS } from '../../src/academy-content';
import { createAssessment, freshProgress } from '../../src/academy-engine';
import { newGame, startRound, serialize, ask } from '../../src/simulation';
import { prepareSpaceTraining } from '../../src/space-training';

test('orbital mode uses the real walking game, industrial sprites and sourced field terminals', async ({
  page,
}) => {
  test.setTimeout(90000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(
    (raw) => localStorage.setItem('last-stop-match-v1', raw),
    serialize(newGame('classic-retained', 20)),
  );
  await page.goto('/');
  await expect(page.locator('.ac-game-title')).toBeVisible();
  await expect(page.locator('.ac-game-title')).toBeVisible();
  await expect
    .poll(() => page.locator('.ac-title-canvas').evaluate((el: HTMLCanvasElement) => el.width))
    .toBeGreaterThan(300);
  await page.screenshot({ path: 'artifacts/space-title.png', animations: 'disabled' });
  await page.locator('[data-academy=free]').click();
  await expect(page.locator('#academy')).toBeHidden();
  await expect(page.locator('body')).toHaveClass(/space-mode/);
  await expect(page.locator('body')).toHaveClass(/space-ready/);
  await expect(page.getByRole('button', { name: 'Begin search', exact: true })).toBeVisible();
  await expect(page.locator('.pocket-phase')).toHaveText('Crew hiding');
  await expect(page.locator('#objective')).toContainText('Mira is hiding');
  await page.screenshot({ path: 'artifacts/space-ready.png', animations: 'disabled' });
  await page.locator('[data-action=skip-headstart]').click();
  await page.waitForTimeout(1200);
  await page.screenshot({ path: 'artifacts/space-gameplay.png', animations: 'disabled' });
  await page.keyboard.press('F2');
  await expect(page.locator('.ac-console h2')).toHaveText('Field computer');
  await page.locator('#ac-question-input').fill('How do I send a Home Study referral?');
  await page.locator('#academy-ask button[type=submit]').click();
  await expect(page.locator('.ac-answer-results')).toContainText('Not sent');
  await page.locator('#ac-question-input').fill('Let me try a Home Study referral');
  await page.locator('#academy-ask button[type=submit]').click();
  for (const q of CHAPTERS[5].procedure.steps) {
    await page.locator('.ac-answers button').filter({ hasText: q.correct }).click();
    await page.locator('[data-academy=practice-next]').click();
  }
  await expect(page.locator('.ac-console')).toContainText('Practice complete');
  await page.screenshot({ path: 'artifacts/space-terminal.png', animations: 'disabled' });
  await expect(page.locator('.ac-console-actions .ac-primary')).toHaveText('ASSESSMENT');
  await page.locator('[data-academy=ask]').click();
  await expect(page.locator('.ac-notice')).toHaveCount(0);
  await expect(page.locator('[data-academy=ask]')).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Escape');
  await expect(page.locator('#academy')).toBeHidden();
  // Keep NPC reaction cards from making a movement/UI check depend on a random curse.
  const walking = newGame('space-walking-check', 20, 'seeker');
  prepareSpaceTraining(walking, 'free', 'seeker', 0);
  startRound(walking);
  walking.phase = 'search';
  walking.time = walking.phaseAt = walking.searchAt = 130;
  walking.actors.forEach((actor) => (actor.nextThink = 1e9));
  await page.locator('#save-file').setInputFiles({
    name: 'walking-check.json',
    mimeType: 'application/json',
    buffer: Buffer.from(serialize(walking)),
  });
  await expect
    .poll(() =>
      page.evaluate(() => JSON.parse(localStorage.getItem('last-stop-space-training-v1')!).world.seed),
    )
    .toBe('space-walking-check');
  await expect(page.locator('body')).toHaveClass(/space-ready/);
  await expect(page.locator('.pocket-phase')).toHaveText('Search');
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(500);
  await page.keyboard.up('KeyW');
  await menuAction(page, 'save');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('last-stop-space-training-v1')!));
  expect(saved.training.mode).toBe('free');
  expect(saved.actors[0].y).not.toBe(saved.world.stations[saved.actors[0].station].local.platform.y);
  await page.keyboard.press('KeyM');
  await expect(page.getByRole('dialog', { name: 'Region map' })).toBeVisible();
  await page.screenshot({ path: 'artifacts/space-transit-map.png', animations: 'disabled' });
  await page.locator('.atlas-view-more summary').click();
  await expect(page.getByRole('button', { name: 'Pan network left', exact: true })).toBeVisible();
  await page.keyboard.press('Escape');
  await menuAction(page, 'new-menu');
  if (await page.getByRole('dialog', { name: 'New journey', exact: true }).isVisible())
    await page.keyboard.press('Escape');
  await expect(page.locator('.ac-game-title')).toBeVisible();
  await expect(page.locator('.ac-saved-assignment .ac-primary')).toContainText('CONTINUE TRAINING');
  await page.locator('[data-academy=classic-resume]').click();
  await expect(page.locator('body')).not.toHaveClass(/space-mode/);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('last-stop-match-v1')!).world.seed)).toBe(
    'classic-retained',
  );
  expect(errors).toEqual([]);
});

for (const phase of ['headstart', 'search'] as const) {
  test(`legacy Story ${phase} retains its phase and academic progression`, async ({ page }) => {
    const legacy = newGame('legacy-story-search', 20, 'seeker');
    prepareSpaceTraining(legacy, 'story', 'seeker', 0);
    startRound(legacy);
    legacy.phase = phase;
    legacy.time = legacy.searchAt = legacy.phaseAt = phase === 'search' ? 130 : 30;
    legacy.training!.workshop = {
      round: legacy.round,
      alloy: 0,
      wire: 0,
      kits: 0,
      searched: ['0:space-alloy', '0:space-wire'],
    };
    legacy.committed = 9;
    legacy.actors[1].station = 9;
    legacy.actors.forEach((actor) => (actor.nextThink = 1e9));
    await page.goto('/');
    await page.locator('#save-file').setInputFiles({
      name: 'legacy-story.json',
      mimeType: 'application/json',
      buffer: Buffer.from(serialize(legacy)),
    });
    await expect(page.locator('.pocket-phase')).toHaveText(phase === 'search' ? 'Search' : 'Crew hiding');
    await page.keyboard.press('F1');
    await page.locator('[data-academy=test]').click();
    const a = createAssessment(freshProgress(), 'seeker', 0);
    for (const q of a.questions) {
      await page.locator('.ac-answers button').filter({ hasText: q.correct }).click();
      await page.locator('[data-academy=test-next]').click();
    }
    await expect(page.locator('.ac-console')).toContainText('Independent mastery recorded');
    await page.locator('[data-academy=next-chapter]').click();
    await expect(page.locator('.ac-console h2')).toHaveText('Your Role, Your Tools');
    await page.keyboard.press('Escape');
    await expect(page.locator('#space-learning-objective')).toHaveAttribute(
      'aria-label',
      /Assignment 2: Your Role, Your Tools/,
    );
    await page.keyboard.press('F1');
    await expect(page.locator('.ac-console h2')).toHaveText('Your Role, Your Tools');
    const p = await page.evaluate(() => JSON.parse(localStorage.getItem('last-stop-academy-v1')!));
    expect(p.fieldPractice.seeker.legacy).toBe(true);
    expect(p.completed.seeker[0]).toBeTruthy();
    expect(p.completed.hider[0]).toBeUndefined();
  });
}

test('a location clue arrives directly without an unrelated training interruption', async ({ page }) => {
  const s = newGame('academy-clue-context', 20, 'seeker');
  prepareSpaceTraining(s, 'free', 'seeker', 0);
  startRound(s);
  s.phase = 'search';
  s.time = s.searchAt = s.phaseAt = 130;
  s.committed = 9;
  s.hand = []; // This check follows one request; reaction-card redirection is tested separately.
  s.actors.forEach((a) => (a.nextThink = 1e9));
  s.actors[1].station = 9;
  await page.goto('/');
  await page
    .locator('#save-file')
    .setInputFiles({ name: 'clue.json', mimeType: 'application/json', buffer: Buffer.from(serialize(s)) });
  await expect(page.locator('body')).toHaveClass(/space-ready/);
  await page.locator('.pocket-loadout [data-action=questions]').click();
  const request = page.locator('#overlay [data-action=ask]:enabled').first();
  const title = await page.locator('.selected-radio-question').textContent();
  await request.click();
  await expect(page.locator('#academy')).toBeHidden();
  await expect(page.locator('.notebook-reader')).toContainText(title!);
  await expect(page.locator('.verified-answer')).not.toBeEmpty();
  await page.screenshot({ path: 'artifacts/space-received-clue.png', animations: 'disabled' });
  await page.keyboard.press('Escape');
  await menuAction(page, 'save');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('last-stop-space-training-v1')!));
  expect(saved.pending).toBeNull();
  expect(saved.evidence.at(-1).question).toBe(title);
});

test('hider prepares and sends the truthful reply without an unrelated quiz', async ({ page }) => {
  const s = newGame('space-hider-browser', 20, 'hider');
  prepareSpaceTraining(s, 'free', 'hider', 0);
  startRound(s);
  s.phase = 'search';
  s.time = 130;
  s.phaseAt = 130;
  s.searchAt = 130;
  s.committed = 2;
  s.actors[0].station = 2;
  const p = s.world.stations[2].local.platform;
  s.actors[0].x = p.x;
  s.actors[0].y = p.y;
  const questionId = 'match-kind';
  // Choose a legal question from the shared question menu by using its actual API.
  const { QUESTIONS } = await import('../../src/questions');
  const question = QUESTIONS.find((q) => !ask(s, q.id, 1));
  expect(question).toBeTruthy();
  void questionId;
  await page.goto('/');
  await page
    .locator('#save-file')
    .setInputFiles({ name: 'space.json', mimeType: 'application/json', buffer: Buffer.from(serialize(s)) });
  await expect(page.locator('#academy')).toBeHidden();
  await expect(page.locator('[data-action=prepare-answer]')).toBeVisible();
  await page.locator('[data-action=prepare-answer]').click();
  await expect(page.locator('.reply-value')).not.toHaveText('—');
  await page.getByRole('button', { name: 'Send reply', exact: true }).click();
  await expect(page.locator('.reward-body')).toBeVisible();
});

test('terminal supports enlarged text, reduced motion and unknown questions', async ({ page }) => {
  await page.setViewportSize({ width: 880, height: 700 });
  await page.goto('/');
  await expect(page.locator('.ac-game-title')).toBeVisible();
  await page.locator('[data-academy=free]').click();
  await page.keyboard.press('F1');
  await page.locator('[data-academy=settings]').click();
  await page.locator('[name=academy-motion]').check();
  await page.locator('[name=academy-scale]').selectOption('1.4');
  await expect(page.locator('#academy')).toHaveClass(/ac-reduced/);
  await page.locator('[data-academy=ask]').click();
  await page.locator('#ac-question-input').fill('What is the moon made of?');
  await page.locator('#academy-ask button[type=submit]').click();
  await expect(page.locator('.ac-answer-results')).toContainText('No supported answer');
  await page.screenshot({ path: 'artifacts/space-compact.png', animations: 'disabled' });
  expect(await page.locator('.ac-console').evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
  await page.keyboard.press('Escape');
  await page.keyboard.press('F2');
  await expect(page.locator('#academy')).toHaveClass(/ac-reduced/);
  await expect(page.locator('#academy')).toHaveCSS('--ac-scale', '1.4');
});

test('training decisions stay in view and secondary options remain reachable at enlarged text', async ({
  page,
}) => {
  await page.setViewportSize({ width: 880, height: 700 });
  await page.goto('/');
  await expect(page.locator('.ac-game-title')).toBeVisible();
  await expect(page.locator('[data-academy=resume]')).toHaveCount(0);
  await expect(page.locator('.ac-new-assignment .ac-title-actions .ac-primary')).toContainText('START TRAINING');
  await expect(page.locator('[name=academy-track]')).toBeHidden();
  await page.locator('[data-academy=title-options]').click();
  await expect(page.locator('[name=academy-track]')).toBeVisible();
  await page.locator('[name=academy-track]').selectOption('casework');
  await expect(page.locator('[name=academy-track]')).toHaveValue('casework');
  await page.locator('[data-academy=title-play]').click();
  await page.locator('[data-academy=free]').click();
  await expect(page.getByRole('button', { name: 'Field manual', exact: true })).toBeVisible();
  await page.keyboard.press('F1');
  await page.locator('[data-academy=settings]').click();
  await page.locator('[name=academy-scale]').selectOption('1.4');
  await page.locator('[data-academy=briefing]').click();
  await expect(page.locator('.ac-console-actions .ac-primary')).toHaveText('PRACTICE ASSIGNMENT');
  await page.locator('[data-academy=practice]').click();
  const assertFits = async () => {
    const bounds = await page.locator('.ac-console-body').evaluate((el) => ({
      height: el.clientHeight,
      content: el.scrollHeight,
      width: el.clientWidth,
      contentWidth: el.scrollWidth,
    }));
    expect(bounds.content).toBeLessThanOrEqual(bounds.height + 1);
    expect(bounds.contentWidth).toBeLessThanOrEqual(bounds.width + 1);
  };
  await assertFits();
  await page
    .locator('.ac-answers button')
    .filter({ hasText: CHAPTERS[0].procedure.steps[0].alternatives[0] })
    .click();
  await page.screenshot({ path: 'artifacts/space-distilled-retry.png', animations: 'disabled' });
  await assertFits();
  await expect(page.locator('[data-academy=retry]')).toBeInViewport();
  await page.locator('[data-academy=retry]').click();
  await page
    .locator('.ac-answers button')
    .filter({ hasText: CHAPTERS[0].procedure.steps[0].correct })
    .click();
  await assertFits();
  await expect(page.locator('[data-academy=practice-next]')).toBeInViewport();
  await page.screenshot({ path: 'artifacts/space-distilled-practice.png', animations: 'disabled' });
  await page.locator('[data-academy=practice-next]').click();
  await page.locator('[data-academy=briefing]').click();
  await page.locator('[data-academy=test]').click();
  const assessment = createAssessment(freshProgress(), 'seeker', 0);
  await assertFits();
  await page.locator('.ac-answers button').filter({ hasText: assessment.questions[0].correct }).click();
  await assertFits();
  await expect(page.locator('[data-academy=test-next]')).toBeInViewport();
  await page.screenshot({ path: 'artifacts/space-distilled-assessment.png', animations: 'disabled' });
  await page.locator('[data-academy=briefing]').click();
  await page.locator('[data-academy=log]').click();
  await expect(page.locator('.ac-record-table tbody tr')).toHaveCount(10);
  expect(await page.locator('.ac-console-body').evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(
    true,
  );
  await page.locator('[data-academy=files]').scrollIntoViewIfNeeded();
  await expect(page.locator('[data-academy=files]')).toBeInViewport();
  await page.screenshot({ path: 'artifacts/space-distilled-record.png', animations: 'disabled' });
  await page.locator('[data-academy=files]').click();
  await expect(page.locator('.ac-terminal-tabs [data-academy=log]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#academy-import')).toBeInViewport();
  await expect(page.locator('[data-academy=export]')).toBeInViewport();
  await page.keyboard.press('Escape');
  await menuAction(page, 'new-menu');
  if (await page.getByRole('dialog', { name: 'New journey', exact: true }).isVisible())
    await page.keyboard.press('Escape');
  await expect(page.locator('.ac-game-title')).toBeVisible();
  await expect(page.locator('.ac-saved-assignment .ac-primary')).toContainText('CONTINUE TRAINING');
  await page.screenshot({ path: 'artifacts/space-distilled-title-compact.png', animations: 'disabled' });
  const titleFit = await page.locator('.ac-game-title').evaluate((el) => ({
    height: el.clientHeight,
    scroll: el.scrollHeight,
    children: Array.from(el.querySelector('.ac-game-menu')!.children).map((child) => ({
      class: child.className,
      height: child.getBoundingClientRect().height,
      top: child.getBoundingClientRect().top,
    })),
  }));
  expect(titleFit.scroll, JSON.stringify(titleFit)).toBeLessThanOrEqual(titleFit.height + 1);
});

test('station compartments keep their art local and cargo doors remain walkable', async ({ page }) => {
  test.setTimeout(60000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const state = newGame('station-compartment-check', 20, 'seeker');
  prepareSpaceTraining(state, 'free', 'seeker', 0);
  startRound(state);
  state.phase = 'search';
  state.time = state.phaseAt = state.searchAt = 130;
  state.actors.forEach((actor) => (actor.nextThink = 1e9));
  const deck = state.world.stations[state.start].local;
  const actor = state.actors[0];
  Object.assign(actor, deck.buildings[1].door);
  actor.inside = null;
  await page.goto('/');
  const load = async () => {
    await page.locator('#save-file').setInputFiles({
      name: 'station-check.json',
      mimeType: 'application/json',
      buffer: Buffer.from(serialize(state)),
    });
    await expect(page.locator('body')).toHaveClass(/space-ready/, { timeout: 15000 });
    await page.waitForTimeout(300);
  };
  await load();
  await page.keyboard.down('KeyA');
  await expect(page.locator('#location')).toContainText('Cargo bay');
  await page.keyboard.up('KeyA');
  await menuAction(page, 'save');
  const walked = await page.evaluate(() => JSON.parse(localStorage.getItem('last-stop-space-training-v1')!));
  expect(walked.actors[0].inside).toBe(1);
  expect(walked.actors[0].x).toBeLessThan(deck.buildings[1].door.x);
  await page.keyboard.press('Escape');
  for (const [i, name] of ['archive', 'cargo', 'berths', 'operations', 'workshop'].entries()) {
    Object.assign(actor, deck.buildings[i].interior);
    actor.inside = i;
    await load();
    await page.screenshot({ path: 'artifacts/station-' + name + '.png', animations: 'disabled' });
  }
  Object.assign(actor, deck.scenic);
  actor.inside = null;
  await load();
  await page.screenshot({ path: 'artifacts/station-observation.png', animations: 'disabled' });
  for (const asset of [
    'wall-full.png',
    'floor-plating.png',
    'crate-icon.png',
    'furniture-bed.png',
    'ATTRIBUTION.html',
  ])
    expect((await page.request.get('/art/space/station-kit/' + asset)).ok()).toBe(true);
  expect(errors).toEqual([]);
});
