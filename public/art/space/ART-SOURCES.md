# Original space assets

`station-title.png` was created with built-in image generation. `station-deck.png` is a precise edit of that image removing crew so runtime actors are separate animated sprites. Both are project assets saved in this folder. No franchise images, characters, ships or logos were used.

## Title prompt

Use case: stylized-concept. Actual pixel-art title-screen background for a top-down industrial space station stealth and deduction training game, landscape 1536x1024. Handcrafted overhead pixel aesthetic: orbital concourse, connected metal rooms with cutaway roofs, maintenance corridors, airlocks, electric blue computer terminals, stacked cargo, vent grates, pipes, yellow-black hazard stripes, suited crew, black space beyond outer windows, and a shuttle docked on the right. Deep charcoal, gunmetal, navy, saturated amber lights, small red and electric blue lights. No pastel colors, mint, soft beige, rounded vector illustration, text, logos, UI panels or arrows. Deliberate clustered pixels and strong dark outlines, lived-in detail with legible room geometry. Keep the left third dark for a native menu. Original design with no recognizable franchise characters or ships.

## Background edit prompt

Remove every person and astronaut, including tiny crew at terminals and in corridors. Fill their former pixels with matching empty deck or empty chair. Preserve camera, geometry, walls, doors, terminals, rooms, hull windows, shuttle, cargo, colors and dimensions. This is a playable game background; characters will be separate animated sprites. No new characters, text, logos, arrows or UI. Keep industrial dark steel, electric blue and hazard yellow; no pastels.

## Runtime pixel assets

`scripts/make-space-sprites.mjs` authors `crew.png`, `tiles.png`, `portrait.png`, the equipment illustrations under `cards/`, and `manifest.json`. The crew sheet is 288x2304 with 24x32 frames: six crew members, twelve poses, four directions, three frames. The PNG generation is deterministic and uses a restricted dark steel / amber / saturated blue / red palette. Generated original station art is not modified by the sprite script.

## Playable map

The playable deck now uses the authored tile atlas and exact movement grid in `src/orbital-deck.ts` and `src/space-scene.ts`. `station-deck.png` is retained as an earlier illustration and is no longer loaded by the gameplay scene. The station environment now uses a curated Space Station 14 sprite subset under CC-BY-SA 3.0 and CC0. See `station-kit/ATTRIBUTION.html`, its full license texts, original metadata, and pinned `sources.json` for creators and original source paths. PNG files are unmodified; runtime crops, scaling, steel palette adaptation of shelving, layout and original additions form adapted environment artwork under CC-BY-SA 3.0.


## Current ORRBI cast

orrbi/spritesheet-extended.png and orrbi/portrait.png are copied from the project-owner-supplied ORRBI-animation-pack.zip (final/spritesheet-extended.png and references/canonical-base.png). No new character image generation was used. src/orrbi.ts maps the supplied 192x208 cells into 32x36 game frames and recolors only blue shell pixels for six members of the ORRBI species. Faces, blush and yellow antennas retain their original colors. It also supplies matching HUD portraits and map markers. The earlier scripted astronaut sheet is retained as an unused asset. station-title.png is also unused; the current title renders the actual station geometry.
