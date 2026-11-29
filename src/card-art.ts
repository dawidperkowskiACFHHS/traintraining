import { characterCanvas } from './art';
import type { Card } from './types';

const images = new Map<number, string>();
/** Small world-sprite vignettes share the town's pixel density and palette. */
export function cardArtwork(c: Card) {
  const cached = images.get(c.id);
  if (cached) return cached;
  const canvas = document.createElement('canvas');
  canvas.width = 96;
  canvas.height = 64;
  const g = canvas.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  const accent = c.type === 'curse' ? '#b98564' : c.type === 'bonus' ? '#a77c99' : '#669b99';
  g.fillStyle = '#d5dfcb';
  g.fillRect(0, 0, 96, 64);
  g.fillStyle = '#b8c8ac';
  g.fillRect(0, 37, 96, 27);
  g.fillStyle = '#e2d3ac';
  g.fillRect(0, 44, 96, 13);
  g.fillStyle = '#706659';
  g.fillRect(0, 57, 96, 2);
  g.fillStyle = '#4b6150';
  g.fillRect(5, 16, 3, 29);
  g.fillRect(88, 22, 3, 23);
  g.fillStyle = '#669276';
  g.fillRect(0, 8, 18, 18);
  g.fillRect(82, 14, 14, 17);
  g.fillStyle = '#f3f6e8';
  g.fillRect(17, 5, 62, 4);
  const pose = c.type === 'curse' ? 'interact' : c.type === 'bonus' ? 'wait' : 'walk';
  g.drawImage(characterCanvas(accent, '#e2ba85', 1, 0, false, undefined, pose), 18, 22);
  // One generous pictogram per card; no fine illustration detail at thumbnail size.
  g.fillStyle = '#40374d';
  g.fillRect(50, 20, 28, 27);
  g.fillStyle = '#f3f6e8';
  g.fillRect(52, 22, 24, 23);
  g.fillStyle = accent;
  if ([0, 1, 8, 9, 19, 23].includes(c.id)) {
    g.fillRect(56, 32, 16, 4);
    g.fillRect(58, 28, 12, 4);
    g.fillRect(61, 25, 6, 3);
    g.fillRect(62, 36, 4, 7);
  } else if ([2, 5, 10, 12, 13, 18].includes(c.id)) {
    g.fillRect(56, 26, 6, 6);
    g.fillRect(66, 26, 6, 6);
    g.fillRect(56, 36, 16, 3);
    g.fillRect(60, 41, 8, 2);
  } else if ([3, 7, 11, 15, 20].includes(c.id)) {
    g.fillRect(56, 29, 16, 11);
    g.fillRect(61, 25, 6, 3);
    g.fillStyle = '#40374d';
    g.fillRect(58, 40, 3, 3);
    g.fillRect(67, 40, 3, 3);
  } else if ([4, 6, 17].includes(c.id)) {
    g.fillRect(62, 25, 4, 17);
    g.fillRect(56, 31, 16, 4);
    g.fillRect(59, 28, 10, 10);
    g.fillStyle = '#f3f6e8';
    g.fillRect(62, 31, 4, 4);
  } else {
    g.fillRect(56, 31, 14, 10);
    g.fillRect(70, 32, 3, 6);
    g.fillRect(58, 26, 2, 3);
    g.fillRect(64, 25, 2, 4);
  }
  const url = canvas.toDataURL();
  images.set(c.id, url);
  return url;
}
