import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { orbitalDeck, trainingTerminal } from '../src/orbital-deck';
import { pathfind, walkable, reachableTiles } from '../src/local';
import { newGame, startRound, serialize, deserialize, tick, ask } from '../src/simulation';
import { QUESTIONS } from '../src/questions';
import { prepareSpaceTraining, grantFieldTool, upgradeOrbitalDecks } from '../src/space-training';
import { STATION_ART } from '../src/station-kit';

describe('orbital adaptation of the travel game', () => {
  it('restores a pending hider question on the actual station', () => {
    const s = newGame('space-hider-browser', 20, 'hider');
    prepareSpaceTraining(s, 'free', 'hider', 0);
    startRound(s);
    s.phase = 'search';
    s.time = 130;
    s.phaseAt = 130;
    s.searchAt = 130;
    s.committed = 2;
    s.actors[0].station = 2;
    Object.assign(s.actors[0], s.world.stations[2].local.platform);
    QUESTIONS.find((q) => !ask(s, q.id, 1));
    const restored = deserialize(serialize(s));
    expect(restored.pending).toBeTruthy();
  });
  it('keeps every doorway, hiding spot and terminal approach reachable from the dock', () => {
    const deck = orbitalDeck();
    expect(walkable(deck, deck.platform.x, deck.platform.y)).toBe(true);
    for (const target of [
      ...deck.spots,
      deck.attraction,
      deck.bridge,
      deck.bench,
      deck.scenic,
      ...deck.cover!.map((c) => c.hide),
      ...deck.buildings.flatMap((b) => [b.door, b.interior]),
      trainingTerminal(deck),
      { x: 20.5, y: 13.5 },
      { x: 20.5, y: 18.5 },
      { x: 18.5, y: 15.5 },
      { x: 23.5, y: 15.5 },
    ]) {
      expect(walkable(deck, target.x, target.y), JSON.stringify(target)).toBe(true);
      expect(pathfind(deck, deck.platform, target).length, JSON.stringify(target)).toBeGreaterThan(0);
    }
    const reachable = reachableTiles(deck, deck.platform);
    for (let y = 0; y < deck.height; y++)
      for (let x = 0; x < deck.width; x++)
        if (walkable(deck, x, y))
          expect(reachable[y * deck.width + x], 'isolated floor ' + x + ',' + y).toBe(1);
    expect(walkable(deck, 1, 1)).toBe(false);
    expect(walkable(deck, 19, 14)).toBe(false);
    const terminal = trainingTerminal(deck);
    expect(walkable(deck, terminal.x, terminal.y - 1)).toBe(false);
  });
  it('resets actors onto the new visible deck, preserves original movement and round rules', () => {
    const s = newGame('orbital-rules', 20, 'hider');
    prepareSpaceTraining(s, 'free', 'hider', 0);
    startRound(s);
    const a = s.actors[0],
      p = s.world.stations[0].local.platform;
    expect({ x: a.x, y: a.y }).toEqual(p);
    const y = a.y;
    tick(s, 0.5, { x: 0, y: -1 });
    expect(a.y).toBeLessThan(y);
    expect(s.training?.mode).toBe('free');
    expect(s.world.stations[2].name).toBe('ICCM');
    expect(s.rules.headStart).toBeGreaterThan(0);
  });
  it('serializes training without altering the classic save format and rejects damaged training metadata', () => {
    const s = newGame('orbital-save', 20);
    prepareSpaceTraining(s, 'story', 'hider', 3);
    const restored = deserialize(serialize(s));
    expect(restored.training?.chapter).toBe(3);
    expect(restored.world.stations[0].local.tiles).toEqual(s.world.stations[0].local.tiles);
    const damaged = JSON.parse(serialize(s));
    damaged.training.chapter = 90;
    expect(() => deserialize(JSON.stringify(damaged))).toThrow();
  });
  it('upgrades an earlier station layout without resetting the match or learning state', () => {
    const s = newGame('earlier-orbital-save', 20, 'seeker');
    const earlier = s.world.stations[0].local;
    prepareSpaceTraining(s, 'story', 'seeker', 3);
    startRound(s);
    s.training!.deckVersion = 1;
    s.world.stations.forEach((st) => (st.local = earlier));
    const time = s.time,
      hand = [...s.hand],
      evidence = s.evidence,
      candidates = [...s.candidates];
    s.actors[0].path = [{ x: 1, y: 1 }];
    expect(upgradeOrbitalDecks(s)).toBe(true);
    expect(s.training!.chapter).toBe(3);
    expect(s.training!.deckVersion).toBe(2);
    expect(s.time).toBe(time);
    expect(s.hand).toEqual(hand);
    expect(s.evidence).toBe(evidence);
    expect(s.candidates).toEqual(candidates);
    expect(s.actors[0].path).toEqual([]);
    expect(walkable(s.world.stations[0].local, s.actors[0].x, s.actors[0].y)).toBe(true);
    expect(upgradeOrbitalDecks(s)).toBe(false);
    expect(deserialize(serialize(s)).training!.deckVersion).toBe(2);
  });
  it('issues a real deck card at most once per assignment and round, retaining physical inventory', () => {
    const s = newGame('orbital-equipment', 20);
    prepareSpaceTraining(s, 'free', 'hider', 0);
    const count = s.hand.length + s.deck.length;
    grantFieldTool(s);
    expect(s.hand.length + s.deck.length).toBe(count);
    const size = s.hand.length;
    grantFieldTool(s);
    expect(s.hand).toHaveLength(size);
  });
  it('bundles the supplied ORRBI animation source and a tile atlas', () => {
    const crew = readFileSync('public/art/space/orrbi/spritesheet-extended.png');
    expect(crew.readUInt32BE(16)).toBe(1536);
    expect(crew.readUInt32BE(20)).toBe(2288);
    const tiles = readFileSync('public/art/space/tiles.png');
    expect(tiles.readUInt32BE(16)).toBe(256);
    for (const name of ['station-deck.png', 'station-title.png'])
      expect(readFileSync('public/art/space/' + name).length).toBeGreaterThan(100000);
  });
  it('packages native station sprites with a pinned source and redistributable asset licenses', () => {
    const root = 'public/art/space/station-kit/';
    const manifest = JSON.parse(readFileSync(root + 'sources.json', 'utf8'));
    expect(manifest.revision).toMatch(/^[a-f0-9]{40}$/);
    for (const file of Object.values(STATION_ART)) {
      const png = readFileSync(root + file);
      expect(png.readUInt32BE(16), file).toBeGreaterThanOrEqual(32);
      expect(png.readUInt32BE(16) % 32, file).toBe(0);
      expect(png.readUInt32BE(20), file).toBeGreaterThanOrEqual(32);
      expect(png.readUInt32BE(20) % 32, file).toBe(0);
      const source = manifest.files.find((entry: { file: string }) => entry.file === file);
      expect(source, file).toBeTruthy();
      expect(['CC-BY-SA-3.0', 'CC0-1.0']).toContain(source.license);
    }
    expect(readFileSync(root + 'CC-BY-SA-3.0.txt', 'utf8')).toContain('Attribution');
    expect(readFileSync(root + 'ATTRIBUTION.html', 'utf8')).toContain('Original source');
  });
});
