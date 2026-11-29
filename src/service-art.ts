import type { Leg } from './types';

const cache = new Map<string, HTMLCanvasElement>();
/** Shared vehicle silhouettes for the platform and the boarding cut-in. */
export function serviceCanvas(kind: Leg['kind'], open = true) {
  const key = kind + open;
  if (cache.has(key)) return cache.get(key)!;
  const canvas = document.createElement('canvas');
  canvas.width = 224;
  canvas.height = 56;
  const c = canvas.getContext('2d')!;
  c.imageSmoothingEnabled = false;
  const r = (x: number, y: number, w: number, h: number, color: string) => {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  };
  const bus = kind === 'bus',
    boat = kind === 'ferry',
    bullet = kind === 'express';
  if (bus || bullet) {
    const ink = '#23394a';
    if (bullet) {
      c.fillStyle = ink;
      c.beginPath();
      c.moveTo(3, 12);
      c.lineTo(181, 12);
      c.lineTo(220, 33);
      c.lineTo(214, 43);
      c.lineTo(3, 43);
      c.closePath();
      c.fill();
      c.fillStyle = '#e9eee7';
      c.beginPath();
      c.moveTo(5, 14);
      c.lineTo(179, 14);
      c.lineTo(214, 33);
      c.lineTo(210, 40);
      c.lineTo(5, 40);
      c.closePath();
      c.fill();
      r(5, 32, 192, 5, '#2674ad');
      r(15, 18, 156, 10, '#203e55');
      for (let x = 21; x < 167; x += 25) r(x, 19, 17, 7, '#8ebac8');
      r(175, 20, 16, 6, '#203e55');
      r(20, 42, 171, 4, ink);
      r(70, 7, 37, 3, '#62777c');
      r(76, 3, 4, 5, '#62777c');
      r(97, 3, 4, 5, '#62777c');
      r(151, 34, 12, 2, '#e7c46e');
    } else {
      r(37, 9, 152, 34, ink);
      r(40, 12, 146, 28, '#c58a36');
      r(42, 14, 140, 16, '#213c4b');
      for (let x = 46; x < 175; x += 24) r(x, 16, 18, 11, '#a0c7cc');
      r(42, 33, 140, 4, '#eee2b6');
      r(173, 13, 11, 17, '#476f7a');
      for (const x of [57, 159]) {
        r(x, 38, 17, 13, ink);
        r(x + 4, 42, 9, 6, '#83938c');
      }
      r(116, 5, 49, 5, '#334950');
      r(120, 6, 38, 3, '#e4d590');
      r(184, 31, 5, 4, '#ffe1a0');
    }
    r(102, 14, 18, 28, ink);
    r(104, 16, 14, 24, open ? '#162c39' : '#b3c9c8');
    if (open) {
      r(104, 16, 3, 24, '#ddc997');
      r(107, 39, 13, 3, '#f1d9a3');
    } else r(110, 17, 1, 23, ink);
    cache.set(key, canvas);
    return canvas;
  }
  const ink = '#20384c',
    paint = bus ? '#c17d47' : boat ? '#e9e7cf' : '#376f8b';
  r(9, 45, 204, 5, '#1833483b');
  if (boat) {
    r(4, 38, 214, 6, ink);
    r(11, 44, 200, 5, '#9c564a');
    r(24, 49, 174, 3, ink);
    r(22, 20, 174, 18, paint);
    r(49, 7, 125, 13, '#f2ecd6');
    r(45, 5, 133, 4, ink);
    r(137, 0, 9, 7, '#a05e4e');
    r(15, 31, 193, 3, '#4f7e97');
  } else {
    r(6, 7, 210, 36, ink);
    r(2, 14, 220, 22, ink);
    r(7, 9, 208, 32, paint);
    r(12, 6, 197, 3, '#b3c9cb');
    r(8, 33, 207, 4, '#ead1a0');
    r(10, 39, 204, 4, '#2d4e63');
    for (const x of [26, 177]) {
      r(x, 40, 18, 10, ink);
      r(x + 4, 42, 10, 6, '#769092');
      r(x + 7, 43, 4, 4, ink);
    }
  }
  for (let x = 22; x < 202; x += 30) {
    r(x, boat ? 21 : 15, 22, 14, ink);
    r(x + 2, boat ? 22 : 16, 18, 10, '#92becb');
    r(x + 3, boat ? 22 : 16, 9, 2, '#d7e7dc');
    r(x + 17, boat ? 22 : 16, 1, 10, '#5c8f9f');
  }
  const doorY = boat ? 20 : 12;
  r(102, doorY, 20, 31, ink);
  r(104, doorY + 2, 16, 27, open ? '#182d42' : '#668a98');
  if (open) {
    r(105, doorY + 2, 3, 27, '#dac18e');
    r(108, 40, 14, 3, '#efd8a2');
  } else {
    r(111, doorY + 2, 1, 27, '#d0d5bb');
    r(105, doorY + 4, 5, 10, '#a5c6ca');
    r(113, doorY + 4, 5, 10, '#a5c6ca');
  }
  r(78, 9, 22, 4, '#c8dde0');
  r(208, 26, 6, 4, '#ffe3a0');
  r(9, 26, 3, 4, '#cf7b63');
  cache.set(key, canvas);
  return canvas;
}
