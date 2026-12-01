import { buildingCanvas, treeCanvas, residentCanvas } from './art';
import { serviceCanvas } from './service-art';
import { shuttleExteriorCanvas } from './shuttle-art';
import { ACF_PIXEL_ROWS } from './acf-pixel';
import { orrbiCrewCanvas, orrbiStill } from './orrbi';
import { drawPip } from './pip-art';

let cached: HTMLCanvasElement | undefined;
const PALETTE = [
  '#181820',
  '#282430',
  '#403040',
  '#205060',
  '#287878',
  '#604058',
  '#f89828',
  '#183828',
  '#286040',
  '#489048',
  '#603828',
  '#b84850',
  '#e85838',
  '#f8d038',
  '#707078',
  '#b0b0b8',
  '#f8f8f8',
].map((hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)));
const GLYPHS: Record<string, string[]> = {
  A: ['010', '101', '111', '101', '101'],
  C: ['011', '100', '100', '100', '011'],
  F: ['111', '100', '110', '100', '100'],
  H: ['101', '101', '111', '101', '101'],
  O: ['010', '101', '101', '101', '010'],
  R: ['110', '101', '110', '101', '101'],
  S: ['011', '100', '010', '001', '110'],
};

/** Limit reused sprites to the handheld title palette, including antialiased edges. */
function indexPalette(c: CanvasRenderingContext2D) {
  const image = c.getImageData(0, 0, c.canvas.width, c.canvas.height);
  const mapped = new Map<number, number[]>();
  for (let i = 0; i < image.data.length; i += 4) {
    // Transparent sprite edges must also be indexed; partial alpha invents colors
    // when the baked vehicle is composited over a different environment.
    image.data[i + 3] = image.data[i + 3] < 128 ? 0 : 255;
    const r = image.data[i],
      g = image.data[i + 1],
      b = image.data[i + 2];
    const key = (r << 16) | (g << 8) | b;
    let color = mapped.get(key);
    if (!color) {
      const high = Math.max(r, g, b),
        low = Math.min(r, g, b);
      const saturation = high ? (high - low) / high : 0;
      // Warm, pale imported walls become neutral metal; foliage keeps a green ramp.
      const beige = r >= g && g > b && high > 145 && saturation < 0.4;
      const candidates = beige
        ? PALETTE.slice(14)
        : g > r * 1.12 && g > b * 1.05 && saturation > 0.16
          ? PALETTE.slice(7, 10)
          : PALETTE;
      let distance = Infinity;
      for (const candidate of candidates) {
        const d = (candidate[0] - r) ** 2 + (candidate[1] - g) ** 2 + (candidate[2] - b) ** 2;
        if (d < distance) {
          color = candidate;
          distance = d;
        }
      }
      mapped.set(key, color!);
    }
    image.data[i] = color![0];
    image.data[i + 1] = color![1];
    image.data[i + 2] = color![2];
  }
  c.putImageData(image, 0, 0);
}

