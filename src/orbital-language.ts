import type { Question, State } from './types';

/** Presentation only: question IDs, anchors, distances and truthful comparisons stay shared. */
export function questionPresentation(s: State, q: Question) {
  if (!s.training) return { title: q.title, effect: questionEffect(q) };
  const titles: Record<string, string> = {
    zone: 'Are we in the same orbital band?',
    kind: 'Does your station have the same class as mine?',
    line: 'Do our stations share a home shuttle route?',
    name: 'Does your station name start A–M?',
    landmark: 'Do our stations have the same communications array?',
    'measure-coast': 'Are you nearer the eastern navigation boundary than I am?',
    'measure-lake': 'Are you nearer Lumen beacon than I am?',
    'measure-hub': 'Are you nearer Central relay than I am?',
    'measure-hill': 'Are you nearer Zenith beacon than I am?',
    'measure-park': 'Are you nearer Verdant relay than I am?',
    warmer: 'Did my last shuttle journey bring me closer?',
    'much-warmer': 'Did my last shuttle journey bring me at least 10 navigation units closer?',
    landmarks: 'Which navigation beacon is closest to your station?',
    terminals: 'Which route terminus is closest to your station?',
    corners: 'Which network quadrant is closest to your station?',
    'photo-station': 'Send a photograph of your docking sector.',
    'photo-landmark': 'Send a photograph of your communications array.',
    'photo-position': 'Send a view of your immediate surroundings.',
  };
  return {
    title:
      titles[q.id] ??
      (q.category === 'Radar'
        ? `Is your hiding station within ${q.arg} navigation units of my station?`
        : q.title),
    effect: questionEffect(q, true),
  };
}

function questionEffect(q: Question, orbital = false) {
  const place = orbital ? 'stations' : 'districts';
  if (q.category === 'Radar') return `Keeps ${place} inside or outside a circle around your station.`;
  if (q.category === 'Measuring')
    return `Splits the map by distance to a fixed ${orbital ? 'navigation reference' : 'landmark'}.`;
  if (q.category === 'Thermometer')
    return 'Compares your previous and current stops; rules out places your journey did not approach.';
  if (q.category === 'Tentacles')
    return `Divides the network into areas nearest each ${orbital ? 'reference' : 'landmark'}.`;
  if (q.category === 'Photo') return 'Adds a visual clue to compare with places you visit.';
  return `Rules out ${place} that do not match the answer. No travel needed.`;
}

export function orbitalCopy(s: State, value: string) {
  if (!s.training) return value;
  return value
    .replace(/districts/g, 'stations')
    .replace(/district/g, 'station')
    .replace(/Lake Lumen/g, 'Lumen beacon')
    .replace(/Bellwether hub/g, 'Central relay')
    .replace(/Mount Button/g, 'Zenith beacon')
    .replace(/Oldwood park/g, 'Verdant relay')
    .replace(/eastern coastline/g, 'eastern navigation boundary')
    .replace(/railway line/g, 'shuttle route')
    .replace(/\bkm\b/g, 'navigation units')
    .replace(/station roof/g, 'docking sector');
}
