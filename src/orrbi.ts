import { CHARACTER_POSES } from './art';

/** ORRBI crew on a shared 32×36 pixel grid. Original reference pack is retained. */
export const ORRBI_SOURCE = '/art/space/orrbi/crew-field.png';
export const ORRBI_REFERENCE = '/art/space/orrbi/spritesheet-extended.png';
const portraits: string[] = [];
let crewCache: HTMLCanvasElement | undefined;
let crewSource: CanvasImageSource | undefined;
let playerAccessory = 0;
export const ORRBI_ACCESSORIES = ['None', 'Headset', 'Scarf & bag', 'Crew cap', 'Antenna band', 'Goggles'];

function drawCrewFrame(
  c: CanvasRenderingContext2D,
  member: number,
  pose: string,
  dir: number,
  frame: number,
  x: number,
  y: number,
) {
  const moving = pose === 'walk' || pose === 'run';
  const step = moving ? (frame === 1 ? -1 : frame === 2 ? 1 : 0) : 0;
  const sprint = pose === 'run';
  const sideView = dir === 1 || dir === 3;
  const searching = pose === 'inspect' || pose === 'rummage';
  const crouch = ['hide', 'crouch', 'peek'].includes(pose) ? 3 : searching ? 1 + (frame % 2) : 0;
  const bob = 0; // The planted foot owns the baseline; routine walking never bounces the shell.
  const lean = sprint && sideView ? (dir === 1 ? 1 : -1) : searching && sideView ? (dir === 1 ? 2 : -2) : 0;
  const body = ['#0785ed', '#00a6b4', '#f24e65', '#f4bf16', '#a345e8', '#00a5ed'][member];
  const shade = ['#075bc2', '#007883', '#bd254c', '#c18a06', '#6b23bc', '#0077be'][member];
  const outline = '#082658';
  c.save();
  c.beginPath();
  c.rect(x, y, 32, 36);
  c.clip();
  c.translate(x, y);
  const oval = (px: number, py: number, rx: number, ry: number, color: string) => {
    c.fillStyle = color;
    c.strokeStyle = outline;
    c.lineWidth = 0.8;
    c.beginPath();
    c.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2);
    c.fill();
    c.stroke();
  };
  // A planted foot stays on y=34; the other lifts for a clearly separated push-off.
  for (const side of [-1, 1]) {
    const stride = side * step;
    const footX = sideView ? 16 + side * 3 + stride * (sprint ? 4 : 3) : 16 + side * 5 + stride;
    c.fillStyle = outline;
    c.fillRect(footX - 3, 29 - Math.max(0, stride) * 3, 6, 5);
    c.fillStyle = side < 0 ? shade : body;
    c.fillRect(footX - 2, 30 - Math.max(0, stride) * 3, 5, 3);
  }
  // Far hands stay attached to the body silhouette, rather than floating beside it.
  oval(sideView ? 13 : 7, 24 + step * 2, 2, 3, shade);
  if (!sideView) oval(25, 24 - step * 2, 2, 3, body);
  c.save();
  c.translate(lean, crouch);
  // Tapered shell: level crown, shoulders, longer torso and a narrow lower body.
  // All directions share this volume, palette and upper-left light source.
  const shell = (inset: number, color: string) => {
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(12, 8 + inset);
    c.lineTo(20, 8 + inset);
    c.lineTo(24 - inset, 12);
    c.lineTo(25 - inset, 22 - crouch);
    c.lineTo(22 - inset, 29 - crouch);
    c.lineTo(10 + inset, 29 - crouch);
    c.lineTo(7 + inset, 22 - crouch);
    c.lineTo(8 + inset, 12);
    c.closePath();
    c.fill();
  };
  shell(0, outline);
  shell(1, body);
  c.fillStyle = shade;
  c.fillRect(21, 14, 2, 10 - crouch);
  c.fillRect(11, 26 - crouch, 10, 2);
  c.fillStyle = ['#53baff', '#64cbd0', '#ff95a0', '#ffe180', '#c28aff', '#76d3ff'][member];
  c.fillRect(11, 10, 9, 1);
  c.fillRect(9, 12, 1, 8);
  if (dir !== 0) {
    // A broad three-quarter face turns with the shell, with a single near eye in profile.
    const fx = sideView ? (dir === 1 ? 16 : 8) : 10;
    const fw = sideView ? 8 : 12;
    c.fillStyle = '#a7d6ed';
    c.fillRect(fx, 14, fw, 11 - crouch / 3);
    c.fillStyle = '#f0f5ec';
    c.fillRect(fx, 14, fw - 1, 8 - crouch / 3);
    c.fillRect(fx + 1, 13, fw - 2, 11 - crouch / 3);
    const blink = !moving && frame === 1 && !['caught', 'interact'].includes(pose);
    c.fillStyle = outline;
    const eyes = sideView ? [dir === 1 ? 21 : 10] : [12, 18];
    for (const ex of eyes) {
      c.fillRect(ex, blink ? 18 : 16, 2, blink ? 1 : pose === 'caught' ? 5 : 4);
      if (!blink) {
        c.fillStyle = '#ffffff';
        c.fillRect(ex, 16, 1, 1);
        c.fillStyle = outline;
      }
    }
    c.fillRect(sideView ? (dir === 1 ? 22 : 9) : 15, 22, sideView ? 1 : 2, 1);
    c.fillStyle = '#ee92ae';
    if (!sideView) {
      c.fillRect(11, 21, 2, 1);
      c.fillRect(20, 21, 2, 1);
    } else c.fillRect(dir === 1 ? 18 : 12, 21, 2, 1);
  }
  c.restore();
  const gesture = ['inspect', 'rummage', 'interact', 'squeeze'].includes(pose);
  if (sideView) {
    const reach = searching ? [1, 4, 2][frame] : gesture ? [0, 3, 5][frame] : 0;
    const handX = (dir === 1 ? 21 + reach : 11 - reach) - step * 2;
    const handY = searching ? 24 + (frame % 2) : gesture ? 22 - frame : 26;
    if (gesture) {
      c.strokeStyle = outline;
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(dir === 1 ? 20 : 12, 24);
      c.lineTo(handX, handY);
      c.stroke();
    }
    oval(handX, handY + bob, 2, 2.5, body);
  } else if (gesture || pose === 'caught') {
    oval(5 + (gesture ? frame * 2 : 0), (pose === 'caught' ? 15 : 23) + bob - frame, 2.4, 2.6, body);
    if (pose === 'caught') oval(27, 15, 2.4, 2.6, body);
  }
  // The antenna grows from the body and flexes behind the motion; the tip is bright yellow.
  const lag = moving ? (sprint && sideView ? (dir === 1 ? -2 : 2) : -step) : frame === 1 ? 1 : 0;
  c.strokeStyle = shade;
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(16 + lean, 10 + bob);
  c.quadraticCurveTo(16 + lag, 7 + bob, 16 + lag, 5 + bob);
  c.stroke();
  c.fillStyle = '#ffdb16';
  c.strokeStyle = '#9a6600';
  c.lineWidth = 0.7;
  c.beginPath();
  c.ellipse(16 + lag, 4 + bob, 2.5, 2.5, 0, 0, Math.PI * 2);
  c.fill();
  c.stroke();
  c.fillStyle = '#ffffff';
  c.fillRect(15 + lag, 2 + bob, 1, 1);
  c.restore();
}

