import Phaser from 'phaser';
import type { State, Station } from './types';
import { residentAt, residentClock } from './residents';
import { TRANSPORT } from './transport';
import { nextService } from './service-conditions';

/** The station board uses the same services as the route planner. */
export function departureRows(s: State, station: number) {
  return s.world.edges
    .filter((e) => e.kind !== 'walk' && (e.a === station || e.b === station))
    .map((e) => nextService(s.world, e, station, e.a === station ? e.b : e.a, s.time))
    .sort((a, b) => a.depart - b.depart || a.to - b.to)
    .slice(0, 2);
}

export class TownLife {
  private details: {
    kind: string;
    x: number;
    y: number;
    building?: number;
    ink: Phaser.GameObjects.Graphics;
  }[] = [];
  private board?: Phaser.GameObjects.Text;
  private cart: Phaser.GameObjects.Graphics;
  private mugs: Phaser.GameObjects.Graphics[];
  private boardSecond = -1;
  constructor(private scene: Phaser.Scene) {
    this.cart = scene.add.graphics();
    this.mugs = [0, 1, 2].map(() => scene.add.graphics());
  }
  rebuild(station: Station) {
    this.details.forEach((d) => d.ink.destroy());
    this.details = [];
    this.board?.destroy();
    this.boardSecond = -1;
    const add = (kind: string, x: number, y: number, depth: number, building?: number) =>
      this.details.push({ kind, x, y, building, ink: this.scene.add.graphics().setDepth(depth) });
    station.local.buildings.forEach((b, index) => {
      if (b.kind === 'cafe')
        add('steam', (b.x + b.w - 1.2) * 16, (b.y + b.h) * 16 - 28, (b.y + b.h) * 16 + 31, index);
    });
    for (const p of station.local.props) {
      if (p.kind === 'clock') add('clock', p.x * 16 + 8, p.y * 16 - 13, p.y * 16 + 31);
    }
    const p = station.local.props.find((p) => p.kind === 'departures') ?? {
      x: station.local.platform.x + 1,
      y: 33,
    };
    add('board', p.x * 16, p.y * 16, p.y * 16 + 31);
    this.board = this.scene.add
      .text(p.x * 16 + 3, p.y * 16 - 18, '', {
        fontFamily: 'Atkinson, sans-serif',
        fontSize: 7,
        color: '#f0dfac',
        lineSpacing: 2,
      })
      .setResolution(4)
      .setDepth(p.y * 16 + 32);
  }
  update(s: State) {
    const viewer = s.actors[0],
      station = s.world.stations[viewer.station];
    const time = s.settings.reducedMotion ? 0 : s.time;
    for (const d of this.details) {
      const g = d.ink;
      g.clear();
      g.setVisible(d.building === undefined || viewer.inside !== d.building);
      if (d.kind === 'steam') {
        for (let i = 0; i < 3; i++) {
          const rise = (time * 5 + i * 5) % 15;
          const x = Math.round(d.x + Math.sin(time * 1.6 + i) * 2),
            y = Math.round(d.y - rise);
          g.fillStyle(0xf3ecd3, 0.7 * (1 - rise / 19)).fillRect(x, y, 2, 3);
        }
      } else if (d.kind === 'clock') {
        const hour = residentClock(s.time),
          minute = (hour % 1) * Math.PI * 2;
        g.fillStyle(0xf1e5bc).fillCircle(d.x, d.y, 5);
        g.lineStyle(1, 0x496251);
        g.lineBetween(d.x, d.y, d.x + Math.sin(minute) * 4, d.y - Math.cos(minute) * 4);
        g.lineBetween(
          d.x,
          d.y,
          d.x + Math.sin((hour / 12) * Math.PI * 2) * 3,
          d.y - Math.cos((hour / 12) * Math.PI * 2) * 3,
        );
      } else {
        g.fillStyle(0x435b55)
          .fillRect(d.x + 3, d.y + 1, 3, 13)
          .fillRect(d.x + 75, d.y + 1, 3, 13);
        g.fillStyle(0x293e3a).fillRect(d.x, d.y - 22, 82, 26);
        g.fillStyle(0xb59672).fillRect(d.x, d.y - 24, 82, 2);
      }
    }
    if (Math.floor(s.time) !== this.boardSecond) {
      this.boardSecond = Math.floor(s.time);
      this.board?.setText(
        departureRows(s, viewer.station)
          .map(
            (leg) =>
              `${TRANSPORT[leg.kind].code} ${s.world.stations[leg.to].name.slice(0, 10)}  ${Math.max(0, Math.ceil(leg.depart - s.time))}s`,
          )
          .join('\n'),
      );
    }
    // The trolley follows the porter's actual errand, including every turn in the route.
    const porter = residentAt(s, 0),
      moving = porter.pose === 'walk' && porter.activity === 'errand';
    this.cart.clear().setVisible(viewer.inside === null && (!moving || porter.visible));
    const cx = moving
      ? Math.round(porter.x * 16 + (porter.dir === 1 ? 10 : porter.dir === 3 ? -10 : 0))
      : station.local.platform.x * 16 + 15;
    const cy = moving
      ? Math.round(porter.y * 16 + (porter.dir === 2 ? 6 : porter.dir === 0 ? -7 : 0))
      : 35 * 16 + 9;
    this.cart.setDepth(cy + 30);
    this.cart
      .fillStyle(0x293e3a)
      .fillRect(cx - 7, cy - 10, 14, 11)
      .fillRect(cx - 5, cy, 3, 3)
      .fillRect(cx + 3, cy, 3, 3);
    this.cart.fillStyle(0x8aaca3).fillRect(cx - 6, cy - 8, 12, 7);
    this.cart.fillStyle(0xc8a374).fillRect(cx - 5, cy - 16, 9, 9);
    this.cart.fillStyle(0xefdbab).fillRect(cx - 2, cy - 16, 2, 9);
    this.mugs.forEach((g, index) => {
      const person = residentAt(s, index);
      g.clear().setVisible(person.visible && person.activity === 'lunch' && person.pose !== 'walk');
      const x = Math.round(person.x * 16 + 6),
        y = Math.round(person.y * 16 - 9);
      g.setDepth(person.y * 16 + 31)
        .fillStyle(0xf3e8ca)
        .fillRect(x, y, 4, 4);
      g.fillStyle(0x735d4c).fillRect(x, y, 4, 1);
    });
  }
}
