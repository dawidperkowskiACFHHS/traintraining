import type { Town, Building } from './types';

export const ORBITAL_DECK_VERSION = 2;
export const trainingTerminal = (town: Town) => ({ x: town.platform.x + 3, y: town.platform.y });

/** The pressure hull is one closed, chamfered envelope. Coordinates are movement cells. */
export function orbitalEnvelope(x: number, y: number) {
  if (y < 3 || y > 40) return false;
  const cut = Math.max(0, 6 - (y - 3), 6 - (40 - y));
  return x >= 9 + cut && x <= 50 - cut;
}

export function orbitalDeck(): Town {
  const width = 60,
    height = 44,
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
  // Room partitions join the outer hull; their openings are actual gaps in collision.
  rect(26, 4, 1, 32, 7);
  rect(34, 4, 1, 32, 7);
  rect(9, 14, 18, 1, 7);
  rect(9, 24, 18, 1, 7);
  rect(9, 35, 18, 1, 7);
  rect(34, 20, 17, 1, 7);
  rect(34, 35, 17, 1, 7);
  for (const [x, y] of [
    [26, 10],
    [26, 19],
    [26, 29],
    [34, 12],
    [34, 27],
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
    room(9, 3, 17, 11, 'library', 27.5, 10.5, 24.5, 10.5),
    room(9, 14, 17, 10, 'mall', 27.5, 19.5, 24.5, 19.5),
    room(9, 24, 17, 11, 'home', 27.5, 29.5, 24.5, 29.5),
    room(34, 3, 17, 17, 'cafe', 33.5, 12.5, 36.5, 12.5),
    room(34, 20, 17, 15, 'home', 33.5, 27.5, 36.5, 27.5),
  ];
  const props: Town['props'] = [];
  const fixture = (kind: string, x: number, y: number, w = 1, h = 1) => {
    props.push({ kind: 'station-' + kind, x, y, w, h });
    rect(x, y, w, h, 3);
  };
  // Archive banks, a reading island and local filing stations.
  for (const x of [13, 14, 15, 20, 21, 22]) fixture('shelf', x, 7);
  for (const x of [13, 14, 18, 19]) fixture('shelf', x, 11);
  fixture('rack', 13, 9, 2, 1);
  fixture('rack', 20, 9, 2, 1);
  fixture('desk', 21, 11, 3, 2);
  fixture('chair', 21, 13);
  fixture('chair', 24, 12);
  fixture('computer', 23, 7);
  fixture('plant', 11, 12);
  // Four distinct pallet bays, connected by clear loading aisles.
  for (const [x, y] of [
    [12, 16],
    [18, 16],
    [12, 20],
    [20, 21],
  ])
    fixture('container', x, y, 2, 2);
  fixture('bench', 22, 21, 3, 1);
  fixture('locker', 23, 17);
  fixture('rack', 16, 22, 2, 1);
  // Compact sleeping alcoves and a shared mess, rather than beds in a hangar.
  rect(16, 25, 1, 4, 7);
  rect(10, 29, 7, 1, 7);
  rect(16, 27, 1, 3, 4);
  rect(19, 25, 1, 4, 7);
  rect(19, 29, 7, 1, 7);
  rect(21, 29, 1, 1, 4);
  rect(24, 29, 2, 1, 4);
  for (const [x, y] of [
    [12, 26],
    [12, 31],
    [21, 26],
  ])
    fixture('bed', x, y);
  for (const [x, y] of [
    [14, 26],
    [14, 31],
    [23, 26],
  ])
    fixture('locker', x, y);
  fixture('table', 19, 32, 3, 2);
  fixture('chair', 18, 32);
  fixture('chair', 22, 32);
  fixture('chair', 19, 31);
  fixture('chair', 21, 31);
  fixture('plant', 24, 33);
  // Operations is organized around a large shared planning island.
  for (const x of [37, 41, 45]) {
    fixture('computer', x, 7);
    fixture('chair', x, 9);
  }
  fixture('chart', 39, 12, 4, 3);
  for (const [x, y] of [
    [38, 12],
    [38, 14],
    [43, 12],
    [43, 14],
    [40, 15],
    [42, 15],
  ])
    fixture('chair', x, y);
  fixture('locker', 46, 16);
  fixture('rack', 36, 17, 2, 1);
  fixture('plant', 35, 6);
  fixture('plant', 47, 6);
  // The workshop has fabrication, generation and repair stations, each with working space.
  fixture('fabricator', 37, 23, 2, 2);
  fixture('generator', 44, 23, 2, 2);
  fixture('generator', 44, 29, 2, 2);
  fixture('bench', 37, 29, 4, 2);
  fixture('rack', 37, 32, 2, 1);
  fixture('locker', 47, 31);
  fixture('locker', 47, 32);
  fixture('rack', 41, 23, 1, 2);
  // Concourse service niches keep the middle three cells open from dock to observation.
  fixture('seat', 27, 7);
  fixture('plant', 33, 7);
  fixture('locker', 27, 14);
  fixture('seat', 32, 16);
  fixture('plant', 33, 16);
  fixture('computer', 27, 22);
  fixture('seat', 27, 32);
  fixture('plant', 27, 31);
  fixture('locker', 33, 31);
  // The boarding lounge has grouped seats and a local orientation console.
  for (const x of [23, 24, 37, 38]) fixture('seat', x, 37);
  fixture('plant', 22, 37);
  fixture('plant', 39, 37);
  fixture('terminal', 33, 35);
  const cover = [
    { kind: 'crate' as const, x: 27.5, y: 17.5, hide: { x: 28.5, y: 17.5 } },
    { kind: 'crate' as const, x: 33.5, y: 24.5, hide: { x: 32.5, y: 24.5 } },
    { kind: 'crate' as const, x: 18.5, y: 21.5, hide: { x: 19.5, y: 21.5 } },
    { kind: 'crate' as const, x: 40.5, y: 32.5, hide: { x: 41.5, y: 32.5 } },
  ];
  for (const c of cover) {
    tiles[Math.floor(c.y) * width + Math.floor(c.x)] = 10;
    props.push({ kind: 'station-crate', x: Math.floor(c.x), y: Math.floor(c.y), w: 1, h: 1 });
  }
  const platform = { x: 30.5, y: 36.5 };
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
      { x: 30.5, y: 6.5 },
      { x: 30.5, y: 20.5 },
      ...buildings.map((b) => b.interior),
      ...cover.map((c) => c.hide),
    ],
    attraction: { x: 24.5, y: 10.5 },
    bridge: { x: 30.5, y: 20.5 },
    bench: { x: 23.5, y: 36.5 },
    scenic: { x: 30.5, y: 6.5 },
    features: [
      { id: 'space-locker', kind: 'wardrobe', label: 'Cargo locker', x: 23.5, y: 18.5, building: 1 },
      { id: 'space-berth', kind: 'changing', label: 'Crew privacy berth', x: 13.5, y: 32.5, building: 2 },
      {
        id: 'space-counter',
        kind: 'counter',
        label: 'Operations console cover',
        x: 40.5,
        y: 15.5,
        building: 3,
      },
      { id: 'space-lights', kind: 'lights', label: 'Compartment lighting', x: 24.5, y: 7.5, building: 0 },
    ],
  };
}
