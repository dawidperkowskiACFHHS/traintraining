import type { Town } from './types';
import { importedAcademyFixture, type AcademyStationArt } from './academy-station-kit';

/** Original cartridge-era station kit. 32 source pixels = one 16-unit floor cell. */
export const DECK_COLORS = {
  ink: '#172b40',
  shadow: '#263e55',
  wall: '#57758b',
  edge: '#92acb7',
  light: '#d9e5dc',
  paper: '#f3f6e9',
  teal: '#69c5b1',
  blue: '#407da0',
  orange: '#efb34f',
  red: '#c77a69',
  floor: '#435c70',
  seam: '#3d5568',
};
function surface(w: number, h: number) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const c = canvas.getContext('2d')!;
  c.imageSmoothingEnabled = false;
  const r = (x: number, y: number, w: number, h: number, color: string) => {
    c.fillStyle = color;
    c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  };
  return { canvas, c, r };
}

export function academyFloorCanvas(
  t: Town,
  hub: boolean,
  kit?: AcademyStationArt,
  planet?: CanvasImageSource,
) {
  const { canvas, c, r } = surface(t.width * 32, t.height * 32),
    p = DECK_COLORS;
  const inside = (x: number, y: number) =>
    x >= 0 && y >= 0 && x < t.width && y < t.height && (!t.hull || t.hull[y * t.width + x] === 1);
  const floor = (x: number, y: number) => inside(x, y) && t.tiles[y * t.width + x] !== 7;
  for (let y = 0; y < t.height; y++)
    for (let x = 0; x < t.width; x++) {
      if (!floor(x, y)) continue;
      const xx = x * 32,
        yy = y * 32,
        corridor = hub ? x >= 7 && x <= 10 : x >= 16 && x <= 19;
      const color = corridor
        ? '#526b7b'
        : hub
          ? '#435c70'
          : x > 20
            ? '#3b6269'
            : y > 11
              ? '#515b71'
              : '#435d73';
      r(xx, yy, 32, 32, color);
      if (kit && corridor && y > (hub ? 8 : 18)) {
        c.globalAlpha = 0.26;
        c.drawImage(kit.grate, 0, 0, 32, 32, xx, yy, 32, 32);
        c.globalAlpha = 1;
      }
      if (x % 2 === 0) r(xx, yy, 1, 32, '#3b5266');
      if (y % 2 === 0) r(xx, yy, 32, 1, '#3b5266');
      if ((x + y * 3) % 11 === 0) {
        r(xx + 4, yy + 4, 2, 1, '#6b8392');
        r(xx + 27, yy + 27, 1, 1, '#334a60');
      }
      if (corridor) {
        if (x === (hub ? 7 : 16)) r(xx + 3, yy, 2, 32, '#839b9e');
        if (x === (hub ? 10 : 19)) r(xx + 27, yy, 2, 32, '#839b9e');
      }
      if (!floor(x, y + 1) && !inside(x, y + 1)) r(xx, yy + 29, 32, 3, p.shadow);
    }
  // Only actual hull cells become walls. Exterior remains transparent for the star field.
  for (let y = 0; y < t.height; y++)
    for (let x = 0; x < t.width; x++) {
      if (!inside(x, y) || t.tiles[y * t.width + x] !== 7) continue;
      const xx = x * 32,
        yy = y * 32,
        below = floor(x, y + 1),
        above = floor(x, y - 1),
        left = floor(x - 1, y),
        right = floor(x + 1, y);
      r(xx, yy, 32, 32, p.ink);
      if (below || above) {
        r(xx, yy + 2, 32, 12, p.edge);
        r(xx, yy + 3, 32, 3, p.light);
        r(xx, yy + 7, 32, 2, '#b1c6c4');
        r(xx, yy + 14, 32, 14, p.wall);
        r(xx, yy + 28, 32, 3, p.shadow);
        if (x % 3 === 0) {
          r(xx + 4, yy + 17, 22, 7, p.shadow);
          for (let i = 0; i < 4; i++) r(xx + 7 + i * 5, yy + 18, 2, 4, '#839fad');
        } else {
          r(xx + 9, yy + 19, 15, 2, '#7592a1');
          r(xx + 2, yy + 15, 2, 2, p.light);
        }
      } else if (left || right) {
        r(xx + 2, yy, 28, 32, p.wall);
        r(xx + 3, yy, 5, 32, p.edge);
        r(xx + 4, yy, 2, 32, p.light);
        r(xx + 25, yy, 5, 32, p.shadow);
        if (y % 3 === 0) {
          r(xx + 10, yy + 8, 11, 15, p.shadow);
          r(xx + 12, yy + 10, 7, 2, p.edge);
          r(xx + 12, yy + 15, 7, 2, p.edge);
        }
      } else {
        r(xx + 2, yy + 2, 28, 27, p.wall);
        r(xx + 3, yy + 3, 25, 4, p.light);
        r(xx + 3, yy + 7, 5, 21, p.edge);
        r(xx + 10, yy + 13, 13, 7, p.shadow);
      }
      // Beams join the wall run at each corner, rather than outlining every tile.
      if ((below || above) && (left || right)) {
        r(xx + 2, yy + 3, 5, 25, p.edge);
        r(xx + 3, yy + 3, 2, 23, p.light);
        r(xx + 26, yy + 14, 4, 14, p.shadow);
      }
    }
  const glass = (x: number, y: number, w: number) => {
    r(x, y, w, 24, p.ink);
    r(x + 2, y + 2, w - 4, 18, p.edge);
    r(x + 4, y + 4, w - 8, 14, '#18394f');
    if (planet) {
      c.save();
      c.beginPath();
      c.rect(x + 4, y + 4, w - 8, 14);
      c.clip();
      c.drawImage(planet, x + w - 59, y - 13, 48, 48);
      c.restore();
    }
    for (let i = 0; i < 11; i++) r(x + 8 + ((i * 37) % (w - 17)), y + 6 + ((i * 7) % 9), 1, 1, p.light);
    r(x + 9, y + 5, 23, 1, '#55859a');
    r(x + 12, y + 6, 23, 1, '#315e77');
    for (let i = 45; i < w - 8; i += 48) r(x + i, y + 3, 4, 16, p.edge);
    r(x + 2, y + 20, w - 4, 3, p.light);
  };
  if (hub) {
    glass(39, 3, 148);
    r(225, 4, 151, 23, p.ink);
    r(227, 5, 147, 20, p.edge);
    r(230, 8, 141, 14, '#18394f');
    for (let i = 0; i < 4; i++) {
      r(235 + i * 34, 10, 27, 2, i === 0 ? p.orange : p.teal);
      r(235 + i * 34, 15, 19, 1, p.light);
      r(235 + i * 34, 18, 24, 1, p.blue);
    }
  } else {
    glass(6 * 32, 2 * 32 + 3, 7 * 32);
    glass(23 * 32, 5 * 32 + 3, 7 * 32);
  }
  const landing = t.platform;
  // Department carpet/inlaid work zones are floor paint; collision stays authored.
  const mat = (x: number, y: number, w: number, h: number, color: string) => {
    r(x * 32, y * 32, w * 32, h * 32, '#3b5266');
    r(x * 32 + 3, y * 32 + 3, w * 32 - 6, h * 32 - 6, color);
    r(x * 32 + 7, y * 32 + 7, w * 32 - 14, 1, '#597080');
    for (let i = 12; i < w * 32 - 10; i += 12) {
      r(x * 32 + i, y * 32 + 4, 3, 2, '#6b8392');
      r(x * 32 + i, (y + h) * 32 - 6, 3, 2, '#6b8392');
    }
  };
  if (hub) {
    mat(1.7, 4.1, 3.9, 1.1, '#3e5366');
    mat(11.8, 8.9, 3.9, 1.5, '#465769');
    for (const x of [6.5, 10.8])
      for (let y = 9; y < 12; y++) {
        r(x * 32, y * 32, 3, 15, '#8d916d');
        r(x * 32, y * 32 + 16, 3, 16, '#263e55');
      }
  }
  r((landing.x - 1.4) * 32, (landing.y - 1) * 32, 90, 2, p.edge);
  for (let i = 0; i < 5; i++) r((landing.x - 1.3) * 32 + i * 19, (landing.y + 0.5) * 32, 10, 4, p.orange);
  // Short inlaid route arrows belong to the concourse, leaving room floors quiet.
  if (!hub)
    for (const y of [9, 13, 19]) {
      r(17 * 32 + 12, y * 32 + 7, 8, 3, p.light);
      r(17 * 32 + 10, y * 32 + 10, 12, 3, p.light);
      r(17 * 32 + 14, y * 32 + 13, 4, 7, p.light);
    }
  c.font = 'bold 10px monospace';
  c.fillStyle = '#a7bdbb';
  if (hub) c.fillText('FLIGHT / 01', 235, 137);
  else c.fillText('ICCM', 17 * 32 + 4, 4 * 32 + 15);
  return canvas;
}

