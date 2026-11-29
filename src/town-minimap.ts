import type { State, Town, Point } from './types';
import { inTransit } from './transit';

/** Public terrain and the human player's own path only. No opponent tracking. */
export function townMinimapView(s: State) {
  const actor = s.actors[0],
    station = s.world.stations[actor.station],
    town = station.local;
  const building = actor.inside === null ? undefined : town.buildings[actor.inside];
  const room = building?.room;
  const floor = room ?? building;
  const bounds = floor
    ? { x: floor.x - 1, y: floor.y - 1, w: floor.w + 2, h: floor.h + 2 }
    : { x: 0, y: 0, w: town.width, h: Math.min(44, town.height) };
  const contains = (p: Point) =>
    p.x >= bounds.x && p.x < bounds.x + bounds.w && p.y >= bounds.y && p.y < bounds.y + bounds.h;
  return {
    town,
    bounds,
    player: { x: actor.x, y: actor.y, dir: actor.dir },
    path: actor.path.map((p) => (contains(p) ? p : null)),
    platform: room
      ? { x: room.x + Math.floor(room.w / 2) + 0.5, y: room.y + room.h - 0.5 }
      : (building?.door ?? town.platform),
    caption: actor.inside === null ? 'Town' : 'Indoors',
    name: station.name,
  };
}

let background: HTMLCanvasElement | undefined,
  previousTown: Town | undefined,
  backgroundKey = '',
  drawn = '';
const W = 288,
  H = 200;
