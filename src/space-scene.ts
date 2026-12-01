import Phaser from 'phaser';
import type { State, Station, Town } from './types';
import { measureWork } from './runtime-profile';
import { CHARACTER_POSES } from './art';
import { actorPose, poseFrame } from './animation';
import { STATION_ART, stationDeckCanvas, stationFixtureCanvas, type StationArt } from './station-kit';
import {
  sampleOrrbiMotion,
  orrbiStrideFrame,
  deckFeatureBounds,
  type OrrbiMotion,
  DECK_ROOMS,
  deckRoomIndex,
} from './orbital-presentation';
import { trainingTerminal, deckHullContains } from './orbital-deck';
import { perceivesActor, hearsNoise, HIDING_PLACES, isHidingPlace } from './fieldcraft';
import { lineOfSight } from './local';
import { fieldInvestigation, investigationSites, searchHint, type InvestigationSite } from './investigation';
import { inTransit } from './transit';
import { ORRBI_SOURCE, orrbiCrewCanvas, setOrrbiAccessory } from './orrbi';
import { doorOperable, deckDoorStatus, doorContains } from './deck-doors';
import { residentAt } from './residents';
import { ORRBI_ROLES } from './orrbi-roles';
import { stationRole, stationRoleIndex } from './station-residents';
import { STATION_CREW_SOURCE, authoredStationCrewAtlas, stationCrewImage } from './station-crew-art';
import { shuttleExteriorCanvas } from './shuttle-art';
import { canTag } from './stealth';
import { SpeechBubbles } from './speech-bubbles';
import { StationInteractionEffects } from './station-interaction-effects';
import {
  focusedStationTarget,
  selectStationTarget,
  stationTargetAtPoint,
  stationTargetBounds,
  type StationTarget,
} from './station-interactions';

