import { test, expect, menuAction, type Page } from './fixtures';
import { newGame, startRound, serialize } from '../../src/simulation';
import {
  freshAdventure,
  beginTravel,
  decide,
  observe,
  openRecord,
  startAttempt,
  type AdventureState,
} from '../../src/academy-adventure-state';
import { scenario } from '../../src/academy-adventure-content';
test.setTimeout(240_000);
const dialog = (page: Page) => page.locator('.av-dialog');
async function start(page: Page) {
  await page.goto('/');
  await page.locator('[data-academy=select-academy]').click();
  await page.locator('[data-academy=menu-new]').click();
  await expect(page.locator('#adventure-world canvas')).toBeVisible();
  await expect(page.locator('#adventure-world canvas')).toHaveAttribute('aria-label', /Walkable Academy/);
}
async function walk(page: Page, id: string) {
  if (await dialog(page).isVisible()) await page.locator('.av-dialog [data-av=close]').click();
  await page.keyboard.press('KeyM');
  await page.locator(`.av-dialog [data-av=navigate][data-value="${id}"]`).click();
  if (id === 'dock') await expect(page.locator('.av-travel')).toBeVisible({ timeout: 30000 });
  else await expect(dialog(page)).toBeVisible({ timeout: 30000 });
}
async function chooseRecord(page: Page, index: number) {
  if (!(await page.locator(`.av-dialog [data-av=record][data-value="${index}"]`).isVisible()))
    await page.locator('.av-compare-records > summary').click();
  await page.locator(`.av-dialog [data-av=record][data-value="${index}"]`).click();
}
async function identify(page: Page, index: number) {
  await chooseRecord(page, index);
  await page.locator('[data-av=confirm]').click();
}
async function resultDetails(page: Page) {
  if ((await page.locator('[data-av=notifications]').getAttribute('aria-expanded')) === 'false')
    await page.locator('[data-av=notifications]').click();
}
async function guidedPath(page: Page) {
  await walk(page, 'mission');
  await page.locator('[data-av=choice][data-value=iccm]').click();
  await walk(page, 'dock');
  await page.locator('[data-av=skip-travel]').click();
  await walk(page, 'sources');
  await page.locator('[data-av=choice][data-value=referral-guide]').click();
  await walk(page, 'records');
  await identify(page, 1);
  await page.locator('[data-av=next-task]').click();
  await page.locator('[name=evidence][value=not-sent]').check();
  await page.locator('[name=evidence][value=handoff-missing]').check();
  await page.locator('[data-av=evidence]').click();
  await walk(page, 'sequence');
  // verify, send, check, save → check, save, send, verify using select-and-move.
  for (const value of ['2,-1', '1,-1', '3,-1', '2,-1', '3,-1'])
    await page.locator(`[data-av=sequence-move][data-value="${value}"]`).click();
  await page.locator('[data-av=sequence-check]').click();
  await expect(page.locator('.av-feedback')).toContainText('connected');
  await walk(page, 'practice');
  await chooseRecord(page, 1);
  await page.locator('[data-av=send]').click();
  await page.locator('[data-av=notifications]').click();
  await page.locator('[data-av=verify]').click();
  await expect(page.locator('.av-feedback')).toContainText('Dispatch door opened');
}
function prepared() {
  const s = freshAdventure();
  decide(s, 'H01', 'choice', 'iccm');
  decide(s, 'R01', 'choice', 'referral-guide');
  openRecord(s, 'R02', scenario('A-104').targetRecordId);
  observe(s, 'R02', ['subjectId', 'sponsorId', 'existingReferral']);
  decide(s, 'R02', 'confirm');
  s.guided.briefViewed = true;
  observe(s, 'R03', ['status']);
  decide(s, 'R03', 'evidence', ['not-sent', 'handoff-missing']);
  decide(s, 'P01', 'sequence', ['check-records', 'save', 'send', 'verify']);
  decide(s, 'P02', 'send');
  observe(s, 'P02', ['status', 'notifications']);
  decide(s, 'P02', 'verify');
  s.location = 'iccm';
  s.player = { x: 23.5, y: 10.5, facing: 0 };
  s.pet = { x: 25.5, y: 10.5, facing: 3 };
  return s;
}
async function resumeSeed(page: Page, s: AdventureState) {
  await page.addInitScript((raw) => {
    if (!localStorage.getItem('orrbit-academy-adventure-v1'))
      localStorage.setItem('orrbit-academy-adventure-v1', raw);
  }, JSON.stringify(s));
  await page.goto('/');
  await page.locator('[data-academy=select-academy]').click();
  await page.locator('[data-academy=menu-continue]').click();
  await expect(page.locator('#adventure-world canvas')).toBeVisible();
  await expect(page.locator('#adventure-world canvas')).toHaveAttribute('aria-label', /Walkable Academy/);
}

