import type { Point, Town } from './types';
import type { AdventureState } from './academy-adventure-state';
import { adventureTemplates, objects } from './academy-adventure-world';

export function adventureMapGeometry(t: Town, width: number, height: number) {
  const cells: Point[] = [];
  for (let y = 0; y < t.height; y++)
    for (let x = 0; x < t.width; x++) if (!t.hull || t.hull[y * t.width + x]) cells.push({ x, y });
  const minX = Math.min(...cells.map((p) => p.x)),
    minY = Math.min(...cells.map((p) => p.y));
  const w = Math.max(...cells.map((p) => p.x)) - minX + 1,
    h = Math.max(...cells.map((p) => p.y)) - minY + 1;
  const scale = Math.min((width - 8) / w, (height - 8) / h);
  return {
    cells,
    scale,
    x: (width - w * scale) / 2 - minX * scale,
    y: (height - h * scale) / 2 - minY * scale,
  };
}
export function drawAdventureMap(canvas: HTMLCanvasElement, t: Town, s: AdventureState, path: Point[]) {
  const c = canvas.getContext('2d')!,
    m = adventureMapGeometry(t, canvas.width, canvas.height);
  const px = (x: number) => Math.round(m.x + x * m.scale),
    py = (y: number) => Math.round(m.y + y * m.scale);
  c.imageSmoothingEnabled = false;
  c.fillStyle = '#101d32';
  c.fillRect(0, 0, canvas.width, canvas.height);
  for (const p of m.cells) {
    const tile = t.tiles[p.y * t.width + p.x];
    c.fillStyle = tile === 7 ? '#92acb7' : tile === 3 ? '#263e55' : '#435c70';
    c.fillRect(px(p.x), py(p.y), Math.ceil(m.scale), Math.ceil(m.scale));
  }
  for (const d of t.doors ?? []) {
    c.fillStyle = d.locked ? '#efb34f' : '#69c5b1';
    const x = px(d.x),
      y = py(d.y),
      w = Math.max(2, m.scale),
      h = d.length * m.scale;
    c.fillRect(x, y, w, h);
    c.fillStyle = '#172b40';
    // A closed bar vs. a clear aperture remains legible without color.
    c.fillRect(x + w / 3, y + (d.locked ? h / 3 : 1), Math.max(1, w / 3), d.locked ? h / 3 : h - 2);
  }
  if (s.settings.routeCue) {
    c.fillStyle = '#efb34f';
    for (const p of path) c.fillRect(px(p.x) - 1, py(p.y) - 1, 2, 2);
  }
  if (canvas.width > 300) {
    c.font = 'bold 12px Atkinson';
    c.textAlign = 'center';
    c.fillStyle = '#f3f6e9';
    for (const r of adventureTemplates(s.location)) {
      if (r.id === 'concourse') continue;
      c.fillText(r.label, px(r.x + r.w / 2), py(r.y + 1.3));
    }
    for (const o of objects(s).filter((o) => o.kind === 'task' || o.kind === 'dock')) {
      c.fillStyle = o.kind === 'dock' ? '#efb34f' : '#d9e5dc';
      c.fillRect(px(o.x) - 2, py(o.y) - 2, 4, 4);
    }
  }
  c.fillStyle = '#172b40';
  c.fillRect(px(s.player.x) - 4, py(s.player.y) - 4, 8, 8);
  c.fillStyle = '#fff2b5';
  c.beginPath();
  c.moveTo(px(s.player.x), py(s.player.y) - 4);
  c.lineTo(px(s.player.x) + 4, py(s.player.y));
  c.lineTo(px(s.player.x), py(s.player.y) + 4);
  c.lineTo(px(s.player.x) - 4, py(s.player.y));
  c.fill();
}
