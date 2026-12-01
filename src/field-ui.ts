import type { State, TownFeature } from './types';
import { fieldObjectImage } from './field-art';
import {
  nearbyFeatures,
  townFeatures,
  isHidingPlace,
  HIDING_PLACES,
  noiseMask,
  fieldState,
  weatherAt,
  captureBreakdown,
  stationWorkshopHint,
  stationSupplySearched,
} from './fieldcraft';
import { CHALLENGES, challengeSpec, type ChallengeId } from './challenges';
import { distance } from './random';
import { lineOfSight, walkable } from './local';
type Escape = (value: unknown) => string;

export function fieldAction(s: State, f: TownFeature) {
  if (f.id === 'space-training-suite') return 'Learn about ORRbit';
  if (f.id === 'space-training-library') return 'Read practice brief';
  if (f.id === 'space-training-iccm') return 'Practice ICCM';
  const a = s.actors[0],
    t = s.world.stations[a.station].local;
  const b = f.building === undefined ? null : t.buildings[f.building];
  if (f.kind === 'salvage') return stationSupplySearched(s, f) ? 'Empty' : 'Collect';
  if (f.kind === 'workbench') return 'Assemble kit';
  if (f.kind === 'equipment')
    return f.id === 'space-galley'
      ? 'Take refreshment'
      : f.id === 'space-repair'
        ? f.open
          ? 'Repaired'
          : 'Repair relay'
        : f.open
          ? 'Stop cycle'
          : 'Start cycle';
  if (f.id.startsWith('space-hatch') && !f.open) return 'Bypass';
  if (isHidingPlace(f.kind))
    return s.hider === 0
      ? a.hidingPlace === f.id
        ? 'Leave'
        : 'Hide in'
      : s.training && a.inspection?.feature === f.id
        ? 'Cancel search'
        : 'Inspect';
  if (f.kind === 'lights') return b?.lightsOff ? 'Switch on' : 'Switch off';
  if (f.kind === 'blinds') return b?.blindsClosed ? 'Open' : 'Close';
  if (f.kind === 'crowd') return 'Blend into';
  if (f.open) return 'Use';
  return f.kind === 'obstacle' ? 'Move' : 'Open';
}
export function fieldPanel(s: State, esc: Escape, tab = 'objects') {
  const a = s.actors[0],
    t = s.world.stations[a.station].local,
    places = nearbyFeatures(s);
  const controls = places
    .map((f) => {
      const profile = isHidingPlace(f.kind) ? HIDING_PLACES[f.kind] : null;
      const action = fieldAction(s, f);
      const description =
        stationWorkshopHint(s, f) ||
        (profile
          ? `${profile.inspect}s to inspect · ${profile.visibility === 0 ? 'Fully enclosed' : 'Can be seen at very close range'} · ${profile.exit}`
          : f.kind === 'lights'
            ? 'Dim rooms shorten sightlines. The switch makes a small click.'
            : f.kind === 'blinds'
              ? 'Closed blinds reduce street silhouettes. Opening them rattles.'
              : f.kind === 'obstacle'
                ? 'Changes collision and sightlines; scraping carries a long way. Clear routes stay open.'
                : f.kind === 'crowd'
                  ? 'Stand still to blend in. Running stands out; chatter masks nearby sound.'
                  : f.kind === 'corridor'
                    ? 'An open service passage connects the shops and courtyard. Footsteps can be heard.'
                    : 'A visible escape route. Opening it makes noise and allows everyone through.');
      return `<article class="field-object"><img src="${fieldObjectImage(t, f)}" alt="" width="32" height="36"/><div><h3>${esc(f.label)}</h3><details data-disclosure="object-${esc(f.id)}"><summary>Details${profile ? ` · ${profile.inspect}s to inspect` : ''}</summary><p>${esc(description)}</p></details></div><button class="outline-button" data-action="field-use" data-value="${esc(f.id)}" aria-label="${action} ${esc(f.label.toLowerCase())}">${action}</button></article>`;
    })
    .join('');
  const targets = townFeatures(t)
    .filter((f) => distance(a, f) >= 2 && distance(a, f) <= 7 && lineOfSight(t, a, f))
    .slice(0, 6);
  const ready = Math.max(0, Math.ceil((fieldState(s).cooldowns['decoy-0'] ?? 0) - s.time));
  const groundTargets = [
    ['north', 0, -1],
    ['east', 1, 0],
    ['south', 0, 1],
    ['west', -1, 0],
  ].flatMap(([name, dx, dy]) => {
    const p = [5, 3, 2]
      .map((d) => ({ x: Math.floor(a.x + Number(dx) * d) + 0.5, y: Math.floor(a.y + Number(dy) * d) + 0.5 }))
      .find((p) => walkable(t, p.x, p.y) && lineOfSight(t, a, p));
    return p ? [{ name, ...p }] : [];
  });
  const errands = s.effects.filter(
    (e) => [0, 1, 9].includes(e.card) && e.target?.station === a.station && distance(a, e.target) < 0.85,
  );
  const nav =
    s.hider === 0
      ? `<nav class="purpose-tabs">${[
          ['objects', 'Objects'],
          ['distractions', 'Distractions'],
        ]
          .map(
            ([value, label]) =>
              `<button data-action="field-tab" data-value="${value}" aria-pressed="${tab === value}">${label}</button>`,
          )
          .join('')}</nav>`
      : '';
  const objects = `<div class="field-objects">${controls || '<p>No objects in reach. Walk closer to a marked object.</p>'}</div>`;
  const distractions = `<section class="field-distractions"><p>${ready ? `Ready in ${ready}s` : 'Ready'} · sound draws a local search</p><button class="outline-button" data-action="field-trail" aria-label="Leave false footprints in front of me" ${ready ? 'disabled' : ''}>Leave false footprints</button><h3>Throw a noisemaker</h3><div class="throw-directions">${groundTargets.map((p) => `<button class="outline-button" data-action="field-decoy-ground" data-x="${p.x}" data-y="${p.y}" ${ready ? 'disabled' : ''}>Throw ${p.name}</button>`).join('')}</div>${targets.length ? `<div class="object-target"><h3>Throw toward an object</h3><div class="decoy-targets">${targets.map((f) => `<button class="outline-button" data-action="field-decoy" data-value="${esc(f.id)}" ${ready ? 'disabled' : ''}><img src="${fieldObjectImage(t, f)}" alt="" width="24" height="27"/>${esc(f.label)}</button>`).join('')}</div></div>` : ''}</section>`;
  return `<div class="field-body">${nav}<p class="field-conditions">${a.inside !== null ? 'Indoors' : weatherAt(s) === 'rain' ? 'Rain' : 'Outdoors'} · ${noiseMask(s, a) ? 'Sound muffled' : 'Sound carries'}</p>${tab === 'distractions' && s.hider === 0 ? distractions : objects}${errands.map((e) => curseTask(s, e.card, esc)).join('')}<p class="field-shortcuts"><kbd>Esc / B</kbd> Back <span><kbd>H / X</kbd> Hide</span></p></div>`;
}
const TASKS = {
  0: ['Stamp entry ticket', 'Stamp exhibit ticket', 'Stamp exit ticket'],
  1: ['Check north rivet', 'Check south rivet', 'Secure crossing'],
  9: ['Frame the landmark', 'Wait for a clear view', 'Take the photograph'],
} as const;
export function curseTask(s: State, card: number, esc: Escape) {
  const e = s.effects.find((e) => e.card === card),
    choices = TASKS[card as keyof typeof TASKS];
  if (!e || !choices) return '';
  const step = (e.activity?.step ?? 0) % choices.length;
  return `<section class="curse-task"><h3>Help with the errand</h3><p>Next: <b>${choices[step]}</b>. Each correct beat adds two seconds of progress. Stay at the marked location.</p><div class="button-row">${choices.map((label, i) => `<button class="outline-button" data-action="curse-beat" data-index="${card}" data-value="${i}" ${(e.activity?.nextAt ?? 0) > s.time ? 'disabled' : ''}>${esc(label)}</button>`).join('')}</div><progress value="${e.progress}" max="${card === 1 ? 15 : 20}"></progress></section>`;
}
export function challengeMenu(esc: Escape, state?: State) {
  return `<div class="challenge-list">${Object.entries(CHALLENGES)
    .map(([id]) => {
      const c = challengeSpec(id as ChallengeId, !!state?.training);
      return `<article><h3>${esc(c.title)}</h3><p>${esc(c.description)}</p><p class="fine">${c.role === 'hider' ? 'Hide' : 'Seek'} · ${c.seconds}s · fixed challenge seed</p><button class="primary-button" data-action="start-challenge" data-value="${id}">Play ${esc(c.title.toLowerCase())}</button></article>`;
    })
    .join('')}</div>`;
}
export function breakdownMarkup(s: State, esc: Escape) {
  return `<section class="capture-breakdown"><h3>How the search unfolded</h3><ol>${captureBreakdown(s)
    .map((line) => `<li>${esc(line)}</li>`)
    .join('')}</ol></section>`;
}
