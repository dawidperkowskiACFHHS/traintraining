import Phaser from 'phaser';
import type { State } from './types';
import {
  townCanvas,
  characterCanvas,
  playerCanvas,
  coverCanvas,
  buildingCanvas,
  treeCanvas,
  marketCanvas,
  residentCanvas,
  CHARACTER_POSES,
} from './art';
import { actorPose, poseFrame } from './animation';
import { canTag, stealthState } from './stealth';
import { CardFeedback } from './card-feedback';
import { CARDS } from './cards';
import { coverAt, TAG_RANGE, walkable, lineOfSight } from './local';
import { distance } from './random';
import { residentAt, nearbyResident } from './residents';
import { inTransit } from './transit';
import { serviceCanvas } from './service-art';
import { SpeechBubbles } from './speech-bubbles';
import { captureMoment } from './capture-presentation';
import {
  townFeatures,
  nearbyFeatures,
  perceivesActor,
  isHidingPlace,
  weatherAt,
  crowdAt,
  hearsNoise,
  HIDING_PLACES,
  passingTrainX,
} from './fieldcraft';
import { fieldObjectCanvas, fieldObjectState } from './field-art';
import { fieldAction } from './field-ui';
import { TRANSPORT } from './transport';
import { TownLife } from './town-life';
import { roomBuilding, streetPassage } from './room-space';
import { investigationSites, searchHint } from './investigation';
export class TownScene extends Phaser.Scene {
  getState: () => State;
  onWalk: (x: number, y: number) => void;
  private terrain?: Phaser.GameObjects.Image;
  private people: Phaser.GameObjects.Image[] = [];
  private silhouette?: Phaser.GameObjects.Image;
  private resident: Phaser.GameObjects.Image[] = [];
  private coverSprites: Phaser.GameObjects.Image[] = [];
  private foreground: Phaser.GameObjects.Image[] = [];
  private signs: Phaser.GameObjects.Text[] = [];
  private last = '';
  private appearanceKey = '';
  private playerTexturePrefix = 'player-a';
  private focus?: Phaser.GameObjects.Zone;
  private markers?: Phaser.GameObjects.Graphics;
  private train?: Phaser.GameObjects.Container;
  private service?: Phaser.GameObjects.Image;
  private serviceLabel?: Phaser.GameObjects.Text;
  private feedback?: CardFeedback;
  private captureEffect?: Phaser.GameObjects.Graphics;
  private speech?: SpeechBubbles;
  private lastEvent = 0;
  private crowdPeople: Phaser.GameObjects.Image[] = [];
  private searchLabels: Phaser.GameObjects.Text[] = [];
  private life?: TownLife;
  private lastPositions = [
    { x: 0, y: 0 },
    { x: 0, y: 0 },
    { x: 0, y: 0 },
  ];
  private walkUntil = [0, 0, 0];
  constructor(getState: () => State, onWalk: (x: number, y: number) => void) {
    super('town');
    this.getState = getState;
    this.onWalk = onWalk;
  }
  create() {
    this.searchLabels = [0, 1, 2].map(() =>
      this.add
        .text(0, 0, '', {
          fontFamily: 'Atkinson, sans-serif',
          fontSize: '7px',
          color: '#fff4d1',
          backgroundColor: '#493b50',
          padding: { x: 3, y: 2 },
        })
        .setResolution(4)
        .setOrigin(0.5, 1)
        .setDepth(10002)
        .setVisible(false),
    );
    for (const kind of [
      'wardrobe',
      'changing',
      'booth',
      'counter',
      'lights',
      'blinds',
      'obstacle',
      'window',
      'backdoor',
      'gate',
      'corridor',
    ] as const)
      for (const state of ['default', 'open', 'closed', 'off'] as const)
        this.textures.addCanvas(`field-${kind}-${state}`, fieldObjectCanvas(kind, state));
    for (const kind of ['local', 'express', 'bus', 'ferry'] as const)
      for (const open of [true, false])
        this.textures.addCanvas(`service-${kind}-${open}`, serviceCanvas(kind, open));
    this.service = this.add.image(0, 0, 'service-local-true').setOrigin(0.5, 0).setVisible(false);
    this.serviceLabel = this.add
      .text(0, 0, '', {
        fontFamily: 'Atkinson, sans-serif',
        fontSize: 8,
        color: '#694b39',
        backgroundColor: '#faf3da',
        padding: { x: 5, y: 3 },
      })
      .setOrigin(0.5, 1)
      .setResolution(4)
      .setDepth(10001);
    for (const kind of ['bush', 'crate', 'hedge'] as const)
      this.textures.addCanvas(`cover-${kind}`, coverCanvas(kind));
    this.textures.addCanvas('tree-round', treeCanvas(false));
    this.textures.addCanvas('tree-pine', treeCanvas(true));
    for (let i = 0; i < 3; i++) this.textures.addCanvas(`market-${i}`, marketCanvas(i));
    for (let id = 0; id < 3; id++)
      for (const pose of CHARACTER_POSES)
        for (let d = 0; d < 4; d++)
          for (let f = 0; f < 3; f++) {
            this.textures.addCanvas(
              `person-${id}-${pose}-${d}-${f}`,
              characterCanvas(
                ['#db9763', '#669b99', '#a77c99', '#89975e', '#9e8970', '#638f83'][id],
                id === 2 ? '#b98564' : '#e2ba85',
                d,
                f,
                id === 0 || id === 2,
                undefined,
                pose,
              ),
            );
          }
    for (let id = 0; id < 3; id++)
      for (const pose of ['idle', 'walk', 'interact', 'wait'] as const)
        for (let dir = 0; dir < 4; dir++)
          for (let frame = 0; frame < 3; frame++)
            this.textures.addCanvas(
              `resident-${id}-${pose}-${dir}-${frame}`,
              residentCanvas(id, dir, frame, pose),
            );
    this.feedback = new CardFeedback(this);
    this.captureEffect = this.add.graphics().setDepth(10004);
    this.speech = new SpeechBubbles(document.getElementById('speech-layer')!);
    this.focus = this.add.zone(0, 0, 1, 1);
    this.cameras.main.setBounds(0, 0, 960, 704);
    const fitPixels = () =>
      this.cameras.main.setZoom(
        Math.max(2, Math.ceil(this.scale.width / 960), Math.ceil(this.scale.height / 704)),
      );
    fitPixels();
    this.scale.on(Phaser.Scale.Events.RESIZE, fitPixels);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () =>
      this.scale.off(Phaser.Scale.Events.RESIZE, fitPixels),
    );
    this.cameras.main.startFollow(this.focus, false, 0.13, 0.13);
    this.people = [0, 1, 2].map((id) => this.add.image(0, 0, `person-${id}-idle-2-0`).setOrigin(0.5, 0.92));
    this.silhouette = this.add
      .image(0, 0, 'person-0-idle-2-0')
      .setOrigin(0.5, 0.92)
      .setTint(0xc9eeff)
      .setAlpha(0.28)
      .setDepth(9999)
      .setVisible(false);
    this.resident = [0, 1, 2].map((id) =>
      this.add.image(0, 0, `resident-${id}-idle-2-0`).setOrigin(0.5, 0.92),
    );
    this.markers = this.add.graphics().setDepth(10000);
    this.life = new TownLife(this);
    const g = this.add.graphics();
    g.fillStyle(0x3d685f);
    g.fillRoundedRect(0, 0, 210, 35, 7);
    g.fillStyle(0xe5dbb4);
    g.fillRect(4, 5, 202, 8);
    g.fillStyle(0x82aaa6);
    for (let x = 9; x < 195; x += 28) g.fillRect(x, 17, 20, 10);
    g.fillStyle(0x354d45);
    g.fillCircle(27, 36, 6);
    g.fillCircle(178, 36, 6);
    this.train = this.add.container(0, 40 * 16, [g]).setDepth(40 * 16);
    this.train.setAlpha(0.65);
    this.train.add(
      this.add
        .text(70, 6, 'NON-STOP', { fontFamily: 'Atkinson, sans-serif', fontSize: 7, color: '#193b47' })
        .setResolution(4),
    );
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (p.leftButtonDown()) {
        const pos = this.cameras.main.getWorldPoint(p.x, p.y);
        this.onWalk(pos.x / 16, pos.y / 16);
      }
    });
    this.lastEvent = this.getState().events.length;
  }
  update() {
    const s = this.getState(),
      a = s.actors[0];
    const capture = captureMoment(s),
      age = capture ? performance.now() - capture.at : 0;
    if (!a || !this.focus) return;
    const appearanceKey = JSON.stringify(s.appearance);
    if (appearanceKey !== this.appearanceKey) {
      const previousPrefix = this.playerTexturePrefix;
      this.playerTexturePrefix = previousPrefix === 'player-a' ? 'player-b' : 'player-a';
      for (const pose of CHARACTER_POSES)
        for (let direction = 0; direction < 4; direction++)
          for (let frame = 0; frame < 3; frame++)
            this.textures.addCanvas(
              `${this.playerTexturePrefix}-${pose}-${direction}-${frame}`,
              playerCanvas(s.appearance, direction, frame, pose),
            );
      this.people[0].setTexture(`${this.playerTexturePrefix}-idle-${a.dir}-0`);
      for (const pose of CHARACTER_POSES)
        for (let direction = 0; direction < 4; direction++)
          for (let frame = 0; frame < 3; frame++) {
            const key = `${previousPrefix}-${pose}-${direction}-${frame}`;
            if (this.textures.exists(key)) this.textures.remove(key);
          }
      this.appearanceKey = appearanceKey;
    }
    const station = s.world.stations[a.station],
      key = `${s.world.seed}:${a.station}:${a.inside}:${s.fieldcraft?.revision ?? 0}`;
    const room = a.inside === null ? undefined : station.local.buildings[a.inside]?.room;
    const camera = this.cameras.main;
    const roomFocus = (position: number, start: number, size: number, viewport: number) =>
      size < viewport
        ? start + size / 2
        : Phaser.Math.Clamp(position, start + viewport / 2, start + size - viewport / 2);
    const focusX = room
      ? roomFocus(a.x * 16, room.x * 16 - 48, room.w * 16 + 96, camera.width / camera.zoom)
      : a.x * 16;
    const focusY = room
      ? roomFocus(a.y * 16, room.y * 16 - 48, room.h * 16 + 96, camera.height / camera.zoom)
      : a.y * 16;
    if (this.last !== key) {
      const arriving = !!this.last;
      this.last = key;
      this.focus.setPosition(focusX, focusY);
      camera.setBackgroundColor(room ? '#18282c' : '#a8c67e');
      if (room) camera.removeBounds();
      else camera.setBounds(0, 0, 960, 704);
      camera.centerOn(focusX, focusY);
      this.feedback?.clear();
      this.speech?.clear();
      if (arriving && !s.settings.reducedMotion) this.cameras.main.fadeIn(180, 15, 35, 50);
      this.terrain?.destroy();
      if (this.textures.exists('town-current')) this.textures.remove('town-current');
      this.textures.addCanvas('town-current', townCanvas(station, a.inside, false, true));
      this.terrain = this.add.image(0, 0, 'town-current').setOrigin(0).setDepth(-1);
      this.foreground.forEach((sprite) => sprite.destroy());
      this.signs.forEach((sign) => sign.destroy());
      this.foreground = [];
      this.signs = [];
      const sign = (text: string, x: number, y: number, size: number, maxWidth: number) => {
        const label = this.add
          .text(x, y, text, {
            fontFamily: 'Atkinson, sans-serif',
            fontSize: size,
            color: '#f7edcf',
            backgroundColor: '#29483f',
            padding: { x: 2, y: 1 },
          })
          .setResolution(4)
          .setOrigin(0, 0.5)
          .setDepth(y + 45);
        if (label.width > maxWidth) label.setScale(maxWidth / label.width, 1);
        label.texture.setFilter(Phaser.Textures.FilterMode.LINEAR);
        this.signs.push(label);
      };
      station.local.buildings.forEach((stored, i) => {
        if (room && a.inside !== i) return;
        const b = a.inside === i ? roomBuilding(stored) : stored;
        const texture = `building-${i}`;
        if (this.textures.exists(texture)) this.textures.remove(texture);
        this.textures.addCanvas(
          texture,
          buildingCanvas(
            b,
            a.inside === i,
            (station.local.features ?? [])
              .filter((f) => f.building === i && f.moved && f.original)
              .map((f) => f.original!),
          ),
        );
        this.foreground.push(
          this.add
            .image(b.x * 16 - 10, b.y * 16 - 12, texture)
            .setOrigin(0)
            .setDepth(a.inside === i ? -0.5 : (b.y + b.h) * 16 + 30),
        );
        if (['cafe', 'library', 'mall'].includes(b.kind) && a.inside !== i)
          sign(
            b.kind === 'cafe' ? 'CAFÉ' : b.kind === 'mall' ? 'SHOPS' : 'BOOKS',
            b.x * 16 + 8,
            (b.y + b.h) * 16 - 11,
            7,
            29,
          );
      });
      for (let y = 0; !room && y < 42; y++)
        for (let x = 0; x < station.local.width; x++)
          if (station.local.tiles[y * station.local.width + x] === 7)
            this.foreground.push(
              this.add
                .image(
                  x * 16 - 24,
                  y * 16 - 54,
                  station.kind === 'forest' && (x + y) % 3 === 0 ? 'tree-pine' : 'tree-round',
                )
                .setOrigin(0)
                .setDepth(y * 16 + 29),
            );
      station.local.props.forEach((p) => {
        if (room) return;
        if (p.kind === 'market')
          this.foreground.push(
            this.add
              .image(p.x * 16 - 6, p.y * 16 - 28, `market-${(p.x + p.y) % 3}`)
              .setOrigin(0)
              .setDepth((p.y + 1) * 16 + 30),
          );
        if (p.kind === 'station') sign(station.name, p.x * 16 + 6, p.y * 16 + 9, 9, 74);
        if (p.kind === 'sign') sign('RAIL', p.x * 16 - 7, p.y * 16 - 9, 7, 25);
      });
      this.coverSprites.forEach((sprite) => sprite.destroy());
      this.coverSprites = (room ? [] : (station.local.cover ?? [])).map((cover) =>
        this.add
          .image(cover.x * 16, cover.y * 16, `cover-${cover.kind}`)
          .setOrigin(0.5, 0.8)
          .setDepth(cover.y * 16 + 31),
      );
      for (const f of townFeatures(station.local)) {
        if (
          f.kind === 'crowd' ||
          (f.building !== undefined && a.inside !== f.building && !['window', 'backdoor'].includes(f.kind))
        )
          continue;
        const p =
          a.inside === null &&
          f.building !== undefined &&
          station.local.buildings[f.building].room &&
          ['window', 'backdoor'].includes(f.kind)
            ? streetPassage(station.local.buildings[f.building], f)
            : ['window', 'backdoor', 'gate'].includes(f.kind)
              ? (f.passage ?? f)
              : f;
        if (room && f.building !== a.inside) continue;
        if (f.kind !== 'obstacle')
          this.foreground.push(
            this.add
              .image(p.x * 16, p.y * 16, `field-${f.kind}-${fieldObjectState(station.local, f)}`)
              .setOrigin(0.5, 0.9)
              .setScale(isHidingPlace(f.kind) ? 0.85 : 0.6)
              .setDepth(p.y * 16 + 32),
          );
        const label = this.add
          .text(p.x * 16, p.y * 16 - 35, f.label, {
            fontFamily: 'Atkinson, sans-serif',
            fontSize: '8px',
            color: '#fff4ce',
            backgroundColor: '#304b46',
            padding: { x: 3, y: 2 },
          })
          .setResolution(4)
          .setOrigin(0.5, 1)
          .setDepth(10000)
          .setData('fieldFeature', f);
        this.signs.push(label);
      }
      this.life?.rebuild(station);
    }
    this.focus.setPosition(focusX, focusY);
    this.cameras.main.setLerp(s.settings.reducedMotion ? 1 : 0.13, s.settings.reducedMotion ? 1 : 0.13);
    const t = station.local;
    this.life?.update(s);
    this.people.forEach((sprite, id) => {
      const actor = s.actors[id],
        visible =
          actor.station === a.station &&
          actor.inside === a.inside &&
          !inTransit(actor, s.time) &&
          (id === 0 ||
            (capture?.hider === id && capture.station === a.station) ||
            (id !== s.hider && s.hider !== 0) ||
            perceivesActor(s, a, actor, id === s.hider ? (s.rules.sightRange ?? 7) : 7));
      sprite.setVisible(visible);
      sprite
        .setAlpha(!capture && id === 0 && actor.hiding ? (actor.hidingPlace ? 0.5 : 0.78) : 1)
        .setScale(1);
      if (visible) {
        if (distance(actor, this.lastPositions[id]) > 0.001) this.walkUntil[id] = s.time + 0.12;
        this.lastPositions[id] = { x: actor.x, y: actor.y };
        const basePose =
          capture?.tagger === id
            ? 'interact'
            : actorPose(s, actor, !!actor.path.length || s.time < this.walkUntil[id]);
        const pose =
          !s.settings.reducedMotion && this.speech?.talking(id) && basePose === 'idle'
            ? 'interact'
            : basePose;
        const f = poseFrame(pose, capture ? performance.now() / 1000 : s.time, s.settings.reducedMotion);
        sprite
          .setTexture(
            id === 0
              ? `${this.playerTexturePrefix}-${pose}-${actor.dir}-${f}`
              : `person-${id}-${pose}-${actor.dir}-${f}`,
          )
          .setPosition(Math.round(actor.x * 16), Math.round(actor.y * 16) + (this.speech?.nod(id, s) ?? 0))
          .setDepth(capture && [capture.tagger, capture.hider].includes(id) ? 10003 : actor.y * 16 + 30);
        if (capture && !s.settings.reducedMotion) {
          const p = Math.min(1, age / 320);
          if (id === capture.hider) {
            sprite.y -= Math.sin(p * Math.PI) * 5;
            const stretch = Math.sin(Math.min(1, age / 240) * Math.PI) * 0.12;
            sprite.setScale(1 + stretch, 1 - stretch);
          } else if (id === capture.tagger) {
            const dx = capture.x - actor.x,
              dy = capture.y - actor.y,
              d = Math.hypot(dx, dy) || 1;
            const reach = Math.sin(p * Math.PI) * 3;
            sprite.x += (dx / d) * reach;
            sprite.y += (dy / d) * reach;
          }
        }
      }
    });
    const player = this.people[0],
      playerBounds = player.getBounds();
    this.searchLabels.forEach((label, id) => {
      const actor = s.actors[id],
        f = townFeatures(t).find((f) => f.id === actor.inspection?.feature);
      const visible =
        this.people[id].visible &&
        actor.station === a.station &&
        !!actor.inspection &&
        !!f &&
        isHidingPlace(f.kind);
      label.setVisible(visible);
      if (visible && f && isHidingPlace(f.kind))
        label
          .setText(
            `Checking ${f.label.toLowerCase()} · ${actor.inspection!.progress.toFixed(1)} / ${HIDING_PLACES[f.kind].inspect}s`,
          )
          .setPosition(actor.x * 16, actor.y * 16 - 34);
    });
    let occluded = false;
    for (const sprite of [...this.foreground, ...this.coverSprites]) {
      const bounds = sprite.getBounds();
      const overlap =
        player.visible &&
        sprite.depth > player.depth &&
        bounds.left < playerBounds.right - 4 &&
        bounds.right > playerBounds.left + 4 &&
        bounds.top < playerBounds.bottom - 5 &&
        bounds.bottom > playerBounds.top + 5;
      const target = overlap ? (a.hiding ? 0.7 : 0.35) : 1;
      sprite.setAlpha(
        s.settings.reducedMotion
          ? target
          : Phaser.Math.Linear(sprite.alpha, target, Math.min(1, this.game.loop.delta / 90)),
      );
      occluded ||= overlap;
    }
    this.silhouette!.setTexture(player.texture.key)
      .setPosition(player.x, player.y)
      .setVisible(occluded && player.visible && !a.hiding);
    this.resident.forEach((sprite, i) => {
      const resident = residentAt(s, i);
      const pose =
        !s.settings.reducedMotion && this.speech?.talking(i + 3) && resident.pose !== 'walk'
          ? 'interact'
          : resident.pose;
      const frame = poseFrame(pose, s.time + i, s.settings.reducedMotion);
      sprite
        .setVisible(resident.visible)
        .setTexture(`resident-${i}-${pose}-${resident.dir}-${frame}`)
        .setPosition(
          Math.round(resident.x * 16),
          Math.round(resident.y * 16) + (this.speech?.nod(i + 3, s) ?? 0),
        )
        .setDepth(resident.y * 16 + 30);
    });
    const crowds = a.inside === null ? townFeatures(t).filter((f) => f.kind === 'crowd') : [];
    const crowdPoints = crowds
      .flatMap((f) =>
        Array.from({ length: 5 }, (_, i) => {
          const offsets = [
            [-2.1, -0.6],
            [0.5, -2.2],
            [2.2, 0.8],
            [-1.4, 2],
            [0.4, 0.7],
          ];
          const [dx, dy] = offsets[i];
          const home = { x: f.x + dx, y: f.y + dy };
          const phase = s.settings.reducedMotion ? 0 : (s.time + i * 7) % 32;
          const step = phase < 3 ? phase / 3 : phase < 16 ? 1 : phase < 19 ? 1 - (phase - 16) / 3 : 0;
          const target = { x: home.x + (i % 2 ? 0 : 0.65), y: home.y + (i % 2 ? 0.65 : 0) };
          const canPace = walkable(t, target.x, target.y) && lineOfSight(t, home, target);
          return {
            x: home.x + (canPace ? (target.x - home.x) * step : 0),
            y: home.y + (canPace ? (target.y - home.y) * step : 0),
            dir: i % 4,
            pose:
              canPace && (phase < 3 || (phase >= 16 && phase < 19)) && !s.settings.reducedMotion
                ? 'walk'
                : i % 2
                  ? 'interact'
                  : 'wait',
          };
        }),
      )
      .filter((p) => walkable(t, p.x, p.y) && distance(p, a) > 0.6);
    while (this.crowdPeople.length < crowdPoints.length)
      this.crowdPeople.push(this.add.image(0, 0, 'resident-0-idle-2-0').setOrigin(0.5, 0.92).setScale(0.88));
    this.crowdPeople.forEach((sprite, i) => {
      const p = crowdPoints[i];
      sprite.setVisible(!!p);
      if (p)
        sprite
          .setTexture(
            `resident-${i % 3}-${p.pose}-${p.dir}-${poseFrame(p.pose as 'walk' | 'interact' | 'wait', s.time + i, s.settings.reducedMotion)}`,
          )
          .setScale(i % 3 === 0 ? 0.94 : 0.88)
          .setPosition(p.x * 16, p.y * 16)
          .setDepth(p.y * 16 + 30);
    });
    const errandInReach = s.effects.some((e) => e.target?.station === a.station && distance(a, e.target) < 1);
    const actionableFeature =
      !canTag(s) && !nearbyResident(s) && !errandInReach
        ? nearbyFeatures(s).find((f) => f.kind !== 'crowd')
        : undefined;
    const closestFeature =
      actionableFeature ??
      townFeatures(t)
        .filter(
          (f) =>
            f.kind !== 'crowd' &&
            (f.building === undefined || f.building === a.inside || ['window', 'backdoor'].includes(f.kind)),
        )
        .sort((left, right) => distance(a, left) - distance(a, right))[0];
    for (const sign of this.signs) {
      const f = sign.getData('fieldFeature');
      if (f) {
        const ready = f.id === actionableFeature?.id;
        sign.setVisible(
          !ready && f.id !== a.hidingPlace && f.id === closestFeature?.id && distance(a, f) < 3.2,
        );
        sign.setText(
          ready
            ? `${s.settings.bindings.interact.replace('Key', '')} / A · ${fieldAction(s, f)} ${f.label.toLowerCase()}`
            : f.label,
        );
        sign.setBackgroundColor(ready ? '#3c3245' : '#304b46');
      }
    }
    this.train?.setPosition(passingTrainX(s.time), 40 * 16 + 1);
    const leg = a.journey[0],
      wait = leg ? leg.depart - s.time : Infinity;
    const serving = !!leg && wait > 0 && wait <= 7 && leg.kind !== 'walk';
    this.service!.setVisible(serving);
    this.serviceLabel!.setVisible(serving);
    // Timetable service stops by the party. Through trains remain on the far track.
    if (serving) {
      const approach = Math.max(0, (wait - 4) / 3),
        x = t.platform.x * 16 - approach * 650;
      const y = leg.kind === 'bus' ? 37.5 * 16 : 39 * 16;
      this.service!.setTexture(`service-${leg.kind}-${wait <= 4}`)
        .setPosition(x, y)
        .setDepth(y + 55);
      this.serviceLabel!.setPosition(t.platform.x * 16, y - 7).setText(
        `${leg.kind === 'ferry' ? 'FERRY BOARDING' : wait > 4 ? 'YOUR ' + TRANSPORT[leg.kind].name.toUpperCase() + ' ARRIVING' : 'BOARD ' + TRANSPORT[leg.kind].name.toUpperCase() + ' HERE'} · ${s.world.stations[leg.to].name}`,
      );
    }
    this.markers!.clear();
    const research = s.investigation?.active;
    if (research?.actor === 0 && research.station === a.station) {
      const site = investigationSites(s).find((p) => p.id === research.site);
      if (site) this.markers!.lineStyle(2, 0x40374d, 0.9).strokeCircle(site.x * 16, site.y * 16, 16);
    }
    const hint = searchHint(s);
    if (hint && a.inside === null)
      this.markers!.lineStyle(2, 0x73546c, 0.8).strokeRoundedRect(
        (hint.x - hint.radius / 2) * 16,
        (hint.y - hint.radius / 2) * 16,
        hint.radius * 16,
        hint.radius * 16,
        8,
      );
    for (const f of townFeatures(t)) {
      if (f.building !== undefined && f.building !== a.inside && !['window', 'backdoor'].includes(f.kind))
        continue;
      if (f.kind === 'crowd') {
        this.markers!.lineStyle(1, 0xe9d8a6, 0.25).strokeEllipse(f.x * 16, f.y * 16, 70, 32);
      } else if (!a.hiding && distance(a, f) < 4) {
        const selected = f.id === actionableFeature?.id;
        this.markers!.lineStyle(
          selected ? 2 : 1,
          selected ? 0xffedb1 : 0xf0d396,
          selected ? 1 : 0.3,
        ).strokeRoundedRect(f.x * 16 - 9, f.y * 16 - 8, 18, 16, 2);
      }
    }
    for (const noise of s.fieldcraft?.noises ?? []) {
      if (noise.station !== a.station || (noise.source !== 0 && !hearsNoise(s, a, noise))) continue;
      const age = (s.time - noise.at) / 6;
      if (a.hiding && distance(a, noise) < 2) continue;
      this.markers!.lineStyle(
        1,
        noise.source === 0 && noise.decoy ? 0xebbc7c : 0xf4e2b3,
        (1 - age) * 0.5,
      ).strokeCircle(noise.x * 16, noise.y * 16, (s.settings.reducedMotion ? 1.3 : 0.6 + age * 2) * 16);
    }
    for (const p of s.fieldcraft?.trail ?? [])
      if (p.station === a.station && distance(a, p) < 8 && lineOfSight(t, a, p)) {
        this.markers!.fillStyle(0x806d53, 0.65)
          .fillEllipse(p.x * 16 - 2, p.y * 16, 2, 4)
          .fillEllipse(p.x * 16 + 2, p.y * 16 + 3, 2, 4);
      }
    if (weatherAt(s) === 'rain' && a.inside === null && !s.settings.reducedMotion) {
      const view = this.cameras.main.worldView;
      this.markers!.lineStyle(0.7, 0xb4d4db, 0.22);
      for (let i = 0; i < 32; i++) {
        const x = view.x + ((i * 67 + s.time * 10) % view.width),
          y = view.y + ((i * 43 + s.time * 105) % view.height);
        this.markers!.lineBetween(x, y, x - 2, y + 7);
      }
    }
    if (!inTransit(a, s.time) && (s.settings.playerMarker ?? true) && !a.hiding) {
      this.markers!.lineStyle(1, 0xfff1bf, 0.8);
      this.markers!.strokeEllipse(a.x * 16, a.y * 16 + 1, 14, 6);
    }
    const cover =
      s.hider === 0 ? (townFeatures(t).find((f) => f.id === a.hidingPlace) ?? coverAt(t, a)) : null;
    const stealth = stealthState(s),
      tagging = canTag(s);
    let status = '';
    if (!inTransit(a, s.time) && ['headstart', 'search'].includes(s.phase)) {
      if (s.hider === 0 && cover) {
        this.markers!.lineStyle(1.5, stealth === 'spotted' ? 0xf0ad87 : 0xf3f6e8, 0.9);
        this.markers!.strokeEllipse(cover.x * 16, cover.y * 16 + 2, 22, 9);
      }
      if (tagging) {
        const hider = s.actors[s.hider];
        this.markers!.lineStyle(2.5, 0x112a3a, 0.65).strokeCircle(hider.x * 16, hider.y * 16, TAG_RANGE * 16);
        this.markers!.lineStyle(1, 0xf1d3a0, 0.85).strokeCircle(hider.x * 16, hider.y * 16, TAG_RANGE * 16);
        status = s.settings.bindings.interact.replace('Key', '') + ' / A · TAG';
      } else if (s.hider === 0)
        status =
          stealth === 'spotted'
            ? 'SPOTTED · BREAK SIGHT'
            : stealth === 'concealed'
              ? 'CONCEALED · KEEP STILL'
              : cover
                ? s.settings.bindings.hide.replace('Key', '') + ' / X · COVER'
                : '';
      if (stealth === 'tracked') status = 'HIDING SPOT SEEN · MOVE TO LOSE THEM';
      else if (a.hidingPlace && stealth !== 'spotted')
        status =
          'HIDDEN · ' +
          (townFeatures(t)
            .find((f) => f.id === a.hidingPlace)
            ?.label.toUpperCase() ?? 'KEEP STILL');
      else if (a.inspection) status = `INSPECTING · ${a.inspection.progress.toFixed(1)}s`;
      else if (!status && crowdAt(s, a))
        status =
          a.sprinting || (a.movingUntil ?? 0) > s.time ? 'MOVING · STANDING OUT' : 'CROWD · BLENDING IN';
    }
    const condition = document.getElementById('player-condition');
    if (condition) {
      if (condition.textContent !== status) condition.textContent = status;
      condition.hidden = !status;
      condition.dataset.danger = String(stealth === 'spotted' || stealth === 'tracked');
    }
    if (a.path.length) {
      this.markers!.lineStyle(1, 0xf9edb9, 0.7);
      this.markers!.beginPath();
      this.markers!.moveTo(a.x * 16, a.y * 16);
      for (const p of a.path) this.markers!.lineTo(p.x * 16, p.y * 16);
      this.markers!.strokePath();
      const p = a.path.at(-1)!;
      this.markers!.strokeCircle(p.x * 16, p.y * 16, 4);
    }
    for (const e of s.effects)
      if (e.target?.station === a.station) {
        this.markers!.lineStyle(2, 0xf5df93);
        this.markers!.strokeCircle(e.target.x * 16, e.target.y * 16, 8);
        if (e.card === 11) {
          const x = e.target.x * 16,
            y = e.target.y * 16;
          this.markers!.fillStyle(0xb17e55);
          this.markers!.fillRoundedRect(x - 6, y - 4, 12, 10, 2);
          this.markers!.lineStyle(1, 0x4b6150);
          this.markers!.strokeRect(x - 2, y - 7, 5, 4);
          this.markers!.fillStyle(0x4b6150);
          this.markers!.fillCircle(x - 4, y + 7, 1.5);
          this.markers!.fillCircle(x + 4, y + 7, 1.5);
        }
        if (e.card === 8) {
          const x = e.target.x * 16,
            y = e.target.y * 16;
          this.markers!.fillStyle(0xf4e3ad);
          for (let i = 0; i < 5; i++)
            this.markers!.fillCircle(
              x + Math.sin((i * Math.PI * 2) / 5) * 4,
              y + Math.cos((i * Math.PI * 2) / 5) * 4,
              2.5,
            );
          this.markers!.fillStyle(0xd19c5b);
          this.markers!.fillCircle(x, y, 2);
        }
      }
    if (this.lastEvent > s.events.length) this.lastEvent = 0;
    if (s.events.length > this.lastEvent) {
      const events = s.events.slice(this.lastEvent);
      this.lastEvent = s.events.length;
      for (const event of events) {
        this.speech?.observe(event, s);
        if (event.type === 'card' && event.card !== undefined) {
          const caster = s.actors[event.actor ?? s.hider];
          const visible =
            caster.id === 0 ||
            (caster.station === a.station && !inTransit(caster, s.time) && perceivesActor(s, a, caster));
          const origin = visible ? caster : a;
          const nearTop = (origin.y * 16 - this.cameras.main.worldView.y) * this.cameras.main.zoom < 200;
          const cueY = origin.y * 16 + (nearTop ? 85 : -42);
          if (visible) this.feedback?.play(event.card, caster.x * 16, cueY);
          else if (CARDS[event.card]?.type === 'curse') this.feedback?.play(event.card, a.x * 16, cueY);
        }
      }
      if (!s.settings.reducedMotion && events.some((e) => e.type === 'capture'))
        this.cameras.main.shake(110, 0.0015);
    }
    this.feedback?.update(s.settings.reducedMotion);
    const burst = this.captureEffect!;
    burst.clear();
    if (capture && capture.station === a.station) {
      const x = capture.x * 16,
        y = capture.y * 16 - 13;
      const p = s.settings.reducedMotion ? 0 : Math.min(1, age / 620),
        radius = 8 + (1 - Math.pow(1 - p, 3)) * 24;
      burst.lineStyle(2, 0xf6d47b, s.settings.reducedMotion ? 0.9 : 1 - p);
      burst.strokeCircle(x, y, radius);
      if (!s.settings.reducedMotion && p < 1)
        for (let i = 0; i < 8; i++) {
          const angle = (i * Math.PI) / 4;
          burst.fillStyle(i % 2 ? 0xfff8dc : 0xe8a35c, 1 - p);
          burst.fillRect(
            Math.round(x + Math.cos(angle) * radius) - 2,
            Math.round(y + Math.sin(angle) * radius) - 2,
            4,
            4,
          );
        }
    }
    this.speech?.update(
      s,
      [...this.people, ...this.resident].map((sprite, id) => ({
        id,
        x: sprite.x,
        y: sprite.y,
        visible: sprite.visible,
      })),
      { x: this.cameras.main.worldView.x, y: this.cameras.main.worldView.y, zoom: this.cameras.main.zoom },
    );
    if (!document.body.classList.contains('town-ready')) {
      document.body.classList.add('town-ready');
      document.body.classList.remove('game-starting');
    }
  }
}
