import type { State } from './types';
import { stationWorkshop, stationSupplySearched, nearbyFeatures } from './fieldcraft';

export type PouchItem = 'alloy' | 'wire' | 'kits';
export const POUCH_ITEMS = [
  { id: 'alloy' as const, label: 'Alloy', source: 'Cargo supply bin' },
  { id: 'wire' as const, label: 'Wire', source: 'Archive wire drawer' },
  { id: 'kits' as const, label: 'Bypass kits', source: 'Assembled at the Workshop' },
];
const icons = new Map<PouchItem, string>();
export function pouchItemCanvas(item: PouchItem) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 24;
  const c = canvas.getContext('2d')!;
  const r = (x: number, y: number, w: number, h: number, color: string) => {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  };
  if (item === 'alloy') {
    r(4, 7, 16, 13, '#182c42');
    r(5, 6, 14, 11, '#a7bec8');
    r(6, 6, 12, 2, '#e2e9de');
    r(7, 10, 3, 5, '#688c9e');
    r(13, 9, 4, 1, '#d2dcbf');
    r(6, 18, 12, 2, '#48687c');
  } else if (item === 'wire') {
    r(5, 5, 3, 15, '#56798b');
    r(16, 5, 3, 15, '#56798b');
    r(7, 7, 10, 11, '#223b50');
    for (let x = 8; x < 17; x += 2) r(x, 7, 1, 11, '#d1aa6a');
    r(6, 4, 12, 3, '#a8c3c5');
    r(6, 18, 12, 3, '#819da7');
  } else {
    r(3, 8, 18, 12, '#152c40');
    r(4, 9, 16, 9, '#486b7b');
    r(5, 6, 14, 3, '#b9c9c6');
    r(7, 5, 10, 2, '#1d3c51');
    r(10, 9, 4, 9, '#e1bf73');
    r(5, 18, 14, 2, '#233c50');
  }
  return canvas;
}
export function pouchItemImage(item: PouchItem) {
  let url = icons.get(item);
  if (!url) {
    url = pouchItemCanvas(item).toDataURL();
    icons.set(item, url);
  }
  return url;
}
export function pouchCounters(s: State) {
  const bag = stationWorkshop(s)!;
  return `<span class="pouch-counts">${POUCH_ITEMS.map((item) => `<span title="${item.label}: ${bag[item.id]}"><img src="${pouchItemImage(item.id)}" alt="${item.label}" width="12" height="12"/>${item.id === 'kits' ? `<em>${bag.kits}</em>` : `<span>${bag[item.id]}</span>`}</span>`).join('')}</span>`;
}
export function fieldPouchMarkup(s: State) {
  const bag = stationWorkshop(s)!,
    t = s.world.stations[s.actors[0].station].local;
  const atBench = nearbyFeatures(s).some((f) => f.id === 'space-workbench'),
    ready = bag.alloy > 0 && bag.wire > 0;
  const hatch = t.features!.find((f) => f.id === 'space-hatch-cargo')!;
  const atHatch = nearbyFeatures(s).find((f) => f.id.startsWith('space-hatch') && !f.open);
  const stock = ['space-alloy', 'space-wire'].map((id) => t.features!.find((f) => f.id === id)!);
  return `<div class="field-pouch">${s.training?.lesson?.evidence ? '<section class="pouch-recipe"><h3>Mission brief · A-104</h3><p>The Home Study referral was saved as Not sent. The receiving team has not received it. Use the ICCM practice computer in Operations to send the referral and check its status and recipients.</p><button data-action="pouch-locate" data-value="space-training-iccm">Find the ICCM practice computer</button></section>' : ''}<p>Optional shortcut materials. Combine <b>1 alloy + 1 wire</b> at the Workshop to make a bypass kit.</p><div class="pouch-inventory" aria-label="Carried items">${POUCH_ITEMS.map((item) => `<div class="pouch-slot" data-item="${item.id}"><img src="${pouchItemImage(item.id)}" alt="" width="48" height="48"/><strong>${item.label} <span>${bag[item.id]}</span></strong><small>${item.source}</small></div>`).join('')}</div><section class="pouch-recipe"><h3>Open a maintenance shortcut</h3><p>Use a bypass kit at the Cargo / Crew hatch. The open route is shared by the crew.</p>${
    bag.kits && !hatch.open
      ? `<p>Kit ready. Use it to open the maintenance shortcut.</p><button class="primary-button" data-action="${atHatch ? 'field-use' : 'pouch-locate'}" data-value="${atHatch?.id ?? hatch.id}">${atHatch ? 'Open maintenance hatch' : 'Find the maintenance hatch'}</button>`
      : ready
        ? `<button class="primary-button" data-action="${atBench ? 'field-use' : 'pouch-locate'}" data-value="space-workbench">${atBench ? 'Assemble a bypass kit' : 'Walk to the Workshop'}</button>`
        : hatch.open
          ? '<p>The shortcut here is open. Save spare parts and kits for another station.</p>'
          : `<p class="pouch-missing">${!bag.alloy ? 'Need alloy from Cargo. ' : ''}${!bag.wire ? 'Need wire from the Archive.' : ''}</p><div class="pouch-locations">${stock
              .filter((f) => !bag[f.id === 'space-alloy' ? 'alloy' : 'wire'] && !stationSupplySearched(s, f))
              .map(
                (f) =>
                  `<button data-action="pouch-locate" data-value="${f.id}">Find ${f.id === 'space-alloy' ? 'alloy in Cargo' : 'wire in the Archive'}</button>`,
              )
              .join('')}</div>`
  }</section><small class="pouch-note">Carried this turn · resets when the next hiding turn begins.</small></div>`;
}
