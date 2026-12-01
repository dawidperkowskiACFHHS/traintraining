/** Original space-otter pixels, on the station's native 32px source grid. */
export type PipPose = 'idle' | 'walk' | 'trot' | 'offer' | 'indicate' | 'celebrate' | 'sit' | 'pet';
export const PIP_STATES: { pose: PipPose; facings: number; frames: number }[] = [
  { pose: 'idle', facings: 4, frames: 2 },
  { pose: 'walk', facings: 4, frames: 6 },
  { pose: 'trot', facings: 4, frames: 6 },
  { pose: 'offer', facings: 4, frames: 3 },
  { pose: 'indicate', facings: 4, frames: 3 },
  { pose: 'celebrate', facings: 4, frames: 4 },
  { pose: 'sit', facings: 1, frames: 4 },
  { pose: 'pet', facings: 1, frames: 4 },
];
export function pipFrame(pose: PipPose, dir: number, frame: number) {
  let offset = 0;
  for (const row of PIP_STATES) {
    if (row.pose === pose) return offset + (dir % row.facings) * row.frames + (frame % row.frames);
    offset += row.facings * row.frames;
  }
  return 0;
}
export function drawPip(
  c: CanvasRenderingContext2D,
  pose: PipPose,
  dir: number,
  frame: number,
  x = 0,
  y = 0,
) {
  c.save();
  c.translate(x, y);
  const r = (x: number, y: number, w: number, h: number, color: string) => {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  };
  const dark = '#20283d',
    fur = '#bb8966',
    shade = '#855f54',
    light = '#f3dfb3',
    trim = '#65d5c5';
  const moving = pose === 'walk' || pose === 'trot',
    stride = moving ? [0, 1, 2, 0, -1, -2][frame % 6] : 0;
  const curled = pose === 'sit',
    lift = pose === 'celebrate' ? [0, 2, 3, 0][frame % 4] : 0;
  const side = dir === 1 || dir === 3,
    flip = dir === 3;
  if (flip) {
    c.translate(32, 0);
    c.scale(-1, 1);
  }
  r(8, 29, 18, 2, '#141e30');
  // Broad tapered tail and cream tip stay distinct from steel in greyscale.
  r(side ? 2 : 22, 24, 7, 4, dark);
  r(side ? 4 : 23, 22, 5, 6, dark);
  r(side ? 3 : 23, 24, 6, 3, shade);
  r(side ? 2 : 27, 25, 2, 2, '#d3ac7e');
  c.translate(0, -lift);
  r(9, 25 - stride, 5, 5, dark);
  r(19, 25 + stride, 5, 5, dark);
  r(10, 25 - stride, 4, 3, fur);
  r(19, 25 + stride, 4, 3, fur);
  r(11, 15, 11, 13, dark);
  r(9, 18, 15, 7, dark);
  r(11, 16, 11, 11, fur);
  r(10, 19, 13, 6, fur);
  r(20, 18, 3, 7, shade);
  r(13, 18, 7, 7, light);
  r(10, 18, 13, 3, trim);
  r(16, 20, 3, 2, '#f4ad57');
  if (curled) {
    r(7, 24, 19, 5, dark);
    r(8, 24, 17, 3, fur);
    r(8, 25, 6, 2, light);
  }
  r(7, 8, 5, 5, dark);
  r(21, 8, 5, 5, dark);
  r(8, 9, 3, 3, fur);
  r(22, 9, 3, 3, fur);
  r(11, 6, 11, 13, dark);
  r(9, 8, 15, 10, dark);
  r(8, 11, 17, 5, dark);
  r(11, 7, 10, 11, fur);
  r(10, 9, 13, 8, fur);
  r(9, 12, 15, 3, fur);
  r(12, 7, 7, 2, '#dbb18a');
  r(10, 9, 3, 2, '#d3a27b');
  r(22, 11, 1, 5, shade);
  if (dir !== 0 || pose === 'sit' || pose === 'pet') {
    r(side ? 17 : 11, 13, side ? 8 : 11, 4, light);
    r(side ? 18 : 13, 17, side ? 6 : 7, 1, light);
    const blink = (pose === 'idle' && frame === 1) || (pose === 'pet' && frame % 2 === 1) || curled;
    r(side ? 20 : 12, 11, 2, blink ? 1 : 3, dark);
    if (!side) r(19, 11, 2, blink ? 1 : 3, dark);
    if (!blink) {
      r(side ? 20 : 12, 11, 1, 1, '#fff9e8');
      if (!side) r(19, 11, 1, 1, '#fff9e8');
    }
    r(side ? 23 : 15, 14, 3, 2, dark);
    r(side ? 24 : 16, 16, 1, 1, dark);
    r(side ? 16 : 8, 15, 4, 1, shade);
    if (!side) r(22, 15, 4, 1, shade);
  } else {
    r(10, 9, 10, 2, '#d8af81');
    r(10, 15, 12, 2, shade);
  }
  const raised = ['offer', 'indicate', 'celebrate', 'pet'].includes(pose);
  r(7, raised ? 14 - (frame % 2) : 21 + stride, 4, 5, dark);
  r(8, raised ? 14 - (frame % 2) : 21 + stride, 3, 3, fur);
  r(23, raised ? 14 + (frame % 2) : 21 - stride, 4, 5, dark);
  r(23, raised ? 14 + (frame % 2) : 21 - stride, 3, 3, fur);
  c.restore();
}
export function pipSampleCanvas() {
  const out = document.createElement('canvas');
  out.width = 96;
  out.height = 32;
  const c = out.getContext('2d')!;
  ['idle', 'walk', 'offer'].forEach((pose, i) => drawPip(c, pose as PipPose, 2, i, i * 32));
  return out;
}
export function pipAtlas() {
  const out = document.createElement('canvas');
  out.width = 32 * 104;
  out.height = 32;
  const c = out.getContext('2d')!;
  let index = 0;
  for (const state of PIP_STATES)
    for (let d = 0; d < state.facings; d++)
      for (let f = 0; f < state.frames; f++) drawPip(c, state.pose, d, f, index++ * 32);
  return out;
}
