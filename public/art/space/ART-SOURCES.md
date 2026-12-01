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

`orrbi/station-roles.png` adds eight authored station occupations on the same 32×36 grid: pilot, civilian, trader, security, engineer, medic, botanist and dockworker. The 384×3456 atlas contains 1152 frames across twelve poses, four directions and three animation frames. Uniforms, hats, bags, tools and emblems are authored in `src/station-crew-art.ts`, with role palettes in `src/orrbi-roles.ts`. The crew export script writes both crew and station-role atlases. Job outfits are separate from the traveling cast and player accessory selection.

The owner-supplied ORRBI-animation-pack.zip is retained as a reference. The playable tapered cast uses the authored `orrbi/crew-field.png`: 384×2592 pixels, six shell palettes, twelve poses, four directions and three 32×36 frames. `src/orrbi.ts` loads this atlas as the actual runtime source, then overlays the selected crew accessories. Portraits and map markers use those same pixels. `node scripts/export-crew-art.mjs http://127.0.0.1:5187` exports the atlas from its source renderer while the local preview is running. Alpha edges are snapped to opaque pixel clusters. The earlier supplied sheet and astronaut assets remain available unchanged.

The station repair pass uses the bundled, pinned Space Station 14 plant, computer and machinery sprites at their native 32-pixel source density. Directional and animation sheets are cropped to a single frame. Machine housings, the relay repair stand, cable spool, workbench assembly and full-size bedding are authored additions on the same grid. Imported files, metadata, credits and CC-BY-SA/CC0 license texts remain in `station-kit/`; adapted environment artwork retains the existing CC-BY-SA 3.0 attribution and licensing.

## Star atlas environment

Academy's authored adventure uses a separate coordinated environment library in `src/academy-station-kit.ts`: native frames from the pinned SS14 subset, with a common steel/wood/sage palette and low ORRBI-width control/seat adaptations. Office and shuttle chairs, filing/tall cabinets and servers extend the existing subset. Complete per-file credits and licenses remain in `station-kit/sources.json`, family metadata and `ATTRIBUTION.html`. Adapted environment artwork uses CC-BY-SA 3.0. Original crew, Pip and their identity references are retained unchanged.

`planets/verdant.png`, `glacier.png` and `moon.png` are deterministic local PixelPlanets exports (Deep-Fold, MIT), with original selected shaders, full license, pinned revision, settings and hashes in that folder. `scripts/import-academy-art.mjs` imports pinned source files; `scripts/export-academy-planets.mjs` exports 96px PNGs with upper-left light and coordinated palettes. The same destination binding supplies observation glass, route previews and shuttle flight. All assets are cached for offline play. The existing exploration-mode atlas below remains intact.

atlas-backdrop.png is an original generated pixel-art environment created for this project: a quiet indigo central field, sparse stars, teal/violet nebula around the perimeter, a cropped planet at lower left and a small moon at upper right. No franchise imagery, copied artwork, text or interface controls were used. Station glyphs, service arcs, labels and crew markers are authored separately in src/orbital-network.ts and remain interactive.

## Shuttle art

The first playable Academy adventure uses the personnel ferry authored in `src/academy-adventure-art.ts`. Its docked exterior and occupied cabin are drawn from the same 256×128 hull, retaining the docking collar, glazing, cockpit, stripe and engine pods; only an interior panel changes. One scene image presents it through boarding, departure, flight, arrival and disembarkation. Existing ORRBI/Pip pixels and the pinned SS14 shuttle seat remain in use with their existing attribution and licenses. No new external asset is introduced.

`src/shuttle-art.ts` authors the original docked craft and cutaway cabin directly on the pixel canvas. Swept wings, engines, hull, glazing, cabin furniture and console are code-native project artwork. Passenger and pilot drawings reuse the shipped ORRBI crew and station-role pixels. No new external art, runtime downloads or third-party licenses were introduced.

## Carried parts and interactions

`src/field-pouch.ts` draws original alloy-plate, wire-spool and bypass-case icons on a 24px pixel canvas. `src/station-interaction-effects.ts` draws the player's utility pouch, switch pods, lever movement, reaching arm, bench-tool taps and search sweep using the station palette. These are code-native project assets; the crew action frames reuse the existing ORRBI atlases. No additional external art or license is required.
