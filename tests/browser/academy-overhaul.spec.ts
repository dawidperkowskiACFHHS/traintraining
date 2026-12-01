import { test, expect, type Page } from './fixtures';
import { FIELD_COURSES } from '../../src/academy-field-training';
import { adventureDeck, HUB_OBJECTS, ICCM_OBJECTS } from '../../src/academy-adventure-world';
import { freshAdventure, decide, openRecord, observe, startAttempt } from '../../src/academy-adventure-state';
import { scenario } from '../../src/academy-adventure-content';

test.setTimeout(180000);
async function start(page: Page) {
  await page.goto('/');
  await page.locator('[data-academy=select-academy]').click();
  await page.locator('[data-academy=menu-new]').click();
  await expect(page.locator('#adventure-world canvas')).toHaveAttribute('aria-label', /Walkable/);
}
async function go(page: Page, id: string) {
  if (await page.locator('.av-dialog').isVisible()) await page.keyboard.press('Escape');
  await page.keyboard.press('KeyM');
  await page.locator(`[data-av=navigate][data-value="${id}"]`).click();
  if (id === 'dock') await expect(page.locator('.av-travel')).toBeVisible({ timeout: 15000 });
  else await expect(page.locator('.av-dialog')).toBeVisible({ timeout: 15000 });
}
async function record(page: Page, index: number) {
  const r = page.locator(`[data-av=record][data-value="${index}"]`);
  if (!(await r.isVisible())) await page.locator('.av-compare-records>summary').click();
  await r.click();
}
async function recordsStart(page: Page) {
  await go(page, 'mission');
  await page.locator('[data-av=choice][data-value=iccm]').click();
  await go(page, 'dock');
  await page.locator('[data-av=skip-travel]').click();
  await go(page, 'sources');
  await page.locator('[data-av=choice][data-value=referral-guide]').click();
  await go(page, 'records');
  await record(page, 1);
  await page.locator('[data-av=confirm]').click();
  await page.locator('[data-av=next-task]').click();
}

for (const scale of [1, 1.4])
  test(`recovers the recorded failure with visible facts at ${scale * 100}% text`, async ({ page }, info) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.setViewportSize(scale === 1 ? { width: 1440, height: 1000 } : { width: 880, height: 700 });
    await start(page);
    if (scale !== 1) {
      await page.keyboard.press('Escape');
      await page.locator(`[data-setting=textScale][value="${scale}"]`).check();
      await page.keyboard.press('Escape');
    }
    await recordsStart(page);
    await expect(page.locator('.av-status')).toContainText('Not sent');
    await expect(page.locator('.av-confirmed')).toContainText('Confirmed target');
    await expect(page.locator('[data-av=record-pane]')).toHaveCount(0);
    await page.locator('[name=evidence][value=saved-icon]').check();
    await page.locator('[data-av=evidence]').click();
    await expect(page.locator('.av-correction')).toContainText('saved icon');
    await page.locator('[name=evidence][value=saved-icon]').uncheck();
    await expect(page.locator('.av-correction')).toHaveCount(0);
    await page.locator('[name=evidence][value=handoff-missing]').check();
    await page.locator('[data-av=evidence]').click();
    await expect(page.locator('.av-correction')).not.toContainText('saved icon');
    await page.locator('.av-correction [data-av=recover][data-value=status]').click();
    await expect(page.locator('.av-status')).toBeFocused();
    await page.locator('[name=evidence][value=not-sent]').check();
    await record(page, 2);
    await expect(page.locator('.av-confirmed')).toContainText('Practice record 2');
    await expect(page.locator('.av-record-detail h3')).toContainText('Comparing');
    await page.locator('[data-av=evidence]').click();
    await expect(page.locator('.av-correction')).toContainText('comparison file');
    await page.locator('.av-correction [data-av=recover][data-value=target]').click();
    await expect(page.locator('.av-record-detail h3')).toContainText('Practice record 2');
    await page.keyboard.press('Escape');
    await page.keyboard.down('ArrowRight');
    await page.waitForTimeout(250);
    await page.keyboard.up('ArrowRight');
    await go(page, 'records');
    await page.reload();
    await page.locator('[data-academy=select-academy]').click();
    await page.locator('[data-academy=menu-continue]').click();
    await expect(page.locator('.av-status')).toContainText('Not sent');
    await expect(page.locator('[name=evidence][value=not-sent]')).toBeChecked();
    await expect(page.locator('[name=evidence][value=handoff-missing]')).toBeChecked();
    await page.screenshot({ path: info.outputPath(`recorded-recovery-${scale}.png`) });
    await page.locator('[data-av=evidence]').click();
    await expect(page.locator('.av-dialog')).toBeHidden();
    await expect(page.locator('.av-toast')).toContainText('Practice door opened');
    expect(
      await page.evaluate(() => JSON.parse(localStorage.getItem('orrbit-academy-adventure-v1')!).completed),
    ).toContain('R03');
    expect(errors).toEqual([]);
  });

test('keeps updates in the pause menu and makes the manifest genuinely usable', async ({ page }, info) => {
  await start(page);
  await page.evaluate(() => {
    const b = document.createElement('button');
    b.className = 'update-banner';
    b.textContent = 'Update ready';
    b.onclick = () => {
      document.body.dataset.updateClicked = 'saved';
    };
    document.body.append(b);
    window.dispatchEvent(new Event('game-update-ready'));
  });
  await expect(page.locator('.update-banner')).toBeHidden();
  await go(page, 'manifest');
  await expect(page.locator('#av-dialog-title')).toHaveText('Assignment brief');
  await page.screenshot({ path: info.outputPath('manifest.png') });
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-av=install-update]')).toBeVisible();
  await expect(page.locator('.update-banner')).toBeHidden();
  await page.locator('[data-av=install-update]').click();
  expect(await page.locator('body').getAttribute('data-update-clicked')).toBe('saved');
  expect(await page.evaluate(() => !!localStorage.getItem('orrbit-academy-adventure-v1'))).toBe(true);
});