export function academyFixtureCanvas(p: Town['props'][number], kit?: AcademyStationArt) {
  const imported = kit && importedAcademyFixture(p, kit);
  if (imported) return imported;
  const w = (p.w ?? 1) * 32,
    h = (p.h ?? 1) * 32,
    { canvas, c, r } = surface(w, h),
    a = DECK_COLORS,
    kind = p.kind.replace('station-', '');
  const chassis = () => {
    r(3, 4, w - 6, h - 4, a.ink);
    r(1, 7, w - 2, h - 12, a.ink);
    r(4, 2, w - 8, h - 8, a.edge);
    r(4, 3, w - 9, 3, a.light);
    r(5, 7, w - 10, h - 16, a.wall);
    r(5, h - 9, w - 10, 5, a.shadow);
    r(6, h - 5, 5, 4, a.ink);
    r(w - 11, h - 5, 5, 4, a.ink);
  };
  if (['terminal', 'computer', 'lesson'].includes(kind)) {
    chassis();
    r(8, 7, w - 16, 13, a.ink);
    r(10, 9, w - 20, 9, '#24495e');
    if (kind === 'lesson') {
      const x = Math.floor(w / 2) - 9;
      r(x, 10, 8, 6, a.light);
      r(x + 9, 10, 8, 6, a.teal);
      r(x + 8, 10, 1, 7, a.ink);
      r(x + 1, 11, 5, 1, a.blue);
    } else {
      r(12, 11, 11, 5, a.light);
      r(14, 12, 7, 1, a.blue);
      r(14, 14, 4, 1, a.blue);
      for (let x = 29; x < w - 16; x += 23) {
        r(x, 11, 17, 2, a.teal);
        r(x, 15, 12, 1, '#a2ccca');
      }
      r(w - 17, 11, 3, 5, a.orange);
    }
    r(8, 23, w - 30, 3, a.ink);
    for (let x = 10; x < w - 30; x += 5) {
      r(x, 23, 3, 1, a.edge);
      r(x, 25, 2, 1, a.edge);
    }
    r(w - 19, 23, 9, 3, a.orange);
    r(4, 11, 2, 4, a.teal);
    r(w - 6, 17, 2, 5, a.blue);
  } else if (kind === 'desk') {
    r(2, 7, w - 4, 22, a.ink);
    r(3, 4, w - 6, 19, '#ad855a');
    r(4, 4, w - 9, 3, '#dcbd87');
    r(5, 8, w - 11, 11, '#b99369');
    r(9, 8, 20, 11, a.paper);
    r(11, 10, 12, 1, a.blue);
    r(11, 13, 15, 1, '#839b9e');
    r(11, 16, 8, 1, '#839b9e');
    r(w - 32, 7, 20, 11, a.ink);
    r(w - 30, 9, 16, 6, a.teal);
    r(w - 25, 18, 8, 2, a.ink);
    r(w - 34, 21, 25, 3, a.shadow);
    r(w / 2 - 3, 11, 6, 6, a.ink);
    r(w / 2 - 2, 10, 4, 5, a.paper);
    r(w / 2 + 2, 11, 2, 3, a.paper);
    r(5, 24, 4, 7, a.shadow);
    r(w - 9, 24, 4, 7, a.shadow);
    r(12, 25, 22, 4, '#796a56');
    r(20, 26, 7, 1, a.light);
  } else if (kind === 'shelf') {
    r(2, 2, w - 4, 29, a.ink);
    r(4, 3, w - 8, 25, '#8f765c');
    r(4, 4, w - 10, 3, '#c4ad82');
    r(7, 8, w - 14, 15, a.ink);
    const books = ['#7ab5b3', '#c88e70', '#d6c489', '#7198b4', '#a394b1'];
    for (let x = 9, i = 0; x < w - 10; x += 7, i++) {
      const height = 10 + (i % 4);
      r(x, 22 - height, 5, height, books[i % books.length]);
      r(x + 1, 23 - height, 3, 2, a.light);
      r(x + 1, 20, 3, 1, '#334c60');
    }
    r(5, 23, w - 10, 3, '#cfb58a');
    r(5, 26, w - 10, 3, '#6e6355');
    r(6, 29, 5, 2, a.ink);
    r(w - 11, 29, 5, 2, a.ink);
  } else if (kind === 'workbench') {
    chassis();
    r(5, 7, w - 10, 15, '#29495b');
    for (let i = 0; i < 4; i++) {
      const x = 8 + i * Math.floor((w - 14) / 4);
      r(x, 9, 20, 11, a.ink);
      r(x + 2, 10, 16, 7, ['#d5bd87', '#78b5b3', '#ce916c', '#93a8bc'][i]);
      r(x + 5, 12, 9, 1, a.light);
      if (i < 3) r(x + 21, 14, 4, 2, a.orange);
    }
    r(8, 25, w - 16, 2, a.shadow);
  } else if (kind === 'locker' || kind === 'rack') {
    chassis();
    for (let x = 7; x < w - 10; x += 24) {
      r(x, 8, 20, 15, a.shadow);
      r(x + 1, 9, 18, 2, a.light);
      r(x + 7, 14, 7, 2, a.edge);
      r(x + 3, 19, 3, 2, a.teal);
    }
  } else if (kind === 'plant') {
    r(10, 21, 13, 10, a.ink);
    r(8, 20, 17, 4, '#c7a279');
    r(11, 24, 11, 5, '#976d54');
    r(12, 24, 3, 4, '#d7b88b');
    for (const [x, y, w, h] of [
      [13, 5, 5, 17],
      [7, 10, 7, 10],
      [18, 9, 7, 9],
      [4, 15, 8, 5],
      [19, 17, 8, 5],
    ]) {
      r(x, y, w, h, '#284f4c');
      r(x + 1, y, w - 2, h - 2, '#76a780');
      r(x + 2, y, 2, Math.max(2, h - 4), '#b0ca8b');
    }
  } else if (kind === 'bed') {
    r(3, 6, w - 6, 23, a.ink);
    r(5, 4, w - 10, 23, '#b48065');
    r(7, 6, w - 14, 18, '#d6b68c');
    r(10, 8, w - 20, 13, '#8f7b83');
    r(12, 9, w - 24, 9, '#b2989c');
    r(w - 23, 8, 12, 10, a.paper);
    r(w - 22, 9, 10, 2, '#d2dacc');
    r(8, 25, w - 16, 2, '#805d54');
  } else if (kind === 'seat') {
    r(4, 6, w - 8, 21, a.ink);
    r(6, 3, w - 12, 14, '#668c9a');
    r(7, 4, w - 14, 3, a.light);
    r(6, 18, w - 12, 8, '#477286');
    r(7, 18, w - 14, 3, '#9fc2c0');
    r(5, 25, 4, 6, a.ink);
    r(w - 9, 25, 4, 6, a.ink);
  } else {
    chassis();
    r(7, 8, w - 14, 14, a.paper);
    r(10, 10, w - 22, 2, a.blue);
    r(10, 15, w - 25, 1, a.red);
    r(10, 19, w - 23, 1, a.edge);
  }
  c.imageSmoothingEnabled = false;
  return canvas;
}

