import type Phaser from 'phaser';
import type { State, Event, Point } from './types';
import type { CharacterPose } from './art';
import { deckFeatureBounds } from './orbital-presentation';
import { pouchItemCanvas, type PouchItem } from './field-pouch';

interface Action {
  kind: string;
  at: number;
  station: number;
  origin: Point;
  target: Point;
  feature?: string;
  item?: PouchItem;
  icon?: Phaser.GameObjects.Image;
  label?: Phaser.GameObjects.Text;
}
const ease = (t: number) => 1 - (1 - t) ** 3;
const facing = (a: Point, b: Point) =>
  Math.abs(a.x - b.x) > Math.abs(a.y - b.y) ? (b.x > a.x ? 1 : 3) : b.y > a.y ? 2 : 0;

/** Short feedback observes completed game events; it never moves actors or spends inventory. */
export class StationInteractionEffects {
  private actions: Action[] = [];
  private ink: Phaser.GameObjects.Graphics;
  private shade: Phaser.GameObjects.Graphics;
  private levels = new Map<number, number>();
  private last = 0;
  private clock = 0;
  private receiptUntil = 0;
  private stowUntil = 0;
  constructor(private scene: Phaser.Scene) {
    this.ink = scene.add.graphics().setDepth(9998);
    this.shade = scene.add.graphics().setDepth(9000);
    for (const item of ['alloy', 'wire', 'kits'] as const)
      if (!scene.textures.exists('pouch-' + item))
        scene.textures.addCanvas('pouch-' + item, pouchItemCanvas(item));
  }
  clear() {
    this.actions.forEach((a) => {
      a.icon?.destroy();
      a.label?.destroy();
    });
    this.actions = [];
    this.levels.clear();
    this.ink.clear();
    this.shade.clear();
    this.receiptUntil = 0;
    this.stowUntil = 0;
    this.clock = 0;
    this.last = performance.now();
    const receipt = document.getElementById('pouch-receipt');
    if (receipt) receipt.hidden = true;
  }
  observe(event: Event, s: State) {
    if (event.station !== s.actors[0].station || s.time - event.time > 1) return;
    const talking =
      event.type === 'speech' && event.speaker !== undefined && event.speaker >= 3 && event.actor === 0;
    if (
      !talking &&
      (event.actor !== 0 ||
        !event.feature ||
        ![
          'salvage',
          'craft',
          'environment',
          'repair',
          'equipment',
          'refreshment',
          'inspection',
          'inspection-clear',
          'inspection-found',
          'hide-enter',
        ].includes(event.type))
    )
      return;
    const a = s.actors[0],
      town = s.world.stations[a.station].local;
    const feature = town.features?.find((f) => f.id === event.feature),
      bounds = feature && deckFeatureBounds(town, feature);
    const target = talking
      ? { x: event.x ?? a.x, y: event.y ?? a.y }
      : bounds
        ? {
            x: bounds.x + bounds.w / 2,
            y: bounds.y + bounds.h * (feature?.kind === 'workbench' ? 0.28 : 0.6),
          }
        : a;
    const action: Action = {
      kind: talking ? 'talk' : event.type,
      at: this.clock,
      station: a.station,
      origin: { x: a.x, y: a.y },
      target: { ...target },
      feature: event.feature,
    };
    if (event.type === 'salvage') action.item = event.feature === 'space-wire' ? 'wire' : 'alloy';
    if (event.type === 'craft') action.item = 'kits';
    if (action.item)
      action.icon = this.scene.add
        .image(target.x * 16, target.y * 16, 'pouch-' + action.item)
        .setScale(0.35)
        .setDepth(10003);
    const text = action.item
      ? '+1 ' + (action.item === 'kits' ? 'Bypass kit' : action.item === 'wire' ? 'Wire' : 'Alloy')
      : event.type === 'inspection-clear'
        ? 'Checked · no crew here'
        : event.type === 'inspection-found'
          ? 'Found!'
          : event.type === 'repair'
            ? 'Relay repaired'
            : '';
    if (text)
      action.label = this.scene.add
        .text(0, 0, text, {
          fontFamily: 'Atkinson,sans-serif',
          fontSize: '7px',
          color: '#f4dfa1',
          backgroundColor: '#142135',
          padding: { x: 3, y: 2 },
        })
        .setResolution(3)
        .setScale(0.5)
        .setOrigin(0.5, 1)
        .setDepth(10004);
    this.actions.push(action);
    while (this.actions.length > 6) {
      const old = this.actions.shift()!;
      old.icon?.destroy();
      old.label?.destroy();
    }
    if (!talking && event.type !== 'inspection' && event.type !== 'hide-enter') {
      const receipt = document.getElementById('pouch-receipt');
      if (receipt) {
        receipt.hidden = false;
        receipt.textContent = action.item
          ? text + ' in Bag · ' + (document.body.dataset.inputMode === 'gamepad' ? 'Menu → Bag' : 'I')
          : event.text.split('. ')[0];
      }
      this.receiptUntil = this.clock + 2600;
      if (action.item) this.stowUntil = this.receiptUntil;
    }
  }
  pose(s: State): { pose: CharacterPose; dir: number; frame: number } | undefined {
    const actor = s.actors[0],
      town = s.world.stations[actor.station].local;
    if (actor.inspection) {
      const f = town.features?.find((f) => f.id === actor.inspection!.feature);
      if (f) {
        const b = deckFeatureBounds(town, f);
        return {
          pose: 'inspect',
          dir: facing(actor, { x: b.x + b.w / 2, y: b.y + b.h / 2 }),
          frame: s.settings.reducedMotion ? 0 : Math.floor(this.clock / 170) % 3,
        };
      }
    }
    const action = [...this.actions]
      .reverse()
      .find(
        (a) =>
          this.clock - a.at < 650 &&
          a.station === actor.station &&
          Math.hypot(actor.x - a.origin.x, actor.y - a.origin.y) < 0.4 &&
          !actor.path.length,
      );
    if (!action) return;
    const p = (this.clock - action.at) / 650;
    return {
      pose: action.kind === 'salvage' ? 'rummage' : 'interact',
      dir: facing(actor, action.target),
      frame: s.settings.reducedMotion ? 0 : p < 0.25 ? 1 : p < 0.75 ? 2 : 0,
    };
  }
  update(s: State) {
    const wall = performance.now(),
      dt = s.paused ? 0 : Math.min(64, wall - (this.last || wall));
    this.last = wall;
    const now = (this.clock += dt);
    const a = s.actors[0],
      town = s.world.stations[a.station].local,
      g = this.ink;
    g.clear();
    this.shade.clear();
    // Saved darkness is immediate on load; a live switch settles over a quarter second.
    town.buildings.forEach((b, i) => {
      const target = b.lightsOff ? 0.53 : 0;
      const previous = this.levels.get(i) ?? target,
        level = s.settings.reducedMotion ? target : previous + (target - previous) * (1 - Math.exp(-dt / 75));
      this.levels.set(i, level);
      if (level > 0.001)
        this.shade
          .fillStyle(0x07111c, level)
          .fillRect((b.x + 1) * 16, (b.y + 1) * 16, (b.w - 1) * 16, (b.h - 1) * 16);
    });
    // Wall-mounted controls use a separate, reachable standing point on the floor.
    for (const f of town.features ?? [])
      if (f.kind === 'lights') {
        const b = deckFeatureBounds(town, f),
          x = b.x * 16,
          y = b.y * 16,
          on = !town.buildings[f.building!]?.lightsOff;
        g.fillStyle(0x172c3e).fillRect(x - 1, y - 1, 10, 13);
        g.fillStyle(0xa0b2b8).fillRect(x, y, 8, 11);
        g.fillStyle(0x233e51).fillRect(x + 1, y + 1, 6, 8);
        g.fillStyle(on ? 0x94d7bb : 0xd3ac70).fillRect(x + 2, y + 1, 4, 2);
        const flick = [...this.actions].reverse().find((a) => a.kind === 'environment' && a.feature === f.id);
        const progress = flick && !s.settings.reducedMotion ? ease(Math.min(1, (now - flick.at) / 240)) : 1;
        const direction = (on ? 1 : -1) * (2 * progress - 1);
        g.lineStyle(2, 0xd4ddcb).lineBetween(x + 4, y + 6, x + 4 + direction, y + 6 - direction * 2);
      }
    // Items exist briefly during transfer; idle hands stay empty. Inventory lives in the HUD.
    const bagX = a.x * 16 + ((this.pose(s)?.dir ?? a.dir) === 3 ? -6 : 6),
      bagY = a.y * 16 - 5;
    this.actions = this.actions.filter((action) => {
      const elapsed = now - action.at,
        p = Math.min(1, elapsed / 900);
      if (elapsed > 1400 || action.station !== a.station) {
        action.icon?.destroy();
        action.label?.destroy();
        return false;
      }
      if (action.icon) {
        const to = { x: bagX, y: bagY },
          from = { x: action.target.x * 16, y: action.target.y * 16 - 4 };
        const t = s.settings.reducedMotion ? 1 : ease(p);
        action.icon
          .setPosition(
            from.x + (to.x - from.x) * t,
            from.y + (to.y - from.y) * t - (s.settings.reducedMotion ? 0 : Math.sin(p * Math.PI) * 9),
          )
          .setScale(0.35 * (1 - t * 0.65))
          .setAlpha(p > 0.9 ? (1 - p) * 10 : 1);
      }
      action.label
        ?.setPosition(
          action.item ? bagX : action.target.x * 16,
          (action.item ? a.y * 16 - 23 : action.target.y * 16 - 12) -
            (s.settings.reducedMotion ? 0 : ease(Math.min(1, elapsed / 1100)) * 3),
        )
        .setAlpha(elapsed > 1000 ? Math.max(0, 1 - (elapsed - 1000) / 400) : 1);
      if (
        elapsed < 650 &&
        !s.settings.reducedMotion &&
        !a.path.length &&
        Math.hypot(a.x - action.origin.x, a.y - action.origin.y) < 0.4
      ) {
        if (action.kind === 'craft') {
          const x = action.target.x * 16,
            y = action.target.y * 16 - 2;
          const tap = Math.sin(elapsed / 65) > 0.5;
          g.lineStyle(1, 0xc0d8d3).lineBetween(x - 3, y - (tap ? 4 : 1), x + 2, y + 2);
          if (tap)
            g.fillStyle(0xf0ce7f)
              .fillRect(x + 3, y - 1, 1, 1)
              .fillRect(x, y - 4, 1, 1);
        }
      }
      return true;
    });
    if (a.inspection) {
      const f = town.features?.find((f) => f.id === a.inspection!.feature);
      if (f) {
        const b = deckFeatureBounds(town, f);
        const x = b.x * 16, y = b.y * 16;
        // The opened furnishing, rather than an unequipped scanner, explains the search.
        g.fillStyle(0x091824, 0.9).fillRect(x + 3, y + 5, Math.max(3, b.w * 16 - 6), Math.max(4, b.h * 16 - 8));
        g.lineStyle(1, 0xb9c4b7).lineBetween(x + 2, y + 4, x + 2, y + b.h * 16 - 2);
      }
    }
    const receipt = document.getElementById('pouch-receipt');
    if (receipt && now > this.receiptUntil) receipt.hidden = true;
    document
      .querySelector('[data-action=orbital-workshop]')
      ?.classList.toggle('pouch-received', now < this.stowUntil);
  }
}
