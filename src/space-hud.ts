import type { State } from './types';
import { orbitalCopy } from './orbital-language';
import { orrbiPortrait } from './orrbi';
import { deckMapSvg } from './deck-map';
import { deckRoomName } from './orbital-presentation';
import { stationAssignmentActive } from './station-assignment';
import { pouchCounters } from './field-pouch';
import {
  stationWorkshop,
  isHidingPlace,
  nearbyFeatures,
  HIDING_PLACES,
  stationWorkshopHint,
} from './fieldcraft';

type Escape = (value: unknown) => string;
type Icon = (name: string, size?: number) => string;
const stamp = (time: number) =>
  `${Math.floor(time / 60)
    .toString()
    .padStart(2, '0')}:${Math.floor(time % 60)
    .toString()
    .padStart(2, '0')}`;

/** Only public geometry, verified evidence and the player's own position enter this map. */
export function deckMapMarkup(s: State, esc: Escape) {
  const a = s.actors[0];
  return `<button class="pocket-minimap" data-action="deck" aria-label="Expand local deck map" title="Local deck map · L to expand"><span>${esc(deckRoomName(s.world.stations[a.station].local, a))}</span>${deckMapSvg(s, esc)}<small><b>L</b> Expand deck</small></button>`;
}

export function spaceClockMarkup(s: State, remaining: number, esc: Escape, icon: Icon) {
  const head = s.phase === 'headstart';
  if (stationAssignmentActive(s))
    return `<button class="pocket-clock" data-action="pause" aria-label="${s.paused ? 'Resume' : 'Pause'}">${icon(s.paused ? 'play' : 'pause', 13)}<span class="pocket-phase">${s.paused ? 'Paused' : 'Station field practice'}</span><small>No time limit</small></button>`;
  const phase = s.paused
    ? 'Paused'
    : head
      ? s.hider === 0
        ? 'Prepare to hide'
        : 'Crew hiding'
      : s.phase === 'search'
        ? 'Search'
        : 'Round';
  return `<button class="pocket-clock" data-action="pause" aria-label="${s.paused ? 'Resume' : 'Pause'}" title="${esc(head ? 'Head start remaining' : 'Search time remaining')} · Space to ${s.paused ? 'resume' : 'pause'}">${icon(s.paused ? 'play' : 'pause', 13)}<span class="pocket-phase">${phase}</span><time class="${remaining < 30 ? 'urgent' : ''}">${stamp(Math.max(0, remaining))}</time><small class="pocket-rate">${s.speed}×</small></button>${head && s.hider !== 0 ? '<button class="pocket-ready" data-action="skip-headstart" aria-label="Begin search" title="Complete the remaining crew hiding setup">Begin search</button>' : ''}`;
}

export function spacePauseMarkup(s: State, esc: Escape, icon: Icon, names: string[]) {
  const item = (action: string, label: string, key = '') =>
    `<button data-action="${action}" aria-label="${esc(label)}"><span>${esc(label)}</span>${key ? `<kbd>${key}</kbd>` : ''}</button>`;
  const preparing = s.phase === 'headstart' && s.hider !== 0 && !stationAssignmentActive(s);
  const field = [
    ['map', 'Star atlas', 'M'],
    ['deck', 'Local deck', 'L'],
    ...(s.hider !== 0
      ? [
          ['questions', 'Investigate', 'Q'],
          ['team', 'Partner', 'T'],
        ]
      : []),
    ['toggle-notebook', 'Notebook', 'N'],
    ['orbital-workshop', 'Bag', 'I'],
    ['academy', 'Training', 'F1'],
  ];
  const more = [
    ['cards', 'Card guide', 'C'],
    ['field', 'Distractions & nearby objects', ''],
    ['challenges', 'Short challenges', ''],
    ['tutorial', 'How to play', '?'],
    ['fullscreen', 'Fullscreen', ''],
    ['speed', 'Clock speed · ' + s.speed + '×', ''],
    [
      'deck-zoom',
      'Deck view · ' +
        ((s.settings.stationZoom ?? 4) === 2 ? 'Wide' : s.settings.stationZoom === 6 ? 'Close' : 'Normal'),
      '',
    ],
    ['new-menu', 'Main menu', ''],
  ];
  return `<section class="tool-drawer pocket-menu" role="dialog" aria-modal="true" aria-label="Field tools"><header><img src="${orrbiPortrait()}" width="32" height="36" alt=""/><h2>Take a breather</h2><button data-action="close" class="icon-button" aria-label="Close panel">${icon('close', 18)}</button></header><button class="pocket-continue" data-action="${preparing ? 'skip-headstart' : 'resume-investigation'}">${preparing ? 'Begin search' : 'Back to the deck'}<kbd>${preparing ? '' : 'Esc'}</kbd></button><nav class="pocket-menu-nav" aria-label="Field tools">${field.map(([a, l, k]) => item(a, l, k)).join('')}</nav><div class="pocket-menu-options">${item('save', 'Save match')}${item('settings', 'Settings')}</div><details class="pocket-more" data-disclosure="pocket-more"><summary>More options</summary><div>${more.map(([a, l, k]) => item(a, l, k)).join('')}</div></details><p class="pocket-score">${names.map((name, i) => `${esc(name)} <b>${s.totals[i]}</b>`).join(' · ')}<span>Turn ${(s.round % 3) + 1} / 3</span></p></section>`;
}

