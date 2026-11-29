import { test, expect, menuAction } from './fixtures';
import { newGame, startRound, serialize } from '../../src/simulation';
import { prepareSpaceTraining } from '../../src/space-training';
import type { State } from '../../src/types';

test('salvage, assembly and a saved two-way maintenance shortcut work through E and the HUD', async ({
  page,
}) => {
  test.setTimeout(90000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  let state = newGame('workshop-browser', 20, 'seeker');
  prepareSpaceTraining(state, 'free', 'seeker', 0);
  startRound(state);
  state.phase = 'search';
  state.time = state.phaseAt = state.searchAt = 130;
  state.committed = 2;
  state.actors.forEach((a) => (a.nextThink = 1e9));
  for (const a of state.actors.slice(1)) {
    a.station = 2;
    Object.assign(a, state.world.stations[2].local.platform);
  }
  await page.goto('/');
  const save = async () => {
    await menuAction(page, 'save');
    state = (await page.evaluate(() =>
      JSON.parse(localStorage.getItem('last-stop-space-training-v1')!),
    )) as State;
    await expect(page.locator('.tool-drawer')).toBeHidden();
  };
  const loadAt = async (id: string) => {
    const f = state.world.stations[state.actors[0].station].local.features!.find((f) => f.id === id)!;
    Object.assign(state.actors[0], { x: f.x, y: f.y, inside: f.building ?? null, path: [] });
    state.time += 2;
    await page.locator('#save-file').setInputFiles({
      name: 'workshop.json',
      mimeType: 'application/json',
      buffer: Buffer.from(serialize(state)),
    });
    await expect(page.locator('body')).toHaveClass(/space-ready/, { timeout: 30000 });
    await page.waitForTimeout(300);
  };
  await loadAt('space-workbench');
  await expect(
    page.getByRole('button', { name: 'Assemble kit workshop assembly bench', exact: true }),
  ).toBeVisible();
  await page.keyboard.press('KeyE');
  await expect(page.locator('.deck-tools [data-action=orbital-workshop]')).toHaveAttribute(
    'title',
    /Alloy 0 · Wire 0/,
  );
  await save();
  for (const [id, label] of [
    ['space-alloy', 'cargo alloy bin'],
    ['space-wire', 'archive wire drawer'],
  ]) {
    await loadAt(id);
    await expect(page.getByRole('button', { name: 'Collect ' + label, exact: true })).toBeVisible();
    await page.keyboard.press('KeyE');
    await expect(page.locator('.deck-tools [data-action=orbital-workshop]')).toHaveAttribute(
      'title',
      new RegExp(id === 'space-alloy' ? 'Alloy 1' : 'Wire 1'),
    );
    await save();
  }
  await loadAt('space-workbench');
  await page.keyboard.press('KeyE');
  await expect(page.locator('.deck-tools [data-action=orbital-workshop] em')).toHaveText('1');
  await page.screenshot({ path: 'artifacts/station-workshop-crafting.png', animations: 'disabled' });
  await save();
  await loadAt('space-hatch-cargo');
  await expect(page.getByRole('button', { name: 'Bypass maintenance hatch', exact: true })).toBeVisible();
  await page.screenshot({ path: 'artifacts/station-hatch-closed.png', animations: 'disabled' });
  await page.keyboard.press('KeyE');
  await expect(page.locator('.deck-tools [data-action=orbital-workshop] em')).toHaveText('0');
  await page.waitForTimeout(1300);
  await save();
  expect(state.actors[0].inside).toBe(2);
  expect(
    state.world.stations[0].local
      .features!.filter((f) => f.id.startsWith('space-hatch'))
      .every((f) => f.open),
  ).toBe(true);
  await page.screenshot({ path: 'artifacts/station-hatch-open.png', animations: 'disabled' });
  await page.reload();
  await loadAt('space-hatch-crew');
  await expect(page.getByRole('button', { name: 'Use maintenance hatch', exact: true })).toBeVisible();
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(1300);
  await save();
  expect(state.actors[0].inside).toBe(1);
  expect(state.training!.workshop!.kits).toBe(0);
  await page.setViewportSize({ width: 880, height: 700 });
  await expect(page.locator('.deck-tools [data-action=orbital-workshop]')).toBeInViewport();
  expect(errors).toEqual([]);
});
