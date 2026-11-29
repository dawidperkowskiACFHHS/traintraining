import type { Town, Building } from './types';

export const ORBITAL_DECK_VERSION = 3;
export const trainingTerminal = (town: Town) => ({ x: town.platform.x + 3, y: town.platform.y });

/** A closed, chamfered pressure hull. Coordinates are movement cells. */
export function orbitalEnvelope(x: number, y: number) {
  if (y < 3 || y > 36) return false;
  const cut = Math.max(0, 5 - (y - 3), 5 - (36 - y));
  return x >= 9 + cut && x <= 45 - cut;
}
export function orbitalDeck(): Town {
  const width = 56,
    height = 40,
    tiles = Array<number>(width * height).fill(7);
  const rect = (x: number, y: number, w: number, h: number, value: number) => {
    for (let yy = y; yy < y + h; yy++)
      for (let xx = x; xx < x + w; xx++) if (orbitalEnvelope(xx, yy)) tiles[yy * width + xx] = value;
  };
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      if (!orbitalEnvelope(x, y)) continue;
      const edge = [
        [0, -1],
        [1, 0],
        [0, 1],
        [-1, 0],
      ].some(([dx, dy]) => !orbitalEnvelope(x + dx, y + dy));
      tiles[y * width + x] = edge ? 7 : 0;
    }
  rect(24, 4, 1, 29, 7);
  rect(30, 4, 1, 29, 7);
  for (const y of [13, 22, 32]) rect(9, y, 16, 1, 7);
  for (const y of [18, 32]) rect(30, y, 16, 1, 7);
  for (const [x, y] of [
    [24, 9],
    [24, 17],
    [24, 26],
    [30, 11],
    [30, 24],
  ])
    rect(x, y, 1, 2, 4);
  const room = (
    x: number,
    y: number,
    w: number,
    h: number,
    kind: string,
    dx: number,
    dy: number,
    ix: number,
    iy: number,
  ): Building => ({ x, y, w, h, kind, roof: 0, door: { x: dx, y: dy }, interior: { x: ix, y: iy } });
  const buildings = [
    room(9, 3, 15, 10, 'library', 25.5, 9.5, 22.5, 9.5),
    room(9, 13, 15, 9, 'mall', 25.5, 17.5, 22.5, 17.5),
    room(9, 22, 15, 10, 'home', 25.5, 26.5, 22.5, 26.5),
    room(30, 3, 16, 15, 'cafe', 29.5, 11.5, 32.5, 11.5),
    room(30, 18, 16, 14, 'home', 29.5, 24.5, 32.5, 24.5),
  ];
  const props: Town['props'] = [];
  const fixture = (kind: string, x: number, y: number, w = 1, h = 1) => {
    props.push({ kind: 'station-' + kind, x, y, w, h });
    rect(x, y, w, h, 3);
  };
  // Reading banks and a compact desk leave a loop through the archive.
  for (const x of [12, 13, 14, 18, 19, 20]) fixture('shelf', x, 6);
  for (const x of [12, 13, 17, 18]) fixture('shelf', x, 10);
  fixture('rack', 12, 8, 2, 1);
  fixture('rack', 18, 8, 2, 1);
  fixture('desk', 19, 10, 3, 1);
  fixture('chair', 20, 11);
  fixture('chair', 22, 10);
  fixture('computer', 21, 6);
  fixture('plant', 10, 11);
  fixture('wire-bin', 22, 6);
  fixture('noticeboard', 10, 9);
  // Pallet bays frame clear loading aisles and a real salvage station.
  for (const [x, y] of [
    [11, 15],
    [17, 15],
    [11, 19],
    [20, 19],
  ])
    fixture('container', x, y, 2, 2);
  fixture('bench', 17, 20, 3, 1);
  fixture('locker', 21, 14);
  fixture('rack', 14, 20, 2, 1);
  fixture('alloy-bin', 14, 15);
  fixture('oxygen', 10, 17);
  // Three sleeping alcoves, a shared table, and a galley.
  rect(15, 23, 1, 4, 7);
  rect(10, 27, 6, 1, 7);
  rect(15, 25, 1, 3, 4);
  rect(18, 23, 1, 4, 7);
  rect(18, 27, 6, 1, 7);
  rect(20, 27, 1, 1, 4);
  rect(22, 27, 2, 1, 4);
  for (const [x, y] of [
    [11, 24],
    [11, 29],
    [20, 24],
  ])
    fixture('bed', x, y);
  for (const [x, y] of [
    [13, 24],
    [13, 29],
    [22, 24],
  ])
    fixture('locker', x, y);
  fixture('table', 17, 29, 3, 2);
  for (const [x, y] of [
    [16, 29],
    [20, 29],
    [18, 28],
    [19, 28],
  ])
    fixture('chair', x, y);
  fixture('plant', 22, 30);
  fixture('galley', 10, 30);
  fixture('noticeboard', 21, 23);
  // A planning island and compact workstations give operations its own silhouette.
  for (const x of [33, 37, 41]) {
    fixture('computer', x, 6);
    fixture('chair', x, 8);
  }
  fixture('chart', 34, 10, 4, 2);
  for (const [x, y] of [
    [33, 10],
    [33, 11],
    [39, 10],
    [39, 11],
    [35, 12],
    [37, 12],
  ])
    fixture('chair', x, y);
  fixture('locker', 42, 14);
  fixture('rack', 32, 15, 2, 1);
  fixture('plant', 31, 6);
  fixture('plant', 43, 8);
  fixture('oxygen', 43, 15);
  fixture('noticeboard', 40, 15);
  // Fabrication bays and a labeled assembly bench.
  fixture('fabricator', 33, 20, 2, 2);
  fixture('generator', 40, 20, 2, 2);
  fixture('generator', 40, 27, 2, 2);
  fixture('workbench', 33, 26, 4, 2);
  fixture('rack', 33, 29, 2, 1);
  fixture('locker', 43, 28);
  fixture('locker', 43, 29);
  fixture('rack', 37, 20, 1, 2);
  fixture('toolboard', 38, 30);
  fixture('oxygen', 43, 23);
  // Five-cell concourse; its central walking line stays clear.
  fixture('seat', 25, 7);
  fixture('plant', 29, 7);
  fixture('locker', 25, 12);
  fixture('seat', 29, 15);
  fixture('computer', 25, 20);
  fixture('seat', 25, 29);
  fixture('plant', 25, 28);
  fixture('locker', 29, 28);
  for (const x of [21, 22, 33, 34]) fixture('seat', x, 34);
  fixture('plant', 20, 34);
  fixture('plant', 35, 34);
  fixture('terminal', 30, 32);
  const cover = [
    { kind: 'crate' as const, x: 25.5, y: 15.5, hide: { x: 26.5, y: 15.5 } },
    { kind: 'crate' as const, x: 29.5, y: 21.5, hide: { x: 28.5, y: 21.5 } },
    { kind: 'crate' as const, x: 17.5, y: 19.5, hide: { x: 18.5, y: 19.5 } },
    { kind: 'crate' as const, x: 37.5, y: 29.5, hide: { x: 37.5, y: 30.5 } },
  ];
  for (const c of cover) {
    tiles[Math.floor(c.y) * width + Math.floor(c.x)] = 10;
    props.push({ kind: 'station-crate', x: Math.floor(c.x), y: Math.floor(c.y), w: 1, h: 1 });
  }
  const platform = { x: 27.5, y: 33.5 };
  return {
    width,
    height,
    tiles,
    buildings,
    props,
    cover,
    platform,
    spots: [
      platform,
      { x: 27.5, y: 5.5 },
      { x: 27.5, y: 18.5 },
      ...buildings.map((b) => b.interior),
      ...cover.map((c) => c.hide),
    ],
    attraction: { x: 22.5, y: 9.5 },
    bridge: { x: 27.5, y: 18.5 },
    bench: { x: 21.5, y: 33.5 },
    scenic: { x: 27.5, y: 5.5 },
    features: [
      { id: 'space-locker', kind: 'wardrobe', label: 'Cargo locker', x: 21.5, y: 15.5, building: 1 },
      { id: 'space-berth', kind: 'changing', label: 'Crew privacy berth', x: 12.5, y: 29.5, building: 2 },
      {
        id: 'space-counter',
        kind: 'counter',
        label: 'Operations console cover',
        x: 36.5,
        y: 12.5,
        building: 3,
      },
      { id: 'space-lights', kind: 'lights', label: 'Compartment lighting', x: 22.5, y: 8.5, building: 0 },
      { id: 'space-alloy', kind: 'salvage', label: 'Cargo alloy bin', x: 14.5, y: 16.5, building: 1 },
      { id: 'space-wire', kind: 'salvage', label: 'Archive wire drawer', x: 22.5, y: 7.5, building: 0 },
      {
        id: 'space-workbench',
        kind: 'workbench',
        label: 'Workshop assembly bench',
        x: 34.5,
        y: 25.5,
        building: 4,
      },
      {
        id: 'space-hatch-cargo',
        kind: 'gate',
        label: 'Maintenance hatch',
        x: 16.5,
        y: 21.5,
        building: 1,
        passage: { x: 16.5, y: 22.5 },
        outside: { x: 16.5, y: 23.5 },
      },
      {
        id: 'space-hatch-crew',
        kind: 'gate',
        label: 'Maintenance hatch',
        x: 16.5,
        y: 23.5,
        building: 2,
        passage: { x: 16.5, y: 22.5 },
        outside: { x: 16.5, y: 21.5 },
      },
    ],
  };
}