export function spaceToolsMarkup(s: State, esc: Escape, icon: Icon) {
  const parts = stationWorkshop(s)!;
  const hider = s.hider === 0;
  const decoy = Math.max(0, Math.ceil((s.fieldcraft?.cooldowns['decoy-0'] ?? 0) - s.time));
  const tools = hider
    ? [
        [
          'field-trail',
          'compass',
          'False trail',
          decoy ? `${decoy}s cooldown` : 'Divert a search · 18s cooldown',
        ],
        [
          'orbital-distractions',
          'speech',
          'Noise lure',
          decoy ? `${decoy}s cooldown` : 'Choose a visible throw target',
        ],
      ]
    : [
        [
          'questions',
          'radar',
          'Clue scan',
          `${s.investigation?.radio ?? 0} radio calls available · compare station clues`,
        ],
        ['team', 'team', 'Partner', 'Coordinate the search with your teammate'],
      ];
  return `<div class="deck-tools pocket-loadout" role="group" aria-label="Field equipment">${tools.map(([action, glyph, label, detail], i) => `<button data-action="${action}" aria-label="${label}" ${hider && i === 0 && decoy ? 'disabled' : ''} aria-describedby="pocket-tip-${i}"><kbd>${i + 1}</kbd>${icon(glyph, 18)}<b>${label === 'Clue scan' ? 'Scan' : label === 'Partner' ? 'Team' : label}</b>${!hider && i === 0 ? `<em>${s.investigation?.radio ?? 0} calls</em>` : ''}<span class="pocket-tip" id="pocket-tip-${i}" role="tooltip">${esc(detail)}</span></button>`).join('')}<button data-action="orbital-workshop" aria-label="Field pouch" aria-describedby="pocket-bag-tip" title="Bag · I or 3. Alloy ${parts.alloy} · Wire ${parts.wire} · Kits ${parts.kits}"><kbd>3</kbd>${icon('bag', 17)}<b>Bag</b>${pouchCounters(s)}<span class="pocket-tip" id="pocket-bag-tip" role="tooltip">${parts.alloy} alloy · ${parts.wire} wire · ${parts.kits} bypass kits · I / 3 opens Bag</span></button></div>`;
}

export function spaceEvidenceMarkup(s: State, esc: Escape, icon: Icon) {
  if (s.phase === 'headstart') return '';
  const clue = s.evidence.at(-1);
  if (!clue || s.hider === 0) return '';
  return `<button class="deck-clue pocket-evidence" data-action="notebook" aria-label="Open clue history" title="${esc(orbitalCopy(s, clue.answer))} · ${s.candidates.length} stations remain [N]">${icon('book', 16)}<span>${s.time - clue.time < 8 ? 'New clue!' : `${s.evidence.length} clue${s.evidence.length === 1 ? '' : 's'}`}</span><kbd>N</kbd></button>`;
}

export function spaceInteractionDetail(s: State) {
  const f = nearbyFeatures(s).find((f) => f.kind !== 'crowd');
  if (!f) return '';
  if (isHidingPlace(f.kind) && s.hider !== 0)
    return s.actors[0].inspection?.feature === f.id
      ? 'Checking… move to cancel'
      : `${HIDING_PLACES[f.kind].inspect}s · stay nearby`;
  return stationWorkshopHint(s, f) ?? '';
}
