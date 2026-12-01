import type { Town } from './types';
import { walkable } from './local';
import { trainingTerminal, deckHullContains } from './orbital-deck';
import { DECK_ROOMS, deckRoomIndex, deckFeatureBounds } from './orbital-presentation';

// Original source pixels are retained: 32px art over a 16-unit movement cell.
export const STATION_ART = {
  wall: 'wall-full.png',
  floor: 'floor-plating.png',
  cargoFloor: 'floor-metaldiamond.png',
  serviceFloor: 'floor-grating-maint.png',
  reinforced: 'floor-reinforced.png',
  crate: 'crate-icon.png',
  bed: 'furniture-bed.png',
  dresser: 'furniture-dresser.png',
  rack: 'furniture-rack.png',
  shelf: 'shelf-base.png',
  book: 'shelf-book-1.png',
  plant: 'plant-plant-01.png',
  computer: 'computer-base.png',
  screen: 'computer-screen.png',
  fabricator: 'fabricator.png',
  generator: 'generator.png',
} as const;
export type StationArt = Record<keyof typeof STATION_ART, CanvasImageSource>;
const S = 32;
let loadedKit: { art: StationArt; atlas: CanvasImageSource } | undefined;

export const isOrbitalDeck = (town: Town) => town.props.some((p) => p.kind === 'station-terminal');

/** Evidence uses the same geometry and furnishings as play, including opened hatches. */
export function stationPhotoCanvas(town: Town, station = 0, sector = 0) {
  if (loadedKit) return stationDeckCanvas(town, loadedKit.art, loadedKit.atlas, station, [], true, sector);
  // A truthful deck schematic is available even before the sprite preload finishes.
  const canvas = document.createElement('canvas');
  canvas.width = town.width * S;
  canvas.height = town.height * S;
  const c = canvas.getContext('2d')!;
  c.fillStyle = '#060d17';
  c.fillRect(0, 0, canvas.width, canvas.height);
  for (let y = 0; y < town.height; y++)
    for (let x = 0; x < town.width; x++) {
      if (!deckHullContains(town, x, y)) continue;
      c.fillStyle = town.tiles[y * town.width + x] === 7 ? '#536c7e' : '#253645';
      c.fillRect(x * S, y * S, S, S);
    }
  for (const p of town.props) {
    c.fillStyle = '#91a7b4';
    c.fillRect(p.x * S + 3, p.y * S + 3, (p.w ?? 1) * S - 6, (p.h ?? 1) * S - 6);
  }
  return canvas;
}