/** The art layer uses native 32px sprites over unchanged movement coordinates. */
export function spaceDeckCanvas(
  station: Station,
  _inside: number | null,
  atlas: CanvasImageSource,
  art: StationArt,
  searched: string[] = [],
) {
  return stationDeckCanvas(station.local, art, atlas, station.id, searched, true, station.roof);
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
  private currentTown?: Town;
  private fixtures: Phaser.GameObjects.Image[] = [];
  private fixtureTextures: string[] = [];
  private foreground: { image: Phaser.GameObjects.Image; x: number; y: number }[] = [];
  private motion: (OrrbiMotion | undefined)[] = [];
  private doorGraphics: Phaser.GameObjects.Graphics[] = [];
  private doorStatus?: Phaser.GameObjects.Text;
  private speech?: SpeechBubbles;
  private lastSpeechEvent = 0;
  private dockedShuttle?: Phaser.GameObjects.Image;
  private interactions?: StationInteractionEffects;
  constructor(
    private state: () => State,
    private walk: (x: number, y: number) => void,
    private useTarget?: (target: StationTarget) => void,
  ) {
    super('space-deck');
  }
  preload() {
    this.load.image('orrbi-source', ORRBI_SOURCE);
    this.load.spritesheet('space-station-orrbi', STATION_CREW_SOURCE, { frameWidth: 32, frameHeight: 36 });
    this.load.image('space-tiles', '/art/space/tiles.png');
    for (const [key, file] of Object.entries(STATION_ART))
      this.load.image('station-' + key, '/art/space/station-kit/' + file);
  }
  create() {
    const speechRoot = document.getElementById('speech-layer')!;
    speechRoot.replaceChildren();
    this.speech = new SpeechBubbles(speechRoot);
    this.interactions = new StationInteractionEffects(this);
    this.lastSpeechEvent = this.state().events.length;
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.speech?.clear();
      this.interactions?.clear();
    });
    this.fixtureTextures.forEach((key) => this.textures.remove(key));
    this.fixtureTextures = [];
    this.fixtures = [];
    this.foreground = [];
    this.motion = [];
    this.doorGraphics = [];
    document.body.classList.remove('space-ready');
    this.last = '';
    this.currentTown = undefined;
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
      setOrrbiAccessory(this.state().settings.orrbiAccessory);
      const canvas = orrbiCrewCanvas(this.textures.get('orrbi-source').getSourceImage() as HTMLImageElement);
      const texture = this.textures.addCanvas('space-orrbi', canvas)!;
      this.textures.addSpriteSheet('space-orrbi', texture, { frameWidth: 32, frameHeight: 36 });
    }
    // A failed or stale asset request must never leave residents as missing-texture squares.
    if (
      !this.textures.exists('space-station-orrbi') ||
      this.textures.get('space-station-orrbi').frameTotal < ORRBI_ROLES.length * 144 + 1
    ) {
      if (this.textures.exists('space-station-orrbi')) this.textures.remove('space-station-orrbi');
      const texture = this.textures.addCanvas(
        'space-station-orrbi',
        authoredStationCrewAtlas(this.textures.get('orrbi-source').getSourceImage() as HTMLImageElement),
      )!;
      this.textures.addSpriteSheet('space-station-orrbi', texture, { frameWidth: 32, frameHeight: 36 });
    }
    stationCrewImage(
      this.textures.get('space-station-orrbi').getSourceImage() as HTMLImageElement | HTMLCanvasElement,
    );
    if (!this.textures.exists('docked-shuttle'))
      this.textures.addCanvas('docked-shuttle', shuttleExteriorCanvas());
    this.dockedShuttle = this.add.image(0, 0, 'docked-shuttle').setScale(0.25).setDepth(0);
    for (let id = 0; id < 3 + ORRBI_ROLES.length; id++) {
      this.people.push(
        this.add
          .sprite(0, 0, id < 3 ? 'space-orrbi' : 'space-station-orrbi')
          .setOrigin(0.5, 0.92)
          .setScale(0.5),
      );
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
    this.doorStatus = this.add
      .text(0, 0, '', {
        fontFamily: 'Atkinson, sans-serif',
        fontSize: '8px',
        color: '#f7cfaa',
        backgroundColor: '#101d2b',
        padding: { x: 4, y: 3 },
      })
      .setOrigin(0.5, 1)
      .setScale(0.5)
      .setResolution(3)
      .setDepth(10003)
      .setVisible(false);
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
        const target = stationTargetAtPoint(this.state(), { x: at.x / 16, y: at.y / 16 }, true);
        if (target && this.useTarget) this.useTarget(target);
        else this.walk(at.x / 16, at.y / 16);
      }
    });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      const at = this.cameras.main.getWorldPoint(p.x, p.y),
        target = stationTargetAtPoint(this.state(), { x: at.x / 16, y: at.y / 16 });
      this.game.canvas.style.cursor = target ? 'pointer' : 'default';
      if (target) selectStationTarget(this.state(), target.key);
    });
  }
  update() {
    const s = this.state();
    if (!s.training || !this.focus) return;
    const a = s.actors[0],
      station = s.world.stations[a.station],
      key = `${s.world.seed}:${a.station}:${s.round}:${s.fieldcraft?.revision ?? 0}`;
    const t = station.local;
    if (setOrrbiAccessory(s.settings.orrbiAccessory))
      (this.textures.get('space-orrbi') as Phaser.Textures.CanvasTexture).refresh();
    if (key !== this.last || this.currentTown !== t) {
      if (this.currentTown !== t) {
        this.speech?.clear();
        this.interactions?.clear();
        this.lastSpeechEvent = s.events.length;
      }
      this.last = key;
      this.currentTown = t;
      this.terrain?.destroy();
      this.fixtures.forEach((image) => {
        const texture = image.texture.key;
        image.destroy();
        this.textures.remove(texture);
      });
      this.foreground.forEach(({ image }) => image.destroy());
      this.fixtures = [];
      this.fixtureTextures = [];
      this.foreground = [];
      this.motion = [];
      this.doorGraphics.forEach((door) => door.destroy());
      this.doorGraphics = (t.doors ?? []).map((door) =>
        this.add.graphics().setDepth((door.y + (door.axis === 'y' ? door.length : 1)) * 16 + 1),
      );
      if (this.textures.exists('space-current')) this.textures.remove('space-current');
      const image = this.textures.get('space-tiles').getSourceImage() as HTMLImageElement;
      const art = Object.fromEntries(
        Object.keys(STATION_ART).map((key) => [key, this.textures.get('station-' + key).getSourceImage()]),
      ) as StationArt;
      const searched = [
        ...(s.training.workshop?.round === s.round ? s.training.workshop.searched : []),
        ...(t.features ?? [])
          .filter((feature) => feature.kind === 'equipment' && feature.open)
          .map((feature) => `${station.id}:${feature.id}`),
      ];
      const deck = measureWork('Deck art', () =>
        stationDeckCanvas(t, art, image, station.id, searched, false, station.roof, false),
      );
      // Walls and fixtures share the actors' foot baseline. Foreground walls can fade.
      const walls = document.createElement('canvas');
      walls.width = deck.width;
      walls.height = deck.height;
      const wc = walls.getContext('2d')!,
        dc = deck.getContext('2d')!;
      for (let y = 0; y < t.height; y++)
        for (let x = 0; x < t.width; x++) {
          if (t.tiles[y * t.width + x] !== 7 || !deckHullContains(t, x, y)) continue;
          wc.drawImage(deck, x * 32, y * 32, 32, 32, x * 32, y * 32, 32, 32);
          dc.fillStyle = DECK_ROOMS[deckRoomIndex(t, { x: x + 0.5, y: y + 0.5 })]?.floor ?? '#404551';
          dc.fillRect(x * 32, y * 32, 32, 32);
        }
      if (this.textures.exists('space-walls')) this.textures.remove('space-walls');
      const wallTexture = this.textures.addCanvas('space-walls', walls)!;
      for (let y = 0; y < t.height; y++)
        for (let x = 0; x < t.width; x++) {
          if (t.tiles[y * t.width + x] !== 7 || !deckHullContains(t, x, y)) continue;
          const name = `${x}:${y}`;
          wallTexture.add(name, 0, x * 32, y * 32, 32, 32);
          const wall = this.add
            .image(x * 16, y * 16, 'space-walls', name)
            .setOrigin(0)
            .setScale(0.5)
            .setDepth((y + 1) * 16);
          this.foreground.push({ image: wall, x, y });
        }
      t.props.forEach((p, index) => {
        const name = 'space-fixture-' + index;
        this.fixtureTextures.push(name);
        this.textures.addCanvas(name, stationFixtureCanvas(p, art, station.id, searched));
        this.fixtures.push(
          this.add
            .image(p.x * 16, p.y * 16, name)
            .setOrigin(0)
            .setScale(0.5)
            .setDepth((p.y + (p.h ?? 1)) * 16 - 1),
        );
      });
      this.textures.addCanvas('space-current', deck);
      this.terrain = this.add.image(0, 0, 'space-current').setOrigin(0).setScale(0.5).setDepth(-1);
      this.dockedShuttle?.setPosition(t.platform.x * 16, (t.height - 0.5) * 16);
      this.cameras.main.setBounds(0, 0, t.width * 16, (t.height + 8) * 16);
      this.cameras.main.centerOn(a.x * 16, a.y * 16);
    }
    if (!document.body.classList.contains('space-ready')) {
      document.body.classList.add('space-ready');
      document.body.classList.remove('game-starting');
    }
    (t.doors ?? []).forEach((door, index) => {
      const dg = this.doorGraphics[index];
      if (!dg) return;
      dg.clear();
      const span = door.length * 16;
      const r = (along: number, across: number, length: number, width: number, color: number) => {
        dg.fillStyle(color).fillRect(
          door.x * 16 + (door.axis === 'x' ? along : across),
          door.y * 16 + (door.axis === 'x' ? across : along),
          door.axis === 'x' ? length : width,
          door.axis === 'x' ? width : length,
        );
      };
      // The threshold shares the concourse floor; retracted panels leave a real opening.
      r(0, 0, span, 16, 0x404551);
      r(0, 1, span, 2, 0x71899a);
      r(0, 13, span, 2, 0x71899a);
      r(1, 3, span - 2, 1, 0x07121e);
      r(1, 12, span - 2, 1, 0x07121e);
      const panel = (span / 2) * (1 - door.openness);
      for (const offset of [0, span - panel]) {
        r(offset, 4, panel, 8, door.kind === 'airlock' ? 0x967b4a : 0x526e83);
        if (panel > 2) r(offset + 1, 5, panel - 2, 1, 0xb0c0c7);
      }
      const status = !doorOperable(door, s.time) ? 0xed9d79 : door.openness >= 0.92 ? 0x8be0ca : 0xdfc58b;
      r(0, 6, 2, 4, status);
      r(span - 2, 6, 2, 4, status);
      // Fade only nearby foreground hardware, preserving the player's full silhouette.
      dg.setAlpha(doorContains(door, a, 0.7) && door.openness > 0.5 ? 0.22 : 1);
      // Two marks for a sealed threshold, one long mark for open, a cross for denied.
      if (!doorOperable(door, s.time)) {
        const cx = (door.x + (door.axis === 'x' ? door.length / 2 : 0.5)) * 16;
        const cy = (door.y + (door.axis === 'y' ? door.length / 2 : 0.5)) * 16;
        dg.lineStyle(1, status)
          .lineBetween(cx - 2, cy - 2, cx + 2, cy + 2)
          .lineBetween(cx - 2, cy + 2, cx + 2, cy - 2);
      }
    });
    const deniedDoor = t.doors?.find((door) => !doorOperable(door, s.time) && doorContains(door, a, 1.5));
    this.doorStatus?.setVisible(!!deniedDoor);
    if (deniedDoor)
      this.doorStatus
        ?.setText(deckDoorStatus(deniedDoor))
        .setPosition((deniedDoor.x + 0.5) * 16, (deniedDoor.y - 0.3) * 16);
    this.cameras.main.setZoom(s.settings.stationZoom ?? 4);
    const lead = !s.settings.reducedMotion && this.motion[0]?.moving ? 6 : 0;
    const facing = [
      [0, -1],
      [1, 0],
      [0, 1],
      [-1, 0],
    ][a.dir];
    const dockLead = Math.max(
      0,
      Math.min(this.scale.height < 800 ? 48 : 32, this.scale.height / (2 * this.cameras.main.zoom) - 38),
    );
    this.focus.setPosition(
      a.x * 16 + facing[0] * lead,
      a.y * 16 + facing[1] * lead + (a.inside === null && a.y > 28 ? dockLead : 0),
    );
    this.cameras.main.setLerp(s.settings.reducedMotion ? 1 : 0.15, s.settings.reducedMotion ? 1 : 0.15);
    this.people.forEach((sprite, id) => {
      if (id < 3) {
        const actor = s.actors[id],
          visible =
            actor.station === a.station &&
            actor.inside === a.inside &&
            !inTransit(actor, s.time) &&
            !(s.phase === 'headstart' && s.hider !== 0 && id === s.hider) &&
            (id === 0 || (id !== s.hider && s.hider !== 0) || perceivesActor(s, a, actor, 7));
        sprite.setVisible(visible);
        this.labels[id].setVisible(visible && id !== 0 && Math.hypot(actor.x - a.x, actor.y - a.y) > 1.5);
        if (!visible) return;
        const motion = (this.motion[id] = sampleOrrbiMotion(
          this.motion[id],
          actor,
          s.time,
          `${actor.station}:${s.round}`,
        ));
        const action = id === 0 && !motion.moving ? this.interactions?.pose(s) : undefined;
        const pose = action?.pose ?? actorPose(s, actor, motion.moving),
          frame =
            pose === 'idle' || pose === 'wait'
              ? s.settings.reducedMotion
                ? 0
                : Math.floor(s.time * 10 + id * 7) % 43 === 0
                  ? 1
                  : 0
              : pose === 'walk' || pose === 'run'
                ? orrbiStrideFrame(motion, s.settings.reducedMotion)
                : poseFrame(pose, s.time, s.settings.reducedMotion),
          poseIndex = CHARACTER_POSES.indexOf(pose);
        sprite
          .setFrame(id * 144 + poseIndex * 12 + (action?.dir ?? actor.dir) * 3 + (action?.frame ?? frame))
          .setPosition(Math.round(actor.x * 16), Math.round(actor.y * 16))
          .setDepth(actor.y * 16)
          .setAlpha(actor.hiding ? (actor.hidingPlace ? 0.4 : 0.7) : 1);
        this.labels[id]
          .setText(
            (id === 1 ? 'MIRA' : 'KIT') +
              (actor.pursuit && actor.pursuit.until > s.time
                ? ' / PURSUING'
                : ['searching-last-seen', 'checking-known-hide'].includes(actor.goal)
                  ? ' / INVESTIGATING'
                  : actor.goal === 'assigned-room'
                    ? ' / ON TASK'
                    : actor.goal === 'room-checked'
                      ? ' / CHECKED'
                      : ''),
          )
          .setPosition(actor.x * 16, actor.y * 16 - 19)
          .setDepth(id === 0 ? 10004 : 10001);
      } else {
        const resident = s.residents?.find((r) => r.station === a.station && r.index === id - 3);
        const visible = !!resident && residentAt(s, id - 3).visible;
        sprite.setVisible(visible);
        this.labels[id].setVisible(
          visible && Math.hypot(resident!.x - a.x, resident!.y - a.y) < 3 && lineOfSight(t, a, resident!),
        );
        if (!resident || !visible) return;
        this.labels[id]
          .setText(stationRole(station, id - 3).label.toUpperCase())
          .setPosition(resident.x * 16, resident.y * 16 - 19)
          .setColor('#dce8dc')
          .setDepth(10001);
        const motion = (this.motion[id] = sampleOrrbiMotion(
          this.motion[id],
          resident,
          s.time,
          `${resident.station}:${s.round}`,
        ));
        const idleAction = !s.settings.reducedMotion && Math.floor(s.time / 3 + id) % 4 === 0;
        const pose = motion.moving
          ? 'walk'
          : (resident.talkUntil ?? 0) > s.time
            ? 'interact'
            : idleAction
              ? 'inspect'
              : 'idle';
        sprite
          .setFrame(
            stationRoleIndex(station, id - 3) * 144 +
              CHARACTER_POSES.indexOf(pose) * 12 +
              resident.dir * 3 +
              (motion.moving
                ? orrbiStrideFrame(motion, s.settings.reducedMotion)
                : poseFrame(pose, s.time, s.settings.reducedMotion)),
          )
          .setPosition(resident.x * 16, resident.y * 16 + (this.speech?.nod(id, s) ?? 0))
          .setDepth(resident.y * 16);
      }
    });
    if (s.events.length < this.lastSpeechEvent) this.lastSpeechEvent = s.events.length;
    for (const event of s.events.slice(this.lastSpeechEvent)) {
      this.speech?.observe(event, s);
      this.interactions?.observe(event, s);
    }
    this.interactions?.update(s);
    this.lastSpeechEvent = s.events.length;
    const speechCamera = this.cameras.main;
    this.speech?.update(
      s,
      this.people.map((sprite, id) => ({ id, x: sprite.x, y: sprite.y, visible: sprite.visible })),
      { x: speechCamera.worldView.x, y: speechCamera.worldView.y, zoom: speechCamera.zoom },
    );
    const g = this.marker!;
    g.clear();
    this.foreground.forEach(({ image, x, y }) =>
      image.setAlpha(Math.abs(a.x - x - 0.5) < 1.15 && a.y < y + 1.8 && a.y > y - 0.8 ? 0.18 : 1),
    );
    // Contact shadows are smaller and quieter than the shell, with no permanent selection ring.
    this.people.forEach((sprite) => {
      if (sprite.visible) g.fillStyle(0x050c17, 0.4).fillEllipse(sprite.x, sprite.y + 1, 11, 3);
    });
    if (this.people[0]?.visible) {
      // A small steady chevron identifies the controlled crew member in a group.
      g.fillStyle(0xf7dc93).fillTriangle(
        a.x * 16 - 2,
        a.y * 16 - 23,
        a.x * 16 + 2,
        a.y * 16 - 23,
        a.x * 16,
        a.y * 16 - 20,
      );
    }
    const focused = focusedStationTarget(s);
    const target = focused?.kind === 'feature' ? focused.feature : undefined;
    const anchor = canTag(s) ? s.actors[s.hider] : focused;
    document.body.dataset.objectAnchor = String(!!anchor);
    if (anchor) {
      const bounds =
        focused && !canTag(s)
          ? stationTargetBounds(s, focused)
          : { x: anchor.x - 0.5, y: anchor.y - 1, w: 1, h: 1 };
      const x = (bounds.x + bounds.w / 2) * 16,
        y = (bounds.y + bounds.h) * 16;
      const camera = this.cameras.main;
      const prompt = document.getElementById('context-prompt');
      const canvasBounds = this.game.canvas.getBoundingClientRect();
      const screenX = (x - camera.midPoint.x) * camera.zoom + camera.width / 2 + canvasBounds.left;
      const screenY = (y - camera.midPoint.y) * camera.zoom + camera.height / 2 + canvasBounds.top;
      const playerX = (a.x * 16 - camera.midPoint.x) * camera.zoom + camera.width / 2 + canvasBounds.left;
      const playerY = (a.y * 16 - camera.midPoint.y) * camera.zoom + camera.height / 2 + canvasBounds.top;
      const promptHeight = prompt?.offsetHeight || 80;
      const promptWidth = prompt?.offsetWidth || 370;
      const below = screenY + 12;
      const above = screenY - bounds.h * 16 * camera.zoom - promptHeight - 12;
      const minY = 96,
        maxY = document.documentElement.clientHeight - promptHeight - 12;
      const overlapsPlayer = (top: number) =>
        Math.abs(screenX - playerX) < promptWidth / 2 + 32 &&
        top < playerY + 12 &&
        top + promptHeight > playerY - 72;
      let promptY = below <= maxY && !overlapsPlayer(below) ? below : above >= minY ? above : below;
      promptY = Math.max(minY, Math.min(maxY, promptY));
      let promptX = screenX;
      if (overlapsPlayer(promptY)) {
        const toRight = playerX + promptWidth / 2 + 36;
        promptX =
          toRight + promptWidth / 2 < document.documentElement.clientWidth - 12
            ? toRight
            : playerX - promptWidth / 2 - 36;
      }
      const obstacles = [
        ...document.querySelectorAll<HTMLElement>(
          '#space-dock,#space-minimap,#effects,.masthead,#movement-tools,.rail-nav,.tray-toggle,.speech-bubble',
        ),
      ]
        .filter(
          (el) =>
            !el.hidden &&
            getComputedStyle(el).visibility !== 'hidden' &&
            getComputedStyle(el).display !== 'none',
        )
        .map((el) => el.getBoundingClientRect())
        .filter((r) => r.width && r.height);
      const clampX = (v: number) =>
        Math.max(
          promptWidth / 2 + 12,
          Math.min(document.documentElement.clientWidth - promptWidth / 2 - 12, v),
        );
      const clampY = (v: number) => Math.max(minY, Math.min(maxY, v));
      const xs = [
        promptX,
        screenX,
        ...obstacles.flatMap((r) => [r.right + promptWidth / 2 + 12, r.left - promptWidth / 2 - 12]),
      ].map(clampX);
      const ys = [
        promptY,
        below,
        above,
        ...obstacles.flatMap((r) => [r.bottom + 12, r.top - promptHeight - 12]),
      ].map(clampY);
      const overlaps = (
        x: number,
        y: number,
        r: { left: number; right: number; top: number; bottom: number },
      ) =>
        x - promptWidth / 2 < r.right + 6 &&
        x + promptWidth / 2 > r.left - 6 &&
        y < r.bottom + 6 &&
        y + promptHeight > r.top - 6;
      const playerBox = { left: playerX - 26, right: playerX + 26, top: playerY - 72, bottom: playerY + 12 };
      const objectBox = {
        left: screenX - bounds.w * 8 * camera.zoom,
        right: screenX + bounds.w * 8 * camera.zoom,
        top: screenY - bounds.h * 16 * camera.zoom,
        bottom: screenY,
      };
      let best = Infinity;
      for (const cx of xs)
        for (const cy of ys) {
          const score =
            obstacles.filter((r) => overlaps(cx, cy, r)).length * 10000 +
            Number(overlaps(cx, cy, playerBox)) * 8000 +
            Number(overlaps(cx, cy, objectBox)) * 6000 +
            Math.abs(cx - screenX) +
            Math.abs(cy - below);
          if (score < best) {
            best = score;
            promptX = cx;
            promptY = cy;
          }
        }
      prompt?.style.setProperty('--object-x', `${promptX}px`);
      prompt?.style.setProperty('--object-y', `${promptY}px`);
      if (focused?.kind === 'feature' && !canTag(s))
        g.lineStyle(0.7, 0xffdb8c, 0.8).strokeRoundedRect(
          bounds.x * 16,
          bounds.y * 16,
          bounds.w * 16,
          bounds.h * 16,
          2,
        );
      if (focused?.kind === 'resident' && !canTag(s)) {
        g.lineStyle(0.8, 0xffdb8c, 0.9)
          .lineBetween(focused.x * 16 - 6, focused.y * 16 + 2, focused.x * 16 - 3, focused.y * 16 + 2)
          .lineBetween(focused.x * 16 + 3, focused.y * 16 + 2, focused.x * 16 + 6, focused.y * 16 + 2);
      }
      if (target && a.inspection?.feature === target.id && isHidingPlace(target.kind)) {
        g.fillStyle(0x0b1a27).fillRect(x - 9, y + 10, 18, 3);
        g.fillStyle(0x73ddd6).fillRect(
          x - 9,
          y + 10,
          18 * Math.min(1, a.inspection.progress / HIDING_PLACES[target.kind].inspect),
          3,
        );
      }
    }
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
      if (checking) g.lineStyle(1, 0xdfc58b, 0.8).strokeCircle(site.x * 16, site.y * 16, 7);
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
      if (s.phase === 'headstart' && s.hider !== 0 && noise.source === s.hider) continue;
      if (noise.station !== a.station || (noise.source !== 0 && !hearsNoise(s, a, noise))) continue;
      const age = Math.max(0, (s.time - noise.at) / 1.2);
      if (age >= 1 || noise.source === 0 || /door|footstep|running/i.test(noise.kind)) continue;
      // Two short sound ticks distinguish an audible lead from a scan or selection.
      const nx = noise.x * 16,
        ny = noise.y * 16,
        spread = s.settings.reducedMotion ? 5 : 4 + age * 4;
      g.lineStyle(1, noise.decoy ? 0xdfc58b : 0xb9d7e4, (1 - age) * 0.65)
        .lineBetween(nx - spread, ny - 3, nx - spread, ny + 3)
        .lineBetween(nx + spread, ny - 3, nx + spread, ny + 3);
    }
    for (const point of s.fieldcraft?.trail ?? [])
      if (
        !(s.phase === 'headstart' && s.hider !== 0 && point.owner === s.hider) &&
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
      ?.setText('TRAINING')
      .setPosition(terminal.x * 16, terminal.y * 16 - 32)
      .setVisible(a.inside === null);
    if (a.path.length) {
      g.fillStyle(0xe7ae20, 0.7);
      const goal = a.path.at(-1)!;
      g.fillRect(goal.x * 16 - 2, goal.y * 16 - 2, 4, 4);
    }
    // Tiny practical changes give the station activity without covering routes with effects.
    for (const p of t.props) {
      if (['station-computer', 'station-terminal', 'station-console'].includes(p.kind)) {
        const frame = s.settings.reducedMotion ? 0 : Math.floor(s.time / 1.4 + p.x) % 3;
        g.fillStyle(0x62dce0, 0.65).fillRect(p.x * 16 + 4, p.y * 16 + 7, 3 + frame * 2, 0.5);
      }
    }
    for (const b of t.buildings) {
      const x = b.door.x > b.interior.x ? b.x + b.w : b.x;
      const near = Math.hypot(a.x - x, a.y - b.door.y) < 2.5;
      g.fillStyle(near ? 0x88e1cf : 0xd3bc87, 0.85).fillRect(
        x * 16 + 2,
        (Math.floor(b.door.y) - 0.1) * 16,
        12,
        1,
      );
    }
  }
}