test('uses world Pip dialogue and a small safe restart command window', async ({ page }, testInfo) => {
  const s = freshAdventure();
  await resumeSeed(page, s);
  await expect(page.locator('[data-av=use]')).toBeDisabled();
  await expect(page.locator('[data-av=use]')).toContainText('set destination at flight control');
  // The full-screen camera follows ORRBI; Pip starts two cells to the right at native 3x art scale.
  await page.locator('#adventure-world canvas').click({ position: { x: 912, y: 492 } });
  await expect(page.locator('.av-host-dialogue .av-screen-help')).toBeVisible();
  await expect(page.locator('.av-pip-portrait')).toBeVisible();
  await expect(page.locator('.av-pip-speech')).toContainText('mission console');
  await page.locator('[data-av=hello]').click();
  await expect(page.locator('.av-pip-speech')).toContainText('space otter');
  await expect(page.locator('.av-screen-help .av-attempt')).toHaveCount(0);
  await page.screenshot({ path: testInfo.outputPath('pip-dialogue.png') });
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await page.locator('[data-av=restart]').click();
  const box = await page.locator('.av-screen-restart').boundingBox();
  expect(box!.width).toBeLessThan(600);
  await expect(page.locator('.av-screen-restart')).not.toContainText('Guided practice');
  await expect(page.locator('.av-screen-restart footer')).toHaveCount(0);
  await expect(page.locator('.av-screen-restart [data-av=close].av-primary')).toHaveText('Keep playing');
  await page.screenshot({ path: testInfo.outputPath('restart-command.png') });
});

test('plays the shuttle in the world, resumes flight and reverses boarding at the destination', async ({
  page,
}, testInfo) => {
  const s = freshAdventure();
  decide(s, 'H01', 'choice', 'iccm');
  await resumeSeed(page, s);
  await page.keyboard.press('KeyE');
  await expect(page.locator('[data-journey-phase]')).toHaveText('Boarding with Pip');
  await expect(dialog(page)).toBeHidden();
  await expect(page.locator('.av-travel canvas')).toHaveCount(0);
  await page.screenshot({ path: testInfo.outputPath('boarding-world.png') });
  await expect(page.locator('[data-journey-phase]')).toHaveText('Shuttle in flight', { timeout: 7000 });
  await page.screenshot({ path: testInfo.outputPath('flight-world.png') });
  await page.reload();
  await page.locator('[data-academy=select-academy]').click();
  await page.locator('[data-academy=menu-continue]').click();
  await expect(page.locator('.av-travel')).toBeVisible();
  await expect(page.locator('[data-journey-phase]')).not.toHaveText('Boarding with Pip');
  await expect(page.locator('.av-travel')).toBeHidden({ timeout: 10000 });
  await expect(page.locator('.av-location')).toContainText('Concourse');
  await page.screenshot({ path: testInfo.outputPath('arrival-world.png') });
  await page.keyboard.press('KeyE');
  await expect(page.locator('.av-travel')).toContainText('FLIGHT CONTROL');
  await expect(page.locator('.av-travel')).toBeHidden({ timeout: 12000 });
  await expect(page.locator('.av-location')).toContainText('Flight control');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('orrbit-academy-adventure-v1')!));
  expect(saved.location).toBe('hub');
  expect(saved.events.filter((e: { action: string }) => e.action === 'arrive')).toHaveLength(2);
});

