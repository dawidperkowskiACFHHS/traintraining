import { describe, it, expect } from 'vitest';
import { newGame, startRound, serialize, deserialize, tick } from '../src/simulation';
import { prepareSpaceTraining, upgradeOrbitalDecks } from '../src/space-training';
import { QUESTIONS, resolveEvidence, valueAt } from '../src/questions';
import { questionPresentation, orbitalCopy } from '../src/orbital-language';
import { investigationRestriction } from '../src/investigation';
import { pathfind, walkable } from '../src/local';
import { orbitalDeck, ORBITAL_DECK_VERSION } from '../src/orbital-deck';

describe('Academy clue presentation and room circulation', () => {
  it('keeps valid crew positions and match progress when updating the previous deck', () => {
    const s = newGame('deck-position-upgrade', 20, 'seeker');
    prepareSpaceTraining(s, 'free', 'seeker', 3);
    s.training!.deckVersion = 4;
    s.time = 130;
    const position = { ...s.world.stations[0].local.bridge };
    Object.assign(s.actors[0], position);
    const hand = [...s.hand];
    expect(upgradeOrbitalDecks(s)).toBe(true);
    expect(s.actors[0]).toMatchObject(position);
    expect(s.time).toBe(130);
    expect(s.hand).toEqual(hand);
    expect(s.training?.chapter).toBe(3);
    expect(upgradeOrbitalDecks(s)).toBe(false);
  });
  it('keeps all canonical answers and exclusions while presenting orbital questions', () => {
    const s = newGame('orbital-language', 20, 'seeker');
    prepareSpaceTraining(s, 'free', 'seeker', 0);
    startRound(s);
    s.committed = 9;
    for (const q of QUESTIONS) {
      const view = questionPresentation(s, q);
      expect(view.title).not.toMatch(/district|coastline|Lake Lumen|Mount Button|Oldwood|\bkm\b|roof/i);
      expect(view.effect.length).toBeGreaterThan(20);
      const evidence = resolveEvidence(s, q.id, 0, 0);
      expect(evidence.answer).toBe(valueAt(s.world, q, 0, 0, 9));
      expect(evidence.excluded).not.toContain(9);
    }
    delete s.training;
    for (const q of QUESTIONS) expect(questionPresentation(s, q).title).toBe(q.title);
  });
  it('preserves restriction time while paused and expires on simulation time after resuming', () => {
    const s = newGame('restriction-clock', 20, 'seeker');
    prepareSpaceTraining(s, 'free', 'seeker', 0);
    startRound(s);
    s.phase = 'search';
    s.committed = 9;
    s.actors.forEach((a) => (a.nextThink = 1e9));
    s.actors[1].station = 9;
    s.effects.push({
      card: 6,
      slot: 'investigation',
      until: s.time + 15,
      progress: 0,
      charges: 0,
      cleared: false,
    });
    s.paused = true;
    tick(s, 5);
    expect(investigationRestriction(s)?.remaining).toBe(15);
    s.paused = false;
    tick(s, 16);
    expect(investigationRestriction(s)).toBeNull();
    expect(orbitalCopy(s, 'Lake Lumen · 25 km · 19 districts')).toBe(
      'Lumen beacon · 25 navigation units · 19 stations',
    );
    expect(deserialize(serialize(s)).training?.deckVersion).toBe(ORBITAL_DECK_VERSION);
  });
  it('keeps every compartment and field lead reachable through grouped furnishings', () => {
    for (let i = 0; i < 4; i++) {
      const town = orbitalDeck(i);
      for (const point of [
        ...town.buildings.map((b) => b.interior),
        ...town.features!,
        town.scenic,
        town.bench,
      ]) {
        expect(walkable(town, point.x, point.y), `${i}: ${JSON.stringify(point)}`).toBe(true);
        expect(pathfind(town, town.platform, point).length).toBeGreaterThan(0);
      }
      expect(
        new Set(town.props.filter((p) => p.kind === 'station-chair').map((p) => p.facing)).size,
      ).toBeGreaterThan(2);
      if (i === 0)
        for (const [x, y, facing] of [
          [32, 9, 1],
          [37, 9, 3],
          [34, 11, 0],
          [36, 11, 0],
        ])
          expect(town.props.find((p) => p.kind === 'station-chair' && p.x === x && p.y === y)?.facing).toBe(
            facing,
          );
    }
  });
});