const colors = [
  '#b9cda1',
  '#eee1be',
  '#86b1bd',
  '#796c80',
  '#e4dbc9',
  '#cbb389',
  '#53686b',
  '#5c705b',
  '#86a36e',
  '#d6bc79',
  '#69855b',
  '#7d735e',
  '#667c60',
];
let observing = false;
function positionMinimap(root: HTMLElement) {
  if (observing) return;
  observing = true;
  const location = document.querySelector('.party-plaque');
  const selectors =
    '.party-plaque,.journey-clock,.header-tools,#objective,#context-prompt,#player-condition,#movement-tools,.rail-nav,#game-notice > *,#toast > *';
  const place = () => {
    const box = root.getBoundingClientRect(),
      start = Math.ceil(location?.getBoundingClientRect().bottom ?? 96) + 10;
    const obstacles = [...document.querySelectorAll(selectors)]
      .map((el) => el.getBoundingClientRect())
      .filter((b) => b.width > 0 && b.height > 0);
    const options = [start, ...obstacles.flatMap((b) => [b.bottom + 8, b.top - box.height - 8])]
      .filter((y) => y >= start && y + box.height <= innerHeight - 12)
      .sort((a, b) => a - b);
    const top = options.find(
      (y) =>
        !obstacles.some(
          (b) =>
            box.left < b.right + 8 &&
            box.right > b.left - 8 &&
            y < b.bottom + 8 &&
            y + box.height > b.top - 8,
        ),
    );
    root.style.visibility = top === undefined ? 'hidden' : 'visible';
    if (top !== undefined) root.style.top = `${top}px`;
  };
  const observer = new ResizeObserver(place);
  observer.observe(root);
  for (const el of document.querySelectorAll(selectors + ',#game-notice,#toast')) observer.observe(el);
  window.addEventListener('resize', place);
  place();
}
export function townMinimapVisible(s: State, show: boolean) {
  return (
    show &&
    !s.training &&
    s.settings.townMinimap !== false &&
    ['headstart', 'search'].includes(s.phase) &&
    !inTransit(s.actors[0], s.time)
  );
}
export function renderTownMinimap(s: State, show: boolean) {
  const root = document.getElementById('town-minimap');
  if (!root) return;
  const visible = townMinimapVisible(s, show);
  root.hidden = !visible;
  if (!visible) return;
  positionMinimap(root);
  if (!root.querySelector('canvas'))
    root.innerHTML =
      '<div class="town-minimap-heading"><span>Town</span><span class="minimap-north" aria-label="North is up">N<svg width="8" height="9" viewBox="0 0 8 9" aria-hidden="true"><path d="M4 0L8 7L4 5L0 7Z" fill="currentColor"/></svg></span></div><canvas width="288" height="200" role="img"></canvas><div class="town-minimap-key"><span><i class="minimap-you"></i>You</span><span class="minimap-platform"><i></i>Station</span></div>';
  const view = townMinimapView(s),
    { town, bounds, player } = view;
  const revision = s.fieldcraft?.revision ?? 0;
  const key = `${bounds.x}:${bounds.y}:${bounds.w}:${bounds.h}:${revision}`;
  const target = view.path.filter((p): p is Point => !!p).at(-1);
  const signature = `${key}:${s.actors[0].inside}:${Math.round(player.x * 8)}:${Math.round(player.y * 8)}:${player.dir}:${s.actors[0].path.length}:${target?.x}:${target?.y}`;
  if (previousTown === town && drawn === signature) return;
  const scale = Math.min((W - 16) / bounds.w, (H - 16) / bounds.h),
    left = (W - bounds.w * scale) / 2,
    top = (H - bounds.h * scale) / 2;
  const px = (x: number) => left + (x - bounds.x) * scale,
    py = (y: number) => top + (y - bounds.y) * scale;
  if (!background) {
    background = document.createElement('canvas');
    background.width = W;
    background.height = H;
  }
  if (previousTown !== town || backgroundKey !== key) {
    const c = background.getContext('2d')!;
    c.clearRect(0, 0, W, H);
    c.fillStyle = '#ecf0dd';
    c.fillRect(0, 0, W, H);
    for (let y = Math.max(0, bounds.y); y < Math.min(town.height, bounds.y + bounds.h); y++)
      for (let x = Math.max(0, bounds.x); x < Math.min(town.width, bounds.x + bounds.w); x++) {
        c.fillStyle = colors[town.tiles[y * town.width + x]] ?? colors[0];
        c.fillRect(px(x), py(y), scale + 0.25, scale + 0.25);
      }
    backgroundKey = key;
  }
  const canvas = root.querySelector('canvas')!,
    c = canvas.getContext('2d')!;
  c.clearRect(0, 0, W, H);
  c.drawImage(background, 0, 0);
  c.save();
  c.beginPath();
  c.rect(left, top, bounds.w * scale, bounds.h * scale);
  c.clip();
  c.strokeStyle = '#73546e';
  c.lineWidth = 3;
  c.setLineDash([5, 4]);
  c.beginPath();
  c.moveTo(px(player.x), py(player.y));
  let connected = true;
  for (const point of view.path) {
    if (!point) {
      connected = false;
      continue;
    }
    if (connected) c.lineTo(px(point.x), py(point.y));
    else c.moveTo(px(point.x), py(point.y));
    connected = true;
  }
  c.stroke();
  c.setLineDash([]);
  if (target) {
    c.fillStyle = '#fcfbf6';
    c.strokeStyle = '#73546e';
    c.lineWidth = 2;
    c.beginPath();
    c.arc(px(target.x), py(target.y), 4, 0, Math.PI * 2);
    c.fill();
    c.stroke();
  }
  c.fillStyle = '#c3913f';
  c.strokeStyle = '#fcfbf6';
  c.lineWidth = 2;
  c.fillRect(px(view.platform.x) - 5, py(view.platform.y) - 4, 10, 8);
  c.strokeRect(px(view.platform.x) - 5, py(view.platform.y) - 4, 10, 8);
  c.translate(px(player.x), py(player.y));
  c.rotate([Math.PI, -Math.PI / 2, 0, Math.PI / 2][player.dir] ?? 0);
  c.fillStyle = '#40374d';
  c.strokeStyle = '#ffffff';
  c.lineWidth = 2.5;
  c.beginPath();
  c.moveTo(0, 7);
  c.lineTo(-6, -6);
  c.lineTo(0, -3);
  c.lineTo(6, -6);
  c.closePath();
  c.fill();
  c.stroke();
  c.restore();
  root.querySelector('.town-minimap-heading > span')!.textContent = view.caption;
  root.querySelector('.minimap-platform')!.lastChild!.textContent =
    view.caption === 'Indoors' ? 'Exit' : 'Station';
  canvas.setAttribute(
    'aria-label',
    `${view.name} ${view.caption.toLowerCase()} minimap. Your position is the plum arrow; ${view.caption === 'Indoors' ? 'the exit' : 'the station'} is gold. Your walking route is dotted.`,
  );
  previousTown = town;
  drawn = signature;
}
