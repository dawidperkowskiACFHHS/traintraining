import type { Building } from './types';

/** Furniture footprints are also the collision and sightline geometry. */
export function interiorPlan(kind: string, w: number, h: number): NonNullable<Building['furnishings']> {
  const furniture: NonNullable<Building['furnishings']> = [];
  const put = (kind: string, x: number, y: number, width = 1, height = 1) =>
    furniture.push({ kind, x, y, w: width, h: height });
  if (kind === 'cafe') {
    // A gap at the right of the service counter leads into the preparation area.
    put('counter', 1, h >= 7 ? 2 : 1, w - 3);
    put('table', 1, h >= 7 ? 4 : 3);
    if (h >= 6) put('table', w - 2, h - 3);
    if (h >= 7) put('shelf', 1, 1, 2);
    if (w >= 9 && h >= 8) put('sofa', 3, h - 3);
  } else if (kind === 'library') {
    put('shelf', 1, 1, 1, h - 3);
    put('shelf', w - 2, 1, 1, h - 3);
    // Free space at both ends of each aisle gives a choice of approach.
    if (w >= 7 && h >= 7) put('shelf', 3, 3, 1, h - 6);
    put('table', w >= 8 ? w - 4 : 3, 1);
  } else if (kind === 'mall') {
    put('counter', 1, 1, 2);
    put('shelf', w - 3, 1, 2);
    put('display', 2, 3);
    put('display', w - 3, h - 3);
    if (w >= 8 && h >= 7) {
      // A stock-room doorway joins the back room to the shop's cross-aisle.
      for (let x = 2; x < w - 2; x++) if (x !== Math.floor(w / 2)) put('wall', x, 2);
    }
  } else if (w >= 18 && h >= 14) {
    // A bedroom, kitchen and sitting room join through generous doorways.
    put('bed', 2, 2, 3, 3);
    put('shelf', 7, 1, 2);
    for (let y = 1; y < h - 4; y++) if (y !== 5 && y !== 6) put('wall', 10, y);
    for (let x = 1; x < 10; x++) if (x !== 6 && x !== 7) put('wall', x, 8);
    put('counter', 13, 1, 6);
    put('counter', w - 2, 2, 1, 3);
    put('table', 15, 5, 2, 2);
    put('sofa', 3, 11, 3);
    put('table', 7, 11);
    put('shelf', w - 3, 10, 1, 3);
  } else {
    put('bed', 1, 1, 2, Math.min(2, h - 3));
    put('counter', w - 3, 1, 2);
    put('sofa', w - 2, h - 3);
    // A central partition separates bedroom and sitting room, with passages at both ends.
    if (w >= 7 && h >= 6) put('wall', Math.floor(w / 2), w === 7 ? 3 : 2, 1, h - (w === 7 ? 5 : 4));
  }
  return furniture;
}
