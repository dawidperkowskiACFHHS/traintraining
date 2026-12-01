import type { Town } from './types';

/** Original PNGs/metadata and per-file licenses live beside this pinned subset. */
export const ACADEMY_STATION_ART = {
  plate: 'floor-plating.png',
  grate: 'floor-grating-maint.png',
  diamond: 'floor-metaldiamond.png',
  shelf: 'shelf-base.png',
  book: 'shelf-book-1.png',
  plant: 'plant-plant-01.png',
  computer: 'computer-base.png',
  screen: 'computer-screen.png',
  crate: 'crate-icon.png',
  chair: 'chair-office.png',
  shuttleSeat: 'chair-shuttle.png',
  filing: 'cabinet-filing.png',
  cabinet: 'cabinet-tall.png',
  server: 'server-on.png',
  generator: 'generator.png',
} as const;
export type AcademyStationArt = Record<keyof typeof ACADEMY_STATION_ART, CanvasImageSource>;

/** A small shared ramp keeps imported steel/wood at the same value and pixel density. */
export function academyMaterial(source: CanvasImageSource) {
  const image = source as HTMLImageElement;
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  const c = canvas.getContext('2d')!;
  c.drawImage(source, 0, 0);
  const pixels = c.getImageData(0, 0, canvas.width, canvas.height);
  const ramp = ['#172b40', '#263e55', '#435c70', '#57758b', '#92acb7', '#d9e5dc'];
  const wood = ['#293342', '#5e5148', '#806b55', '#a48a63', '#c6af83', '#e2d0a1'];
  const teal = ['#172b40', '#24495e', '#326779', '#528d98', '#80b8b3', '#c4ded0'];
  const green = ['#172b40', '#284f4c', '#426e60', '#719679', '#a4bd92', '#d9dfad'];
  for (let i = 0; i < pixels.data.length; i += 4) {
    const [r, g, b, a] = pixels.data.slice(i, i + 4);
    if (a < 128) {
      pixels.data[i + 3] = 0;
      continue;
    }
    const value = r * 0.2126 + g * 0.7152 + b * 0.0722;
    const colors =
      r > g * 1.15 && r > b * 1.25
        ? wood
        : g > r * 1.12 && g > b * 1.08
          ? green
          : g > r * 1.2 || b > r * 1.35
            ? teal
            : ramp;
    const color = colors[Math.min(5, Math.floor(value / 43))];
    for (let channel = 0; channel < 3; channel++)
      pixels.data[i + channel] = parseInt(color.slice(1 + channel * 2, 3 + channel * 2), 16);
    pixels.data[i + 3] = 255;
  }
  c.putImageData(pixels, 0, 0);
  return canvas;
}

export function importedAcademyFixture(p: Town['props'][number], art: AcademyStationArt) {
  const kind = p.kind.replace('station-', '');
  if (
    ![
      'shelf',
      'plant',
      'terminal',
      'computer',
      'locker',
      'rack',
      'seat',
      'cargo',
      'verification',
      'archive-console',
    ].includes(kind)
  )
    return;
  const canvas = document.createElement('canvas');
  canvas.width = (p.w ?? 1) * 32;
  canvas.height = (p.h ?? 1) * 32;
  const c = canvas.getContext('2d')!,
    w = canvas.width;
  c.imageSmoothingEnabled = false;
  const r = (x: number, y: number, width: number, height: number, color: string) => {
    c.fillStyle = color;
    c.fillRect(x, y, width, height);
  };
  const sprite = (name: keyof AcademyStationArt, x: number, y = 0, sx = 0, sy = 0) =>
    c.drawImage(art[name], sx, sy, 32, 32, x, y, 32, 32);
  if (kind === 'shelf') {
    for (let x = 0; x < w; x += 32) {
      sprite('shelf', x);
      // Native shelf plus physical books on both shelves; no unreadable text texture.
      for (let row = 0; row < 2; row++)
        for (let book = 0; book < 5; book++) {
          const bx = x + 4 + book * 5,
            by = 5 + row * 11;
          r(bx, by, 3, 7 + (book % 2), ['#80b8b3', '#c6af83', '#92acb7', '#a48a63', '#57758b'][book]);
          r(bx, by + 1, 2, 1, '#d9e5dc');
        }
    }
  } else if (kind === 'plant') sprite('plant', 0);
  else if (kind === 'cargo') {
    sprite('crate', 0);
    if (w > 32) sprite('generator', 32);
  } else if (kind === 'seat') {
    for (let x = 0; x < w; x += 32) {
      sprite('chair', x);
      // A broad, low cushion supports the ORRBI shell, with no head/antenna restraint.
      r(x + 7, 18, 18, 6, '#57758b');
      r(x + 8, 18, 16, 2, '#92acb7');
    }
  } else if (kind === 'locker' || kind === 'rack') {
    for (let x = 0; x < w; x += 32) sprite(kind === 'rack' ? 'server' : x ? 'cabinet' : 'filing', x);
  } else {
    // Low control bank with one native monitor per cell and reachable front controls.
    r(2, 20, w - 4, 11, '#172b40');
    r(3, 21, w - 6, 5, '#57758b');
    r(5, 21, w - 10, 2, '#92acb7');
    for (let x = 0; x < w; x += 32) {
      if (kind === 'verification' && x === 0) sprite('server', x);
      else if (kind === 'archive-console' && x !== 32) {
        sprite('filing', x);
        r(x + 5, 4, 20, 10, '#d9e5dc');
        r(x + 7, 6, 12, 1, '#57758b');
        r(x + 7, 10, 8, 1, '#57758b');
      } else {
        sprite('computer', x);
        sprite('screen', x);
      }
      r(x + 23, 26, 4, 2, '#efb34f');
    }
  }
  return canvas;
}
