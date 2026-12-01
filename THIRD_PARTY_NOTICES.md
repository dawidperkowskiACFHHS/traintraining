# Third-party notices

## Bundled runtime components

| Component           | Author                                                       | Source                                  | License | Local changes                             |
| ------------------- | ------------------------------------------------------------ | --------------------------------------- | ------- | ----------------------------------------- |
| Phaser 4.2.1        | Richard Davey / Phaser Studio Inc. and upstream contributors | https://github.com/phaserjs/phaser      | MIT     | None; pinned npm release, bundled by Vite |
| EventEmitter3 5.0.4 | Arnout Kazemier and contributors                             | https://github.com/primus/eventemitter3 | MIT     | None; Phaser dependency                   |

Full upstream license texts are retained in `public/licenses/` and are copied into the production build. Upstream legal comments in the engine distribution are preserved by the build tooling.

## Original assets

The town renderer, maps and neighborhood modules, traveler sprites, station and transport graphics, interface icons, favicon, dialogue, rules implementation and all 24 card illustrations were created specifically for this project. They are provided under the root MIT license. The current original illustrations are bundled as WebP in `public/art`; their prompt set is retained in `docs/art-prompts.json`. Earlier original SVG illustrations remain in `public/cards`. Pixel textures are generated entirely from the bundled `src/art.ts` source, without runtime downloads. Barlow Condensed Bold and Atkinson Hyperlegible Next are bundled under the SIL Open Font License 1.1. Their full upstream licenses are retained in `public/fonts/Barlow-OFL.txt` and `public/fonts/Atkinson-OFL.txt`. Font sources: https://github.com/google/fonts/tree/main/ofl/barlowcondensed and https://github.com/google/fonts/tree/main/ofl/atkinsonhyperlegiblenext.

Character customization reuses and extends those original MIT-licensed traveler sprites with palette swaps, hairstyles, a cap and a backpack. Its walking previews, portraits and map markers are generated from the same bundled renderer. This character customization uses no additional third-party sprites. Orbital environment artwork is licensed separately below.

## Optional local inference

Optional NPC inference connects to a separately installed Ollama server. No Ollama runtime or model weights are bundled or downloaded by the game. Installed models retain their own licenses and terms.

## Development dependencies

Vite, Vitest and Prettier are MIT-licensed; TypeScript and Playwright use Apache-2.0; Node type declarations use MIT. Their sources and exact transitive releases are identified by the npm lockfile, and their license texts remain in their installed packages. They are development tools, not additional shipped gameplay engines or services.

## References without copied material

RPGJS, Tuxemon, the community question/map projects, Yuka, Tiled, LDtk, MapGenerator, WFC, ngraph.path, Superpowers asset packs, Ninja Adventure, AI Town and Ollama were investigated as documented in `docs/RESEARCH.md`. No source, map, sprite, card art, character, sound or logo from those repositories was incorporated. In particular, no GPL Tuxemon code/maps/assets or LGPL MapGenerator code was copied. No Nintendo or television-production branding, artwork or map was used.

## Original audio and local launcher

The synthesized score, sound effects and ambience in `src/audio.ts`, and the loopback-only Windows launcher in `release/windows/Launcher.cs`, are original project code under the root MIT license. No third-party music recordings, sound samples, browser binary, inference runtime or model weights are bundled. The Windows launcher uses the installed Microsoft Edge and .NET Framework runtimes; their upstream licenses remain separate.

## Pixelify Sans

Copyright 2021 The Pixelify Sans Project Authors (https://github.com/eifetx/Pixelify-Sans). SIL Open Font License 1.1. The unmodified font is bundled locally; see public/fonts/Pixelify-OFL.txt. Source: https://github.com/google/fonts/tree/main/ofl/pixelifysans.

## Orbital station environment artwork

The selected sprites in `public/art/space/station-kit/` come from Space Station 14 at revision `2d6fb3b55718778d09a93172652a3518659795f5`: https://github.com/space-wizards/space-station-14. Wall supports are credited to rye-rice, 20nypercent and AftrLite; crates to EmoGarbage404; furnishings and plants to tgstation/vgstation contributors; shelving to CEV-Eris contributors and Kit0vras; floor sprites to AftrLite; computers and fabricators to tgstation contributors; the portable generator to Baystation12 contributors and PJB3005. Original family metadata retains the complete upstream source and copyright notices.

The wall, crate, furnishing, shelving and plant sprites use CC-BY-SA 3.0. Plating, reinforced floor, diamond plate and maintenance grating use CC0 1.0. No noncommercial sprite files were selected. Original PNGs and metadata are bundled unmodified. Frames are cropped, scaled and composited with original additions at runtime; the adapted station environment artwork is available under CC-BY-SA 3.0. These asset terms are separate from the root code license.

The folder includes full license texts, `ATTRIBUTION.html`, the source revision and per-file source paths in `sources.json`. The in-game Credits links to this attribution page, and the complete kit is cached for offline play.

## Academy environment expansion and planetary landmarks

Academy reuses the pinned Space Station 14 environment revision identified above. Additional office/shuttle chairs retain the tgstation family notices, filing/tall cabinets credit EmoGarbage404, and the server family retains the CEV-Eris notices. Each selected state is CC-BY-SA 3.0; the complete original family metadata, PNGs, SHA-256 hashes and paths are in `public/art/space/station-kit/sources.json`. Runtime adaptations use a shared steel/wood/plant palette, individual 32px frames and shell-width seating. Adapted environment artwork remains CC-BY-SA 3.0. This does not relicense the ORRBI or Pip character artwork.

The Verdant, Glacier and lunar PNG exports derive from **PixelPlanets**, Copyright (c) 2020 Deep-Fold, MIT: https://github.com/Deep-Fold/PixelPlanets at revision `8ec6ee305527946ae415f4e7875587c974add273`. `public/art/space/planets/LICENSE.txt` preserves the full license; `sources.json` records original shader paths and hashes, and `exports.json` records deterministic settings and output hashes. `scripts/export-academy-planets.mjs` mechanically adapts the selected canvas shaders to GLSL ES 3 for development export. Original selected shader sources ship alongside the offline PNGs. No planet generator or external asset request runs during gameplay.

## Supplied ORRBI character artwork

The ORRBI character atlas and portrait in public/art/space/orrbi were supplied by the project owner in ORRBI-animation-pack.zip. The game reuses those original files and derives smaller animation frames and six shell-color variants at runtime. The character artwork is excluded from the root code license; no third-party redistribution license is asserted for it.

## ACF wordmark scenery adaptation

The Administration for Children and Families wordmark in `public/brand/acf-source.svg` is a public-domain U.S. federal government work by HHS/ACF, sourced through the Wikimedia Commons file record linked in `public/brand/ART-SOURCES.md`. The title scenery uses a small white pixel adaptation. The original vector, source links and transformation details are retained with the asset.
