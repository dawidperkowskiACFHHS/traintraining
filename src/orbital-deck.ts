import type { Town, Building } from './types';
import { varyStationLayout } from './station-layout';
import { hash } from './random';

export const ORBITAL_DECK_VERSION = 7;
export const trainingTerminal = (town: Town) => {
  const terminal = town.props.find((p) => p.kind === 'station-terminal');
  return terminal
    ? { x: terminal.x + 0.5, y: terminal.y + 1.5 }
    : { x: town.platform.x + 3, y: town.platform.y };
};
export const deckHullContains = (t: Town, x: number, y: number) =>
  x >= 0 &&
  y >= 0 &&
  x < t.width &&
  y < t.height &&
  (t.hull ? !!t.hull[y * t.width + x] : orbitalEnvelope(x, y));

/** A closed, chamfered pressure hull. Coordinates are movement cells. */
export function orbitalEnvelope(x: number, y: number) {
  if (y < 3 || y > 32) return false;
  const cut = Math.max(0, 4 - (y - 3), 4 - (32 - y));
  return x >= 11 + cut && x <= 43 - cut;
}
export function orbitalDeck(station = 0, seed = ''): Town {
  const width = 56,
    height = 36,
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
  rect(24, 4, 1, 25, 7);
  rect(30, 4, 1, 25, 7);
  for (const y of [13, 21, 28]) rect(11, y, 14, 1, 7);
  for (const y of [17, 28]) rect(30, y, 14, 1, 7);
  for (const [x, y] of [
    [24, 9],
    [24, 17],
    [24, 25],
    [30, 11],
    [30, 23],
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
    room(11, 3, 13, 10, 'library', 25.5, 9.5, 22.5, 9.5),
    room(11, 13, 13, 8, 'mall', 25.5, 17.5, 22.5, 17.5),
    room(11, 21, 13, 7, 'home', 25.5, 25.5, 22.5, 25.5),
    room(30, 3, 13, 14, 'cafe', 29.5, 11.5, 32.5, 11.5),
    room(30, 17, 13, 11, 'home', 29.5, 23.5, 32.5, 23.5),
  ];
  const props: Town['props'] = [];
  const fixture = (kind: string, x: number, y: number, w = 1, h = 1) => {
    props.push({ kind: 'station-' + kind, x, y, w, h });
    rect(x, y, w, h, 3);
  };
  // Archive: paired reading banks, a working desk and a reachable parts drawer.
  for (const x of [13, 14, 18, 19]) fixture('shelf', x, 6);
  for (const x of [13, 14, 17, 18]) fixture('shelf', x, 10);
  fixture('planter', 13, 8, 2, 1);
  fixture('desk', 19, 9, 3, 1);
  fixture('chair', 20, 10);
  fixture('computer', 21, 6);
  fixture('wire-bin', 22, 6);
  fixture('noticeboard', 12, 9);
  fixture('plant', 16, 7);
  // Cargo: compact pallet groups leave a central service aisle to the shared hatch.
  for (const [x, y] of [
    [12, 15],
    [17, 15],
    [12, 18],
    [20, 18],
  ])
    fixture('container', x, y, 2, 2);
  fixture('bench', 17, 19, 2, 1);
  fixture('locker', 21, 14);
  fixture('rack', 14, 18, 2, 1);
  fixture('alloy-bin', 14, 15);
  fixture('oxygen', 12, 14);
  fixture('dolly', 18, 14, 2, 1);
  // Crew: three body-length berths and a shared galley, rather than empty alcoves.
  rect(17, 22, 1, 3, 7);
  for (const [x, y] of [
    [12, 23],
    [19, 23],
    [12, 26],
  ])
    fixture('bed', x, y, 2, 1);
  fixture('locker', 15, 23);
  fixture('locker', 22, 23);
  fixture('table', 19, 25, 3, 2);
  fixture('chair', 18, 26);
  fixture('galley', 15, 26);
  fixture('noticeboard', 22, 22);
  // Operations: a planning island and a nearby dispatch station.
  fixture('chart', 33, 8, 4, 2);
  fixture('chair', 32, 9);
  fixture('chair', 37, 9);
  fixture('chair', 34, 11);
  fixture('chair', 36, 11);
  fixture('desk', 38, 12, 3, 1);
  fixture('computer', 39, 13);
  fixture('chair', 38, 13);
  fixture('rack', 32, 14, 2, 1);
  fixture('plant', 32, 6);
  fixture('oxygen', 41, 13);
  fixture('noticeboard', 40, 6);
  // Workshop: fabrication and repair bays share stores, tools and an assembly project.
  fixture('fabricator', 33, 19, 2, 2);
  fixture('generator', 39, 19, 2, 2);
  fixture('rack', 36, 19, 1, 2);
  fixture('repair', 38, 23, 2, 2);
  fixture('workbench', 33, 23, 4, 2);
  fixture('toolboard', 37, 25);
  fixture('locker', 41, 25);
  fixture('oxygen', 41, 22);
  fixture('wire-spool', 32, 24);
  fixture('rack', 34, 26, 2, 1);
  fixture('dolly', 37, 26, 2, 1);
  // Edge equipment breaks the corridor into short, recognizable destinations.
  fixture('seat', 25, 7);
  fixture('plant', 29, 7);
  fixture('locker', 25, 12);
  fixture('computer', 29, 15);
  fixture('seat', 25, 20);
  fixture('plant', 29, 27);
  for (const x of [23, 24, 32, 33]) fixture('seat', x, 30);
  fixture('terminal', 30, 28);
  // Chairs face their nearest work surface, rather than repeating one front-facing icon.
  for (const chair of props.filter((p) => p.kind === 'station-chair')) {
    // The planning island owns its surrounding chairs even beside the dispatch desk.
    if ([33, 39].includes(chair.x) && [10, 11].includes(chair.y)) {
      chair.facing = chair.x === 33 ? 1 : 3;
      continue;
    }
    if ([35, 37].includes(chair.x) && chair.y === 12) {
      chair.facing = 0;
      continue;
    }
    const table = props
      .filter((p) => ['station-chart', 'station-table', 'station-desk', 'station-computer'].includes(p.kind))
      .sort(
        (a, b) =>
          Math.hypot(a.x + (a.w ?? 1) / 2 - chair.x - 0.5, a.y + (a.h ?? 1) / 2 - chair.y - 0.5) -
          Math.hypot(b.x + (b.w ?? 1) / 2 - chair.x - 0.5, b.y + (b.h ?? 1) / 2 - chair.y - 0.5),
      )[0];
    if (!table) continue;
    const dx = table.x + (table.w ?? 1) / 2 - chair.x - 0.5;
    const dy = table.y + (table.h ?? 1) / 2 - chair.y - 0.5;
    chair.facing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : dy > 0 ? 2 : 0;
  }
  const cover = [
    { kind: 'crate' as const, x: 25.5, y: 15.5, hide: { x: 26.5, y: 15.5 } },
    { kind: 'crate' as const, x: 29.5, y: 21.5, hide: { x: 28.5, y: 21.5 } },
    { kind: 'crate' as const, x: 19.5, y: 17.5, hide: { x: 18.5, y: 17.5 } },
    { kind: 'crate' as const, x: 40.5, y: 26.5, hide: { x: 39.5, y: 26.5 } },
  ];
  for (const c of cover) {
    tiles[Math.floor(c.y) * width + Math.floor(c.x)] = 10;
    props.push({ kind: 'station-crate', x: Math.floor(c.x), y: Math.floor(c.y), w: 1, h: 1 });
  }
  // Later stations introduce cross-compartment routes and different dock approaches.
  const variant = seed ? hash(`${seed}:connections:${station}`) % 4 : station % 4;
  const doors: NonNullable<Town['doors']> = buildings.map((b, i) => ({
    id: `compartment-${i}`,
    x: i < 3 ? 24 : 30,
    y: Math.floor(b.door.y),
    axis: 'y',
    length: 2,
    kind: 'door',
    openness: 0,
    holdUntil: 0,
  }));
  if (variant >= 1) {
    rect(15, 13, 2, 1, 4);
    doors.push({
      id: 'archive-cargo',
      x: 15,
      y: 13,
      axis: 'x',
      length: 2,
      kind: 'door',
      openness: 0,
      holdUntil: 0,
    });
  }
  if (variant >= 2) {
    rect(36, 17, 2, 1, 4);
    doors.push({
      id: 'operations-workshop',
      x: 36,
      y: 17,
      axis: 'x',
      length: 2,
      kind: 'door',
      openness: 0,
      holdUntil: 0,
    });
    // A staggered bulkhead makes a dogleg in the central route without a dead end.
    rect(25, 23, 3, 1, 7);
  }
  if (variant === 3) {
    rect(20, 21, 2, 1, 4);
    doors.push({
      id: 'cargo-crew',
      x: 20,
      y: 21,
      axis: 'x',
      length: 2,
      kind: 'door',
      openness: 0,
      holdUntil: 0,
    });
    rect(28, 16, 2, 1, 7);
  }
  const platform = { x: variant === 1 ? 22.5 : variant >= 2 ? 33.5 : 27.5, y: 29.5 };
  if (variant !== 0) {
    const x = Math.floor(platform.x) - 1;
    rect(x, 28, 3, 1, 4);
    doors.push({
      id: 'dock-approach',
      x,
      y: 28,
      axis: 'x',
      length: 3,
      kind: 'door',
      openness: 0,
      holdUntil: 0,
    });
  }
  // The assignment terminal always stays beside the live boarding pad.
  const terminal = props.find((p) => p.kind === 'station-terminal')!;
  rect(terminal.x, terminal.y, 1, 1, 0);
  terminal.x = platform.x + 2.5;
  terminal.y = platform.y - 1.5;
  rect(terminal.x, terminal.y, 1, 1, 3);
  doors.push({
    id: 'dock-airlock',
    x: Math.floor(platform.x) - 1,
    y: 31,
    axis: 'x',
    length: 3,
    kind: 'airlock',
    openness: 0,
    holdUntil: 0,
  });
  return varyStationLayout(
    {
      width,
      height,
      tiles,
      hull: tiles.map((_, i) => (orbitalEnvelope(i % width, Math.floor(i / width)) ? 1 : 0)),
      buildings,
      props,
      doors,
      cover,
      platform,
      spots: [
        { ...platform },
        { x: 27.5, y: 5.5 },
        { x: 27.5, y: 18.5 },
        ...buildings.map((b) => b.interior),
        ...cover.map((c) => c.hide),
      ],
      attraction: { x: 22.5, y: 9.5 },
      bridge: { x: 27.5, y: 18.5 },
      bench: { x: 24.5, y: 29.5 },
      scenic: { x: 27.5, y: 5.5 },
      features: [
        {
          id: 'space-training-suite',
          kind: 'equipment',
          label: 'ORRbit orientation computer',
          x: 28.5,
          y: 15.5,
        },
        {
          id: 'space-training-library',
          kind: 'equipment',
          label: 'Knowledge Library · practice brief A-104',
          x: 21.5,
          y: 7.5,
          building: 0,
        },
        {
          id: 'space-training-iccm',
          kind: 'equipment',
          label: 'ICCM practice computer · referral handoff',
          x: 39.5,
          y: 14.5,
          building: 3,
        },
        {
          id: 'space-fabricator',
          kind: 'equipment',
          label: 'Fabricator noise cycle',
          x: 33.5,
          y: 21.5,
          building: 4,
        },
        {
          id: 'space-repair',
          kind: 'equipment',
          label: 'Shuttle relay repair stand',
          x: 38.5,
          y: 25.5,
          building: 4,
        },
        {
          id: 'space-galley',
          kind: 'equipment',
          label: 'Galley refreshment dispenser',
          x: 15.5,
          y: 25.5,
          building: 2,
        },
        {
          id: 'space-ops-lights',
          kind: 'lights',
          label: 'Operations wall switch',
          x: 31.5,
          y: 10.5,
          building: 3,
        },
        { id: 'space-locker', kind: 'wardrobe', label: 'Cargo locker', x: 21.5, y: 15.5, building: 1 },
        { id: 'space-berth', kind: 'changing', label: 'Crew privacy berth', x: 12.5, y: 25.5, building: 2 },
        {
          id: 'space-counter',
          kind: 'counter',
          label: 'Operations console cover',
          x: 35.5,
          y: 10.5,
          building: 3,
        },
        { id: 'space-lights', kind: 'lights', label: 'Archive wall switch', x: 23.5, y: 8.5, building: 0 },
        { id: 'space-alloy', kind: 'salvage', label: 'Cargo alloy bin', x: 14.5, y: 16.5, building: 1 },
        { id: 'space-wire', kind: 'salvage', label: 'Archive wire drawer', x: 22.5, y: 7.5, building: 0 },
        {
          id: 'space-workbench',
          kind: 'workbench',
          label: 'Workshop assembly bench',
          x: 34.5,
          y: 22.5,
          building: 4,
        },
        {
          id: 'space-hatch-cargo',
          kind: 'gate',
          label: 'Maintenance hatch',
          x: 16.5,
          y: 20.5,
          building: 1,
          passage: { x: 16.5, y: 21.5 },
          outside: { x: 16.5, y: 22.5 },
        },
        {
          id: 'space-hatch-crew',
          kind: 'gate',
          label: 'Maintenance hatch',
          x: 16.5,
          y: 22.5,
          building: 2,
          passage: { x: 16.5, y: 22.5 },
          outside: { x: 16.5, y: 20.5 },
        },
      ],
    },
    station,
    seed,
  );
}