test('resumes a reduced-motion arrival and retains task controls after a mistaken decision', async ({
  page,
}, testInfo) => {
  const s = prepared();
  startAttempt(s);
  s.settings.textScale = 1.4;
  s.settings.reducedMotion = true;
  s.settings.sound = false;
  s.view = { ...s.view, panel: 'task', task: 'F01', detail: null, notifications: false };
  await page.setViewportSize({ width: 880, height: 700 });
  await resumeSeed(page, s);
  await identify(page, 0);
  await expect(page.locator('[data-av=record]')).toHaveCount(3);
  await expect(page.locator('.av-correction')).toContainText('sponsor');
  await expect(page.locator('[data-av=confirm]')).toBeVisible();
  const confirmBox = await page.locator('[data-av=confirm]').boundingBox();
  const bodyBox = await page.locator('.av-dialog-body').boundingBox();
  const dialogBox = await dialog(page).boundingBox();
  expect(dialogBox!.x).toBeGreaterThanOrEqual(10);
  expect(dialogBox!.x + dialogBox!.width).toBeLessThanOrEqual(870);
  const correctionBox = await page.locator('.av-correction').boundingBox();
  expect(correctionBox!.y).toBeGreaterThanOrEqual(bodyBox!.y);
  expect(correctionBox!.y + correctionBox!.height).toBeLessThanOrEqual(bodyBox!.y + bodyBox!.height);
  expect(confirmBox!.y).toBeGreaterThanOrEqual(bodyBox!.y + bodyBox!.height - 1);
  expect(confirmBox!.y + confirmBox!.height).toBeLessThanOrEqual(dialogBox!.y + dialogBox!.height);
  await page.screenshot({ path: testInfo.outputPath('retained-correction-880-140.png') });
  const journey = freshAdventure();
  decide(journey, 'H01', 'choice', 'iccm');
  beginTravel(journey);
  journey.travel!.elapsed = 6.6;
  journey.settings.reducedMotion = true;
  // Seed after the previous document's unload save, which correctly preserves its live session.
  await page.addInitScript(
    (raw) => localStorage.setItem('orrbit-academy-adventure-v1', raw),
    JSON.stringify(journey),
  );
  await page.reload();
  await page.locator('[data-academy=select-academy]').click();
  await page.locator('[data-academy=menu-continue]').click();
  await expect(page.locator('.av-travel')).toBeHidden({ timeout: 6000 });
  await expect(page.locator('.av-location')).toContainText('Concourse');
});
async function fit(page: Page) {
  const bounds = await page.locator('.av-dialog').evaluate((el) => {
    const box = el.getBoundingClientRect();
    return { top: box.top, bottom: box.bottom, height: el.scrollHeight, client: el.clientHeight };
  });
  expect(bounds.top).toBeGreaterThanOrEqual(0);
  expect(bounds.bottom).toBeLessThanOrEqual(700);
  expect(bounds.height).toBeLessThanOrEqual(bounds.client + 1);
  for (const b of await page.locator('.av-dialog button,.av-dialog input,.av-dialog summary').all()) {
    if (await b.isVisible()) await b.scrollIntoViewIfNeeded();
    const box = await b.boundingBox();
    if (box) {
      expect(box.y).toBeGreaterThanOrEqual(0);
      expect(box.y + box.height).toBeLessThanOrEqual(700);
    }
  }
}
test('walks the nine encounters, preserves legacy bytes, resumes verification and earns independent credit', async ({
  page,
}, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => {
    localStorage.setItem('last-stop-space-training-v1', '{"previous":"assignment"}');
    localStorage.setItem('last-stop-academy-v1', '{"previous":"quiz"}');
    localStorage.setItem('last-stop-match-v1', '{"previous":"classic"}');
  });
  await start(page);
  await page.screenshot({ path: testInfo.outputPath('hub-pip.png') });
  await guidedPath(page);
  await walk(page, 'assignment');
  await page.locator('[data-av=accept]').click();
  await identify(page, 2);
  await page.locator('[data-av=next-task]').click();
  await page.locator('[data-av=send]').click();
  await walk(page, 'verification');
  await chooseRecord(page, 2);
  await resultDetails(page);
  await page.reload();
  await page.locator('[data-academy=select-academy]').click();
  await page.locator('[data-academy=menu-continue]').click();
  await expect(page.locator('.av-attempt')).toContainText('Independent attempt');
  await page.locator('[name=evidence][value=current-pending]').check();
  await page.locator('[name=evidence][value=current-notifications]').check();
  await page.screenshot({ path: testInfo.outputPath('verification.png') });
  await page.locator('[data-av=verify]').click();
  await expect(page.locator('#av-dialog-title')).toHaveText('Mission complete');
  await page.screenshot({ path: testInfo.outputPath('pilot-complete.png') });
  const saved = await page.evaluate(() => ({
    adventure: JSON.parse(localStorage.getItem('orrbit-academy-adventure-v1')!),
    legacy: ['last-stop-space-training-v1', 'last-stop-academy-v1', 'last-stop-match-v1'].map((key) =>
      localStorage.getItem(key),
    ),
  }));
  expect(saved.adventure.completed).toHaveLength(9);
  expect(saved.adventure.history[0].result).toBe('independent');
  expect(saved.adventure.phase).toBeUndefined();
  expect(saved.legacy).toEqual([
    '{"previous":"assignment"}',
    '{"previous":"quiz"}',
    '{"previous":"classic"}',
  ]);
  expect(errors).toEqual([]);
});
test('fresh title and keyboard movement expose an accessible Pip and menu', async ({ page }, testInfo) => {
  await start(page);
  await page.keyboard.down('ArrowUp');
  await page.waitForTimeout(350);
  await page.keyboard.up('ArrowUp');
  await page.keyboard.press('KeyH');
  await expect(page.locator('#av-dialog-title')).toHaveText('Pip');
  await page.keyboard.press('Tab');
  await expect(page.locator('[data-av=close]')).toBeFocused();
  await page.locator('[data-av=hello]').click();
  await expect(page.locator('.av-feedback')).toContainText('space otter');
  await page.screenshot({ path: testInfo.outputPath('pip-help.png') });
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await page.locator('[data-setting=textScale][value="1.4"]').check();
  await page.setViewportSize({ width: 880, height: 700 });
  await page.screenshot({ path: testInfo.outputPath('menu-880-140.png') });
  for (const b of await page.locator('.av-dialog button').all()) {
    const box = await b.boundingBox();
    expect(box!.y + box!.height).toBeLessThanOrEqual(700);
  }
});
test('supported B completion recovers into a fresh independent C assignment', async ({ page }, testInfo) => {
  const s = prepared();
  await resumeSeed(page, s);
  await page.keyboard.press('KeyE');
  await page.locator('[data-av=accept]').click();
  await identify(page, 0);
  await expect(page.locator('.av-attempt')).toContainText('Supported practice');
  await expect(page.locator('.av-feedback')).toContainText('sponsor');
  await page.locator('[data-av=resume-task]').click();
  await identify(page, 2);
  await page.locator('[data-av=next-task]').click();
  await page.locator('.av-dialog [data-av=help]').click();
  await page.locator('.av-dialog [data-av=lesson]').click();
  await expect(page.locator('.av-attempt')).toContainText('Supported practice');
  await page.locator('[data-av=lesson-back]').click();
  await page.locator('[data-av=back-help]').click();
  await page.locator('[data-av=send]').click();
  await walk(page, 'verification');
  await chooseRecord(page, 2);
  await resultDetails(page);
  await page.locator('[name=evidence][value=current-pending]').check();
  await page.locator('[name=evidence][value=current-notifications]').check();
  await page.locator('[data-av=verify]').click();
  await expect(page.locator('#av-dialog-title')).toHaveText('Mission complete');
  await page.locator('[data-av=retry]').click();
  await expect(page.locator('.av-attempt')).toContainText('Independent attempt · C-318');
  await expect(page.locator('.av-dialog-body')).not.toContainText('B-207');
  await identify(page, 0);
  await page.locator('[data-av=next-task]').click();
  await page.locator('[data-av=send]').dblclick();
  await walk(page, 'verification');
  await chooseRecord(page, 0);
  await resultDetails(page);
  await page.locator('[name=evidence][value=current-pending]').check();
  await page.locator('[name=evidence][value=current-notifications]').check();
  await page.locator('[data-av=verify]').click();
  const results = await page.evaluate(() =>
    JSON.parse(localStorage.getItem('orrbit-academy-adventure-v1')!).history.map(
      (a: { result: string; work: { scenarioId: string } }) => [a.work.scenarioId, a.result],
    ),
  );
  expect(results).toEqual([
    ['B-207', 'supported'],
    ['C-318', 'independent'],
  ]);
  await page.screenshot({ path: testInfo.outputPath('fresh-retry-complete.png') });
});
test('compact verification, lessons, journal, sources and help retain reachable actions', async ({
  page,
}, testInfo) => {
  const s = prepared();
  startAttempt(s);
  openRecord(s, 'F01', scenario('B-207').targetRecordId);
  observe(s, 'F01', ['subjectId', 'sponsorId', 'existingReferral']);
  decide(s, 'F01', 'confirm');
  decide(s, 'F02', 'send');
  s.player = { x: 27.5, y: 14.5, facing: 0 };
  s.pet = { x: 29.5, y: 14.5, facing: 3 };
  s.settings.textScale = 1.4;
  s.settings.reducedMotion = true;
  s.settings.sound = false;
  s.view = { ...s.view, panel: 'task', task: 'F03', detail: 'result', notifications: true };
  await page.setViewportSize({ width: 880, height: 700 });
  await resumeSeed(page, s);
  await fit(page);
  await page.screenshot({ path: testInfo.outputPath('verification-880-140.png') });
  await page.locator('.av-dialog [data-av=help]').click();
  await fit(page);
  await page.locator('.av-dialog [data-av=lesson]').click();
  await fit(page);
  await page.screenshot({ path: testInfo.outputPath('lesson-880-140.png') });
  await page.locator('[data-av=lesson-text]').click();
  await fit(page);
  await page.locator('.av-dialog [data-av=sources]').click();
  await fit(page);
  await page.screenshot({ path: testInfo.outputPath('sources-880-140.png') });
  await page.keyboard.press('Escape');
  await page.keyboard.press('KeyJ');
  await fit(page);
  await page.screenshot({ path: testInfo.outputPath('journal-880-140.png') });
});
test('storage failure retains session, required offline lesson and export; bad imports retain progress', async ({
  page,
}) => {
  await page.route('https://**/*', (route) => route.abort());
  await page.addInitScript(() => {
    Storage.prototype.setItem = function () {
      throw new DOMException('blocked', 'SecurityError');
    };
  });
  await start(page);
  await expect(page.locator('.av-storage')).toBeVisible();
  await page.keyboard.press('KeyH');
  await page.locator('.av-dialog [data-av=lesson]').click();
  await expect(page.locator('.av-lesson-slide')).toContainText('ORRbit');
  await page.keyboard.press('Escape');
  await page.keyboard.press('KeyJ');
  await page.locator('[data-av=journal-tab][data-value=records]').click();
  await page
    .locator('[name=av-import]')
    .setInputFiles({ name: 'damaged.json', mimeType: 'application/json', buffer: Buffer.from('{bad') });
  await expect(page.locator('.av-feedback')).toContainText('retained');
  const download = page.waitForEvent('download');
  await page.locator('.av-dialog [data-av=export]').click();
  expect((await download).suggestedFilename()).toBe('orrbit-adventure.json');
  await expect(page.locator('.av-dialog-body')).toContainText('Prepared-referral results');
});
test('eligible nudge preserves focus, protected lessons suppress it, and controller focus selects', async ({
  page,
}) => {
  const s = prepared();
  s.nudge.seconds = 89.9;
  s.view = { ...s.view, panel: 'lesson', lesson: 'referral-text' };
  await resumeSeed(page, s);
  await page.waitForTimeout(500);
  await expect(page.locator('.av-nudge,.av-inline-nudge')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await page.keyboard.press('KeyE');
  await expect(page.locator('[data-av=accept]')).toBeVisible();
  await page.locator('[data-av=accept]').focus();
  await page.waitForTimeout(500);
  await expect(page.locator('.av-nudge,.av-inline-nudge')).toBeVisible();
  await expect(page.locator('[data-av=accept]')).toBeFocused();
  await page.locator('[data-av=decline]').click();
  await page.evaluate(() => {
    const buttons = Array.from({ length: 16 }, () => ({ pressed: false, value: 0, touched: false }));
    Object.assign(window, { testPad: { axes: [0, 1], buttons } });
    Object.defineProperty(navigator, 'getGamepads', {
      value: () => [(window as unknown as { testPad: unknown }).testPad],
    });
  });
  await page.waitForTimeout(250);
  expect(await page.locator('.av-dialog button:focus').count()).toBe(1);
  await page.evaluate(() => {
    const p = (window as unknown as { testPad: { axes: number[]; buttons: { pressed: boolean }[] } }).testPad;
    p.axes = [0, 0];
    p.buttons[1].pressed = true;
  });
  await expect(dialog(page)).toBeHidden();
});

test('completes the full release using keyboard alone', async ({ page }) => {
  async function press(selector: string, key = 'Enter') {
    const target = page.locator(selector).first();
    if (selector.startsWith('[data-av=record]') && !(await target.isVisible()))
      await press('.av-compare-records > summary');
    for (let i = 0; i < 70; i++) {
      if (await target.evaluate((el) => el === document.activeElement)) {
        await page.keyboard.press(key);
        return;
      }
      await page.keyboard.press('Tab');
    }
    throw new Error('Keyboard focus did not reach ' + selector);
  }
  async function go(id: string) {
    if (await dialog(page).isVisible()) await page.keyboard.press('Escape');
    await page.keyboard.press('KeyM');
    await press(`[data-av=navigate][data-value="${id}"]`);
    if (id === 'dock') await expect(page.locator('.av-travel')).toBeVisible({ timeout: 30000 });
    else await expect(dialog(page)).toBeVisible({ timeout: 30000 });
  }
  await page.goto('/');
  await press('[data-academy=select-academy]');
  await press('[data-academy=menu-new]');
  await expect(page.locator('#adventure-world canvas')).toBeVisible();
  await go('mission');
  await press('[data-av=choice][data-value=iccm]');
  await go('dock');
  await press('[data-av=skip-travel]');
  await go('sources');
  await press('[data-av=choice][data-value=referral-guide]');
  await go('records');
  await press('[data-av=record][data-value="1"]');
  await press('[data-av=confirm]');
  await press('[data-av=next-task]');

  await press('[name=evidence][value=not-sent]', 'Space');
  await press('[name=evidence][value=handoff-missing]', 'Space');
  await press('[data-av=evidence]');
  await go('sequence');
  for (const value of ['2,-1', '1,-1', '3,-1', '2,-1', '3,-1'])
    await press(`[data-av=sequence-move][data-value="${value}"]`);
  await press('[data-av=sequence-check]');
  await go('practice');
  await press('[data-av=record][data-value="1"]');

  await press('[data-av=send]');
  await press('[data-av=notifications]');
  await press('[data-av=verify]');
  await go('assignment');
  await press('[data-av=accept]');
  await press('[data-av=record][data-value="2"]');
  await press('[data-av=confirm]');
  await press('[data-av=next-task]');
  await press('[data-av=send]');
  await go('verification');
  await press('[data-av=record][data-value="2"]');

  await press('[data-av=notifications]');
  await press('[name=evidence][value=current-pending]', 'Space');
  await press('[name=evidence][value=current-notifications]', 'Space');
  await press('[data-av=verify]');
  await expect(page.locator('#av-dialog-title')).toHaveText('Mission complete');
});

test('renders earned doorways, Pip and the direct shuttle at native zoom and in greyscale', async ({
  page,
}, testInfo) => {
  const s = prepared();
  s.player = { x: 17.5, y: 17.5, facing: 3 };
  s.pet = { x: 17.5, y: 19.5, facing: 0 };
  s.settings.sound = false;
  await resumeSeed(page, s);
  await page.waitForTimeout(600);
  await page.screenshot({ path: testInfo.outputPath('doorways-pip.png') });
  await page.locator('#academy-adventure').evaluate((el) => (el.style.filter = 'grayscale(1)'));
  await page.screenshot({ path: testInfo.outputPath('doorways-values.png') });
  await page.locator('#academy-adventure').evaluate((el) => (el.style.filter = ''));
  await walk(page, 'dock');
  await page.waitForTimeout(1500);
  await page.screenshot({ path: testInfo.outputPath('shuttle-pip.png') });
  await page.locator('[data-av=skip-travel]').click();
  await expect(page.locator('.av-location')).toContainText('Flight control');
});

test('compact practice keeps Send feedback and notification verification in view', async ({
  page,
}, testInfo) => {
  const s = prepared(),
    target = scenario('A-104').targetRecordId;
  s.completed = s.completed.filter((id) => id !== 'P02');
  s.guided.records[target] = {
    saved: true,
    sent: false,
    status: 'Not sent',
    revision: 0,
    viewed: { subjectId: 0, sponsorId: 0, existingReferral: 0 },
  };
  s.player = { x: 8.5, y: 18.5, facing: 2 };
  s.pet = { x: 10.5, y: 18.5, facing: 3 };
  s.settings.textScale = 1.4;
  s.view = { ...s.view, panel: 'task', task: 'P02', detail: 'result', notifications: false };
  await page.setViewportSize({ width: 880, height: 700 });
  await resumeSeed(page, s);
  await page.locator('[data-av=send]').click();
  await fit(page);
  await page.locator('[data-av=notifications]').click();
  await fit(page);
  await page.screenshot({ path: testInfo.outputPath('practice-880-140.png') });
  await page.locator('[data-av=verify]').click();
  await expect(page.locator('.av-feedback')).toContainText('Dispatch door opened');
  await expect(dialog(page)).toBeHidden();
  await expect(page.locator('.av-goal')).toContainText('Accept a new assignment');
});

test('Classic handlers cannot save or consume settings while the adventure is active', async ({ page }) => {
  const classic = newGame('classic-adventure-boundary', 20, 'hider');
  startRound(classic);
  await page.addInitScript((raw) => {
    if (!localStorage.getItem('last-stop-match-v1')) localStorage.setItem('last-stop-match-v1', raw);
  }, serialize(classic));
  await page.goto('/');
  await page.locator('[data-academy=select-classic]').click();
  await page.locator('[data-academy=menu-continue]').click();
  await expect(page.locator('body')).toHaveClass(/town-ready/, { timeout: 15000 });
  await menuAction(page, 'new-menu');
  const before = await page.evaluate(() => localStorage.getItem('last-stop-match-v1'));
  await page.locator('[data-academy=select-academy]').click();
  await page.locator('[data-academy=menu-new]').click();
  await expect(page.locator('#adventure-world canvas')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.locator('[data-setting=textScale][value="1.4"]').check();
  await page.locator('[data-setting=reducedMotion]').check();
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  expect(await page.evaluate(() => localStorage.getItem('last-stop-match-v1'))).toBe(before);
  await page.reload();
  expect(await page.evaluate(() => localStorage.getItem('last-stop-match-v1'))).toBe(before);
  expect(
    await page.evaluate(() => JSON.parse(localStorage.getItem('last-stop-preferences-v1')!).textScale),
  ).toBe(1.4);
});