/** A single sealed deck; fixtures are explicit objects, never texture-filled collision areas. */
export function stationDeckCanvas(
  t: Town,
  art: StationArt,
  atlas: CanvasImageSource,
  station = 0,
  searched: string[] = [],
  includeFixtures = true,
  sector = 0,
  lighting = true,
) {
  loadedKit = { art, atlas };
  searched = [
    ...searched,
    ...(t.features ?? []).filter((f) => f.kind === 'equipment' && f.open).map((f) => `${station}:${f.id}`),
  ];
  const canvas = document.createElement('canvas');
  canvas.width = t.width * S;
  canvas.height = t.height * S;
  const c = canvas.getContext('2d')!;
  const center = t.platform.x,
    left = t.buildings[0].x + t.buildings[0].w,
    right = t.buildings[3].x;
  const hullBottom = t.height - 4;
  c.imageSmoothingEnabled = false;
  const r = (x: number, y: number, w: number, h: number, color: string) => {
    c.fillStyle = color;
    c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  };
  const cell = (x: number, y: number) =>
    x >= 0 && y >= 0 && x < t.width && y < t.height ? t.tiles[y * t.width + x] : 7;
  const solid = (x: number, y: number) => cell(x, y) === 7;
  const sprite = (
    name: keyof StationArt,
    x: number,
    y: number,
    sx = 0,
    sy = 0,
    sw = 32,
    sh = 32,
    w = sw,
    h = sh,
  ) => c.drawImage(art[name], sx, sy, sw, sh, x, y, w, h);
  const text = (label: string, x: number, y: number, color = '#a9bbc8', size = 8) => {
    c.font = '600 ' + size + 'px Atkinson, sans-serif';
    c.textAlign = 'center';
    c.fillStyle = color;
    c.fillText(label, x, y);
  };
  r(0, 0, canvas.width, canvas.height, '#060d17');
  for (let i = 0; i < 160; i++)
    r(
      (i * 277 + 43) % canvas.width,
      (i * 167 + 29) % canvas.height,
      i % 17 === 0 ? 2 : 1,
      1,
      i % 17 === 0 ? '#8da4b7' : '#2d4057',
    );
  // Space exists only outside the pressure hull; all rooms share one interior floor.
  for (let y = 0; y < t.height; y++)
    for (let x = 0; x < t.width; x++) {
      if (!deckHullContains(t, x, y) || solid(x, y)) continue;
      const room = DECK_ROOMS[deckRoomIndex(t, { x: x + 0.5, y: y + 0.5 })];
      // Broad quiet plates: hardware and characters carry the fine detail.
      r(x * S, y * S, S, S, room?.floor ?? '#343e4a');
      if (y % 3 === 0) r(x * S, y * S, S, 1, '#07121e16');
      if (x % 3 === 0) r(x * S, y * S, 1, S, '#07121e16');
      if (x % 3 === 0 && y % 3 === 0) r(x * S + 2, y * S + 2, 1, 1, '#b9c8ce24');
      if ((x + y * 3) % 11 === 0) r(x * S + 5, y * S + 25, 9, 1, '#111e2918');
      if (!room && y % 5 === 0 && x % 3 === 0) {
        r(x * S + 10, y * S + 7, 13, 18, '#182532');
        for (let k = 0; k < 5; k++) r(x * S + 12, y * S + 9 + k * 3, 9, 1, '#67717a');
      }
    }
  // Activity zones are floor paint, not additional barriers.
  for (const p of t.props) {
    const x = p.x * S,
      y = p.y * S,
      w = (p.w ?? 1) * S,
      h = (p.h ?? 1) * S;
    if (['station-container', 'station-fabricator', 'station-generator'].includes(p.kind)) {
      r(x - 4, y - 4, w + 8, h + 8, '#b3a05e13');
      c.strokeStyle = p.kind === 'station-container' ? '#8d8259' : '#556f81';
      c.lineWidth = 1;
      // Short loading-bay corners read as floor paint rather than selection bounds.
      for (const dx of [0, w - 8]) {
        r(x + dx, y + h + 3, 8, 2, '#9d8b58');
        r(x + dx, y + h - 3, 2, 6, '#9d8b58');
      }
      for (let i = 0; i < w; i += 9) r(x + i, y + h + 3, 5, 2, '#9d8b58');
    }
    if (['station-chart', 'station-desk', 'station-table'].includes(p.kind)) {
      r(x - 10, y - 10, w + 20, h + 20, '#36516622');
    }
  }
  // One material, one continuous edge profile. Exterior hull is heavier than partitions.
  for (let y = 0; y < t.height; y++)
    for (let x = 0; x < t.width; x++) {
      if (!deckHullContains(t, x, y) || !solid(x, y)) continue;
      const px = x * S,
        py = y * S;
      const outer = [
        [0, -1],
        [1, 0],
        [0, 1],
        [-1, 0],
      ].some(([dx, dy]) => !deckHullContains(t, x + dx, y + dy));
      r(px, py, S, S, outer ? '#586b7b' : '#455463');
      r(px, py + 1, S, 4, '#8497a3');
      r(px, py + 6, S, 19, '#3c4b5b');
      r(px, py + 25, S, 7, '#202e3b');
      if ((solid(x - 1, y) || solid(x + 1, y)) && x % 4 === 0) {
        r(px + 3, py + 6, 3, 19, '#708592');
        r(px + 4, py + 8, 1, 14, '#94a8af');
      }
      if (!solid(x, y + 1)) {
        r(px, py + 24, S, 2, '#718795');
        r(px, py + 29, S, 3, '#111d30');
      }
      const edges = [
        [0, -1],
        [1, 0],
        [0, 1],
        [-1, 0],
      ];
      for (const [dx, dy] of edges) {
        if (solid(x + dx, y + dy) && deckHullContains(t, x + dx, y + dy)) continue;
        const exterior = !deckHullContains(t, x + dx, y + dy);
        const tone = exterior ? '#7a929f' : '#1c2d3c';
        if (dx) {
          r(px + (dx < 0 ? 0 : 28), py, 2, S, tone);
          r(px + (dx < 0 ? 5 : 25), py, 2, S, exterior ? '#2a4052' : '#71899a');
        } else {
          r(px, py + (dy < 0 ? 0 : 28), S, 2, tone);
          r(px, py + (dy < 0 ? 5 : 25), S, 2, exterior ? '#2a4052' : '#71899a');
        }
      }
      if (
        outer &&
        ((x % 6 === 0 && (solid(x - 1, y) || solid(x + 1, y))) ||
          (y % 6 === 0 && (solid(x, y - 1) || solid(x, y + 1))))
      ) {
        r(px + 11, py + 9, 10, 14, '#334b5e');
        r(px + 13, py + 11, 2, 2, '#9cabb4');
        r(px + 18, py + 20, 2, 2, '#9cabb4');
      }
    }
  // Recessed wall lamps, cable trunks and vents carry the station's service infrastructure.
  for (let y = 5; y < t.height - 5; y++)
    for (let x = 10; x < t.width - 9; x++) {
      if (!deckHullContains(t, x, y) || !solid(x, y)) continue;
      if (walkable(t, x, y + 1)) {
        r(x * S + 3, y * S + 20, 26, 2, '#233e52');
        if (x % 5 === 0) {
          r(x * S + 8, y * S + 23, 16, 4, '#142838');
          r(x * S + 10, y * S + 24, 12, 2, '#dfc58b');
          for (let k = 0; k < 3; k++)
            r(
              x * S + 4 - k * 2,
              y * S + 32 + k * 7,
              24 + k * 4,
              7,
              ['#d6b16a12', '#d6b16a0b', '#d6b16a05'][k],
            );
        }
      }
    }
  // Observation glass belongs to the exterior hull rather than a loose platform.
  for (let x = left + 1; x < right; x++)
    if (solid(x, 3)) {
      r(x * S + 2, 3 * S + 5, 28, 21, '#091a2c');
      r(x * S + 2, 3 * S + 5, 28, 2, '#87a8b9');
      r(x * S + 8, 3 * S + 9, 1, 11, '#42677e');
    }
  // A closed docking collar attaches to the exterior hull below the boarding lounge.
  r((center - 0.625) * S, (hullBottom + 0.6) * S, 1.25 * S, 1.6 * S, '#294153');
  r((center - 0.625) * S + 3, (hullBottom + 0.6) * S + 3, 1.25 * S - 6, 5, '#869dac');
  for (let k = 0; k < 2; k++) {
    r((center - 0.625) * S + 6 + k * 16, (hullBottom + 0.6) * S + 10, 10, 30, '#405d72');
    r((center - 0.625) * S + 8 + k * 16, (hullBottom + 0.6) * S + 11, 2, 27, '#7992a4');
  }
  r((center - 0.625) * S + 3, (hullBottom + 2) * S, 1.25 * S - 6, 4, '#a5905d');
  if (includeFixtures)
    for (const p of t.props)
      if (p.kind.startsWith('station-')) drawStationFixture(c, p, art, station, searched);
  // Two-cell open doorways are framed by the joined partition, never painted across a wall.
  t.buildings.forEach((b, i) => {
    const x = b.door.x > b.interior.x ? Math.floor(b.x + b.w) : Math.floor(b.x),
      y = Math.floor(b.door.y);
    for (let row = 0; row < 2; row++) if (walkable(t, x, y + row)) r(x * S, (y + row) * S, S, S, '#404551');
    r(x * S + 3, (y - 1) * S + 25, 26, 5, '#bba97b');
    r(x * S + 3, (y + 2) * S + 2, 26, 5, '#bba97b');
    const room = DECK_ROOMS[i];
    // Practical fixtures and pools of light identify each room at a glance.
    const lampX = (b.x + b.w / 2) * S,
      lampY = (b.y + 1) * S;
    r(lampX - 35, lampY - 5, 70, 10, '#132033');
    r(lampX - 31, lampY - 3, 62, 5, room.light);
    const light = c.createRadialGradient(lampX, lampY, 4, lampX, lampY, 130);
    light.addColorStop(0, room.light + '28');
    light.addColorStop(1, room.light + '00');
    c.fillStyle = light;
    c.fillRect((b.x + 1) * S, (b.y + 1) * S, (b.w - 1) * S, (b.h - 1) * S);
    text(room.name.toUpperCase(), (b.x + b.w / 2) * S, (b.y + 2.2) * S, room.accent);
    if (lighting && b.lightsOff) r((b.x + 1) * S, (b.y + 1) * S, (b.w - 1) * S, (b.h - 1) * S, '#07111c88');
  });
  // A quiet route stripe and a marked boarding pad connect the two real destinations.
  for (let y = 7; y < t.platform.y; y++)
    if (walkable(t, Math.floor(center), y)) r(Math.floor(center) * S + 14, y * S + 10, 2, 11, '#9c926f');
  const p = t.platform,
    terminal = trainingTerminal(t);
  c.strokeStyle = '#a9a187';
  c.lineWidth = 2;
  c.strokeRect((p.x - 1.3) * S, (p.y - 0.6) * S, 2.6 * S, 1.2 * S);
  text('SHUTTLE / M', p.x * S, (p.y + 1.5) * S, '#cfbf96');
  // The photo clue's four docking-sector classes have visible, named paint swatches.
  const sectorColor = ['#c18168', '#5ba9a7', '#d2b25f', '#8795ab'][sector];
  r((p.x - 2) * S, (p.y - 0.9) * S, 4 * S, 5, sectorColor);
  text(['TERRACOTTA', 'TEAL', 'GOLDEN', 'SLATE'][sector] + ' DOCK', p.x * S, (p.y - 1.1) * S, sectorColor, 7);

  for (const f of t.features ?? [])
    if (f.id === 'space-hatch-cargo' && f.passage) {
      const x = Math.floor(f.passage.x) * S,
        y = Math.floor(f.passage.y) * S;
      r(x, y, S, S, '#1b3041');
      if (f.open) {
        sprite('serviceFloor', x, y);
        r(x, y, 3, S, '#c5b27e');
        r(x + 29, y, 3, S, '#c5b27e');
      } else {
        r(x + 3, y + 3, 26, 26, '#617a8b');
        for (let k = 0; k < 4; k++) r(x + 6, y + 6 + k * 6, 20, 2, '#263e51');
        r(x + 13, y + 13, 7, 7, '#d3b879');
      }
      text(f.open ? 'OPEN' : 'KIT', x + 16, y - 3, '#d7c38e', 7);
    }
  text('OBSERVATION', center * S, (t.scenic.y - 1.2) * S, '#afc5d3');
  text('DECK ' + String(station + 1).padStart(2, '0'), center * S, (t.bridge.y - 0.5) * S, '#b9bac0', 9);
  for (const f of t.features ?? []) {
    if (!f.id.startsWith('space-training-')) continue;
    const b = deckFeatureBounds(t, f);
    const label =
      f.id === 'space-training-suite'
        ? 'LEARN ORRBIT'
        : f.id === 'space-training-library'
          ? 'LIBRARY · A-104'
          : 'ICCM · PRACTICE';
    text(label, (b.x + b.w / 2) * S, b.y * S - 7, '#e6ca83', 7);
  }
  if (includeFixtures)
    for (const door of t.doors ?? []) {
      const length = door.length * S;
      const fill = (along: number, across: number, w: number, h: number, color: string) =>
        r(
          door.x * S + (door.axis === 'x' ? along : across),
          door.y * S + (door.axis === 'x' ? across : along),
          door.axis === 'x' ? w : h,
          door.axis === 'x' ? h : w,
          color,
        );
      fill(0, 0, length, S, '#404551');
      fill(0, 2, length, 4, '#71899a');
      fill(0, 26, length, 4, '#71899a');
      const panel = (length / 2) * (1 - door.openness);
      for (const offset of [0, length - panel]) {
        fill(offset, 8, panel, 16, door.kind === 'airlock' ? '#967b4a' : '#526e83');
        if (panel > 4) fill(offset + 2, 10, panel - 4, 2, '#b0c0c7');
      }
      const status =
        door.locked || door.powered === false || door.blockedUntil
          ? '#ed9d79'
          : door.openness >= 0.92
            ? '#8be0ca'
            : '#dfc58b';
      fill(0, 12, 4, 8, status);
      fill(length - 4, 12, 4, 8, status);
    }
  return canvas;
}