/** Six opening frames in two clearance rows; the open aperture is transparent. */
export function academyDoorAtlas() {
  const { canvas, r } = surface(32 * 6, 64 * 2),
    p = DECK_COLORS;
  for (let locked = 0; locked < 2; locked++)
    for (let f = 0; f < 6; f++) {
      const x = f * 32,
        y = locked * 64,
        open = f / 5,
        leaf = Math.round(25 * (1 - open)),
        lamp = locked ? p.orange : p.teal;
      r(x + 1, y + 1, 30, 62, p.ink);
      r(x + 3, y + 3, 26, 58, p.edge);
      r(x + 5, y + 5, 22, 54, p.ink);
      // Clear the aperture rather than covering a passing actor with a black rectangle.
      const c = canvas.getContext('2d')!;
      c.clearRect(x + 7, y + 8, 18, 48);
      r(x + 3, y + 3, 3, 58, p.light);
      r(x + 27, y + 5, 2, 54, p.shadow);
      r(x + 7, y + 5, 18, 3, p.wall);
      r(x + 7, y + 56, 18, 3, p.wall);
      if (leaf > 0) {
        r(x + 7, y + 7, 18, leaf, p.wall);
        r(x + 7, y + 57 - leaf, 18, leaf, p.wall);
        r(x + 8, y + 8, 2, Math.max(0, leaf - 2), p.light);
        r(x + 8, y + 57 - leaf, 2, Math.max(0, leaf - 2), p.light);
        if (leaf > 9) {
          r(x + 12, y + 12, 8, Math.min(9, leaf - 7), '#264c61');
          r(x + 12, y + 51 - leaf, 8, Math.min(9, leaf - 7), '#264c61');
        }
        r(x + 10, y + 5 + leaf, 12, 2, p.ink);
        r(x + 10, y + 57 - leaf, 12, 2, p.ink);
      }
      for (let i = 0; i < 3; i++) {
        r(x + 8 + i * 6, y + 3, 3, 2, p.orange);
        r(x + 8 + i * 6, y + 59, 3, 2, p.orange);
      }
      r(x + 3, y + 15, 2, 8, lamp);
      r(x + 27, y + 41, 2, 8, lamp);
      if (locked) {
        r(x + 13, y + 29, 7, 6, p.ink);
        r(x + 14, y + 27, 5, 3, p.orange);
        r(x + 15, y + 30, 3, 3, p.orange);
      }
    }
  return canvas;
}

