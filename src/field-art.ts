import type { FeatureKind, Town, TownFeature } from './types';

export type ObjectState = 'default' | 'open' | 'closed' | 'off';
export function fieldObjectState(town: Town, feature: TownFeature): ObjectState {
  const b = feature.building === undefined ? undefined : town.buildings[feature.building];
  if (feature.kind === 'blinds') return b?.blindsClosed ? 'closed' : 'open';
  if (feature.kind === 'lights') return b?.lightsOff ? 'off' : 'default';
  return feature.open ? 'open' : 'default';
}
const objectImages = new Map<string, string>();
export function fieldObjectImage(town: Town, feature: TownFeature) {
  const state = fieldObjectState(town, feature),
    key = (feature.id.startsWith('space-') ? 'station:' : '') + feature.kind + ':' + state;
  let image = objectImages.get(key);
  if (!image) {
    image = fieldObjectCanvas(feature.kind, state, feature.id.startsWith('space-')).toDataURL();
    objectImages.set(key, image);
  }
  return image;
}

/** Original pixel objects: the same tile scale and sage/wood ramp as town furniture. */
export function fieldObjectCanvas(kind: FeatureKind, state: ObjectState = 'default', station = false) {
  const canvas = document.createElement('canvas');
  canvas.width = 32;
  canvas.height = 36;
  const c = canvas.getContext('2d')!;
  const rect = (x: number, y: number, w: number, h: number, color: string) => {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  };
  const ink = station ? '#1d3345' : '#36534c',
    wood = station ? '#5e798e' : '#b59672',
    light = station ? '#dfc58b' : '#e8d6a6',
    teal = station ? '#8fb7c9' : '#79a69c';
  if (kind === 'salvage' || kind === 'workbench' || kind === 'equipment') {
    rect(3, 9, 26, 21, ink);
    rect(5, 11, 22, 16, wood);
    rect(5, 10, 22, 3, light);
    rect(8, 17, 7, 6, teal);
    rect(19, 17, 5, 7, light);
    if (kind === 'workbench') {
      rect(2, 7, 28, 5, wood);
      rect(7, 28, 3, 5, wood);
      rect(23, 28, 3, 5, wood);
    }
  } else if (kind === 'wardrobe') {
    rect(5, 4, 22, 27, ink);
    rect(7, 6, 18, 23, wood);
    rect(15, 6, 2, 24, ink);
    rect(11, 15, 2, 3, light);
    rect(19, 15, 2, 3, light);
    rect(7, 2, 18, 3, light);
  } else if (kind === 'changing') {
    rect(4, 3, 24, 3, ink);
    rect(5, 6, 22, 24, '#b7838c');
    for (let x = 7; x < 26; x += 5) rect(x, 6, 2, 23, '#805e76');
    rect(4, 3, 2, 28, light);
    rect(26, 3, 2, 28, light);
  } else if (kind === 'booth') {
    rect(3, 12, 26, 19, ink);
    rect(5, 14, 22, 14, '#b9806f');
    rect(5, 14, 5, 14, '#d5a28a');
    rect(22, 14, 5, 14, '#d5a28a');
    rect(10, 18, 12, 7, wood);
    rect(14, 18, 4, 3, light);
  } else if (kind === 'counter') {
    rect(3, 12, 26, 19, ink);
    rect(5, 16, 22, 13, '#735d4c');
    rect(3, 10, 26, 7, wood);
    rect(4, 10, 24, 2, light);
    rect(9, 6, 5, 4, teal);
  } else if (kind === 'lights') {
    rect(11, 9, 10, 13, ink);
    rect(12, 10, 8, 11, light);
    rect(14, state === 'off' ? 15 : 11, 4, 5, state === 'off' ? ink : '#c19554');
    rect(15, 11, 2, 2, state === 'off' ? '#735d4c' : '#79a69c');
  } else if (kind === 'blinds' || kind === 'window') {
    rect(5, 5, 22, 25, ink);
    rect(7, 7, 18, 21, teal);
    rect(15, 7, 2, 21, light);
    if (kind === 'blinds') {
      if (state === 'closed') for (let y = 8; y < 28; y += 4) rect(7, y, 18, 3, wood);
      else rect(7, 7, 18, 4, wood);
    }
    if (kind === 'window' && state === 'open') {
      rect(8, 8, 15, 19, '#293e3a');
      rect(23, 4, 5, 24, light);
      rect(24, 6, 3, 20, teal);
      rect(23, 15, 5, 2, ink);
    }
  } else if (kind === 'backdoor' || kind === 'gate' || kind === 'corridor') {
    rect(6, 3, 20, 28, ink);
    if (state === 'open') {
      // The leaf rests against the hinge; the full-width passage remains visibly clear.
      rect(8, 5, 16, 25, '#293e3a');
      rect(4, 7, 5, 24, wood);
      rect(4, 8, 2, 20, light);
      rect(20, 4, 4, 2, light);
      if (kind === 'gate') {
        c.clearRect(10, 5, 14, 26);
        rect(24, 5, 2, 26, ink);
      }
    } else {
      rect(8, 5, 16, 25, wood);
      rect(20, 17, 2, 2, light);
      if (kind === 'gate') for (let x = 10; x < 23; x += 4) rect(x, 6, 1, 23, light);
    }
  } else {
    rect(9, 15, 14, 5, wood);
    rect(10, 20, 3, 11, ink);
    rect(19, 20, 3, 11, ink);
  }
  return canvas;
}