function drawAccessories(c: CanvasRenderingContext2D, accessory: number, dir: number) {
  const sideView = dir === 1 || dir === 3;
  const body = '#0785ed',
    outline = '#082658';
  const oval = (px: number, py: number, rx: number, ry: number, color: string) => {
    c.fillStyle = color;
    c.strokeStyle = outline;
    c.lineWidth = 1;
    c.beginPath();
    c.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2);
    c.fill();
    c.stroke();
  };
  // Fixed crew identifiers are visible from all directions and have no stealth effect.
  const rect = (px: number, py: number, w: number, h: number, color: string) => {
    c.fillStyle = color;
    c.fillRect(Math.round(px), Math.round(py), w, h);
  };
  if (accessory === 1) {
    c.strokeStyle = '#23394d';
    c.lineWidth = 2;
    c.beginPath();
    c.ellipse(16, 18, 10, 8.5, 0, Math.PI, Math.PI * 2);
    c.stroke();
    if (dir !== 1) {
      oval(6, 19, 2, 3, '#e9cd7a');
      rect(5, 18, 2, 3, '#23394d');
    }
    if (dir !== 3) {
      oval(26, 19, 2, 3, '#e9cd7a');
      rect(25, 18, 2, 3, '#23394d');
    }
    if (dir !== 0) {
      rect(dir === 3 ? 5 : 24, 22, 1, 3, '#23394d');
      rect(dir === 3 ? 6 : 21, 24, 4, 1, '#23394d');
    }
  }
  if (accessory === 2) {
    if (dir === 0 || sideView) {
      const bx = dir === 1 ? 5 : dir === 3 ? 22 : 11;
      rect(bx, 20, sideView ? 5 : 10, 8, '#e6b765');
      rect(bx + 1, 21, sideView ? 3 : 8, 2, '#78563a');
    }
    rect(8, 27, 16, 2, '#f8d475');
    rect(dir === 3 ? 7 : 24, 27, 2, 4, '#e9af48');
  }
  if (accessory === 3) {
    rect(7, 10, 18, 2, '#e4e7e5');
    rect(11, 9, 10, 2, '#e4e7e5');
  }
  if (accessory === 4) rect(7, 12, 18, 2, '#d8bd88');
  if (accessory === 5 && dir !== 0)
    rect(sideView ? (dir === 1 ? 22 : 5) : 9, 16, sideView ? 5 : 14, 2, '#dcc183');
}

