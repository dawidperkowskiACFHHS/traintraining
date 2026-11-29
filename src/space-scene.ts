import Phaser from 'phaser';
import type { State, Station } from './types';
import { CHARACTER_POSES } from './art';
import { actorPose, poseFrame } from './animation';
import { STATION_ART, stationDeckCanvas, type StationArt } from './station-kit';
import { trainingTerminal } from './orbital-deck';
import { perceivesActor, hearsNoise } from './fieldcraft';
import { lineOfSight } from './local';
import { fieldInvestigation, investigationSites, searchHint, type InvestigationSite } from './investigation';
import { inTransit } from './transit';
import { ORRBI_SOURCE, orrbiCrewCanvas } from './orrbi';

/** The art layer uses native 32px sprites over unchanged movement coordinates. */
export function spaceDeckCanvas(
  station: Station,
  _inside: number | null,
  atlas: CanvasImageSource,
  art: StationArt,
  searched: string[] = [],
) {
  return stationDeckCanvas(station.local, art, atlas, station.id, searched);
}

export class SpaceScene extends Phaser.Scene {
  private terrain?: Phaser.GameObjects.Image;
  private people: Phaser.GameObjects.Sprite[] = [];
  private labels: Phaser.GameObjects.Text[] = [];
  private marker?: Phaser.GameObjects.Graphics;
  private focus?: Phaser.GameObjects.Zone;
  private terminalLabel?: Phaser.GameObjects.Text;
  private siteLabels: Phaser.GameObjects.Text[] = [];
  private siteCache?: { state: State; key: string; sites: InvestigationSite[] };
  private last = '';
  constructor(
    private state: () => State,
    private walk: (x: number, y: number) => void,
  ) {
    super('space-deck');
  }
  preload() {
    this.load.image('orrbi-source', ORRBI_SOURCE);
    this.load.image('space-tiles', '/art/space/tiles.png');
    for (const [key, file] of Object.entries(STATION_ART))
      this.load.image('station-' + key, '/art/space/station-kit/' + file);
  }
  create() {
    document.body.classList.remove('space-ready');
    this.last = '';
    this.people = [];
    this.labels = [];
    this.siteLabels = Array.from({ length: 3 }, () =>
      this.add
        .text(0, 0, '', {
          fontFamily: 'Atkinson, sans-serif',
          fontSize: '7px',
          color: '#e2c98e',
          backgroundColor: '#0a1421',
          padding: { x: 3, y: 2 },
        })
        .setResolution(3)
        .setOrigin(0.5, 1)
        .setScale(0.5)
        .setDepth(10002)
        .setVisible(false),
    );
    if (!this.textures.exists('space-orrbi')) {
      const canvas = orrbiCrewCanvas(this.textures.get('orrbi-source').getSourceImage() as HTMLImageElement);
      const texture = this.textures.addCanvas('space-orrbi', canvas)!;
      this.textures.addSpriteSheet('space-orrbi', texture, { frameWidth: 32, frameHeight: 36 });
    }
    for (let id = 0; id < 6; id++) {
      this.people.push(this.add.sprite(0, 0, 'space-orrbi').setOrigin(0.5, 0.92).setScale(0.5));
      this.labels.push(
        this.add
          .text(0, 0, '', {
            fontFamily: 'Atkinson, sans-serif',
            fontSize: '7px',
            color: '#f4ba26',
            backgroundColor: '#0a111be6',
            padding: { x: 3, y: 2 },
          })
          .setResolution(3)
          .setOrigin(0.5, 1)
          .setScale(0.5),
      );
    }
    this.marker = this.add.graphics().setDepth(10000);
    this.terminalLabel = this.add
      .text(0, 0, 'E / OPEN ASSIGNMENT', {
        fontFamily: 'monospace',
        fontSize: '7px',
        color: '#e7b325',
        backgroundColor: '#0a1421',
        padding: { x: 4, y: 3 },
      })
      .setResolution(3)
      .setOrigin(0.5, 1)
      .setScale(0.5)
      .setDepth(10002)
      .setVisible(false);
    this.focus = this.add.zone(0, 0, 1, 1);
    this.cameras.main.setZoom(4).setBackgroundColor('#050911').startFollow(this.focus, false, 0.15, 0.15);
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (p.leftButtonDown()) {
        const at = this.cameras.main.getWorldPoint(p.x, p.y);
        this.walk(at.x / 16, at.y / 16);
      }
    });
  }
  update() {
    const s = this.state();
    if (!s.training || !this.focus) return;
    const a = s.actors[0],
      station = s.world.stations[a.station],
      key = `${s.world.seed}:${a.station}:${a.inside}:${s.round}:${s.fieldcraft?.revision ?? 0}`;
    const t = station.local;
    if (key !== this.last) {
      this.last = key;
      this.terrain?.destroy();
      if (this.textures.exists('space-current')) this.textures.remove('space-current');
      const image = this.textures.get('space-tiles').getSourceImage() as HTMLImageElement;
      const art = Object.fromEntries(
        Object.keys(STATION_ART).map((key) => [key, this.textures.get('station-' + key).getSourceImage()]),
      ) as StationArt;
      this.textures.addCanvas(
        'space-current',
        spaceDeckCanvas(
          station,
          a.inside,
          image,
          art,
          s.training.workshop?.round === s.round ? s.training.workshop.searched : [],
        ),
      );
      this.terrain = this.add.image(0, 0, 'space-current').setOrigin(0).setScale(0.5).setDepth(-1);
      this.cameras.main.setBounds(0, 0, t.width * 16, t.height * 16);
      this.cameras.main.centerOn(a.x * 16, a.y * 16);
    }
    document.body.classList.add('space-ready');
    this.focus.setPosition(a.x * 16, a.y * 16);
    this.cameras.main.setLerp(s.settings.reducedMotion ? 1 : 0.15, s.settings.reducedMotion ? 1 : 0.15);
    this.people.forEach((sprite, id) => {
      if (id < 3) {
        const actor = s.actors[id],
          visible =
            actor.station === a.station &&
            actor.inside === a.inside &&
            !inTransit(actor, s.time) &&
            (id === 0 || (id !== s.hider && s.hider !== 0) || perceivesActor(s, a, actor, 7));
        sprite.setVisible(visible);
        this.labels[id].setVisible(visible && (id === 0 || Math.hypot(actor.x - a.x, actor.y - a.y) > 1.5));
        if (!visible) return;
        const pose = actorPose(s, actor, !!actor.path.length || (actor.movingUntil ?? 0) > s.time),
          frame = poseFrame(pose, s.time, s.settings.reducedMotion),
          poseIndex = CHARACTER_POSES.indexOf(pose);
        sprite
          .setFrame(id * 144 + poseIndex * 12 + actor.dir * 3 + frame)
          .setPosition(Math.round(actor.x * 16), Math.round(actor.y * 16))
          .setDepth(actor.y * 16 + (id === 0 ? 33 : 30))
          .setAlpha(actor.hiding ? (actor.hidingPlace ? 0.4 : 0.7) : 1);
        this.labels[id]
          .setText(id === 0 ? 'YOU' : id === 1 ? 'MIRA' : 'KIT')
          .setPosition(actor.x * 16, actor.y * 16 - 19)
          .setDepth(id === 0 ? 10004 : 10001);
      } else {
        const resident = s.residents?.find((r) => r.station === a.station && r.index === id - 3);
        sprite.setVisible(!!resident);
        this.labels[id].setVisible(false);
        if (!resident) return;
        sprite
          .setFrame(
            id * 144 +
              (resident.path.length ? 12 : 0) +
              resident.dir * 3 +
              (resident.path.length ? 1 + (Math.floor(s.time * 6) % 2) : 0),
          )
          .setPosition(resident.x * 16, resident.y * 16)
          .setDepth(resident.y * 16 + 30);
      }
    });
    const g = this.marker!;
    g.clear();
    g.lineStyle(1, 0xf0b31b, 0.9);
    g.strokeEllipse(a.x * 16, a.y * 16 + 1, 12, 4);
    const showSites = fieldInvestigation(s) && s.phase === 'search' && s.hider !== 0 && !inTransit(a, s.time);
    if (showSites) {
      const key = `${a.station}:${Math.floor(s.time)}:${s.usedQuestions.length}:${s.candidates.join(',')}:${s.investigation!.visited.join(',')}`;
      if (this.siteCache?.state !== s || this.siteCache.key !== key)
        this.siteCache = { state: s, key, sites: investigationSites(s) };
    }
    const sites = showSites ? this.siteCache!.sites : [];
    this.siteLabels.forEach((label, index) => {
      const site = sites[index],
        active = s.investigation?.active;
      const checking = !!site && active?.actor === 0 && active.site === site.id;
      const visible = !!site && ((site.available && site.useful) || checking);
      label.setVisible(visible && Math.hypot(a.x - site!.x, a.y - site!.y) < 6);
      if (!visible) return;
      label
        .setPosition(site.x * 16, site.y * 16 + 18)
        .setText(checking ? 'CHECKING' : ['MANIFEST / Q', 'LIAISON / Q', 'ARRAY / Q'][index]);
      g.lineStyle(1, 0xdfc58b, checking ? 1 : 0.6).strokeCircle(site.x * 16, site.y * 16, 7);
      if (checking) {
        g.fillStyle(0x0b1a27).fillRect(site.x * 16 - 8, site.y * 16 + 9, 16, 2);
        g.fillStyle(0xdfc58b).fillRect(
          site.x * 16 - 8,
          site.y * 16 + 9,
          16 * Math.min(1, active!.progress / site.seconds),
          2,
        );
      }
    });
    const hint = searchHint(s);
    if (hint)
      g.lineStyle(1, 0xdfc58b, 0.85).strokeRect(
        (hint.x - hint.radius / 2) * 16,
        (hint.y - hint.radius / 2) * 16,
        hint.radius * 16,
        hint.radius * 16,
      );
    for (const noise of s.fieldcraft?.noises ?? []) {
      if (noise.station !== a.station || (noise.source !== 0 && !hearsNoise(s, a, noise))) continue;
      const age = Math.max(0, (s.time - noise.at) / 6);
      if (age >= 1) continue;
      g.lineStyle(1, noise.decoy ? 0xdfc58b : 0xb9d7e4, (1 - age) * 0.55).strokeCircle(
        noise.x * 16,
        noise.y * 16,
        (s.settings.reducedMotion ? 1 : 0.6 + age * 2) * 16,
      );
    }
    for (const point of s.fieldcraft?.trail ?? [])
      if (
        point.station === a.station &&
        Math.hypot(point.x - a.x, point.y - a.y) < 8 &&
        lineOfSight(t, a, point)
      )
        g.fillStyle(0xc7b88e, 0.65)
          .fillEllipse(point.x * 16 - 2, point.y * 16, 2, 3)
          .fillEllipse(point.x * 16 + 2, point.y * 16 + 2, 2, 3);
    // Terminal placement is a reachable deck tile beside the existing dock.
    const terminal = trainingTerminal(t);
    g.lineStyle(1, 0x139ce0, 0.8);
    g.strokeRect(terminal.x * 16 - 8, terminal.y * 16 - 24, 16, 16);
    this.terminalLabel
      ?.setText(Math.hypot(a.x - terminal.x, a.y - terminal.y) < 3 ? 'E / TRAINING' : 'TRAINING')
      .setPosition(terminal.x * 16, terminal.y * 16 - 32)
      .setVisible(a.inside === null);
    if (a.path.length) {
      g.fillStyle(0xe7ae20, 0.7);
      const goal = a.path.at(-1)!;
      g.fillRect(goal.x * 16 - 2, goal.y * 16 - 2, 4, 4);
    }
  }
}