/** A single pixel landscape connects an Earthside railway with the orbital sky. */
export function sharedMenuCanvas() {
  if (cached) return cached;
  const canvas = document.createElement('canvas');
  canvas.width = 960;
  canvas.height = 600;
  const c = canvas.getContext('2d')!;
  c.imageSmoothingEnabled = false;
  const r = (x: number, y: number, w: number, h: number, color: string) => {
    c.fillStyle = color;
    c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  };
  const noise = (x: number, y: number) =>
    ((Math.imul(x + 17, 374761393) ^ Math.imul(y + 53, 668265263)) >>> 0) % 997;
  r(0, 0, 960, 600, '#181820');
  for (let band = 0; band < 7; band++)
    r(
      0,
      120 + band * 38,
      960,
      38,
      ['#282430', '#282430', '#403040', '#403040', '#604058', '#604058', '#b84850'][band],
    );
  for (let i = 0; i < 125; i++) {
    const x = (i * 173 + 29) % 960,
      y = (i * 79 + 11) % 260;
    const bright = i % 17 === 0;
    r(x, y, bright ? 2 : 1, bright ? 2 : 1, bright ? '#f8f8f8' : '#707078');
    if (bright) {
      r(x - 2, y, 6, 1, '#707078');
      r(x, y - 2, 1, 6, '#707078');
    }
  }
  // A white crescent and saturated navigation beacons sit in the same quiet sky.
  for (let y = -24; y <= 24; y++) {
    const span = Math.floor(Math.sqrt(24 * 24 - y * y));
    r(119 - span, 66 + y, span * 2, 1, '#f8f8f8');
    if (y > -20 && y < 20) {
      const shade = Math.floor(Math.sqrt(22 * 22 - y * y));
      r(126 - shade, 63 + y, shade * 2, 1, '#181820');
    }
  }
  // Pixel-stepped atmospheric bands follow the curved Earth horizon.
  const horizon = (x: number) => Math.round((296 + (x - 480) ** 2 / 2300) / 2) * 2;
  for (let x = 0; x < 960; x += 2) {
    const top = horizon(x);
    r(x, top - 12, 2, 6, '#707078');
    r(x, top - 6, 2, 6, '#287878');
    r(x, top, 2, 600 - top, '#205060');
  }
  for (let y = 300; y < 600; y += 4)
    for (let x = 0; x < 960; x += 4) {
      if (y < horizon(x) + 6) continue;
      const land = Math.sin(x / 78) + Math.cos(y / 45) + Math.sin((x + y) / 64);
      if (land > 0.45 || y > 484)
        r(x, y, 4, 4, noise(x, y) < 220 ? '#183828' : land > 1.4 ? '#489048' : '#286040');
      else if (noise(x, y) < 45) r(x, y, 8, 2, '#287878');
    }
  for (let x = 0; x < 960; x += 2) {
    const y = 475 + Math.round(Math.sin(x / 92) * 14 + Math.sin(x / 37) * 4);
    r(x, y, 2, 600 - y, '#183828');
  }
  // Existing town art and a real game train anchor the Earthside half.
  const house = (x: number, y: number, kind: string, roof: number, w = 6, h = 5) => {
    const image = buildingCanvas(
      { x: 0, y: 0, w, h, kind, roof, style: 'rail', door: { x: 3, y: h }, interior: { x: 3, y: h - 1 } },
      false,
    );
    c.drawImage(image, x, y);
  };
  house(60, 416, 'house', 0);
  house(780, 414, 'house', 1);
  house(717, 455, 'cafe', 2, 7, 4);
  const pine = treeCanvas(true),
    oak = treeCanvas(false);
  for (const [x, y] of [
    [-18, 450],
    [127, 457],
    [852, 470],
    [912, 442],
  ])
    c.drawImage(pine, x, y);
  for (const [x, y] of [
    [185, 476],
    [660, 490],
    [920, 506],
  ])
    c.drawImage(oak, x, y);
  r(0, 554, 960, 17, '#181820');
  for (let x = 0; x < 960; x += 12) r(x, 553, 5, 22, '#603828');
  r(0, 556, 960, 3, '#b0b0b8');
  r(0, 568, 960, 3, '#707078');
  // The train is a separate animated layer in the title.
  for (const x of [159, 784]) {
    r(x, 514, 3, 40, '#181820');
    r(x - 6, 511, 15, 3, '#707078');
    r(x - 3, 514, 9, 5, '#f8d038');
    r(x - 1, 519, 5, 4, '#e85838');
  }
  // The orbital station shares restrained teal and neutral steel with the railway.
  const sx = 790,
    sy = 73;
  r(sx - 73, sy - 3, 146, 7, '#707078');
  for (const side of [-1, 1]) {
    const x = sx + side * 65 - 21;
    r(x - 2, sy - 31, 46, 64, '#707078');
    r(x, sy - 29, 42, 60, '#282430');
    for (let row = 0; row < 6; row++)
      for (let col = 0; col < 4; col++) {
        r(x + 2 + col * 10, sy - 27 + row * 10, 8, 8, (row + col) % 3 ? '#205060' : '#287878');
        r(x + 2 + col * 10, sy - 27 + row * 10, 8, 1, '#707078');
      }
    r(sx + side * 34 - 5, sy - 6, 10, 13, '#f8d038');
  }
  r(sx - 27, sy - 13, 54, 26, '#282430');
  r(sx - 25, sy - 12, 50, 20, '#b0b0b8');
  r(sx - 25, sy + 8, 50, 5, '#707078');
  for (const x of [-16, -5, 6, 17]) r(sx + x, sy - 7, 6, 8, '#205060');
  r(sx - 9, sy - 24, 18, 48, '#707078');
  r(sx - 7, sy - 23, 14, 5, '#f8f8f8');
  r(sx - 5, sy - 14, 10, 10, '#282430');
  r(sx - 5, sy + 14, 10, 7, '#f8d038');
  r(sx - 1, sy - 40, 2, 16, '#707078');
  r(sx - 3, sy - 43, 6, 4, '#f8d038');
  // The shuttle is a separate animated layer in the title.
  // Tiny in-world agency stencils reward looking at the scenery, not at the menu.
  const stencil = (text: string, x: number, y: number, ink: string, backing: string) => {
    r(x - 2, y - 2, text.length * 4 + 3, 9, backing);
    [...text].forEach((letter, index) =>
      GLYPHS[letter].forEach((row, yy) =>
        [...row].forEach((pixel, xx) => {
          if (pixel === '1') r(x + index * 4 + xx, y + yy, 1, 1, ink);
        }),
      ),
    );
  };
  stencil('HHS', 96, 486, '#f89828', '#282430'); // Clinic wall, beside the tree line.
  // A real pixel-sampled ACF wordmark is painted on a roof-mounted sign.
  r(61, 429, 3, 16, '#707078');
  r(162, 429, 3, 16, '#707078');
  r(52, 403, 124, 28, '#181820');
  r(53, 404, 122, 26, '#707078');
  r(55, 406, 118, 22, '#282430');
  ACF_PIXEL_ROWS.forEach((row, y) => {
    for (let i = 0; i < row.length; i += 2) r(56 + row[i], 408 + y, row[i + 1], 1, '#f8f8f8');
  });
  r(54, 405, 2, 2, '#e85838');
  r(172, 427, 2, 2, '#e85838');
  indexPalette(c);
  // Static base only; menu-scene owns decorative animation without gameplay.
  cached = canvas;
  return canvas;
}

