import Phaser from 'phaser';
import type { Point, Town } from './types';
import { CHARACTER_POSES } from './art';
import { ORRBI_SOURCE, orrbiCrewCanvas } from './orrbi';
import { STATION_CREW_SOURCE } from './station-crew-art';
import {
  academyFloorCanvas,
  academyFixtureCanvas,
  academyShuttleCanvas,
  academyDoorAtlas,
  academyCabinCanvas,
} from './academy-adventure-art';
import { pipAtlas, pipFrame, type PipPose } from './pip-art';
import { nextEncounter, roomOpen, type AdventureState } from './academy-adventure-state';
import {
  adventureDeck,
  adventureTemplates,
  objects,
  route,
  syncDoors,
  type AdventureObject,
} from './academy-adventure-world';
import { journeyFrame } from './academy-adventure-travel';
import type { EncounterId } from './academy-adventure-content';
import { FIELD_COURSES } from './academy-field-training';
import { ACADEMY_STATION_ART, academyMaterial, type AcademyStationArt } from './academy-station-kit';
import { ACADEMY_PLANETS } from './academy-planets';
import { advanceAdventureStride } from './academy-adventure-animation';

const WORLD_LINES: Partial<Record<EncounterId, [string, string]>> = {
  H01: ['pilot', 'ICCM clearance set. Shuttle 01 is ready.'],
  R01: ['instructor', 'Guide collected. Now match the prepared case.'],
  R02: ['instructor', 'Case confirmed. Inspect its starting handoff.'],
  R03: ['instructor', 'Evidence recorded. Practice bay is open.'],
  P01: ['instructor', 'Procedure connected. Try the prepared handoff.'],
  P02: ['clerk', 'Practice verified. Dispatch bay is open.'],
  F01: ['clerk', 'Your confirmed dossier is ready.'],
  F02: ['clerk', 'Dispatch registered. Check the current evidence.'],
  F03: ['clerk', 'Handoff verified. Your receipt is ready.'],
};
function atPath(points: Point[], fraction: number) {
  const lengths = points.slice(1).map((p, i) => Math.hypot(p.x - points[i].x, p.y - points[i].y));
  let d = lengths.reduce((a, b) => a + b, 0) * Math.max(0, Math.min(1, fraction));
  for (let i = 0; i < lengths.length; i++) {
    if (d <= lengths[i]) {
      const p = lengths[i] ? d / lengths[i] : 0;
      return {
        x: points[i].x + (points[i + 1].x - points[i].x) * p,
        y: points[i].y + (points[i + 1].y - points[i].y) * p,
      };
    }
    d -= lengths[i];
  }
  return points.at(-1)!;
}