function hardenEdges(sheet: HTMLCanvasElement) {
  const c = sheet.getContext('2d')!,
    pixels = c.getImageData(0, 0, sheet.width, sheet.height);
  for (let i = 3; i < pixels.data.length; i += 4) pixels.data[i] = pixels.data[i] < 128 ? 0 : 255;
  c.putImageData(pixels, 0, 0);
}

/** Authored source atlas; the build/export helper saves these pixels for runtime loading. */
export function authoredCrewAtlas() {
  const sheet = document.createElement('canvas');
  sheet.width = 384;
  sheet.height = 36 * CHARACTER_POSES.length * 6;
  const c = sheet.getContext('2d')!;
  c.imageSmoothingEnabled = false;
  for (let member = 0; member < 6; member++)
    CHARACTER_POSES.forEach((pose, p) => {
      for (let dir = 0; dir < 4; dir++)
        for (let frame = 0; frame < 3; frame++)
          drawCrewFrame(
            c,
            member,
            pose,
            dir,
            frame,
            (dir * 3 + frame) * 32,
            (member * CHARACTER_POSES.length + p) * 36,
          );
    });
  hardenEdges(sheet);
  return sheet;
}

function applyCrewAccessories(sheet: HTMLCanvasElement, playerOnly = false) {
  const c = sheet.getContext('2d')!;
  for (let member = 0; member < (playerOnly ? 1 : 6); member++)
    CHARACTER_POSES.forEach((pose, p) => {
      for (let dir = 0; dir < 4; dir++)
        for (let frame = 0; frame < 3; frame++) {
          c.save();
          c.translate((dir * 3 + frame) * 32, (member * CHARACTER_POSES.length + p) * 36);
          c.beginPath();
          c.rect(0, 0, 32, 36);
          c.clip();
          const accessory = member === 0 ? playerAccessory : member;
          const lean = pose === 'run' && dir % 2 ? (dir === 1 ? 1 : -1) : 0;
          const crouch = accessory !== 2 && ['hide', 'crouch', 'peek'].includes(pose) ? 3 : 0;
          c.translate(lean, crouch);
          drawAccessories(c, accessory, dir);
          c.restore();
        }
    });
  hardenEdges(sheet);
}