/** Draw one fixture on its own transparent surface for foot-position depth sorting. */
export function stationFixtureCanvas(
  p: Town['props'][number],
  art: StationArt,
  station = 0,
  searched: string[] = [],
) {
  const canvas = document.createElement('canvas');
  canvas.width = (p.w ?? 1) * S;
  canvas.height = (p.h ?? 1) * S;
  const c = canvas.getContext('2d')!;
  c.imageSmoothingEnabled = false;
  drawStationFixture(c, { ...p, x: 0, y: 0 }, art, station, searched, p.x + p.y);
  return canvas;
}
function drawStationFixture(
  c: CanvasRenderingContext2D,
  p: Town['props'][number],
  art: StationArt,
  station: number,
  searched: string[],
  detailSeed = p.x + p.y,
) {
  const r = (x: number, y: number, w: number, h: number, color: string) => {
    c.fillStyle = color;
    c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  };
  const sprite = (
    name: keyof StationArt,
    x: number,
    y: number,
    sx = 0,
    sy = 0,
    sw = 32,
    sh = 32,
    w = sw,
    h = sh,
  ) => c.drawImage(art[name], sx, sy, sw, sh, x, y, w, h);
  const text = (label: string, x: number, y: number, color = '#a9bbc8', size = 8) => {
    c.font = '600 ' + size + 'px Atkinson, sans-serif';
    c.textAlign = 'center';
    c.fillStyle = color;
    c.fillText(label, x, y);
  };
  const x = p.x * S,
    y = p.y * S,
    w = (p.w ?? 1) * S,
    h = (p.h ?? 1) * S,
    kind = p.kind.slice(8);
  // Subtle contact shadow, contained within the actual fixture footprint.
  r(x + 4, y + h - 4, w - 8, 3, '#0c182966');
  if (kind === 'wire-bin' || kind === 'alloy-bin') {
    const empty = searched.includes(`${station}:space-${kind === 'wire-bin' ? 'wire' : 'alloy'}`);
    r(x + 3, y + 8, 26, 22, '#2a4051');
    r(x + 4, y + 8, 24, 3, '#8195a1');
    r(x + 6, y + 12, 20, 14, '#142b3b');
    if (!empty) {
      if (kind === 'wire-bin') {
        c.strokeStyle = '#c9a76c';
        c.lineWidth = 2;
        c.beginPath();
        c.arc(x + 16, y + 19, 6, 0, Math.PI * 1.8);
        c.stroke();
      } else
        for (let k = 0; k < 3; k++) {
          r(x + 6 + k * 6, y + 14 + (k % 2) * 5, 5, 8, '#b7c8ce');
          r(x + 6 + k * 6, y + 14 + (k % 2) * 5, 5, 2, '#e2e9eb');
        }
    }
    const accent = empty ? '#506575' : '#dfc58b';
    for (const dx of [0, 26]) {
      r(x + dx, y + 5, 6, 2, accent);
      r(x + dx, y + 29, 6, 2, accent);
    }
    text(kind === 'wire-bin' ? 'WIRE' : 'ALLOY', x + 16, y + 3, empty ? '#708592' : '#dfc58b', 6);
  } else if (kind === 'oxygen') {
    r(x + 4, y + 28, 24, 3, '#142b3a');
    for (const dx of [6, 18]) {
      r(x + dx, y + 6, 8, 23, '#7698a8');
      r(x + dx, y + 10, 8, 6, '#cbdadd');
      r(x + dx + 2, y + 3, 4, 4, '#d2b67b');
      r(x + dx + 1, y + 7, 2, 20, '#9db9c5');
    }
  } else if (kind === 'noticeboard' || kind === 'toolboard') {
    r(x + 3, y + 5, 26, 23, '#5b7487');
    r(x + 5, y + 7, 22, 19, '#253d50');
    if (kind === 'noticeboard')
      for (const [dx, dy] of [
        [7, 9],
        [18, 11],
        [9, 18],
      ]) {
        r(x + dx, y + dy, 6, 6, '#d0c8af');
        r(x + dx + 1, y + dy + 2, 4, 1, '#81909a');
      }
    else
      for (let k = 0; k < 3; k++) {
        r(x + 8 + k * 7, y + 10, 2, 12, '#b4c6cc');
        r(x + 6 + k * 7, y + 9, 6, 3, k === 1 ? '#d0b879' : '#819baa');
      }
  } else if (kind === 'galley') {
    r(x + 2, y + 7, 28, 24, '#4d687c');
    r(x + 3, y + 8, 26, 3, '#a3b8c1');
    r(x + 5, y + 12, 10, 14, '#172f42');
    r(x + 7, y + 14, 6, 5, '#94c4d2');
    r(x + 19, y + 19, 7, 7, '#e1d5b4');
    r(x + 25, y + 20, 3, 4, '#b5c9d1');
    r(x + 19, y + 18, 7, 2, '#20394a');
  } else if (kind === 'planter') {
    r(x + 2, y + 16, w - 4, 15, '#192b32');
    r(x + 3, y + 17, w - 6, 4, '#b9b8a0');
    r(x + 5, y + 22, w - 10, 6, '#657567');
    for (let k = 0; k < w - 10; k += 9) {
      r(x + 6 + k, y + 8, 5, 11, '#6f9b45');
      r(x + 3 + k, y + 10, 11, 5, '#335b37');
      r(x + 5 + k, y + 7, 7, 5, '#a3c35a');
    }
    r(x + 12, y + 28, w - 24, 2, '#d8c777');
  } else if (kind === 'shelf') {
    // Palette adaptation keeps the archive's source shelving within the station materials.
    const shelf = document.createElement('canvas');
    shelf.width = shelf.height = 32;
    const sc = shelf.getContext('2d')!;
    sc.drawImage(art.shelf, 0, 0);
    const pixels = sc.getImageData(0, 0, 32, 32);
    for (let i = 0; i < pixels.data.length; i += 4) {
      const v = 0.21 * pixels.data[i] + 0.72 * pixels.data[i + 1] + 0.07 * pixels.data[i + 2];
      pixels.data[i] = v * 0.72;
      pixels.data[i + 1] = v * 0.88;
      pixels.data[i + 2] = v;
    }
    sc.putImageData(pixels, 0, 0);

    c.drawImage(shelf, x, y);
    for (let k = 0; k < 5; k++)
      for (const row of [8, 20]) r(x + 4 + k * 5, y + row, 3, 7, ['#96aebc', '#b9aa82', '#6d94a6'][k % 3]);
  } else if (kind === 'crate' || kind === 'container') {
    // Pallet, beveled freight shell, retaining straps and a manifest label.
    const top = kind === 'crate' ? 8 : 9;
    r(x + 3, y + h - 7, w - 6, 4, '#715d43');
    for (const dx of [5, w / 2 - 2, w - 10]) r(x + dx, y + h - 4, 5, 3, '#b29b6d');
    r(x + 4, y + top, w - 8, h - top - 8, '#343b48');
    r(x + 5, y + top, w - 10, 9, '#a29479');
    r(x + 5, y + top + 9, w - 10, h - top - 18, '#746a59');
    r(x + 6, y + top + 1, w - 12, 2, '#c1b392');
    for (const dx of [Math.floor(w * 0.25), Math.floor(w * 0.72)]) {
      r(x + dx, y + top + 2, 4, h - top - 10, '#2c404d');
      r(x + dx, y + top + 13, 4, 3, '#d4bb7c');
    }
    r(x + w / 2 - 5, y + top + 12, 10, 7, '#dce0cb');
    r(x + w / 2 - 3, y + top + 14, 6, 1, '#52616a');
  } else if (kind === 'rack') {
    // Repeated shelving fills the actual footprint with a short contact shadow.
    r(x + 3, y + 4, w - 6, h - 7, '#2b3c49');
    for (const dx of [4, w - 7]) r(x + dx, y + 3, 3, h - 5, '#8b9fa9');
    for (let row = 9; row < h - 4; row += 15) {
      r(x + 6, y + row + 8, w - 12, 3, '#8195a0');
      for (let col = 8; col < w - 12; col += 14) {
        r(x + col, y + row, 11, 8, '#a3916d');
        r(x + col + 4, y + row, 2, 8, '#465b63');
      }
    }
  } else if (kind === 'dolly') {
    r(x + 4, y + h - 10, w - 8, 5, '#8c9ea3');
    for (const dx of [7, w - 12]) r(x + dx, y + h - 6, 5, 5, '#172d40');
    r(x + 5, y + 6, 3, h - 15, '#bac8c8');
    r(x + 5, y + 5, 13, 3, '#cdb87e');
    r(x + 20, y + 10, w - 29, h - 20, '#84765c');
    r(x + 28, y + 10, 4, h - 20, '#354c58');
  } else if (kind === 'computer') {
    sprite('computer', x, y, 0, 0, 32, 32);
    r(x + 7, y + 6, 18, 8, '#143643');
    for (let i = 0; i < 4; i++) r(x + 9 + i * 4, y + 8, 2, 2 + (i % 3), '#80c7cf');
    r(x + 9, y + 12, 12, 1, '#508493');
  } else if (kind === 'fabricator' || kind === 'generator') {
    const active = kind === 'fabricator' && searched.includes(station + ':space-fabricator');
    // Native 32px machinery modules sit inside a full-size, serviceable steel housing.
    r(x + 3, y + 6, w - 6, h - 9, '#142734');
    r(x + 4, y + 5, w - 8, 5, '#8a9da7');
    r(x + 5, y + 10, w - 10, h - 16, '#40596b');
    r(x + 6, y + 11, 2, h - 22, '#7593a2');
    r(x + 10, y + 12, 25, 10, '#627f8c');
    r(x + 12, y + 13, 20, 2, '#a6b7bb');
    r(x + 13, y + 23, 24, 3, '#1c303e');
    sprite(kind, x + 9, y + h - 36, 0, 0, 32, 32);
    r(x + 35, y + 14, 4, 25, '#233b48');
    r(x + 36, y + 15, 1, 22, '#a4b9be');
    r(x + 31, y + 13, 8, 3, '#8fa7af');
    for (let k = 0; k < 5; k++) r(x + w - 15, y + 15 + k * 6, 7, 2, '#203a49');
    r(x + w - 15, y + 15, 2, 25, '#8ca3ab');
    r(x + w - 21, y + 46, 13, 7, '#1b2e3b');
    r(x + w - 19, y + 48, 3, 3, active ? '#8aeee0' : '#e3ba6d');
    r(x + w - 13, y + 48, 3, 3, '#6f919e');
    r(x + 11, y + h - 12, 27, 3, '#91a3a9');
    for (const dx of [5, w - 11]) r(x + dx, y + h - 7, 6, 5, '#10212e');
    if (kind === 'generator') {
      r(x + 19, y + 6, 15, 3, '#ad7955');
      r(x + 21, y + 7, 2, 5, '#d6ab70');
    }
  } else if (kind === 'repair') {
    const done = searched.includes(station + ':space-repair');
    r(x + 4, y + 7, w - 8, h - 12, '#243c4c');
    r(x + 5, y + 7, w - 10, 5, '#a1b0b4');
    r(x + 8, y + 14, w - 16, h - 25, '#465b62');
    r(x + 14, y + 19, 27, 24, '#1c313c');
    r(x + 17, y + 22, 21, 17, done ? '#487765' : '#776b46');
    for (let k = 0; k < 5; k++) {
      r(x + 20 + k * 3, y + 20, 1, 4, '#d1b37d');
      r(x + 20 + k * 3, y + 38, 1, 4, '#d1b37d');
    }
    r(x + (done ? 23 : 42), y + (done ? 25 : 35), 10, 8, '#9daeb5');
    r(x + 25, y + 45, 22, 2, '#152b38');
    r(x + 45, y + 16, 7, 11, '#162d3a');
    r(x + 47, y + 18, 3, 3, done ? '#87e2d6' : '#e4ae68');
    for (const dx of [8, w - 14]) r(x + dx, y + h - 8, 6, 5, '#102431');
  } else if (kind === 'wire-spool') {
    r(x + 5, y + 9, 22, 19, '#1e3544');
    r(x + 7, y + 7, 18, 4, '#81989f');
    r(x + 7, y + 25, 18, 4, '#81989f');
    for (let k = 0; k < 6; k++) r(x + 9 + k * 2, y + 11, 1, 14, '#bf9159');
    r(x + 24, y + 20, 4, 2, '#c6a870');
  } else if (kind === 'bed') {
    // A complete body-length berth, drawn at the same texel density as its occupant.
    r(x + 2, y + 4, w - 4, 25, '#1b2c3b');
    r(x + 3, y + 3, w - 6, 3, '#b6c3c8');
    r(x + 4, y + 7, w - 8, 18, '#e4ded0');
    r(x + 6, y + 9, 13, 12, '#f9f5e9');
    r(x + 21, y + 8, w - 26, 17, '#668f9a');
    r(x + 23, y + 8, w - 30, 3, '#97bcc1');
    r(x + 24, y + 19, w - 32, 1, '#436f7e');
    r(x + w - 12, y + 9, 1, 14, '#b4c9c8');
    for (let k = 0; k < 4; k++) r(x + 27 + k * 5, y + 23, 2, 1, '#b9d0cb');
    r(x + 3, y + 25, w - 6, 4, '#708899');
    for (const dx of [4, w - 9]) r(x + dx, y + 29, 5, 3, '#152534');
  } else if (kind === 'plant') {
    sprite('plant', x, y);
  } else if (['locker', 'machine'].includes(kind)) {
    r(x + 2, y + 2, w - 4, h - 4, '#516a7b');
    r(x + 4, y + 4, w - 8, 4, '#8da4b1');
    r(x + 5, y + 10, w - 10, h - 16, '#2a4154');
    if (kind === 'locker') {
      r(x + 14, y + 10, 1, h - 16, '#172b3d');
      r(x + 18, y + 17, 2, 7, '#b9c4ca');
      for (let k = 0; k < 3; k++) r(x + 7, y + 11 + k * 3, 5, 1, '#738b9d');
    } else {
      for (let k = 0; k < 4; k++) r(x + 10, y + 13 + k * 8, w - 20, 3, '#6e899a');
      r(x + w - 9, y + 12, 3, 8, '#d0b576');
    }
  } else if (['chair', 'seat'].includes(kind)) {
    const facing = p.facing ?? 0;
    r(x + 10, y + 25, 12, 3, '#263d4c');
    r(x + 14, y + 21, 4, 5, '#9caeb4');
    r(x + 8, y + 14, 16, 9, '#345b6e');
    r(x + 9, y + 14, 14, 2, '#90b2be');
    const bx = facing === 1 ? 6 : facing === 3 ? 22 : 8;
    const by = facing === 0 ? 19 : 6;
    r(x + bx, y + by, facing % 2 ? 4 : 16, facing % 2 ? 17 : 10, '#839da9');
    r(x + bx + 1, y + by + 2, facing % 2 ? 2 : 14, facing % 2 ? 13 : 6, '#466d80');
    r(x + 6, y + 16, 2, 5, '#b5c1bd');
    r(x + 24, y + 16, 2, 5, '#b5c1bd');
  } else if (['console', 'terminal'].includes(kind)) {
    r(x + 2, y + 2, 28, 28, '#425f75');
    r(x + 4, y + 4, 24, 18, '#102b3e');
    r(x + 6, y + 6, 20, 3, kind === 'terminal' ? '#a4dce8' : '#7fa6b9');
    r(x + 7, y + 12, 12, 1, '#5d97b1');
    r(x + 7, y + 16, 16, 1, '#5d97b1');
    r(x + 5, y + 25, 17, 2, '#a4b4bf');
    r(x + 25, y + 25, 2, 2, '#d0b576');
  } else {
    r(x + 2, y + 3, w - 4, h - 6, '#5e798d');
    r(x + 3, y + 4, w - 6, 2, '#93a9b7');
    r(x + 5, y + 7, w - 10, h - 13, kind === 'chart' ? '#18374b' : '#354d61');
    if (kind === 'chart')
      for (let k = 0; k < 5; k++) {
        r(x + 12 + k * 22, y + 10, 1, h - 20, '#2a8190');
        r(x + 8, y + 10 + k * 8, w - 16, 1, '#2a8190');
      }
    if (kind === 'chart') {
      r(x + 5, y + 5, w - 10, 2, '#90d5d5');
      c.strokeStyle = '#64dadb';
      c.lineWidth = 2;
      c.strokeRect(x + 20, y + 17, 27, 20);
      c.strokeRect(x + 70, y + 22, 29, 18);
      r(x + 47, y + 26, 23, 3, '#8ef0df');
      r(x + 78, y + 16, 3, 7, '#f5d48a');
      for (const dx of [7, w - 12]) r(x + dx, y + h - 8, 5, 6, '#172b3b');
    }
    if (kind === 'table') {
      for (const dx of [10, 45]) {
        r(x + dx, y + 12, 12, 8, '#a2acb2');
        r(x + dx + 3, y + 14, 6, 4, '#d4c6a3');
        r(x + dx + 14, y + 10, 4, 6, '#a9c3cc');
      }
    }
    if (kind === 'desk') {
      r(x + 8, y + 10, 19, 10, '#bcc8cc');
      r(x + 35, y + 10, 22, 4, '#758e9e');
    }
    if (kind === 'bench' || kind === 'workbench')
      for (let k = 0; k < 4; k++) r(x + 9 + k * 17, y + 12, 9, 4, k % 2 ? '#879ca7' : '#c5ae76');
    if (kind === 'workbench') {
      r(x + 4, y + 6, w - 8, h - 10, '#5e482f');
      r(x + 4, y + 6, w - 8, 5, '#d6b987');
      r(x + 4, y + h - 13, w - 8, 8, '#334355');
      for (const dx of [6, w - 31]) {
        r(x + dx, y + 27, 24, h - 33, '#283344');
        for (const dy of [31, 41]) {
          r(x + dx + 2, y + dy, 20, 2, '#7f8f9d');
          r(x + dx + 8, y + dy + 3, 8, 1, '#d5b66d');
        }
      }
      r(x + 37, y + 14, 29, 22, '#829384');
      for (let k = 0; k < 4; k++) {
        r(x + 40 + k * 5, y + 18, 3, 10, '#344d43');
        r(x + 41 + k * 5, y + 20, 2, 3, '#e0c888');
      }
      r(x + 74, y + 14, 6, 18, '#28333b');
      r(x + 74, y + 13, 20, 3, '#b7a57a');
      r(x + 85, y + 17, 10, 3, '#ffe2a1');
      r(x + 9, y + 23, 22, 13, '#1a3041');
      r(x + 11, y + 25, 18, 3, '#91afbd');
      r(x + w - 30, y + 17, 15, 17, '#adbbc1');
      r(x + w - 27, y + 20, 9, 6, '#1a3c51');
      c.strokeStyle = '#c8ab70';
      c.lineWidth = 2;
      c.beginPath();
      c.arc(x + w / 2, y + 31, 9, 0, Math.PI * 1.8);
      c.stroke();
      // A broad worktop, foreground drawers and feet give the bench a physical floor plane.
      r(x + 4, y + 38, w - 8, 3, '#b19c77');
      r(x + 4, y + 41, w - 8, 4, '#273746');
      for (const dx of [7, w - 29]) {
        r(x + dx, y + 45, 21, 10, '#4d6471');
        r(x + dx + 2, y + 46, 17, 1, '#8ea6ad');
        r(x + dx + 7, y + 50, 7, 1, '#c5b57e');
        r(x + dx + 2, y + 57, 5, 5, '#142734');
      }
      r(x + 36, y + 14, 33, 22, '#3c6c61');
      for (let k = 0; k < 6; k++) {
        r(x + 40 + k * 4, y + 12, 2, 4, '#d0b77b');
        r(x + 40 + k * 4, y + 34, 2, 4, '#d0b77b');
      }
      r(x + 46, y + 20, 13, 10, '#1e333c');
      r(x + 49, y + 22, 7, 6, '#83999f');
      r(x + 62, y + 23, 14, 2, '#d4aa62');
      r(x + 75, y + 23, 2, 9, '#d4aa62');
      r(x + 78, y + 30, 8, 3, '#9baeb5');
      r(x + 79, y + 33, 3, 3, '#2b4250');
    }
  }
}
