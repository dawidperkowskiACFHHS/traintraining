import { CHARACTER_POSES } from './art';

/** Supplied ORRBI animation pack. Every crew member shares the same species. */
export const ORRBI_SOURCE = '/art/space/orrbi/spritesheet-extended.png';
export const ORRBI_COLORS = [0, -55, 135, 195, 65, -25];
const portraits: string[] = [];
let loading = false;
let crewCache: HTMLCanvasElement | undefined;

function shellVariant(source: CanvasImageSource, member: number) {
  const canvas = document.createElement('canvas');
  canvas.width = 1536;
  canvas.height = 2288;
  const c = canvas.getContext('2d')!;
  c.drawImage(source, 0, 0);
  if (!member) return canvas;
  const pixels = c.getImageData(0, 0, canvas.width, canvas.height);
  // Rotate only the blue shell. Keep the white face, navy eyes, blush and gold antenna.
  for (let i = 0; i < pixels.data.length; i += 4) {
    const [r, g, b] = pixels.data.subarray(i, i + 3);
    if (!pixels.data[i + 3] || b - r < 45 || b < g * 1.05 || r > 155) continue;
    const max = Math.max(r, g, b),
      min = Math.min(r, g, b),
      d = max - min;
    const hue =
      ((r === max ? (g - b) / d : g === max ? (b - r) / d + 2 : (r - g) / d + 4) * 60 +
        ORRBI_COLORS[member] +
        360) %
      360;
    const x = d * (1 - Math.abs(((hue / 60) % 2) - 1));
    const rgb =
      hue < 60
        ? [d, x, 0]
        : hue < 120
          ? [x, d, 0]
          : hue < 180
            ? [0, d, x]
            : hue < 240
              ? [0, x, d]
              : hue < 300
                ? [x, 0, d]
                : [d, 0, x];
    for (let channel = 0; channel < 3; channel++) pixels.data[i + channel] = rgb[channel] + min;
  }
  c.putImageData(pixels, 0, 0);
  return canvas;
}

function sourcePose(pose: string, direction: number, frame: number) {
  if (pose === 'walk' || pose === 'run') {
    if (direction === 1) return [1, frame * 2];
    if (direction === 3) return [2, frame * 2];
    return [direction === 0 ? 9 : 0, direction === 0 ? 0 : frame];
  }
  if (['inspect', 'rummage', 'squeeze'].includes(pose)) return [7, 1 + frame];
  if (pose === 'caught') return [5, 3 + frame];
  if (pose === 'interact') return [3, frame];
  if (['hide', 'crouch', 'peek'].includes(pose)) return [8, pose === 'peek' ? 1 : 3];
  // Sixteen approved gaze directions provide directional idle poses.
  return direction === 0 ? [9, 0] : direction === 1 ? [9, 4] : direction === 3 ? [10, 4] : [0, frame];
}

export function orrbiCrewCanvas(source: CanvasImageSource) {
  if (crewCache) return crewCache;
  const sheet = document.createElement('canvas');
  sheet.width = 32 * 12;
  sheet.height = 36 * CHARACTER_POSES.length * 6;
  const c = sheet.getContext('2d')!;
  // Downsample the supplied art once; gameplay magnifies this common texel grid.
  c.imageSmoothingEnabled = true;
  c.imageSmoothingQuality = 'high';
  for (let member = 0; member < 6; member++) {
    const variant = shellVariant(source, member);
    const portrait = document.createElement('canvas');
    portrait.width = 64;
    portrait.height = 72;
    portrait.getContext('2d')!.drawImage(variant, 16, 36, 160, 172, 0, 0, 64, 69);
    portraits[member] = portrait.toDataURL();
    CHARACTER_POSES.forEach((pose, p) => {
      for (let dir = 0; dir < 4; dir++)
        for (let frame = 0; frame < 3; frame++) {
          const [row, column] = sourcePose(pose, dir, frame);
          const x = (dir * 3 + frame) * 32,
            y = (member * CHARACTER_POSES.length + p) * 36;
          c.fillStyle = '#03091180';
          c.beginPath();
          c.ellipse(x + 16, y + 33, 10, 2, 0, 0, Math.PI * 2);
          c.fill();
          c.drawImage(variant, column * 192 + 16, row * 208 + 36, 160, 172, x + 1, y, 30, 33);
        }
    });
  }
  crewCache = sheet;
  return sheet;
}

export function orrbiPortrait(member = 0) {
  if (!portraits.length && !loading) {
    loading = true;
    const image = new Image();
    image.onload = () => orrbiCrewCanvas(image);
    image.src = ORRBI_SOURCE;
  }
  return portraits[member] ?? '/art/space/orrbi/portrait.png';
}

export function orrbiStill(member = 0) {
  const canvas = document.createElement('canvas');
  canvas.width = 32;
  canvas.height = 36;
  if (crewCache)
    canvas.getContext('2d')!.drawImage(crewCache, 6 * 32, member * 12 * 36, 32, 36, 0, 0, 32, 36);
  return canvas;
}