test('plays all thirteen document-based work tickets and resumes their practice record', async ({
  page,
}, info) => {
  await start(page);
  await go(page, 'library');
  await expect(page.locator('#av-dialog-title')).toHaveText('Field assignments');
  await page.screenshot({ path: info.outputPath('field-assignments.png') });
  for (const course of FIELD_COURSES) {
    await page.locator(`[data-av=field-course][data-value="${course.id}"]`).click();
    for (const q of course.exercises) {
      await expect(page.locator('.av-field-lesson')).toContainText(q.lesson);
      await page.locator('[data-av=field-start]').click();
      if (q.kind === 'route') {
        const wrong = q.options.find((o) => !q.correct.includes(o.id))!;
        await page.locator(`[data-av=field-choice][data-value="${wrong.id}"]`).click();
        await expect(page.locator('.av-correction')).toBeVisible();
        await page.locator(`[data-av=field-choice][data-value="${q.correct[0]}"]`).click();
      } else {
        for (let i = 0; i < q.correct.length; i++) {
          const label = q.options.find((o) => o.id === q.correct[i])!.label;
          const current = await page.locator('.av-sequence li>span:nth-child(2)').allTextContents();
          let at = current.indexOf(label);
          while (at > i) {
            await page.locator(`[data-av=field-move][data-value="${at},-1"]`).click();
            at--;
          }
        }
        await page.locator('[data-av=field-check]').click();
      }
      await expect(page.locator('.av-field-result')).toContainText(q.result);
      await page.locator('[data-av=field-next]').click();
    }
  }
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('orrbit-academy-adventure-v1')!));
  expect(saved.fieldTraining.completed).toHaveLength(13);
  expect(saved.completed).toHaveLength(0);
  expect(saved.history).toHaveLength(0);
  await page.screenshot({ path: info.outputPath('field-practice-complete.png') });
  await page.reload();
  await page.locator('[data-academy=select-academy]').click();
  await page.locator('[data-academy=menu-continue]').click();
  await expect(page.locator('.av-course-list')).toContainText('4 / 4 practiced');
});

test('new station fixtures and actors have clear approaches without overlapping footprints', async () => {
  for (const [location, list] of [
    ['hub', HUB_OBJECTS],
    ['iccm', ICCM_OBJECTS],
  ] as const) {
    const t = adventureDeck(location),
      occupied = new Set<string>();
    for (const p of t.props)
      for (let y = p.y; y < p.y + (p.h ?? 1); y++)
        for (let x = p.x; x < p.x + (p.w ?? 1); x++) {
          const key = `${x},${y}`;
          expect(occupied.has(key), `${location}: overlapping furnishing ${key}`).toBe(false);
          occupied.add(key);
        }
    for (const o of list) {
      expect(occupied.has(`${Math.floor(o.x)},${Math.floor(o.y)}`), `${o.id} approach inside furniture`).toBe(
        false,
      );
      if (o.actor) {
        expect(
          occupied.has(`${Math.floor(o.actor.x)},${Math.floor(o.actor.y)}`),
          `${o.id} actor inside furniture`,
        ).toBe(false);
        expect(Math.hypot(o.x - o.actor.x, o.y - o.actor.y)).toBeGreaterThan(0.8);
      }
    }
  }
});

test('applies the same assistance boundary when a worked field ticket is opened from the journal', async ({
  page,
}) => {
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
  startAttempt(s);
  s.location = 'iccm';
  s.player = { x: 23.5, y: 10.5, facing: 0 };
  s.pet = { x: 25.5, y: 10.5, facing: 0 };
  s.view.panel = 'journal';
  s.view.journalTab = 'resources';
  await page.addInitScript((raw) => {
    if (!localStorage.getItem('orrbit-academy-adventure-v1'))
      localStorage.setItem('orrbit-academy-adventure-v1', raw);
  }, JSON.stringify(s));
  await page.goto('/');
  await page.locator('[data-academy=select-academy]').click();
  await page.locator('[data-academy=menu-continue]').click();
  await page.locator('[data-av=field]').click();
  await page.locator('[data-av=field-course][data-value=iccm]').click();
  expect(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem('orrbit-academy-adventure-v1')!).attempt.eligibility,
    ),
  ).toBe('independent');
  await page.locator('[data-av=field-start]').click();
  await page.locator('[data-av=field-choice][data-value=portal]').click();
  await expect(
    page.getByText('The next worked example records supported assistance', { exact: false }),
  ).toBeVisible();
  await page.locator('[data-av=field-next]').click();
  await expect(page.locator('.av-assistance-note')).toContainText('Supported practice');
  await page.reload();
  await page.locator('[data-academy=select-academy]').click();
  await page.locator('[data-academy=menu-continue]').click();
  await expect(page.locator('.av-assistance-note')).toContainText('Supported practice');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('orrbit-academy-adventure-v1')!));
  expect(saved.attempt.assistance).toContain('Field practice: iccm-profile');
  expect(saved.history).toHaveLength(0);
});