export class AdventureScene extends Phaser.Scene {
  private crew?: Phaser.GameObjects.Sprite;
  private pet?: Phaser.GameObjects.Sprite;
  private shuttle?: Phaser.GameObjects.Image;
  private cabin?: Phaser.GameObjects.Image;
  private marks?: Phaser.GameObjects.Graphics;
  private fx?: Phaser.GameObjects.Graphics;
  private hatch?: Phaser.GameObjects.Graphics;
  private sky?: Phaser.GameObjects.Graphics;
  private landmark?: Phaser.GameObjects.Image;
  private stationArt?: AcademyStationArt;
  private parts: Phaser.GameObjects.GameObject[] = [];
  private doorSprites: { sprite: Phaser.GameObjects.Sprite; id: string }[] = [];
  private residents: { sprite: Phaser.GameObjects.Sprite; o: AdventureObject }[] = [];
  private foreground: { image: Phaser.GameObjects.Image; p: Town['props'][number] }[] = [];
  private bubble?: Phaser.GameObjects.Text;
  private bubbleActor?: string;
  private visualDeck?: Town;
  private location = '';
  private serial = 0;
  private moving = false;
  private stride = 0;
  private walkFrame = 0;
  private previousPet?: Point;
  private petStride = 0;
  private worldBounds = { x: 0, y: 0, w: 288, h: 266 };
  private effect: { kind: string; id: EncounterId; until: number; origin: Point } | null = null;
  private fieldAward = false;
  private fieldUntil = 0;
  private petPose: PipPose = 'idle';
  private petUntil = 0;
  constructor(
    private state: () => AdventureState,
    private deck: () => Town,
    private clicked: (p: Point) => void,
    private chosen: () => AdventureObject | undefined,
    private path: () => Point[],
  ) {
    super('academy-adventure');
  }
  preload() {
    this.load.image('adventure-crew-source', ORRBI_SOURCE);
    this.load.spritesheet('adventure-staff', STATION_CREW_SOURCE, { frameWidth: 32, frameHeight: 36 });
    for (const [name, file] of Object.entries(ACADEMY_STATION_ART))
      this.load.image('academy-kit-' + name, '/art/space/station-kit/' + file);
    for (const planet of Object.values(ACADEMY_PLANETS))
      this.load.image('academy-planet-' + planet.id, planet.image);
  }
  create() {
    this.stationArt = Object.fromEntries(
      Object.keys(ACADEMY_STATION_ART).map((name) => [
        name,
        academyMaterial(this.textures.get('academy-kit-' + name).getSourceImage() as CanvasImageSource),
      ]),
    ) as AcademyStationArt;
    const atlas = orrbiCrewCanvas(
        this.textures.get('adventure-crew-source').getSourceImage() as CanvasImageSource,
      ),
      crew = this.textures.addCanvas('adventure-crew', atlas)!;
    this.textures.addSpriteSheet('adventure-crew', crew, { frameWidth: 32, frameHeight: 36 });
    const pip = this.textures.addCanvas('pip-atlas', pipAtlas())!;
    this.textures.addSpriteSheet('pip-atlas', pip, { frameWidth: 32, frameHeight: 32 });
    const doors = this.textures.addCanvas('adventure-door-atlas', academyDoorAtlas())!;
    this.textures.addSpriteSheet('adventure-door-atlas', doors, { frameWidth: 32, frameHeight: 64 });
    this.textures.addCanvas('adventure-shuttle', academyShuttleCanvas());
    const seatedPip = document.createElement('canvas');
    seatedPip.width = seatedPip.height = 32;
    const pipSource = pipAtlas();
    const sit = pipFrame('sit', 0, 0);
    seatedPip
      .getContext('2d')!
      .drawImage(
        pipSource,
        (sit % (pipSource.width / 32)) * 32,
        Math.floor(sit / (pipSource.width / 32)) * 32,
        32,
        32,
        0,
        0,
        32,
        32,
      );
    this.textures.addCanvas(
      'adventure-cabin',
      academyCabinCanvas(
        atlas,
        this.textures.get('adventure-staff').getSourceImage() as CanvasImageSource,
        seatedPip,
        this.stationArt!,
      ),
    );
    this.cabin = this.add.image(0, 0, 'adventure-cabin').setScale(0.5).setDepth(400).setVisible(false);
    this.crew = this.add.sprite(0, 0, 'adventure-crew').setOrigin(0.5, 0.92).setScale(0.5);
    this.pet = this.add.sprite(0, 0, 'pip-atlas').setOrigin(0.5, 0.94).setScale(0.5);
    this.sky = this.add.graphics().setDepth(-30);
    this.landmark = this.add.image(0, 0, 'academy-planet-verdant').setDepth(-20);
    this.marks = this.add.graphics().setDepth(600);
    this.fx = this.add.graphics().setDepth(1000);
    this.hatch = this.add.graphics().setDepth(450);
    this.bubble = this.add
      .text(0, 0, '', {
        fontFamily: 'Atkinson',
        fontSize: '5px',
        color: '#24364b',
        backgroundColor: '#f3f6e9',
        padding: { x: 4, y: 3 },
        wordWrap: { width: 91 },
      })
      .setResolution(3)
      .setOrigin(0.5, 1)
      .setDepth(1200)
      .setVisible(false);
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      const p = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
      this.clicked({ x: p.x / 16, y: p.y / 16 });
    });
    this.cameras.main.setBackgroundColor('#101d32');
    document
      .querySelector('#adventure-world canvas')
      ?.setAttribute(
        'aria-label',
        'Walkable Academy station. Use arrow keys to move, E to interact, M for map.',
      );
  }
  private taskObject(id: EncounterId) {
    return objects(this.state()).find(
      (o) =>
        o.encounter === id || (id === 'R03' && o.id === 'records') || (id === 'F02' && o.id === 'assignment'),
    );
  }
  feedback(kind: string) {
    const s = this.state(),
      o = this.taskObject(s.view.task) ?? this.chosen();
    this.effect = {
      kind,
      id: s.view.task,
      until: this.time.now + 1600,
      origin: o?.footprint
        ? { x: o.footprint.x + o.footprint.w / 2, y: o.footprint.y + 0.5 }
        : { ...s.player },
    };
    if (kind === 'complete') this.petAction('celebrate');
    if (kind === 'hint') this.petAction('indicate');
    const line = WORLD_LINES[s.view.task];
    if (line && kind !== 'error' && kind !== 'hint') {
      this.bubbleActor = line[0];
      this.bubble?.setText(line[1]);
    }
  }
  petAction(pose: PipPose) {
    this.petPose = pose;
    this.petUntil = this.time.now + 1400;
  }
  setMoving(distance: number) {
    this.moving = distance > 0.001;
    const step = advanceAdventureStride(this.stride, distance);
    this.stride = step.phase;
    this.walkFrame = step.frame;
  }
  fieldFeedback(_course: string) {
    this.fieldAward = true;
  }
  private rebuild(location: 'hub' | 'iccm') {
    this.parts.forEach((p) => p.destroy());
    this.parts = [];
    this.residents = [];
    this.doorSprites = [];
    this.foreground = [];
    const t = location === this.state().location ? this.deck() : adventureDeck(location);
    this.visualDeck = t;
    const key = 'adventure-floor-' + ++this.serial;
    const planet = ACADEMY_PLANETS[location];
    const kit = this.stationArt;
    this.textures.addCanvas(
      key,
      academyFloorCanvas(
        t,
        location === 'hub',
        kit,
        this.textures.get('academy-planet-' + planet.id).getSourceImage() as CanvasImageSource,
      ),
    );
    const floor = this.add.image(0, 0, key).setOrigin(0).setScale(0.5).setDepth(-10);
    floor.once('destroy', () => this.textures.remove(key));
    this.parts.push(floor);
    for (const [i, p] of t.props.entries()) {
      const key = `adventure-prop-${this.serial}-${i}`;
      this.textures.addCanvas(key, academyFixtureCanvas(p, kit));
      const image = this.add
        .image(p.x * 16, p.y * 16, key)
        .setOrigin(0)
        .setScale(0.5)
        .setDepth((p.y + (p.h ?? 1)) * 16 - 0.5);
      image.once('destroy', () => this.textures.remove(key));
      this.parts.push(image);
      this.foreground.push({ image, p });
    }
    const all = objects({ ...this.state(), location });
    for (const o of all.filter((o) => o.actor)) {
      const sprite = this.add
        .sprite(o.actor!.x * 16, o.actor!.y * 16, 'adventure-staff')
        .setOrigin(0.5, 0.92)
        .setScale(0.5)
        .setDepth(o.actor!.y * 16);
      this.residents.push({ sprite, o });
      this.parts.push(sprite);
    }
    for (const d of t.doors ?? []) {
      const sprite = this.add
        .sprite(d.x * 16, d.y * 16, 'adventure-door-atlas')
        .setOrigin(0)
        .setScale(0.5)
        .setDepth(d.y * 16 - 1);
      this.doorSprites.push({ sprite, id: d.id });
      this.parts.push(sprite);
    }
    const signs =
      location === 'hub'
        ? [
            ['FLIGHT CONTROL', 9, 1.5],
            ['FIELD LIBRARY', 3.5, 2.8],
            ['MANIFEST', 4.5, 5.8],
            ['CREW REST', 14, 7.7],
            ['SHUTTLE 01', 8.5, 10.3],
          ]
        : [
            ...adventureTemplates(location)
              .filter((r) => r.id !== 'concourse')
              .map((r) => [r.label, r.labelAt.x, r.labelAt.y]),
            ['RETURN DOCK', 17.8, 20.5],
          ];
    for (const [label, x, y] of signs) {
      const text = this.add
        .text(Number(x) * 16, Number(y) * 16, String(label), {
          fontFamily: 'Cartridge',
          fontSize: '6px',
          color: '#f3f6e9',
          backgroundColor: '#172b40',
          padding: { x: 3, y: 2 },
        })
        .setOrigin(0.5)
        .setResolution(3)
        .setDepth(450);
      this.parts.push(text);
    }
    this.shuttle?.destroy();
    this.shuttle = this.add
      .image(t.platform.x * 16, t.platform.y * 16 + 23, 'adventure-shuttle')
      .setOrigin(0.5, 0.16)
      .setScale(0.5)
      .setDepth(400);
    let minX = t.width,
      maxX = 0,
      minY = t.height,
      maxY = 0;
    for (let y = 0; y < t.height; y++)
      for (let x = 0; x < t.width; x++)
        if (t.hull?.[y * t.width + x]) {
          minX = Math.min(minX, x);
          maxX = Math.max(maxX, x + 1);
          minY = Math.min(minY, y);
          maxY = Math.max(maxY, y + 1);
        }
    this.cameras.main.setBounds(
      minX * 16 - 8,
      minY * 16 - 8,
      (maxX - minX) * 16 + 16,
      (maxY - minY) * 16 + 42,
    );
    this.worldBounds = {
      x: minX * 16 - 8,
      y: minY * 16 - 8,
      w: (maxX - minX) * 16 + 16,
      h: (maxY - minY) * 16 + 42,
    };
  }
  update() {
    if (!this.crew || !this.pet) return;
    const s = this.state(),
      journey = s.travel ? journeyFrame(s.travel) : null,
      location = journey?.location ?? s.location;
    if (this.location !== location) {
      this.location = location;
      this.rebuild(location);
    }
    const t = this.visualDeck!;
    if (t !== this.deck()) syncDoors(t, s, 0.05);
    const camera = this.cameras.main,
      split = this.scale.width >= 1300 && s.view.panel === 'task';
    const top = Math.max(
      70,
      Math.ceil(document.querySelector('.av-top')?.getBoundingClientRect().bottom ?? 58) + 12,
    );
    const bottom = Math.max(
      125,
      Math.ceil(document.querySelector('.av-bottom')?.getBoundingClientRect().height ?? 0) + 36,
    );
    camera.setViewport(
      0,
      top,
      split ? Math.floor(this.scale.width * 0.29) : this.scale.width,
      Math.max(160, this.scale.height - top - bottom),
    );
    camera.setZoom(this.scale.width < 650 ? 2 : 3);
    camera.useBounds = false;
    const b = this.worldBounds,
      halfW = camera.width / camera.zoom / 2,
      halfH = camera.height / camera.zoom / 2;
    camera.centerOn(
      b.w <= halfW * 2 ? b.x + b.w / 2 : Phaser.Math.Clamp(s.player.x * 16, b.x + halfW, b.x + b.w - halfW),
      b.h <= halfH * 2
        ? b.y + b.h / 2
        : Phaser.Math.Clamp(s.player.y * 16 - 8, b.y + halfH, b.y + b.h - halfH),
    );
    camera.roundPixels = true;
    const consoleObject = s.view.panel === 'task' ? this.taskObject(s.view.task) : undefined;
    const working =
      !!consoleObject && Math.hypot(consoleObject.x - s.player.x, consoleObject.y - s.player.y) < 1.6;
    const quiet = s.settings.reducedMotion || s.settings.quietPet,
      pose = working ? 'interact' : this.moving && !s.view.panel ? 'walk' : 'idle',
      frame = s.settings.reducedMotion
        ? 0
        : working
          ? 2
          : this.moving && !s.view.panel
            ? this.walkFrame
            : this.time.now % 5200 > 5060
              ? 1
              : 0;
    this.crew
      .setVisible(true)
      .setPosition(s.player.x * 16, s.player.y * 16)
      .setDepth(s.player.y * 16)
      .setFrame(CHARACTER_POSES.indexOf(pose) * 12 + s.player.facing * 3 + frame);
    const petDistance = this.previousPet
      ? Math.hypot(s.pet.x - this.previousPet.x, s.pet.y - this.previousPet.y)
      : 0;
    const petStep = advanceAdventureStride(this.petStride, petDistance);
    this.petStride = petStep.phase;
    const petMoving = petDistance > 0.001;
    this.previousPet = { ...s.pet };
    const petPose =
      this.time.now < this.petUntil
        ? this.petPose
        : s.view.panel
          ? 'sit'
          : petMoving
            ? Math.hypot(s.pet.x - s.player.x, s.pet.y - s.player.y) > 2.4
              ? 'trot'
              : 'walk'
            : 'idle';
    this.pet
      .setVisible(true)
      .setPosition(s.pet.x * 16, s.pet.y * 16)
      .setDepth(s.pet.y * 16)
      .setFrame(
        pipFrame(
          petPose,
          petPose === 'sit' || petPose === 'pet' ? 0 : s.pet.facing,
          quiet ? 0 : petMoving ? petStep.frame : Math.floor(this.time.now / 400),
        ),
      );
    for (const { sprite, o } of this.residents) {
      const dx = s.player.x - o.actor!.x,
        dy = s.player.y - o.actor!.y,
        dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : dy > 0 ? 2 : 0;
      const work =
        !quiet && !s.view.panel && Math.hypot(dx, dy) > 2.5 ? CHARACTER_POSES.indexOf('interact') * 12 : 0;
      sprite.setFrame(
        (o.role ?? 0) * CHARACTER_POSES.length * 12 +
          work +
          dir * 3 +
          (work ? Math.floor(this.time.now / 450) % 3 : 0),
      );
    }
    for (const { sprite, id } of this.doorSprites) {
      const d = t.doors!.find((d) => d.id === id)!;
      sprite.setFrame((d.locked ? 6 : 0) + Math.round(d.openness * 5));
    }
    for (const { image, p } of this.foreground) {
      const overlaps =
        s.player.x > p.x - 0.15 &&
        s.player.x < p.x + (p.w ?? 1) + 0.15 &&
        s.player.y > p.y - 0.4 &&
        s.player.y < p.y + (p.h ?? 1) - 0.1;
      image.setAlpha(overlaps ? 0.45 : 1);
    }
    this.drawSky(t, journey?.phase === 'flight');
    this.drawState();
    this.drawJourney(journey, t);
  }
  private drawSky(t: Town, flight: boolean) {
    const g = this.sky!;
    g.clear();
    const s = this.state(),
      planet = ACADEMY_PLANETS[flight && s.travel ? s.travel.to : (this.location as 'hub' | 'iccm')];
    const spaceX = t.width * 16 + 650;
    g.fillStyle(0x101d32).fillRect(-600, -500, 3000, 1800);
    for (let i = 0; i < 100; i++)
      g.fillStyle(i % 4 ? 0x395269 : 0x819da9).fillRect(
        ((i * 83) % 1300) - 400,
        ((i * 127) % 1050) - 350,
        1,
        1,
      );
    this.landmark!.setTexture('academy-planet-' + planet.id)
      .setScale(flight ? 1.5 : 1)
      .setPosition(flight ? spaceX + 115 : t.width * 16 + 50, flight ? 230 : 84);
  }
  private drawState() {
    const s = this.state(),
      g = this.marks!,
      fx = this.fx!;
    g.clear();
    fx.clear();
    const all = objects({ ...s, location: this.location as 'hub' | 'iccm' });
    const id = nextEncounter(s),
      goal = s.location === 'hub' && id !== 'H01' ? all.find((o) => o.id === 'dock') : this.taskObject(id);
    for (const o of all) {
      if (!o.footprint || !roomOpen(s, o.room)) continue;
      const x = (o.footprint.x + o.footprint.w / 2) * 16,
        y = o.footprint.y * 16 - 3;
      if (o === goal && !s.completed.includes('F03') && !s.view.panel && !s.travel) {
        const markerX = (o.footprint.x + o.footprint.w) * 16 + 4,
          markerY = o.footprint.y * 16 + 8;
        g.fillStyle(0x172b40).fillRect(markerX - 4, markerY - 8, 8, 10);
        g.fillStyle(0xefb34f)
          .fillRect(markerX - 1, markerY - 6, 2, 4)
          .fillRect(markerX - 1, markerY, 2, 1);
      }
      const done = o.encounter && s.completed.includes(o.encounter);
      if (done) {
        g.fillStyle(0x172b40).fillRect(x - 4, y - 1, 8, 4);
        g.fillStyle(0x69c5b1).fillRect(x - 2, y, 4, 2);
      }
    }
    // Persistent consequences are derived from saved decisions, not temporary confetti.
    const fixture = (name: string) => all.find((o) => o.id === name)?.footprint;
    const tag = (name: string, color: number, paper = false) => {
      const p = fixture(name);
      if (!p) return;
      const x = (p.x + p.w / 2) * 16,
        y = p.y * 16;
      g.fillStyle(0x172b40).fillRect(x + 8, y + 4, 7, 9);
      g.fillStyle(color).fillRect(x + 9, y + 5, 5, 6);
      if (paper) g.fillStyle(0x265d83).fillRect(x + 10, y + 7, 3, 1);
    };
    if (s.location === 'hub' && s.completed.includes('H01')) {
      g.fillStyle(0x69c5b1).fillRect(8 * 16 + 2, 2 * 16 + 5, 19, 3);
      tag('mission', 0xf3f6e9, true);
    }
    if (s.location === 'iccm') {
      if (s.completed.includes('R01')) tag('sources', 0xefb34f);
      if (s.completed.includes('R02')) tag('records', 0xf3f6e9, true);
      if (s.completed.includes('P01')) {
        const p = fixture('sequence')!;
        for (let i = 0; i < 4; i++)
          g.fillStyle(0x69c5b1).fillRect((p.x + 0.4 + i * 0.85) * 16, p.y * 16 + 6, 9, 2);
      }
      if (s.guided.records[s.guided.confirmed ?? '']?.sent) tag('practice', 0x69c5b1, true);
      if (s.attempt?.work.confirmed)
        tag('assignment', s.attempt.work.records[s.attempt.work.confirmed].sent ? 0x69c5b1 : 0xefb34f, true);
      if (s.history.length) {
        tag('receipt', 0xf3f6e9, true);
        const p = fixture('receipt')!;
        g.fillStyle(0xf3f6e9).fillRect((p.x + 0.7) * 16, (p.y - 0.25) * 16, 9, 9);
      }
    }
    const chosen = this.chosen();
    if (chosen && !s.view.panel && !s.travel) {
      const x = chosen.x * 16,
        y = chosen.y * 16;
      g.lineStyle(1, 0xf3f6e9)
        .beginPath()
        .moveTo(x - 6, y)
        .lineTo(x - 6, y + 3)
        .lineTo(x - 3, y + 3)
        .moveTo(x + 6, y)
        .lineTo(x + 6, y + 3)
        .lineTo(x + 3, y + 3)
        .strokePath();
    }
    if (s.settings.routeCue && !s.view.panel) {
      g.fillStyle(0xefb34f, 0.8);
      for (const p of this.path()) g.fillRect(p.x * 16 - 1, p.y * 16 - 1, 2, 2);
    }
    if (s.location === 'hub' && s.fieldTraining) {
      const shelf = all.find((o) => o.id === 'library')?.footprint;
      if (shelf)
        FIELD_COURSES.forEach((course, i) => {
          if (course.exercises.every((q) => s.fieldTraining!.completed.includes(q.id)))
            g.fillStyle([0x69c5b1, 0xefb34f, 0x92acb7, 0xc77a69][i]).fillRect(
              (shelf.x + 0.5 + i * 0.55) * 16,
              shelf.y * 16 + 2,
              5,
              4,
            );
        });
    }
    if (this.fieldAward && !s.view.panel && !s.travel) {
      this.fieldAward = false;
      this.fieldUntil = this.time.now + 1600;
      this.petAction('celebrate');
    }
    const effect = this.effect,
      active = !!effect && this.time.now < effect.until;
    this.bubble?.setVisible(
      active && !s.view.panel && !s.travel && effect?.kind !== 'error' && effect?.kind !== 'hint',
    );
    if (this.time.now < this.fieldUntil && !s.view.panel && !s.travel) {
      const librarian = this.residents.find((n) => n.o.id === 'manifest');
      this.bubble
        ?.setText('Field ticket filed. Your practice record is saved.')
        .setVisible(true)
        .setPosition(
          (librarian?.o.actor?.x ?? s.player.x) * 16,
          (librarian?.o.actor?.y ?? s.player.y) * 16 - 22,
        );
    }
    if (active && effect) {
      const p = 1 - (effect.until - this.time.now) / 1600,
        actor = this.residents.find((n) => n.o.id === this.bubbleActor);
      if (actor) this.bubble?.setPosition(actor.o.actor!.x * 16, actor.o.actor!.y * 16 - 22);
      else this.bubble?.setVisible(false);
      if (!s.settings.reducedMotion && effect.kind !== 'error') {
        let pos: Point;
        if (effect.kind === 'send') {
          const target = all.find((o) => o.id === 'verification') ?? all.find((o) => o.id === 'dock')!;
          pos = atPath(
            [effect.origin, { x: 17.5, y: effect.origin.y }, { x: 17.5, y: target.y }, target],
            1 - (1 - p) ** 2,
          );
        } else pos = atPath([effect.origin, { x: s.player.x, y: s.player.y - 0.8 }], 1 - (1 - p) ** 3);
        fx.fillStyle(0x172b40, 1 - p * 0.4).fillRect(pos.x * 16 - 3, pos.y * 16 - 5, 7, 9);
        fx.fillStyle(effect.kind === 'send' ? 0x69c5b1 : 0xf3f6e9, 1 - p * 0.4).fillRect(
          pos.x * 16 - 2,
          pos.y * 16 - 4,
          5,
          6,
        );
      }
    }
  }
  private drawJourney(journey: ReturnType<typeof journeyFrame> | null, t: Town) {
    const s = this.state(),
      g = this.fx!,
      h = this.hatch!,
      camera = this.cameras.main,
      dock = { x: t.platform.x * 16, y: t.platform.y * 16 };
    h.clear();
    this.shuttle!.setVisible(true)
      .setOrigin(0.5, 0.16)
      .setAlpha(1)
      .setPosition(dock.x, dock.y + 23)
      .setRotation(0);
    this.cabin!.setVisible(false);
    let hatchOpen = s.location === 'hub' && !s.completed.includes('H01') ? 0 : 1;
    if (journey) {
      const { phase, progress: p } = journey,
        calm = s.settings.reducedMotion,
        spaceX = t.width * 16 + 650,
        spaceY = 200;
      camera.setViewport(0, 65, this.scale.width, Math.max(200, this.scale.height - 180));
      if (phase === 'flight') {
        camera.useBounds = false;
        camera.centerOn(spaceX, spaceY);
        for (let i = 0; i < 80; i++) {
          const drift = calm ? 0 : p * 130 * (1 + (i % 3)),
            x = spaceX - 300 + ((i * 83 - drift + 1200) % 600),
            y = spaceY - 170 + ((i * 53) % 340);
          this.sky!.fillStyle(i % 4 ? 0x6c8ba2 : 0xd9e5dc).fillRect(x, y, i % 4 ? 1 : 2, 1);
        }
        this.shuttle!.setOrigin(0.5, 0.5)
          .setPosition(spaceX, spaceY - 18)
          .setRotation(Math.PI / 2);
        this.shuttle!.setVisible(false);
        this.cabin!.setVisible(true).setPosition(spaceX - 30, spaceY - 18);
        const flame = calm ? 12 : 14 + (Math.floor(p * 20) % 5);
        g.fillStyle(0x407da0).fillRect(spaceX - 93 - flame, spaceY - 17, flame, 5);
        g.fillStyle(0x69c5b1).fillRect(spaceX - 91 - flame / 2, spaceY - 16, flame / 2, 2);
      } else if (phase === 'departing' || phase === 'arriving') {
        const k = phase === 'departing' ? p : 1 - p,
          eased = k * k * (3 - 2 * k);
        hatchOpen = 0;
        if (!calm)
          this.shuttle!.setPosition(dock.x + eased * 100, dock.y + 23 + eased * 70).setRotation(
            (eased * Math.PI) / 2,
          );
        else this.shuttle!.setAlpha(1 - k * 0.7);
        camera.useBounds = false;
        camera.centerOn(dock.x + (calm ? 0 : eased * 50), dock.y - 15 + (calm ? 0 : eased * 35));
        this.crew!.setVisible(false);
        this.pet!.setVisible(false);
      } else {
        const boarding = phase === 'boarding',
          step = boarding ? p : 1 - p;
        const poseAt = (start: Point, delay: number) => {
          const k = Math.max(0, Math.min(1, (step - delay) / (1 - delay))),
            points = boarding
              ? [start, ...route(t, start, t.platform), { x: t.platform.x, y: t.platform.y + 1 }]
              : [
                  { x: t.platform.x + (delay ? 1.5 : 0), y: t.platform.y },
                  t.platform,
                  { x: t.platform.x, y: t.platform.y + 1 },
                ];
          return { ...atPath(points, k), hidden: k > 0.92 };
        };
        const crew = poseAt(s.player, 0),
          pet = poseAt(s.pet, 0.12),
          f = calm ? 0 : Math.floor(this.time.now / 130) % 3;
        this.crew!.setVisible(!crew.hidden)
          .setPosition(crew.x * 16, crew.y * 16)
          .setFrame(CHARACTER_POSES.indexOf('walk') * 12 + (boarding ? 2 : 0) * 3 + f)
          .setDepth(430);
        this.pet!.setVisible(!pet.hidden)
          .setPosition(pet.x * 16, pet.y * 16)
          .setFrame(pipFrame('walk', boarding ? 2 : 0, f))
          .setDepth(431);
        camera.useBounds = false;
        camera.centerOn(dock.x, dock.y - 15);
      }
      if (phase === 'flight') {
        this.crew!.setVisible(false);
        this.pet!.setVisible(false);
      }
    }
    if (journey?.phase !== 'flight') {
      const x = dock.x - 11,
        y = dock.y + 12;
      h.fillStyle(0x172b40).fillRect(x - 2, y - 2, 26, 19);
      h.fillStyle(0x92acb7)
        .fillRect(x - 1, y - 1, 24, 3)
        .fillRect(x - 1, y + 14, 24, 3);
      h.fillStyle(0xd9e5dc).fillRect(x, y + 2, 3, 12);
      h.fillStyle(0x57758b).fillRect(x + 19, y + 2, 3, 12);
      h.fillStyle(0x172b40).fillRect(x + 3, y + 2, 16, 12);
      const w = 8 * (1 - hatchOpen);
      h.fillStyle(0x92acb7)
        .fillRect(x + 3, y + 2, w, 12)
        .fillRect(x + 19 - w, y + 2, w, 12);
      h.fillStyle(hatchOpen ? 0x69c5b1 : 0xefb34f)
        .fillRect(x, y + 5, 2, 5)
        .fillRect(x + 20, y + 5, 2, 5);
    }
  }
}
