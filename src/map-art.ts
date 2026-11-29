import type { World, Edge, Actor } from './types';
import { journeyProgress } from './service-conditions';
import { hash, random } from './random';
export const mapX = (x: number) => x * 6 + 16;
export const mapY = (y: number) => y * 5.1 + 24;
export const METRO_COLORS = ['#16805a', '#d46620', '#2474bb', '#b44370', '#67736d', '#167e99', '#967224'];
export const LINE_CODES = ['L1', 'L2', 'H1', 'H2', 'W', 'F', 'Bus'];

// The diagram changes presentation only. Stations retain their geographical positions.
function metroPoints(w: World, edge: Edge) {
  const a = w.stations[edge.a],
    b = w.stations[edge.b];
  const x = mapX(a.x),
    y = mapY(a.y),
    tx = mapX(b.x),
    ty = mapY(b.y);
  const dx = tx - x,
    dy = ty - y,
    diagonal = Math.min(Math.abs(dx), Math.abs(dy));
  const sx = Math.sign(dx),
    sy = Math.sign(dy);
  const options = [
    [
      { x, y },
      { x: tx - sx * diagonal, y },
      { x: tx, y: y + sy * diagonal },
      { x: tx, y: ty },
    ],
    [
      { x, y },
      { x, y: ty - sy * diagonal },
      { x: x + sx * diagonal, y: ty },
      { x: tx, y: ty },
    ],
    Math.abs(dx) >= Math.abs(dy)
      ? [
          { x, y },
          { x: x + (dx - sx * diagonal) / 2, y },
          { x: tx - (dx - sx * diagonal) / 2, y: ty },
          { x: tx, y: ty },
        ]
      : [
          { x, y },
          { x, y: y + (dy - sy * diagonal) / 2 },
          { x: tx, y: ty - (dy - sy * diagonal) / 2 },
          { x: tx, y: ty },
        ],
  ];
  const clearance = (points: { x: number; y: number }[]) =>
    w.stations.reduce((score, station) => {
      if (station.id === a.id || station.id === b.id) return score;
      const px = mapX(station.x),
        py = mapY(station.y);
      return (
        score +
        points.slice(1).reduce((sum, p, i) => {
          const start = points[i],
            vx = p.x - start.x,
            vy = p.y - start.y;
          const t = Math.max(
            0,
            Math.min(1, ((px - start.x) * vx + (py - start.y) * vy) / (vx * vx + vy * vy || 1)),
          );
          return sum + Math.max(0, 17 - Math.hypot(px - start.x - t * vx, py - start.y - t * vy));
        }, 0)
      );
    }, 0);
  const ranked = options
    .map((points, index) => ({ index, score: clearance(points) }))
    .sort((a, b) => a.score - b.score);
  const parallel = w.edges.filter(
    (other) => (other.a === edge.a && other.b === edge.b) || (other.a === edge.b && other.b === edge.a),
  );
  // Parallel services fan out instead of painting over another connection.
  const points = options[ranked[Math.max(0, parallel.indexOf(edge)) % ranked.length].index];
  return points.filter((p, i) => !i || Math.hypot(p.x - points[i - 1].x, p.y - points[i - 1].y) > 0.01);
}
const diagramPoints = new WeakMap<World, Map<Edge, ReturnType<typeof metroPoints>>>();
function pointsFor(w: World, edge: Edge) {
  let edges = diagramPoints.get(w);
  if (!edges) {
    edges = new Map();
    diagramPoints.set(w, edges);
  }
  let points = edges.get(edge);
  if (!points) {
    points = metroPoints(w, edge);
    edges.set(edge, points);
  }
  return points;
}
export function metroRoute(w: World, edge: Edge) {
  return pointsFor(w, edge)
    .map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(2)} ${p.y.toFixed(2)}`)
    .join(' ');
}
export function metroPosition(w: World, actor: Actor, time: number) {
  const leg = actor.journey[0];
  if (!leg || time < leg.depart) return w.stations[actor.station];
  const edge = w.edges.find(
    (e) =>
      e.line === leg.line &&
      e.kind === leg.kind &&
      ((e.a === leg.from && e.b === leg.to) || (e.b === leg.from && e.a === leg.to)),
  );
  if (!edge) return w.stations[actor.station];
  const points = [...pointsFor(w, edge)];
  if (edge.a !== leg.from) points.reverse();
  const lengths = points.slice(1).map((p, i) => Math.hypot(p.x - points[i].x, p.y - points[i].y));
  let remaining = journeyProgress(leg, time) * lengths.reduce((sum, length) => sum + length, 0);
  for (let i = 0; i < lengths.length; i++) {
    if (remaining <= lengths[i] || i === lengths.length - 1) {
      const t = Math.min(1, remaining / (lengths[i] || 1));
      return {
        x: (points[i].x + (points[i + 1].x - points[i].x) * t - 16) / 6,
        y: (points[i].y + (points[i + 1].y - points[i].y) * t - 24) / 5.1,
      };
    }
    remaining -= lengths[i];
  }
  return w.stations[actor.station];
}
export function metroLandscape(w: World) {
  const lake = w.landmarks.find((l) => l.kind === 'lake');
  return `<g class="atlas-landscape metro-landscape" aria-hidden="true"><rect width="650" height="550" fill="#fcfbf6"/><path d="M565 0h85v550h-71l-16-61 11-65-17-74 12-66-15-71 14-63-17-75Z" fill="#dceef0"/><path d="M-10 230l57-26 62 0 99 62h65l83-51h93l124 50" fill="none" stroke="#e1eff0" stroke-width="13"/><path d="M565 0l-14 75 17 75-14 63 15 71-12 66 17 74-11 65 16 61" fill="none" stroke="#bad7da" stroke-width="1"/>${lake ? `<ellipse cx="${mapX(lake.x)}" cy="${mapY(lake.y)}" rx="29" ry="17" fill="#dceef0"/>` : ''}<text x="609" y="285" transform="rotate(90 609 285)" class="map-sea">THE PATIENT SEA</text><path d="M18 49H632" stroke="#c8cec8"/><text x="18" y="29" class="metro-heading">REGIONAL TRANSIT</text><text x="632" y="29" text-anchor="end" class="metro-caption">${w.stations.length} STATIONS</text><path d="M18 511H632" stroke="#c8cec8"/><text x="632" y="532" text-anchor="end" class="metro-caption">N ↑ · DIAGRAM / NOT TO SCALE</text></g>`;
}
const lineLabelCache = new WeakMap<World, { line: number; x: number; y: number }[]>();
export function metroLineLabels(w: World) {
  const cached = lineLabelCache.get(w);
  if (cached) return cached;
  const labels = stationLabels(w);
  const placed: { line: number; x: number; y: number }[] = [];
  for (const line of [...new Set(w.edges.filter((e) => e.line < 4).map((e) => e.line))]) {
    const options = w.edges
      .filter((e) => e.line === line)
      .flatMap((edge) => {
        const points = pointsFor(w, edge);
        return points.slice(1).flatMap((end, i) =>
          [0.35, 0.5, 0.65].map((t) => {
            const start = points[i];
            const p = { line, x: start.x + (end.x - start.x) * t, y: start.y + (end.y - start.y) * t };
            const nodes = w.stations.reduce(
              (sum, st) => sum + Math.max(0, 30 - Math.hypot(mapX(st.x) - p.x, mapY(st.y) - p.y)),
              0,
            );
            const text = w.stations.reduce((sum, st) => {
              const label = labels.get(st.id)!;
              return (
                sum +
                (Math.abs(p.x - label.x) < st.name.length * 3.3 + 15 && Math.abs(p.y - label.y + 5) < 19
                  ? 100
                  : 0)
              );
            }, 0);
            const badges = placed.some((other) => Math.hypot(other.x - p.x, other.y - p.y) < 30) ? 100 : 0;
            return { ...p, score: nodes + text + badges };
          }),
        );
      })
      .sort((a, b) => a.score - b.score);
    if (options[0]) placed.push(options[0]);
  }
  lineLabelCache.set(w, placed);
  return placed;
}
const landscapes = new WeakMap<World, string>();
export function landscape(w: World) {
  const cached = landscapes.get(w);
  if (cached) return cached;
  const rng = { rng: hash(w.seed + ':atlas') };
  const n = (min: number, max: number) => min + random(rng) * (max - min);
  const blob = (x: number, y: number, rx: number, ry: number) => {
    const points = Array.from({ length: 12 }, (_, i) => {
      const angle = (i * Math.PI) / 6,
        scale = n(0.8, 1.15);
      return [x + Math.cos(angle) * rx * scale, y + Math.sin(angle) * ry * scale];
    });
    return (
      points
        .map((p, i) => {
          const next = points[(i + 1) % points.length];
          return `${i ? 'Q' : 'M'}${i ? p.join(' ') + ' ' : ''}${(p[0] + next[0]) / 2} ${(p[1] + next[1]) / 2}`;
        })
        .join(' ') +
      `Q${points[0].join(' ')} ${(points[0][0] + points[1][0]) / 2} ${(points[0][1] + points[1][1]) / 2}Z`
    );
  };
  let terrain = '';
  // Broad quiet washes establish the land; detail follows each settlement's biome.
  for (let i = 0; i < 14; i++)
    terrain += `<path d="${blob(n(20, 510), n(20, 520), n(45, 100), n(25, 65))}" fill="${['#dce4c5', '#e1dfbf', '#cfdcbb', '#e7e3ca'][i % 4]}" opacity=".65"/>`;
  for (const station of w.stations) {
    const x = mapX(station.x),
      y = mapY(station.y);
    if (station.kind === 'forest') {
      terrain += `<path d="${blob(x, y, 42, 32)}" fill="#bfd0ad" opacity=".65"/>`;
      for (let i = 0; i < 12; i++) {
        const tx = x + n(-35, 35),
          ty = y + n(-26, 26),
          h = n(5, 10);
        terrain += `<path d="M${tx} ${ty - h}l${-h / 2} ${h}h${h}Z" fill="#78977c" opacity=".55"/>`;
      }
    } else if (station.kind === 'hill') {
      for (let i = 0; i < 3; i++)
        terrain += `<path d="${blob(x, y, 24 + i * 9, 15 + i * 7)}" fill="none" stroke="#a6b394" stroke-width=".8" opacity=".45"/>`;
    } else if (station.kind === 'rural') {
      for (let i = 0; i < 4; i++)
        terrain += `<path d="M${x - 28} ${y - 18 + i * 7}q28 -10 56 -1" fill="none" stroke="#b7b98e" opacity=".5"/>`;
    }
  }
  const coast = Array.from({ length: 8 }, (_, i) => ({ x: n(534, 554), y: i * 85 - 20 }));
  const coastPath = coast
    .map((p, i) => (i ? `Q${p.x - 16} ${p.y - 42} ${p.x} ${p.y}` : `M${p.x} ${p.y}`))
    .join(' ');
  const riverY = n(200, 295);
  const river = `M-10 ${riverY}C100 ${riverY - 90} 160 ${riverY + 80} 265 ${riverY + 10}S430 ${riverY - 45} 548 ${riverY + 22}`;
  let water = `<path d="${coastPath}H660V-20Z" fill="#99bfc2" stroke="#6e9f9f" stroke-width="1.5"/><path d="${coastPath}" transform="translate(9 0)" fill="none" stroke="#d5e7da" stroke-width="3"/><path d="${river}" fill="none" stroke="#a6c9c5" stroke-width="8"/><path d="${river}" fill="none" stroke="#d8e7d8" stroke-width="2"/>`;
  for (const feature of w.landmarks.filter((l) => l.kind === 'lake'))
    water += `<path d="${blob(mapX(feature.x), mapY(feature.y), n(28, 38), n(18, 26))}" fill="#99bfc2" stroke="#719c9b" stroke-width="1.5"/>`;
  let waves = '';
  for (let i = 0; i < 18; i++) {
    const x = n(576, 630),
      y = n(25, 525);
    waves += `<path d="M${x} ${y}q5 3 10 0t10 0" fill="none" stroke="#d4e6da" stroke-width="1" opacity=".7"/>`;
  }
  const result = `<g class="atlas-landscape" aria-hidden="true"><rect width="650" height="550" fill="#eeead6"/>${terrain}${water}${waves}<rect x="9" y="9" width="632" height="532" rx="12" fill="none" stroke="#627e7040"/><text x="605" y="250" transform="rotate(90 605 250)" class="map-sea">THE PATIENT SEA</text></g>`;
  landscapes.set(w, result);
  return result;
}
const labelCache = new WeakMap<World, Map<number, { x: number; y: number; anchor: string }>>();
export function stationLabels(w: World) {
  const cached = labelCache.get(w);
  if (cached) return cached;
  const occupied = w.landmarks.map((l) => ({
    x: mapX(l.x) - l.name.length * 2.8,
    y: mapY(l.y) - 26,
    width: l.name.length * 5.6,
  }));
  const result = new Map(
    w.stations.map((station) => {
      const width = station.name.length * 6.6;
      const options = [
        { dx: 0, dy: 22 },
        { dx: 0, dy: -13 },
        { dx: width / 2 + 12, dy: 4 },
        { dx: -width / 2 - 12, dy: 4 },
        { dx: 0, dy: 32 },
        { dx: 0, dy: -26 },
        { dx: width / 2 + 14, dy: 22 },
        { dx: -width / 2 - 14, dy: 22 },
        { dx: width / 2 + 14, dy: -15 },
        { dx: -width / 2 - 14, dy: -15 },
      ];
      const scored = options
        .map((option) => {
          const x = mapX(station.x) + option.dx - width / 2,
            y = mapY(station.y) + option.dy - 11;
          const overlaps = occupied.filter(
            (box) => x < box.x + box.width + 5 && x + width + 5 > box.x && y < box.y + 18 && y + 18 > box.y,
          ).length;
          const nodes = w.stations.filter(
            (other) =>
              other.id !== station.id &&
              mapX(other.x) + 10 > x &&
              mapX(other.x) - 10 < x + width &&
              mapY(other.y) + 10 > y &&
              mapY(other.y) - 10 < y + 18,
          ).length;
          const railCrossings = w.edges.reduce((sum, edge) => {
            const points = pointsFor(w, edge);
            return (
              sum +
              points.slice(1).filter((end, i) => {
                const start = points[i];
                // Sample the segment inside the label's padded rectangle.
                for (let t = 0; t <= 1; t += 0.1) {
                  const px = start.x + (end.x - start.x) * t,
                    py = start.y + (end.y - start.y) * t;
                  if (px > x - 3 && px < x + width + 3 && py > y - 2 && py < y + 15) return true;
                }
                return false;
              }).length
            );
          }, 0);
          return {
            ...option,
            x,
            y,
            score:
              overlaps * 100 +
              nodes * 100 +
              railCrossings * 8 +
              (x < 8 || x + width > 638 || y < 54 || y > 491 ? 1000 : 0),
          };
        })
        .sort((a, b) => a.score - b.score);
      const best = scored[0];
      occupied.push({ x: best.x, y: best.y, width });
      return [station.id, { x: mapX(station.x) + best.dx, y: mapY(station.y) + best.dy, anchor: 'middle' }];
    }),
  );
  labelCache.set(w, result);
  return result;
}
