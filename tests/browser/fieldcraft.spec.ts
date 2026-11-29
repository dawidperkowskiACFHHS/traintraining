import { test, expect, menuAction, type Page } from './fixtures';
import { newGame, serialize, finishRound } from '../../src/simulation';
import { townFeatures, useFeature } from '../../src/fieldcraft';
import type { State, FeatureKind } from '../../src/types';
import { mkdirSync } from 'node:fs';

async function load(page: Page, s: State) {
  s.actors.forEach((a) => (a.nextThink = 1e9));
  await page.goto('/');
  await page.locator('#save-file').setInputFiles({
    name: 'fieldcraft.json',
    mimeType: 'application/json',
    buffer: Buffer.from(serialize(s)),
  });
  await expect(page.locator('.title-screen')).toHaveCount(0);
}
function arena(kind: FeatureKind = 'wardrobe', seeker = false) {
  const s = newGame('field-browser', 20, seeker ? 'seeker' : 'hider'),
    t = s.world.stations[0].local;
  t.tiles.fill(1);
  t.buildings = [];
  t.props = [];
  t.cover = [];
  t.spots = [{ x: 10.5, y: 10.5 }];
  t.features = [
    {
      id: 'hide',
      kind,
      label:
        kind === 'changing'
          ? 'Changing room'
          : kind === 'booth'
            ? 'Café booth'
            : kind === 'counter'
              ? 'Under counter'
              : 'Wardrobe',
      x: 10.5,
      y: 10.5,
    },
  ];
  s.phase = 'search';
  s.time = s.searchAt = 10;
  s.phaseAt = 0;
  s.committed = 0;
  s.localAt = 10;
  s.locked = true;
  s.actors.forEach((a) =>
    Object.assign(a, { station: 0, x: 10.5 + a.id, y: 10.5, inside: null, nextThink: 1e9 }),
  );
  if (seeker) {
    s.actors[0].x = 11.75;
    s.actors[1].x = 10.5;
    useFeature(s, 'hide', 1);
  }
  return s;
}
async function saveState(page: Page) {
  await menuAction(page, 'save');
  return page.evaluate(() => JSON.parse(localStorage.getItem('last-stop-match-v1')!));
}
test.beforeEach(async ({ page }) => {
  mkdirSync('artifacts/fieldcraft', { recursive: true });
  await page.setViewportSize({ width: 1280, height: 800 });
});
test('hiding objects offer their rules, enter directly, and leave with the hide key', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  for (const kind of ['wardrobe', 'changing', 'booth', 'counter'] as const) {
    await load(page, arena(kind));
    await menuAction(page, 'field');
    await expect(page.locator('.field-object')).toContainText('to inspect');
    await page.locator('[data-action=field-use]').first().click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    expect((await saveState(page)).actors[0].hidingPlace).toBe('hide');
    await page.screenshot({ path: `artifacts/fieldcraft/hiding-${kind}.png` });
    await page.keyboard.press('KeyH');
    expect((await saveState(page)).actors[0].hidingPlace).toBeUndefined();
  }
  expect(errors).toEqual([]);
});
test('a seeker completes a timed inspection before the hider can be tagged', async ({ page }) => {
  await load(page, arena('wardrobe', true));
  await expect(page.locator('#context-prompt')).not.toContainText('Tag');
  await menuAction(page, 'field');
  await page.getByRole('button', { name: 'Inspect wardrobe', exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.waitForTimeout(1000);
  expect((await saveState(page)).actors[1].hiding).toBe(true);
  await expect(page.locator('#context-prompt')).toContainText('Tag', { timeout: 6000 });
  await page.screenshot({ path: 'artifacts/fieldcraft/inspection-found.png' });
  await page.locator('#context-prompt [data-action=interact]').click();
  await expect(page.locator('.capture-banner')).toBeVisible();
});
test('lights, blinds and a real escape window respond from the object panel', async ({ page }) => {
  const s = newGame('objects-browser', 20, 'hider');
  s.phase = 'headstart';
  const t = s.world.stations[0].local;
  for (const kind of ['lights', 'blinds', 'window'] as const) {
    const f = townFeatures(t).find((f) => f.kind === kind)!;
    Object.assign(s.actors[0], { x: f.x, y: f.y, inside: f.building });
    await load(page, s);
    await menuAction(page, 'field');
    const button = page.locator(`[data-action=field-use][data-value="${f.id}"]`);
    await expect(button).toBeVisible();
    await button.click();
    await page.waitForTimeout(kind === 'window' ? 1000 : 100);
    const saved = await saveState(page);
    if (kind === 'lights') expect(saved.world.stations[0].local.buildings[f.building!].lightsOff).toBe(true);
    if (kind === 'blinds')
      expect(saved.world.stations[0].local.buildings[f.building!].blindsClosed).toBe(true);
    if (kind === 'window') {
      expect(saved.world.stations[0].local.features.find((p: { id: string }) => p.id === f.id).open).toBe(
        true,
      );
      expect(saved.actors[0].inside).toBeNull();
    }
    await page.screenshot({ path: `artifacts/fieldcraft/object-${kind}.png` });
  }
});
test('distractions leave a visible local trail and share a cooldown', async ({ page }) => {
  const s = arena();
  s.actors[0].dir = 1;
  await load(page, s);
  await menuAction(page, 'field');
  await page.locator('[data-action=field-tab][data-value=distractions]').click();
  await page.getByRole('button', { name: 'Leave false footprints in front of me' }).click();
  const saved = await saveState(page);
  expect(saved.fieldcraft.trail).toHaveLength(3);
  await menuAction(page, 'field');
  await expect(page.getByRole('button', { name: 'Leave false footprints in front of me' })).toBeDisabled();
  await page.screenshot({ path: 'artifacts/fieldcraft/distractions.png' });
});
test('short challenges are selectable and start with their actual rules', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Short challenges', exact: true }).click();
  await expect(page.locator('.challenge-list article')).toHaveCount(3);
  await page.screenshot({ path: 'artifacts/fieldcraft/challenge-menu.png' });
  await page.getByRole('button', { name: 'Play travel light', exact: true }).click();
  await expect(page.locator('#objective')).toContainText('Travel light');
  await expect(page.locator('#hand .travel-card')).toHaveCount(0);
  await expect(page.locator('.hud-role strong')).toHaveText('HIDER');
  await page.screenshot({ path: 'artifacts/fieldcraft/challenge-playing.png' });
  await page.goto('/');
  await page.getByRole('button', { name: 'Short challenges', exact: true }).click();
  await page.getByRole('button', { name: 'Play three questions, one hider', exact: true }).click();
  await expect(page.locator('#objective')).toContainText('3 districts left');
  await expect(page.locator('.hud-role strong')).toHaveText('SEEKER');
  await page.goto('/');
  await page.getByRole('button', { name: 'Short challenges', exact: true }).click();
  await page.getByRole('button', { name: 'Play escape the shopping district', exact: true }).click();
  await expect(page.locator('#objective')).toContainText('Open a window or back door');
});

test('a thrown noisemaker works on open ground and preserves the evidence set', async ({ page }) => {
  const s = arena();
  await load(page, s);
  await menuAction(page, 'field');
  await page.locator('[data-action=field-tab][data-value=distractions]').click();
  await page.getByRole('button', { name: 'Throw east', exact: true }).click();
  const saved = await saveState(page);
  expect(saved.fieldcraft.noises.some((n: { decoy?: boolean }) => n.decoy)).toBe(true);
  expect(saved.candidates).toEqual(s.candidates);
  expect(saved.evidence).toEqual(s.evidence);
  await page.screenshot({ path: 'artifacts/fieldcraft/noisemaker.png' });
});

test('a shopping service passage leads physically out to the courtyard', async ({ page }) => {
  const s = newGame('service-browser', 20, 'hider');
  s.phase = 'headstart';
  const f = townFeatures(s.world.stations[0].local).find((f) => f.kind === 'corridor')!;
  Object.assign(s.actors[0], { x: f.x, y: f.y, inside: f.building });
  await load(page, s);
  await menuAction(page, 'field');
  await page.getByRole('button', { name: 'Use service passage', exact: true }).click();
  await page.waitForTimeout(1000);
  expect((await saveState(page)).actors[0].inside).toBeNull();
  await page.screenshot({ path: 'artifacts/fieldcraft/service-passage.png' });
});

test('large text and reduced motion keep the object choices within the viewport', async ({ page }) => {
  const s = newGame('large-field-menu', 20, 'hider');
  s.phase = 'headstart';
  s.settings.textScale = 1.4;
  s.settings.reducedMotion = true;
  const f = townFeatures(s.world.stations[0].local).find((f) => f.kind === 'booth')!;
  Object.assign(s.actors[0], { x: f.x, y: f.y, inside: f.building });
  await page.setViewportSize({ width: 880, height: 700 });
  await load(page, s);
  await menuAction(page, 'field');
  const rect = (await page.getByRole('dialog', { name: 'Nearby objects' }).boundingBox())!;
  expect(rect.x).toBeGreaterThanOrEqual(0);
  expect(rect.y).toBeGreaterThanOrEqual(0);
  expect(rect.width).toBeLessThanOrEqual(880);
  expect(rect.height).toBeLessThanOrEqual(700);
  await page.screenshot({ path: 'artifacts/fieldcraft/large-text-objects.png' });
  await page.locator('[data-action=field-use]').first().click();
  expect((await saveState(page)).actors[0].hidingPlace).toBe(f.id);
});

test('local ambience has its own audible signal and respects the ambience mixer', async ({ page }) => {
  await page.addInitScript(() => {
    const Original = window.AudioContext;
    window.AudioContext = class extends Original {
      constructor(...args: ConstructorParameters<typeof AudioContext>) {
        super(...args);
        const create = this.createGain.bind(this);
        let index = 0;
        this.createGain = () => {
          const g = create();
          if (index++ === 4) {
            const meter = this.createAnalyser();
            meter.fftSize = 2048;
            g.connect(meter);
            (window as unknown as { localMeter: AnalyserNode }).localMeter = meter;
          }
          return g;
        };
      }
    };
  });
  const s = newGame('cafe-sound-check', 20, 'hider');
  s.phase = 'headstart';
  s.settings.musicVolume = 0;
  s.settings.effectsVolume = 0;
  s.settings.ambienceVolume = 1;
  s.settings.masterVolume = 1;
  const f = townFeatures(s.world.stations[0].local).find((f) => f.kind === 'booth')!;
  Object.assign(s.actors[0], { x: f.x, y: f.y, inside: f.building });
  await load(page, s);
  await page.keyboard.press('Shift');
  const energy = () =>
    page.evaluate(() => {
      const meter = (window as unknown as { localMeter: AnalyserNode }).localMeter;
      if (!meter) return 0;
      const data = new Float32Array(meter.fftSize);
      meter.getFloatTimeDomainData(data);
      return Math.sqrt(data.reduce((sum, n) => sum + n * n, 0) / data.length);
    });
  await expect.poll(energy, { timeout: 8000 }).toBeGreaterThan(0.00001);
  await menuAction(page, 'settings');
  await page.locator('[data-action=settings-tab][data-value=sound]').click();
  await page.getByRole('slider', { name: 'Ambience volume', exact: true }).fill('0');
  await page.getByRole('button', { name: 'Close panel', exact: true }).click();
  await page.waitForTimeout(3200);
  expect(await energy()).toBeLessThan(0.00001);
});
test('active curse choices give immediate feedback and progress on the running clock', async ({ page }) => {
  const s = arena('wardrobe', true);
  s.actors[1].hiding = false;
  s.actors[1].hidingPlace = undefined;
  s.actors[1].station = 2;
  s.effects = [
    {
      card: 1,
      slot: 'investigation',
      until: 100,
      target: { station: 0, x: s.actors[0].x, y: s.actors[0].y },
      progress: 0,
      charges: 0,
      cleared: false,
    },
  ];
  await load(page, s);
  await expect(page.locator('#context-prompt .curse-task')).toBeVisible();
  await page.locator('#context-prompt [data-action=curse-beat][data-value="0"]').click();
  await expect(page.locator('#context-prompt .curse-task')).toContainText('Check south rivet');
  await page.screenshot({ path: 'artifacts/fieldcraft/active-errand.png' });
  const saved = await saveState(page);
  expect(saved.effects[0].activity.completed).toBe(1);
  expect(saved.effects[0].progress).toBeGreaterThan(2);
});
test('replay explains the largest clue and exposure, and timestamps navigate the timeline', async ({
  page,
}) => {
  const s = arena();
  s.evidence = [
    {
      time: 12,
      question: 'A test clue',
      answer: 'North',
      category: 'Matching',
      origin: 0,
      previous: 0,
      excluded: [1, 2, 3],
      anchor: 'district',
    },
  ];
  s.events.push({
    time: 13,
    type: 'sighting',
    text: 'Seen beside the café window',
    actor: 1,
    station: 0,
    x: 11.5,
    y: 10.5,
  });
  s.time = 15;
  finishRound(s, 'Tagged by Mira');
  await load(page, s);
  await page.getByText('Review this practice', { exact: true }).click();
  await page.locator('[data-action=replay]').click();
  await expect(page.locator('.capture-breakdown')).toContainText('A test clue');
  await expect(page.locator('.capture-breakdown')).toContainText('Seen beside the café window');
  await expect(page.locator('#replay-event')).toHaveAttribute('aria-valuetext', 'Seen beside the café window');
  await expect(page.locator('#replay-time')).toHaveValue('13');
  await page.screenshot({ path: 'artifacts/fieldcraft/replay-explanation.png' });
});

test('hiding status, action and feedback use separate framed areas at enlarged text', async ({ page }) => {
  test.setTimeout(120000);
  await page.setViewportSize({ width: 880, height: 700 });
  const s = arena('wardrobe');
  s.actors.filter(a => a.id !== 0).forEach(a => { a.x = 25 + a.id; a.y = 25; });
  s.settings.textScale = 1.4;
  await load(page, s);
  await page.keyboard.press('KeyE');
  await expect(page.locator('#player-condition')).toContainText('HIDDEN');
  await expect(page.locator('#context-prompt')).toContainText('Leave');
  const result = await page.evaluate(() => {
    const ids = ['player-condition', 'context-prompt', 'objective'];
    const boxes = ids.map((id) => document.getElementById(id)!.getBoundingClientRect());
    const overlap = boxes.some((a, i) =>
      boxes
        .slice(i + 1)
        .some(
          (b) =>
            a.width &&
            b.width &&
            a.left < b.right &&
            a.right > b.left &&
            a.top < b.bottom &&
            a.bottom > b.top,
        ),
    );
    return {
      overlap,
      boxes: boxes.map(r => ({x:r.x,y:r.y,width:r.width,height:r.height})),
      inside: boxes.every(
        (r) => r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth,
      ),
      frame: getComputedStyle(document.getElementById('player-condition')!).borderImageSource,
      toast: getComputedStyle(document.querySelector('#toast .toast')!).borderImageSource,
    };
  });
  await page.screenshot({ path: 'artifacts/fieldcraft/wardrobe-consistent.png' });
  expect(result.overlap).toBe(false);
  expect(result.inside).toBe(true);
  expect(result.frame).toContain('game-window.svg');
  expect(result.toast).toContain('game-window.svg');
});
