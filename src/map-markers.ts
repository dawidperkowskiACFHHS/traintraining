import type { State } from './types';
import { metroPosition, stationLabels } from './map-art';
import { characterCanvas, playerCanvas, type CharacterPose } from './art';
import { poseFrame } from './animation';
import { inTransit } from './transit';
import { orrbiMapFrame } from './orrbi';

export interface MapTraveler {
  id: number;
  station: number;
  time: number;
  x: number;
  y: number;
  stale: boolean;
  dir: number;
  pose: CharacterPose;
  frame: number;
}
/** Only public positions enter presentation. Old reports never read a live actor's pose. */
export function mapTravelers(s: State, replayTime?: number): MapTraveler[] {
  if (replayTime !== undefined)
    return s.actors.map((actor) => {
      const event = s.results
        .at(-1)
        ?.events.filter((e) => e.actor === actor.id && e.station !== undefined && e.time <= replayTime)
        .at(-1);
      const station = event?.station ?? s.start,
        point = s.world.stations[station];
      return {
        id: actor.id,
        station,
        time: event?.time ?? 0,
        x: point.x,
        y: point.y,
        stale: false,
        dir: 2,
        pose: 'idle',
        frame: 0,
      };
    });
  const live = s.hider === 0 ? [s.actors[0]] : s.actors.filter((actor) => actor.id !== s.hider);
  const markers: MapTraveler[] = live.map((actor) => {
    const riding = inTransit(actor, s.time),
      moving = actor.path.length > 0 || (actor.movingUntil ?? 0) > s.time;
    const pose = riding
      ? actor.journey[0]?.kind === 'walk'
        ? 'walk'
        : 'wait'
      : moving
        ? actor.sprinting
          ? 'run'
          : 'walk'
        : 'idle';
    const point = metroPosition(s.world, actor, s.time);
    return {
      id: actor.id,
      station: actor.station,
      time: s.time,
      x: point.x,
      y: point.y,
      stale: false,
      dir: actor.dir,
      pose,
      frame: poseFrame(pose, s.time, s.settings.reducedMotion),
    };
  });
  if (s.hider === 0)
    for (const known of s.lastKnown) {
      if (markers.some((m) => m.id === known.id)) continue;
      const point = s.world.stations[known.station];
      markers.push({
        id: known.id,
        station: known.station,
        time: known.time,
        x: known.x ?? point.x,
        y: known.y ?? point.y,
        stale: true,
        dir: 2,
        pose: 'idle',
        frame: 0,
      });
    }
  return markers;
}

export function placeMapTravelers(s: State, travelers: MapTraveler[]) {
  const labels = stationLabels(s.world),
    groups: MapTraveler[][] = [];
  for (const marker of travelers) {
    const group = groups.find((g) => Math.hypot((g[0].x - marker.x) * 6, (g[0].y - marker.y) * 5.1) < 12);
    if (group) group.push(marker);
    else groups.push([marker]);
  }
  const occupied: { x: number; y: number; w: number; h: number }[] = [];
  const obstacles = s.world.stations.map((st) => {
    const p = labels.get(st.id)!,
      width = st.name.length * 5.5;
    return {
      x: p.x - (p.anchor === 'end' ? width : p.anchor === 'middle' ? width / 2 : 0) - 2,
      y: p.y - 11,
      w: width + 4,
      h: 15,
    };
  });
  obstacles.push(...s.world.stations.map((st) => ({ x: st.x * 6 + 6, y: st.y * 5.1 + 14, w: 20, h: 20 })));
  const overlap = (a: (typeof obstacles)[number], b: typeof a) =>
    Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) *
    Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
  return groups.flatMap((group) => {
    const anchorX = group[0].x * 6 + 16,
      anchorY = group[0].y * 5.1 + 24,
      width = group.length * 32;
    const options = [26, -12, -26, 12]
      .flatMap((dy) =>
        [0, -12, 12].map((shift) => {
          const center = Math.max(width / 2 + 4, Math.min(646 - width / 2, anchorX + shift));
          const y = Math.max(84, Math.min(503, anchorY + dy)),
            box = { x: center - width / 2, y: y - 35, w: width, h: 37 };
          return {
            center,
            y,
            box,
            score:
              [...obstacles, ...occupied].reduce((sum, b) => sum + overlap(box, b), 0) +
              Math.hypot(dy, shift) * 2,
          };
        }),
      )
      .sort((a, b) => a.score - b.score);
    const best = options[0];
    occupied.push(best.box);
    return group.map((marker, i) => ({
      ...marker,
      dx: best.center + (i - (group.length - 1) / 2) * 32 - (marker.x * 6 + 16),
      dy: best.y - (marker.y * 5.1 + 24),
    }));
  });
}

const images = new Map<string, string>();
function image(s: State, m: MapTraveler) {
  if (s.training) return orrbiMapFrame(m.id, m.dir, m.frame, m.pose);
  const key = `${m.id}:${m.id === 0 ? JSON.stringify(s.appearance) : ''}:${m.dir}:${m.pose}:${m.frame}`;
  let url = images.get(key);
  if (!url) {
    const canvas =
      m.id === 0
        ? playerCanvas(s.appearance, m.dir, m.frame, m.pose)
        : characterCanvas(
            m.id === 1 ? '#669b99' : '#a77c99',
            m.id === 2 ? '#b98564' : '#e2ba85',
            m.dir,
            m.frame,
            m.id === 2,
            undefined,
            m.pose,
          );
    url = canvas.toDataURL();
    if (images.size >= 256) images.delete(images.keys().next().value!);
    images.set(key, url);
  }
  return url;
}

export function mapMarkerMarkup(s: State, names: string[], esc: (v: unknown) => string, replayTime?: number) {
  return placeMapTravelers(s, mapTravelers(s, replayTime))
    .map((m) => {
      const name = m.id === 0 ? 'You' : names[m.id],
        age = Math.max(0, Math.floor(s.time - m.time));
      const description = `${name} · ${m.stale ? 'last seen ' + age + ' seconds ago' : 'current position'}`;
      return `<g class="map-traveler ${m.stale ? 'map-traveler-stale' : ''}" data-actor="${m.id}" data-anchor-x="${m.x}" data-anchor-y="${m.y}" data-pose="${m.pose}" data-frame="${m.frame}" role="img" aria-label="${esc(description)}" transform="translate(${m.x * 6 + 16} ${m.y * 5.1 + 24})"><title>${esc(description)}</title><path class="map-traveler-tether" d="M0 0L${m.dx} ${m.dy}"/><circle r="2.5" class="map-traveler-anchor"/><g class="map-traveler-badge" transform="translate(${m.dx} ${m.dy})"><ellipse cy="1" rx="10" ry="3" fill="#253c45" opacity=".2"/><image class="map-character-sprite ${m.id === 0 ? 'player-map-marker' : ''}" href="${image(s, m)}" x="-8" y="-22" width="16" height="22"/><rect class="map-character-nameplate" x="-15" y="-35" width="30" height="12" rx="3"/><text class="map-character-name" text-anchor="middle" y="-26">${esc(name)}</text>${m.stale ? '<circle class="map-stale-clock" cx="12" cy="-18" r="5"/><path class="map-stale-hands" d="M12-21v3l2 1"/>' : ''}</g></g>`;
    })
    .join('');
}