export function academyShuttleCanvas() {
  const { canvas, c, r } = surface(128, 112),
    p = DECK_COLORS;
  const poly = (points: number[][], color: string) => {
    c.fillStyle = color;
    c.beginPath();
    points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.closePath();
    c.fill();
  };
  poly(
    [
      [9, 90],
      [15, 59],
      [33, 46],
      [40, 28],
      [51, 17],
      [77, 17],
      [89, 28],
      [96, 46],
      [114, 59],
      [120, 90],
      [91, 88],
      [83, 100],
      [45, 100],
      [37, 88],
    ],
    p.ink,
  );
  poly(
    [
      [13, 85],
      [20, 62],
      [37, 52],
      [44, 32],
      [54, 21],
      [74, 21],
      [85, 32],
      [92, 52],
      [110, 62],
      [116, 85],
      [88, 83],
      [79, 95],
      [49, 95],
      [40, 83],
    ],
    p.edge,
  );
  poly(
    [
      [21, 78],
      [28, 64],
      [43, 58],
      [49, 77],
    ],
    p.wall,
  );
  poly(
    [
      [107, 78],
      [100, 64],
      [85, 58],
      [79, 77],
    ],
    p.wall,
  );
  r(40, 54, 48, 36, p.wall);
  r(45, 56, 38, 28, '#657f94');
  r(48, 59, 32, 2, p.light);
  poly(
    [
      [48, 35],
      [55, 27],
      [73, 27],
      [80, 35],
      [78, 48],
      [50, 48],
    ],
    p.ink,
  );
  poly(
    [
      [51, 36],
      [57, 30],
      [71, 30],
      [77, 36],
      [75, 44],
      [53, 44],
    ],
    p.teal,
  );
  r(63, 30, 2, 15, p.light);
  r(51, 41, 25, 2, '#407da0');
  r(53, 65, 22, 15, p.ink);
  r(55, 67, 18, 11, p.shadow);
  r(57, 69, 14, 1, p.edge);
  for (const x of [29, 87]) {
    r(x, 79, 12, 23, p.ink);
    r(x + 2, 78, 8, 20, p.blue);
    r(x + 3, 81, 6, 5, p.light);
  }
  r(48, 86, 32, 4, p.orange);
  r(51, 88, 26, 2, '#a07a51');
  r(16, 75, 11, 2, p.light);
  r(101, 75, 11, 2, p.light);
  r(44, 51, 4, 3, p.red);
  r(80, 51, 4, 3, p.teal);
  return canvas;
}

