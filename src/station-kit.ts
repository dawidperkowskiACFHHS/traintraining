import type { Town } from './types';
import { walkable } from './local';
import { trainingTerminal, orbitalEnvelope } from './orbital-deck';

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

/** A single sealed deck; fixtures are explicit objects, never texture-filled collision areas. */
export function stationDeckCanvas(t: Town, art: StationArt, atlas: CanvasImageSource, station = 0) {
  const canvas = document.createElement('canvas');
  canvas.width = t.width * S;
  canvas.height = t.height * S;
  const c = canvas.getContext('2d')!;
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
      if (!orbitalEnvelope(x, y) || solid(x, y)) continue;
      sprite('floor', x * S, y * S);
      r(x * S, y * S, S, S, '#21405814');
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
      c.strokeRect(x - 4.5, y - 4.5, w + 9, h + 9);
      for (let i = 0; i < w; i += 9) r(x + i, y + h + 3, 5, 2, '#9d8b58');
    }
    if (['station-chart', 'station-desk', 'station-table'].includes(p.kind)) {
      r(x - 10, y - 10, w + 20, h + 20, '#36516622');
    }
  }
  // One material, one continuous edge profile. Exterior hull is heavier than partitions.
  for (let y = 0; y < t.height; y++)
    for (let x = 0; x < t.width; x++) {
      if (!orbitalEnvelope(x, y) || !solid(x, y)) continue;
      const px = x * S,
        py = y * S;
      const outer = [
        [0, -1],
        [1, 0],
        [0, 1],
        [-1, 0],
      ].some(([dx, dy]) => !orbitalEnvelope(x + dx, y + dy));
      r(px, py, S, S, outer ? '#536c7e' : '#3d5365');
      const edges = [
        [0, -1],
        [1, 0],
        [0, 1],
        [-1, 0],
      ];
      for (const [dx, dy] of edges) {
        if (solid(x + dx, y + dy) && orbitalEnvelope(x + dx, y + dy)) continue;
        const exterior = !orbitalEnvelope(x + dx, y + dy);
        const tone = exterior ? '#94a8b5' : '#1c2d3c';
        if (dx) {
          r(px + (dx < 0 ? 0 : 28), py, 4, S, tone);
          r(px + (dx < 0 ? 5 : 25), py, 2, S, exterior ? '#2a4052' : '#71899a');
        } else {
          r(px, py + (dy < 0 ? 0 : 28), S, 4, tone);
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
  for (let y = 5; y < 39; y++)
    for (let x = 10; x < 50; x++) {
      if (!orbitalEnvelope(x, y) || !solid(x, y)) continue;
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
  for (let x = 27; x <= 33; x++)
    if (solid(x, 3)) {
      r(x * S + 2, 3 * S + 5, 28, 21, '#091a2c');
      r(x * S + 2, 3 * S + 5, 28, 2, '#87a8b9');
      r(x * S + 8, 3 * S + 9, 1, 11, '#42677e');
    }
  // A closed docking collar attaches to the exterior hull below the boarding lounge.
  r(28 * S, 40.6 * S, 5 * S, 1.6 * S, '#294153');
  r(28 * S + 4, 40.6 * S + 3, 5 * S - 8, 5, '#869dac');
  for (let k = 0; k < 6; k++) {
    r(28 * S + 8 + k * 24, 40.6 * S + 10, 12, 30, '#405d72');
    r(28 * S + 10 + k * 24, 40.6 * S + 11, 2, 27, '#7992a4');
  }
  r(28 * S + 4, 42 * S, 5 * S - 8, 4, '#a5905d');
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
  for (const p of t.props) {
    if (!p.kind.startsWith('station-')) continue;
    const x = p.x * S,
      y = p.y * S,
      w = (p.w ?? 1) * S,
      h = (p.h ?? 1) * S,
      kind = p.kind.slice(8);
    // Subtle contact shadow, contained within the actual fixture footprint.
    r(x + 2, y + h - 5, w - 4, 5, '#101e2b');
    if (kind === 'shelf') {
      c.drawImage(shelf, x, y);
      for (let k = 0; k < 5; k++)
        for (const row of [8, 20]) r(x + 4 + k * 5, y + row, 3, 7, ['#96aebc', '#b9aa82', '#6d94a6'][k % 3]);
    } else if (kind === 'crate') sprite('crate', x + 2, y + 12, 2, 9, 28, 20);
    else if (kind === 'container') sprite('crate', x + 4, y + h - 40, 2, 9, 28, 20, 56, 40);
    else if (kind === 'rack') sprite('rack', x + 2, y + 6, 2, 4, 29, 25);
    else if (kind === 'computer') {
      sprite('computer', x, y);
      sprite('screen', x, y);
    } else if (kind === 'fabricator' || kind === 'generator') {
      sprite(kind, x, y, 0, 0, 32, 32, w, h);
    } else if (kind === 'bed') {
      sprite('bed', x, y + 14, 0, 14, 30, 18);
      c.save();
      c.globalCompositeOperation = 'multiply';
      r(x, y + 14, 23, 14, '#8da5ba');
      c.restore();
    } else if (kind === 'plant') sprite('plant', x + 5, y + 5, 5, 5, 23, 26);
    else if (['locker', 'machine'].includes(kind)) {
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
      r(x + 6, y + 8, 20, 20, '#20384b');
      r(x + 7, y + 4, 18, 12, '#738da1');
      r(x + 8, y + 6, 16, 9, '#4b6a81');
      r(x + 8, y + 20, 16, 6, '#5f7e92');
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
          r(x + 12 + k * 15, y + 10, 1, 10, '#50768b');
          r(x + 8, y + 10 + k * 3, w - 16, 1, '#50768b');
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
      if (kind === 'bench')
        for (let k = 0; k < 4; k++) r(x + 9 + k * 17, y + 12, 9, 4, k % 2 ? '#879ca7' : '#c5ae76');
    }
  }
  // Two-cell open doorways are framed by the joined partition, never painted across a wall.
  t.buildings.forEach((b, i) => {
    const x = b.door.x > b.interior.x ? Math.floor(b.x + b.w) : Math.floor(b.x),
      y = Math.floor(b.door.y);
    for (let row = 0; row < 2; row++)
      if (walkable(t, x, y + row)) sprite('serviceFloor', x * S, (y + row) * S);
    r(x * S + 3, (y - 1) * S + 25, 26, 5, '#bba97b');
    r(x * S + 3, (y + 2) * S + 2, 26, 5, '#bba97b');
    text(
      ['ARCHIVE', 'CARGO', 'CREW QUARTERS', 'OPERATIONS', 'WORKSHOP'][i],
      (b.x + b.w / 2) * S,
      (b.y + 2.2) * S,
    );
    if (b.lightsOff) r((b.x + 1) * S, (b.y + 1) * S, (b.w - 2) * S, (b.h - 2) * S, '#07111c88');
  });
  // A quiet route stripe and a marked boarding pad connect the two real destinations.
  for (let y = 7; y < 36; y++) if (walkable(t, 30, y)) r(30 * S + 14, y * S + 10, 2, 11, '#9c926f');
  const p = t.platform,
    terminal = trainingTerminal(t);
  c.strokeStyle = '#a9a187';
  c.lineWidth = 2;
  c.strokeRect((p.x - 1.3) * S, (p.y - 0.6) * S, 2.6 * S, 1.2 * S);
  text('SHUTTLE / M', p.x * S, (p.y + 1.5) * S, '#cfbf96');

  text('OBSERVATION', 30.5 * S, 5.3 * S, '#afc5d3');
  text('DECK ' + String(station + 1).padStart(2, '0'), 30.5 * S, 20 * S, '#849cad', 8);
  return canvas;
}
