import { mkdir, writeFile } from 'node:fs/promises';
import { deflateSync } from 'node:zlib';
const directory = 'public/art/space';
await mkdir(directory, { recursive: true });
function crc(data) {
  let n = 0xffffffff;
  for (const v of data) {
    n ^= v;
    for (let b = 0; b < 8; b++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  }
  return (n ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const tag = Buffer.from(type),
    length = Buffer.alloc(4),
    checksum = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  checksum.writeUInt32BE(crc(Buffer.concat([tag, data])));
  return Buffer.concat([length, tag, data, checksum]);
}
class Raster {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    this.data = Buffer.alloc(w * h * 4);
  }
  rect(x, y, w, h, hex) {
    const n = parseInt(hex.replace('#', ''), 16);
    for (let yy = Math.floor(y); yy < y + h; yy++)
      for (let xx = Math.floor(x); xx < x + w; xx++) {
        if (xx < 0 || yy < 0 || xx >= this.w || yy >= this.h) continue;
        const i = (yy * this.w + xx) * 4;
        this.data[i] = n >> 16;
        this.data[i + 1] = (n >> 8) & 255;
        this.data[i + 2] = n & 255;
        this.data[i + 3] = 255;
      }
  }
  async save(file) {
    const header = Buffer.alloc(13);
    header.writeUInt32BE(this.w);
    header.writeUInt32BE(this.h, 4);
    header[8] = 8;
    header[9] = 6;
    const rows = [];
    for (let y = 0; y < this.h; y++)
      rows.push(Buffer.from([0]), this.data.subarray(y * this.w * 4, (y + 1) * this.w * 4));
    await writeFile(
      file,
      Buffer.concat([
        Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
        chunk('IHDR', header),
        chunk('IDAT', deflateSync(Buffer.concat(rows))),
        chunk('IEND', Buffer.alloc(0)),
      ]),
    );
  }
}
export const POSES = [
  'idle',
  'walk',
  'run',
  'crouch',
  'hide',
  'interact',
  'caught',
  'peek',
  'rummage',
  'inspect',
  'squeeze',
  'wait',
];
const crew = new Raster(288, 32 * POSES.length * 6),
  colors = ['#db821c', '#d5ac20', '#328cb8', '#c53d32', '#547dac', '#87938f'];
for (let actor = 0; actor < 6; actor++)
  for (let pose = 0; pose < POSES.length; pose++)
    for (let dir = 0; dir < 4; dir++)
      for (let frame = 0; frame < 3; frame++) {
        const ox = (dir * 3 + frame) * 24,
          oy = (actor * POSES.length + pose) * 32,
          p = POSES[pose],
          low = ['hide', 'crouch', 'rummage', 'peek'].includes(p),
          stride = ['walk', 'run'].includes(p)
            ? (frame === 1 ? -1 : frame === 2 ? 1 : 0) * (p === 'run' ? 2 : 1)
            : 0,
          lift = p === 'run' && frame ? -1 : low ? 5 : 0;
        const r = (x, y, w, h, c) => crew.rect(ox + x, oy + y, w, h, c),
          ink = '#090d14',
          steel = '#647585',
          highlight = '#b0b8b9',
          suit = colors[actor];
        r(5, 29, 14, 2, '#080d14');
        r(7, 20 + lift, 4, 8 - lift, ink);
        r(14, 20 + lift, 4, 8 - lift, ink);
        r(6 + stride, 27, 6, 3, ink);
        r(13 - stride, 27, 6, 3, ink);
        r(7 + stride, 26, 4, 2, steel);
        r(14 - stride, 26, 4, 2, steel);
        r(5, 12 + lift, 14, 12, ink);
        r(6, 13 + lift, 12, 9, suit);
        r(6, 21 + lift, 12, 2, steel);
        r(8, 14 + lift, 8, 3, dir === 0 ? steel : '#263445');
        r(9, 15 + lift, 2, 1, '#17baf3');
        r(13, 15 + lift, 2, 1, '#e5b422');
        r(4, 4 + lift, 16, 11, ink);
        r(5, 3 + lift, 14, 2, ink);
        r(6, 4 + lift, 12, 2, highlight);
        r(5, 6 + lift, 14, 7, steel);
        r(6, 6 + lift, 12, 6, dir === 0 ? '#3b4857' : '#091a2b');
        if (dir !== 0) {
          const vx = dir === 1 ? 11 : 6;
          r(vx, 7 + lift, dir === 2 ? 11 : 7, 3, '#12659e');
          r(vx, 7 + lift, dir === 2 ? 8 : 5, 1, '#1db4f1');
          r(vx + 1, 10 + lift, 5, 1, '#214d6c');
        } else {
          r(7, 7 + lift, 10, 3, '#455567');
          r(9, 8 + lift, 6, 1, '#e9a820');
        }
        r(3, 13 + lift + stride, 3, 8, suit);
        r(18, 13 + lift - stride, 3, 8, suit);
        r(3, 20 + lift + stride, 3, 3, ink);
        r(18, 20 + lift - stride, 3, 3, ink);
        if (['interact', 'inspect', 'rummage'].includes(p)) {
          r(dir === 3 ? 0 : 18, 12 + lift, 6, 3, steel);
          r(dir === 3 ? 0 : 21, 11 + lift, 3, 3, highlight);
          if (p === 'inspect') {
            r(19, 10 + lift, 4, 6, ink);
            r(20, 11 + lift, 2, 3, '#13b4f1');
          }
        }
        if (p === 'caught') {
          r(2, 9, 3, 7, suit);
          r(19, 9, 3, 7, suit);
          r(2, 7, 3, 3, highlight);
          r(19, 7, 3, 3, highlight);
        }
      }
await crew.save(`${directory}/crew.png`);
const tiles = new Raster(16 * 16, 16);
for (let t = 0; t < 16; t++) {
  const r = (x, y, w, h, c) => tiles.rect(t * 16 + x, y, w, h, c);
  r(0, 0, 16, 16, '#141c28');
  if (t < 6) {
    r(1, 1, 14, 14, t === 1 ? '#364354' : t === 4 ? '#303945' : '#273341');
    r(1, 1, 14, 1, '#4d5a69');
    r(1, 2, 1, 12, '#394858');
    r(14, 2, 1, 13, '#111923');
    r(2, 14, 12, 1, '#111923');
    r(3, 3, 1, 1, '#67717a');
    r(12, 12, 1, 1, '#111923');
    if (t === 1) {
      r(7, 0, 2, 16, '#b88f19');
      r(8, 1, 1, 14, '#e8b826');
    }
    if (t === 4) for (let y = 3; y < 14; y += 3) r(3, y, 10, 1, '#16212c');
    if (t === 5) {
      r(4, 2, 8, 11, '#091d2e');
      r(5, 3, 6, 2, '#1396d1');
      r(5, 7, 3, 1, '#27bbf3');
    }
  } else if (t === 6 || t === 7) {
    r(0, 0, 16, 16, '#090e17');
    r(1, 1, 14, 14, '#263746');
    r(2, 2, 12, 2, '#6e7b83');
    for (let x = 3; x < 14; x += 4) r(x, 5, 2, 9, '#0b1723');
    r(3, 5, 2, 2, '#e7ad19');
  } else if (t === 8 || t === 9) {
    r(1, 1, 14, 14, '#514328');
    r(1, 1, 14, 2, '#be961d');
    r(2, 4, 12, 9, '#263443');
    r(3, 5, 10, 7, '#3c4c5b');
    r(4, 5, 1, 6, '#6d7b83');
    r(11, 6, 2, 2, '#e4ad23');
    r(2, 13, 12, 2, '#151c25');
  } else if (t === 10) {
    r(0, 0, 16, 16, '#263748');
    r(1, 0, 14, 3, '#697986');
    r(2, 3, 12, 11, '#182631');
    r(4, 5, 8, 2, '#394e5f');
    r(4, 9, 8, 1, '#394e5f');
    r(2, 14, 12, 2, '#070c13');
  } else if (t === 11) {
    r(0, 0, 16, 16, '#14202d');
    r(1, 1, 14, 14, '#2a3a4d');
    r(2, 2, 12, 2, '#627a8c');
    r(3, 6, 10, 4, '#071724');
    r(4, 7, 8, 1, '#06a9ed');
    r(3, 13, 3, 1, '#d8a31e');
  } else if (t === 12) {
    r(0, 0, 16, 16, '#090e17');
    r(1, 1, 14, 14, '#512c26');
    r(2, 2, 12, 3, '#ac4a2c');
    r(3, 7, 10, 6, '#241b1e');
    r(5, 7, 2, 6, '#d88819');
    r(10, 7, 2, 6, '#d88819');
  } else if (t === 13) {
    r(0, 0, 16, 16, '#0a111b');
    for (let x = 0; x < 16; x += 4) r(x, 0, 2, 16, '#344c5d');
    r(0, 6, 16, 2, '#b68b1a');
  } else if (t === 14) {
    r(2, 0, 12, 16, '#101b27');
    r(3, 1, 10, 14, '#30516b');
    r(4, 2, 8, 9, '#092238');
    r(5, 3, 6, 2, '#008ed5');
    r(5, 6, 3, 1, '#20bdfb');
    r(4, 12, 8, 2, '#6d7d83');
    r(8, 12, 2, 1, '#e1a61d');
  } else {
    r(1, 1, 14, 14, '#263848');
    r(2, 2, 12, 3, '#5c6b79');
    r(3, 6, 10, 7, '#142231');
    r(5, 7, 6, 4, '#35819d');
  }
}
await tiles.save(`${directory}/tiles.png`);
const portrait = new Raster(24, 32);
for (let y = 0; y < 32; y++)
  crew.data.copy(portrait.data, y * 24 * 4, (2 * 3 * 24 + y * 288) * 4, (2 * 3 * 24 + y * 288 + 24) * 4);
await portrait.save(`${directory}/portrait.png`);
await mkdir(`${directory}/cards`, { recursive: true });
for (let card = 0; card < 24; card++) {
  const a = new Raster(128, 80),
    r = (x, y, w, h, c) => a.rect(x, y, w, h, c);
  r(0, 0, 128, 80, '#0d1723');
  for (let y = 0; y < 80; y += 8)
    for (let x = 0; x < 128; x += 8) r(x, y, 7, 7, (x + y) % 16 ? '#152332' : '#1c2b3a');
  const accent = card < 8 ? '#c34727' : card < 17 ? '#1687c4' : '#d4a51b';
  r(39, 14, 51, 53, '#080c13');
  r(42, 16, 45, 47, '#485969');
  r(45, 19, 39, 6, accent);
  r(46, 28, 37, 26, '#101e2e');
  for (let y = 30; y < 51; y += 5) r(49, y, 10 + (((card + y) * 7) % 23), 2, accent);
  r(49, 57, 7, 3, '#8394a0');
  r(74, 57, 7, 3, accent);
  r(32, 30, 7, 21, '#273947');
  r(89, 30, 7, 21, '#273947');
  if (card % 3 === 1) {
    r(58, 5, 4, 10, accent);
    r(69, 6, 4, 10, accent);
  }
  if (card % 3 === 2) {
    r(20, 43, 17, 4, accent);
    r(95, 43, 17, 4, accent);
  }
  await a.save(`${directory}/cards/${card}.png`);
}
await writeFile(
  `${directory}/manifest.json`,
  JSON.stringify(
    {
      frameWidth: 24,
      frameHeight: 32,
      columns: 12,
      actors: 6,
      poses: POSES,
      formula: 'actor * 144 + pose * 12 + direction * 3 + frame',
      palette: ['#090d14', '#273341', '#647585', '#db821c', '#d5ac20', '#1687c4', '#c53d32'],
    },
    null,
    2,
  ),
);
console.log(
  'Created crew sprite sheet (864 frames), 16-tile atlas, portrait and 24 equipment illustrations.',
);