/** Side cutaway: shell-width seats, bent feet and belts, using the original cast pixels. */
export function academyCabinCanvas(
  crew: CanvasImageSource,
  staff: CanvasImageSource,
  pip: CanvasImageSource,
  kit: AcademyStationArt,
) {
  const { canvas, c, r } = surface(256, 128),
    p = DECK_COLORS;
  r(12, 25, 211, 80, p.ink);
  r(8, 37, 230, 56, p.ink);
  r(16, 21, 197, 7, p.light);
  r(13, 29, 210, 70, p.edge);
  r(20, 37, 194, 56, p.shadow);
  r(23, 75, 185, 17, '#435c70');
  for (const x of [29, 79, 129, 179]) {
    r(x, 29, 29, 12, p.ink);
    r(x + 2, 31, 25, 7, '#397a91');
    r(x + 3, 31, 16, 1, p.light);
  }
  // A stepped pointed cockpit and two compact engine pods preserve the docked craft.
  r(222, 40, 12, 50, p.wall);
  r(234, 49, 10, 32, p.edge);
  r(244, 57, 8, 17, p.ink);
  for (const x of [28, 174]) {
    r(x, 99, 39, 13, p.ink);
    r(x + 2, 100, 34, 5, p.blue);
    r(x + 4, 100, 28, 2, p.teal);
  }
  for (const x of [48, 106, 179]) {
    c.drawImage(kit.shuttleSeat, 0, 0, 32, 32, x - 6, 53, 44, 32);
    r(x - 5, 78, 42, 7, p.wall);
    r(x - 4, 78, 40, 2, p.edge);
  }
  c.drawImage(crew, 192, 0, 32, 28, 48, 46, 32, 28);
  r(56, 74, 7, 8, '#0785ed');
  r(68, 74, 7, 8, '#0785ed');
  r(55, 81, 8, 3, p.ink);
  r(68, 81, 8, 3, p.ink);
  r(55, 73, 22, 2, '#d7b66b');
  // Pip's sit frame shares the same seat reach; the service pilot faces the cockpit.
  c.drawImage(pip, 0, 0, 32, 32, 106, 50, 32, 32);
  r(111, 77, 22, 2, '#d7b66b');
  c.drawImage(staff, 96, 0, 32, 28, 179, 47, 32, 28);
  r(189, 74, 14, 8, p.ink);
  r(182, 73, 22, 2, '#d7b66b');
  r(212, 51, 9, 28, p.ink);
  r(213, 53, 6, 11, p.teal);
  r(213, 68, 6, 3, p.orange);
  r(19, 46, 14, 40, p.ink);
  r(21, 48, 10, 35, p.wall);
  return canvas;
}
