import type { Station } from './types';
const stations = new WeakMap<Station, HTMLCanvasElement>();
/** Platform architecture is decorative and leaves the authoritative boarding path clear. */
export function stationCanvas(st: Station) {
  const saved = stations.get(st);
  if (saved) return saved;
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 92;
  const c = canvas.getContext('2d')!;
  c.imageSmoothingEnabled = false;
  const r = (x: number, y: number, w: number, h: number, colour: string) => {
    c.fillStyle = colour;
    c.fillRect(x, y, w, h);
  };
  const ink = '#354e4c',
    cream = '#e7dfba',
    wood = '#a28660';
  const roof = ['#b85e49', '#317e7c', '#c9973c', '#63768f'][st.roof];
  const major = ['city', 'rail'].includes(st.kind),
    market = st.kind === 'market',
    water = ['coast', 'lake'].includes(st.kind);
  const span = major ? 304 : market ? 240 : water ? 196 : 160;
  r(4, 82, 310, 4, '#7b8172');
  r(4, 79, 310, 3, '#d9cfa7');
  if (st.kind === 'city') {
    r(5, 23, 302, 9, ink);
    r(9, 17, 294, 8, roof);
    r(14, 32, 8, 48, ink);
    r(289, 32, 7, 48, ink);
    r(29, 35, 90, 43, '#6c9398');
    for (let x = 33; x < 115; x += 20) {
      r(x, 39, 15, 29, '#a9c8c2');
      r(x, 54, 15, 2, cream);
    }
    r(29, 73, 90, 7, '#8f9b92');
    r(225, 50, 40, 28, '#64877e');
    r(230, 54, 30, 15, '#c8d6c0');
    for (let x = 138; x < 216; x += 24) {
      r(x, 68, 10, 12, '#586f71');
      r(x + 2, 65, 6, 5, '#afc4ac');
    }
    r(133, 36, 81, 13, ink);
    r(139, 40, 69, 4, '#e8d9a5');
    r(260, 2, 6, 17, ink);
    r(251, 0, 24, 13, cream);
    r(260, 3, 4, 7, ink);
  } else if (st.kind === 'rail') {
    r(8, 23, 294, 8, ink);
    r(6, 19, 298, 5, roof);
    for (let x = 14; x < 300; x += 55) {
      r(x, 31, 4, 49, ink);
      r(x - 2, 35, 10, 3, '#a9aa92');
    }
    for (let x = 15; x < 290; x += 39) {
      r(x, 14, 22, 5, '#9aa79c');
      r(x + 22, 9, 17, 10, '#c4c8b0');
    }
    r(25, 45, 64, 34, '#a39d87');
    r(34, 51, 22, 23, '#566f6b');
    r(63, 49, 18, 12, '#b3cabc');
    r(244, 54, 28, 24, wood);
    r(247, 58, 22, 3, cream);
    r(253, 45, 9, 9, '#7c8271');
  } else {
    const wall =
      st.kind === 'hill' ? '#aea993' : water ? '#e1d9b5' : st.kind === 'forest' ? '#8c9b77' : '#cab78d';
    r(12, 40, 90, 39, ink);
    r(16, 44, 82, 32, wall);
    r(40, 51, 20, 28, '#466a61');
    r(68, 49, 22, 16, '#86b5af');
    r(66, 47, 26, 3, cream);
    r(77, 48, 2, 17, cream);
    r(4, 33, span, 9, ink);
    r(8, 27, span - 8, 8, roof);
    r(13, 24, span - 18, 4, roof);
    r(span - 9, 42, 4, 37, ink);
    r(113, 59, 37, 4, wood);
    r(116, 63, 4, 14, ink);
    r(141, 63, 4, 14, ink);
    if (market) {
      for (let x = 15; x < 96; x += 12) r(x, 41, 10, 6, x % 24 ? '#dfbd7c' : '#a75f4f');
      r(184, 44, 39, 32, wall);
      r(189, 50, 29, 16, '#88a99a');
    }
    if (st.kind === 'coast') {
      r(176, 47, 4, 31, ink);
      c.strokeStyle = '#d18a66';
      c.lineWidth = 4;
      c.beginPath();
      c.arc(178, 58, 8, 0, Math.PI * 2);
      c.stroke();
    }
    if (st.kind === 'lake') {
      r(171, 51, 16, 23, '#79a8a2');
      r(168, 48, 22, 4, wood);
    }
    if (st.kind === 'forest') {
      r(6, 72, 25, 7, '#617b57');
      r(6, 68, 25, 5, '#95a56b');
    }
    if (st.kind === 'hill') {
      r(13, 69, 24, 3, '#8d907a');
      r(79, 70, 18, 3, '#8d907a');
    }
  }
  // Local variants share their district's materials without becoming identical copies.
  const flowers = ['#d5a66d', '#c88983', '#c4c98e'][st.id % 3];
  for (let x = 6; x < 30; x += 7) {
    r(x, 82, 4, 5, wood);
    r(x, 78, 4, 5, flowers);
  }
  r(17, 12, 79, 13, ink);
  r(20, 15, 73, 7, cream);
  stations.set(st, canvas);
  return canvas;
}