export function orrbiCrewCanvas(reference?: CanvasImageSource) {
  if (crewCache && (!reference || crewSource === reference)) return crewCache;
  if (reference) crewSource = reference;
  const sheet = crewCache ?? document.createElement('canvas');
  sheet.width = 384;
  sheet.height = 36 * CHARACTER_POSES.length * 6;
  const c = sheet.getContext('2d')!;
  c.imageSmoothingEnabled = false;
  c.drawImage(crewSource ?? authoredCrewAtlas(), 0, 0);
  applyCrewAccessories(sheet);
  mapFrames.clear();
  for (let member = 0; member < 6; member++) {
    const portrait = document.createElement('canvas');
    portrait.width = 64;
    portrait.height = 72;
    const pc = portrait.getContext('2d')!;
    pc.imageSmoothingEnabled = false;
    pc.drawImage(sheet, 6 * 32, member * CHARACTER_POSES.length * 36, 32, 36, 0, 0, 64, 72);
    portraits[member] = portrait.toDataURL();
  }
  crewCache = sheet;
  return sheet;
}

export function orrbiPortrait(member = 0) {
  if (!crewCache) orrbiCrewCanvas();
  return portraits[member] ?? portraits[0];
}

export function orrbiStill(member = 0) {
  const canvas = document.createElement('canvas');
  canvas.width = 32;
  canvas.height = 36;
  if (crewCache)
    canvas.getContext('2d')!.drawImage(crewCache, 6 * 32, member * 12 * 36, 32, 36, 0, 0, 32, 36);
  return canvas;
}
export const orrbiReady = () => !!crewCache;

export function setOrrbiAccessory(value = 0) {
  const choice = ORRBI_ACCESSORIES[value] ? value : 0;
  if (choice === playerAccessory) return false;
  playerAccessory = choice;
  if (!crewCache) return false;
  const c = crewCache.getContext('2d')!;
  c.clearRect(0, 0, crewCache.width, CHARACTER_POSES.length * 36);
  const source = crewSource ?? authoredCrewAtlas();
  c.drawImage(source, 0, 0, 384, CHARACTER_POSES.length * 36, 0, 0, 384, CHARACTER_POSES.length * 36);
  applyCrewAccessories(crewCache, true);
  const portrait = document.createElement('canvas');
  portrait.width = 64;
  portrait.height = 72;
  const pc = portrait.getContext('2d')!;
  pc.imageSmoothingEnabled = false;
  pc.drawImage(crewCache, 6 * 32, 0, 32, 36, 0, 0, 64, 72);
  portraits[0] = portrait.toDataURL();
  mapFrames.clear();
  return true;
}

const mapFrames = new Map<string, string>();
export function orrbiMapFrame(
  member: number,
  dir: number,
  frame: number,
  pose: (typeof CHARACTER_POSES)[number],
) {
  if (!crewCache) return orrbiPortrait(member);
  const key = `${member}:${dir}:${frame}:${pose}`;
  let url = mapFrames.get(key);
  if (!url) {
    const canvas = document.createElement('canvas');
    canvas.width = 32;
    canvas.height = 36;
    canvas
      .getContext('2d')!
      .drawImage(
        crewCache,
        (dir * 3 + frame) * 32,
        (member * CHARACTER_POSES.length + CHARACTER_POSES.indexOf(pose)) * 36,
        32,
        36,
        0,
        0,
        32,
        36,
      );
    url = canvas.toDataURL();
    mapFrames.set(key, url);
  }
  return url;
}