/** Export-only atlas: two environments, two vignettes and the existing cast/vehicles. */
export function menuSceneAtlas() {
  const out = document.createElement('canvas');
  out.width = 960;
  out.height = 1420;
  const c = out.getContext('2d')!;
  c.imageSmoothingEnabled = false;
  const r = (x: number, y: number, w: number, h: number, color: string) => {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  };
  // A distant exterior: the station silhouette surrounds the quiet menu centre.
  r(0, 0, 960, 600, '#181820');
  for (let i = 0; i < 170; i++) {
    const x = (i * 173 + 29) % 960,
      y = (i * 79 + 11) % 600;
    r(x, y, i % 19 ? 1 : 2, i % 19 ? 1 : 2, i % 19 ? '#707078' : '#f8f8f8');
  }
  // Small worlds establish scale without filling the whole sky with a horizon.
  for (let y = -112; y <= 112; y += 2) {
    const span = Math.floor(Math.sqrt(112 ** 2 - y ** 2) / 2) * 2;
    r(54 - span, 575 + y, span * 2, 2, '#287878');
    if (span > 6) r(58 - span, 579 + y, span * 2 - 8, 2, y % 12 ? '#205060' : '#183828');
  }
  for (let y = -35; y <= 35; y++) {
    const span = Math.floor(Math.sqrt(35 ** 2 - y ** 2));
    r(854 - span, 73 + y, span * 2, 1, '#707078');
    if (span > 9) r(861 - span, 77 + y, span * 2 - 9, 1, '#282430');
  }
  r(836, 55, 10, 6, '#403040');
  r(861, 85, 8, 4, '#403040');
  // Pixel-stepped habitat ring, visible above, below and on both sides of the window.
  for (let y = -202; y <= 202; y += 2) {
    const outer = Math.floor((306 * Math.sqrt(Math.max(0, 1 - (y / 202) ** 2))) / 2) * 2;
    const inner = Math.abs(y) < 186 ? Math.floor((290 * Math.sqrt(1 - (y / 186) ** 2)) / 2) * 2 : 0;
    const ink = y < 0 ? '#707078' : '#403040';
    r(480 - outer, 300 + y, outer - inner, 2, ink);
    r(480 + inner, 300 + y, outer - inner, 2, ink);
    if (outer > inner + 4) {
      r(480 - outer, 300 + y, 3, 2, '#b0b0b8');
      r(477 + outer, 300 + y, 3, 2, '#707078');
    }
  }
  r(128, 290, 704, 16, '#403040');
  r(128, 290, 704, 3, '#b0b0b8');
  r(472, 70, 16, 470, '#403040');
  r(472, 70, 3, 470, '#707078');
  const module = (x: number, y: number, w: number, h: number) => {
    r(x + 6, y, w - 12, h, '#707078');
    r(x, y + 6, w, h - 12, '#707078');
    r(x + 4, y + 10, w - 8, h - 16, '#403040');
    r(x + 8, y + 3, w - 16, 4, '#b0b0b8');
    r(x + 7, y + h - 11, w - 14, 6, '#282430');
    for (let xx = x + 12; xx < x + w - 8; xx += 13) {
      r(xx, y + 15, 7, 7, '#181820');
      r(xx + 1, y + 16, 5, 4, '#287878');
    }
  };
  module(162, 242, 68, 112);
  module(730, 242, 68, 112);
  module(434, 60, 92, 48);
  module(430, 490, 100, 50);
  module(412, 260, 136, 80);
  // Solar wings share the original satellite's teal cells and neutral metal frames.
  for (const x of [54, 814]) {
    r(x, 192, 92, 210, '#707078');
    r(x + 3, 195, 86, 204, '#181820');
    for (let yy = 199; yy < 395; yy += 20)
      for (let xx = x + 7; xx < x + 84; xx += 20) {
        r(xx, yy, 16, 16, '#205060');
        r(xx, yy, 16, 2, '#287878');
      }
    r(x + 38, 193, 12, 207, '#403040');
    r(x + 40, 193, 2, 207, '#b0b0b8');
  }
  for (const x of [310, 554]) {
    r(x, 65, 96, 28, '#707078');
    r(x + 2, 67, 92, 24, '#181820');
    for (let xx = x + 5; xx < x + 90; xx += 12) r(xx, 70, 9, 18, '#205060');
  }
  // Two real docking collars and quiet service lamps give the shuttles destinations.
  for (const [x, y] of [
    [192, 266],
    [766, 322],
    [474, 514],
    [478, 83],
  ]) {
    r(x - 10, y - 5, 20, 10, '#181820');
    r(x - 8, y - 3, 16, 6, '#287878');
    r(x - 11, y - 7, 4, 2, '#f89828');
    r(x + 7, y + 5, 4, 2, '#f89828');
  }
  // Railway at dusk. Reuse the original town, trees, train and warm lamps.
  c.save();
  c.translate(0, 600);
  r(0, 0, 960, 600, '#282430');
  for (let band = 0; band < 5; band++)
    r(0, 90 + band * 64, 960, 64, ['#403040', '#604058', '#b84850', '#603828', '#183828'][band]);
  for (let x = 0; x < 960; x += 6) {
    const y = 310 + Math.round(Math.sin(x / 100) * 32 + Math.sin(x / 43) * 15);
    r(x, y, 6, 200, '#183828');
  }
  const house = buildingCanvas(
    {
      x: 0,
      y: 0,
      w: 8,
      h: 6,
      kind: 'house',
      roof: 0,
      style: 'rail',
      door: { x: 3, y: 6 },
      interior: { x: 3, y: 5 },
    },
    false,
  );
  c.drawImage(house, 10, 340, house.width * 1.3, house.height * 1.3);
  c.drawImage(treeCanvas(true), 864, 340, 96, 120);
  r(0, 470, 960, 24, '#707078');
  r(0, 482, 960, 6, '#f89828');
  r(0, 494, 960, 106, '#282430');
  for (let x = 0; x < 960; x += 16) r(x, 548, 6, 28, '#603828');
  r(0, 550, 960, 3, '#b0b0b8');
  r(0, 570, 960, 3, '#707078');
  for (const x of [188, 806]) {
    r(x, 340, 4, 130, '#181820');
    r(x - 10, 335, 24, 5, '#181820');
    r(x - 6, 340, 16, 20, '#f89828');
    r(x - 3, 342, 10, 14, '#f8d038');
  }
  c.restore();
  // Academy vignette: bulkhead doorway, terminal, observation window and native crew.
  c.save();
  c.translate(0, 1200);
  r(0, 0, 320, 144, '#282430');
  r(0, 94, 320, 50, '#403040');
  for (let x = 0; x < 320; x += 32) {
    r(x, 96, 1, 48, '#707078');
    r(x, 0, 2, 94, '#403040');
  }
  for (const y of [0, 92, 118, 142]) r(0, y, 320, 2, '#181820');
  r(12, 8, 102, 90, '#707078');
  r(17, 13, 92, 85, '#181820');
  r(23, 24, 80, 72, '#403040');
  r(25, 26, 36, 68, '#282430');
  r(63, 26, 38, 68, '#282430');
  r(41, 14, 48, 5, '#f8d038');
  for (let x = 20; x < 108; x += 12) r(x, 94, 6, 4, '#f89828');
  r(160, 38, 90, 46, '#707078');
  r(164, 42, 82, 38, '#181820');
  r(168, 46, 74, 30, '#205060');
  r(157, 85, 96, 9, '#707078');
  r(161, 94, 88, 20, '#282430');
  for (let x = 166; x < 240; x += 12) r(x, 87, 7, 3, '#f8d038');
  r(270, 12, 42, 65, '#707078');
  r(274, 16, 34, 57, '#181820');
  r(279, 28, 2, 2, '#f8f8f8');
  r(298, 20, 2, 2, '#f8f8f8');
  r(275, 63, 32, 9, '#205060');
  r(121, 16, 25, 40, '#181820');
  for (let i = 0; i < 4; i++) r(124 + i * 5, 22, 3, 28, ['#b84850', '#f8d038', '#287878', '#707078'][i]);
  r(281, 94, 28, 29, '#603828');
  r(280, 93, 30, 3, '#b0b0b8');
  c.restore();
  // Railway vignette: platform canopy and bench, distant hills and a passing train layer.
  c.save();
  c.translate(320, 1200);
  r(0, 0, 320, 144, '#604058');
  r(0, 45, 320, 35, '#b84850');
  for (let x = 0; x < 320; x += 2) {
    const y = 60 + Math.round(Math.sin(x / 35) * 13);
    r(x, y, 2, 50, '#183828');
  }
  r(0, 105, 320, 39, '#707078');
  r(175, 122, 145, 3, '#f89828');
  r(0, 14, 113, 88, '#603828');
  r(9, 42, 41, 47, '#181820');
  r(12, 45, 35, 40, '#f89828');
  r(15, 48, 29, 35, '#f8d038');
  r(28, 45, 3, 40, '#603828');
  r(12, 64, 35, 3, '#603828');
  for (let row = 0; row < 5; row++) {
    r(0, row * 6, 124 - row * 3, 5, '#403040');
    r(row % 2 ? 12 : 0, row * 6, 2, 5, '#181820');
  }
  r(95, 28, 5, 78, '#181820');
  r(99, 30, 3, 76, '#b0b0b8');
  for (const y of [97, 102, 107]) r(111, y, 51, 4, '#603828');
  r(108, 115, 58, 4, '#181820');
  r(113, 118, 4, 13, '#181820');
  r(158, 118, 4, 13, '#181820');
  r(188, 34, 3, 91, '#181820');
  r(182, 35, 17, 4, '#181820');
  r(184, 39, 13, 12, '#f89828');
  r(187, 41, 7, 7, '#f8d038');
  c.restore();
  // Separate sprites retain their exact source silhouettes at native pixel density.
  c.drawImage(serviceCanvas('local', false), 0, 1360);
  c.drawImage(shuttleExteriorCanvas(), 224, 1360, 96, 54);
  [...'ORR'].forEach((letter, i) =>
    GLYPHS[letter].forEach((row, y) =>
      [...row].forEach((pixel, x) => {
        if (pixel === '1') r(261 + i * 4 + x, 1388 + y, 1, 1, '#f8f8f8');
      }),
    ),
  );
  orrbiCrewCanvas();
  c.drawImage(orrbiStill(), 320, 1360);
  drawPip(c, 'idle', 2, 0, 352, 1360);
  drawPip(c, 'idle', 2, 1, 384, 1360);
  c.drawImage(residentCanvas(0), 416, 1360);
  // Small exterior layers: a communications satellite and a cratered rock.
  r(448, 1373, 64, 4, '#707078');
  for (const x of [448, 494]) {
    r(x, 1365, 18, 25, '#707078');
    r(x + 2, 1367, 14, 21, '#205060');
    for (const yy of [1373, 1380]) r(x + 2, yy, 14, 1, '#287878');
  }
  r(473, 1367, 14, 20, '#b0b0b8');
  r(476, 1372, 8, 9, '#403040');
  r(479, 1360, 2, 8, '#707078');
  r(477, 1360, 6, 2, '#f8d038');
  r(518, 1360, 12, 3, '#707078');
  r(514, 1363, 20, 15, '#403040');
  r(512, 1368, 24, 7, '#403040');
  r(516, 1378, 15, 5, '#282430');
  r(518, 1364, 7, 3, '#707078');
  r(526, 1372, 5, 4, '#282430');
  indexPalette(c);
  return out;
}
