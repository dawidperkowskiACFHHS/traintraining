# ORRbit Field Operations

## Game direction

A space-station adaptation of Last Stop's authoritative simulation, retaining Phaser 4.2.1. Players walk industrial corridors, hide behind cargo or in lockers, pursue visible crew, deduce locations, play cards and take scheduled shuttles between application stations. There is no second abstract ship-chase simulation. The original classic mode remains available.

Art direction: dark hull steel, black space, hazard yellow, red status lamps and electric blue terminals. A tile-built cutaway station and a cast of ORRBI species variants, sharing the supplied round shell, white face and gold antenna. Square pixel-style windows and plain labeled controls; no pastel palette or decorative button arrows. The space menu uses the same game-menu language as the original, rather than a dashboard.

Gameplay and the title use the same authored, collision-driven deck and curated station sprite kit. The cast uses the supplied ORRBI animation pack with six shell colors, directional movement, gestures and expressions. Earlier generated backdrop illustrations remain unused. All stations currently share the authored deck plan; regional routes, application identity and missions differ. Additional deck plans remain future content.

## Play and learning

- Free Flight: choose seeker or hider and play the normal game with field training available anywhere.
- Story Campaign: the same game with ten ordered training chapters, separate mastery for both roles, and four learning tracks. The next learning objective appears in the HUD. The Mission screen, header Training control, and dock terminal follow the same next incomplete chapter. Training is available at any station; Free Flight still offers its local topic.
- F1 opens the field manual; F2 opens source-based questions. The dock terminal responds to E when nearby.
- Seeker sensor questions require a learning check before the selected original deduction question is sent. Hider incoming questions open a learning check, then send the original authoritative geographical reply and retain normal card rewards. Answers cannot fabricate location clues.
- Guided demonstrations, practical sequences, independent assessments and explanations use dated, source-linked content. Independent mastery requires completing an assessment without errors. Incorrect attempts preserve earlier mastery and provide feedback before a fresh attempt.
- Full Network practice qualification requires all ten chapters in both roles. Other tracks state their required chapters. This is local practice completion, not official certification or complete ORR policy coverage.

Training consoles pause the underlying game. Closing a terminal restores the prior pause state. Orbital assignments save to `last-stop-space-training-v1`; the original match slot is preserved. Learning records save separately to `last-stop-academy-v1` and support import/export. Changed content versions require requalification; prior version labels remain in the record.

## Interface organization

The title prioritizes Story Campaign for a new player and Continue for a saved assignment. Free Flight remains alongside it; learning-track selection is under a named disclosure, and returning to the classic game is a quiet utility action. An absent save no longer occupies a disabled menu row.

One Training control in the header opens Mission, Ask, Record and Settings; F1 and F2 remain direct shortcuts. Mission holds the chapter's practice, assessment, walkthrough and reference. Practice is the primary next action until completed in this visit, then Assessment takes priority. The duplicate Guide tab and repeated procedure sidebar are removed. Sources, fictional-record status, step count and all learning functions remain accessible.

Answered decisions yield space to feedback and the next action; incorrect practice answers lead to an explicit Try again action. Search suggestions recede after a query. Chapter progress stays together in a compact table, while import/export has its own named Record files screen. Track changes are available in title options and terminal Settings. Completion notices stay with their originating task instead of following the player through other sections. Current sections and selected roles use explicit pressed states as well as color. Square windows and the existing simulation remain the visual and behavioral foundation.

Terminal text size and reduced motion share the game's saved preferences, so closing or reopening training preserves those choices.

## Content provenance

The bundled pack is a research snapshot through November 27, 2026, pending policy-owner review. Sources include published resources, operational SOPs, dated release notes and explicitly labeled draft comparisons. Draft and rollout details are framed as dated scenarios, not live policy. There is no live SharePoint, Teams, mailbox or work-system connection inside the game.

The question console retrieves related authored passages. Unsupported questions produce an explicit limitation. It does not generate new policy or send questions to a model. Only fictional practice records are included. Role-specific procedures beyond the orientation pack and organizational training approval remain necessary for official use.

## Implementation

- `src/academy-content.ts`: curriculum, tracks, source passages and practical assessment content.
- `src/academy-engine.ts`: progress validation, assessment and unlock rules.
- `src/academy.ts` / `src/academy.css`: game-style course menu and field terminal.
- `src/space-scene.ts`: presentation of the existing actors and local geometry with ORRBI animations and industrial scenery.
- `src/orbital-deck.ts`: authored tile geometry shared by collision and the cutaway renderer; safe dock, task points, rooms, cover and a solid training console.
- `src/space-training.ts`: prepares orbital application stations, preserves real deck inventory rewards and draws shuttle cabins.
- `src/space-ui.css`: industrial adaptation of the original HUD, menus, cards and transit map.
- `src/main.ts`: scene activation, original simulation hooks, independent save slots and pause/resume integration.
- `scripts/make-space-sprites.mjs`: deterministic PNG generation and sprite manifest.

## Verification limits

Rules tests cover source links, progression, both roles, retries, content versions, imports, deck reachability, collision, spawn positions, original movement, save validation and physical card inventory. Browser tests cover actual walking gameplay, source questions, guided practice, story mastery, hider questions and normal rewards, enlarged text and reduced motion. Packaged verification additionally checks offline source-based practice and artwork availability.

Visual QA includes the course menu, actual station play, terminal, transit map and enlarged text. Walls and fixtures now render from the collision grid. Exhaustive human edge inspection, educational transfer, physical controller hardware and policy-owner review remain outstanding validation work.

## Readable station pass

The seeker readiness panel names the hiding crew member, explains the countdown, and offers Begin search. This uses the existing authoritative fast-forward action. Search then offers Request a location clue. The role selector explains the actual hide-and-seek loop, and chapter 1 no longer promises nonexistent beacon repairs.

A clue check preserves the exact requested question above a single training decision. Its unrelated terminal tabs are removed; Cancel, retry, source guidance and keyboard dismissal remain. A correct answer sends the request through the original simulation, then View clue resumes the simulation and opens the received answer in the clue notebook as soon as the reply arrives. Story checks use the current assignment topic. Training never fabricates location evidence.

The station stays in one cutaway view. No roofs or decorative doors are drawn over open floor. The renderer uses the same 16-pixel cells as movement; side thresholds remain on their actual side. An integer camera scale, broad floor panels, room signs, a continuous concourse stripe and a named training console establish a consistent navigation language. The environment now combines native 32-pixel Space Station 14 sprites with continuous bulkheads, room-specific surfaces, authored consoles and the ORRBI cast. Movement still uses the same saved 16-unit grid; the environment texture is displayed at half scale so its source pixels remain crisp at the normal 4x camera zoom.

### External art candidates

- [Space Station 14 textures](https://github.com/space-wizards/space-station-14/tree/master/Resources/Textures): verified public GitHub collection with station floors, walls, doors and props. Its README states that most assets use CC-BY-SA 3.0, with exceptions including noncommercial assets. Check each selected asset's metadata and preserve its license and attribution before importing. The repository's MIT code license is not a blanket art license.
- [Kenney assets](https://kenney.nl/assets): candidate for a coherent reusable pack; direct catalog access is blocked on this network, so no specific interior pack or license has been verified or imported here.
- [Tiled](https://github.com/mapeditor/tiled): verified map-authoring tool, not an art pack. Suitable for authoring explicit floor, wall, doorway and collision layers with a chosen tileset.

Use one pack at one pixel density. Do not mix platformer side-view art with top-down rooms. Validate a single room and doorway before reskinning the full deck. A selected Space Station 14 environment kit is now imported with per-family metadata, full licenses, pinned source paths and in-game attribution.

## Environment and interface refinement

Connected bulkhead caps and faces replace isolated wall blocks. Source-art vent supports punctuate long runs. Plating, cargo diamond plate and service grating establish different room surfaces; shelving, crates, bunks, lockers and machinery identify room function. Observation glass remains in blocked hull cells. Props stay within their blocked footprint, and room entrances retain their actual open thresholds. Overlapping teammate labels recede near the player.

The header has one Training entry with the full assignment available in its accessible label and tooltip. The readiness prompt gives the current state and Begin search, without repeating the full game loop or covering the map with a launch toast. Practice and assessment replace the section tabs with Back to mission; Record and Settings remain reachable through Mission. Walkthroughs, procedures and example queries are optional disclosures. Feedback is a short response and explanation with one next action; the large result stamp is removed. Sources, retries, role progress, imports, exports and keyboard focus remain available.

The sealed, chamfered hull encloses connected compartments. Archive shelving clusters around a reading desk; cargo uses marked pallet bays; crew quarters have individual cabins and a shared table; operations has grouped workstations and a chart table; the workshop has fabricators, generators and workbenches. Lamps, service trunks, observation glass and an exterior docking collar give the shell a consistent material and purpose. All open floor cells and interaction approaches are checked for reachability. Artwork and license files are included in offline caching. Saved deck layouts migrate without resetting the match or learning record.

## Compact deck and optional workshop

Deck version 3 reduces the hull from 42×38 to 37×34 cells and narrows the concourse from seven to five cells. Actors, furnishings and camera zoom retain their scale. Galley fittings, oxygen cylinders, noticeboards, tool storage and labeled supply bins add functional detail. Existing version 1/2 saves migrate onto the smaller deck while preserving match time, cards and the learning record.

An optional local activity follows a collect → craft → open-route loop, inspired by scavenging and preparation described in [Team17's Escapists 2 guide](https://www.team17.com/news/escapists-2-guide). Collect one alloy from Cargo and one wire from the Archive, assemble a bypass kit at the Workshop, then spend it on the maintenance hatch connecting Cargo and Crew Quarters. E/controller A and the contextual action use the same authoritative interaction. The recipe and missing parts are explained at the bench; the existing player plaque holds a compact inventory count. Supplies can be collected once per station per hiding turn. Parts and kits persist through saving and travel, and reset for a new turn. Both approaches represent one hatch: opening it costs one kit, makes noise, changes actual collision/pathfinding, and leaves a shortcut everyone can use in both directions. This activity does not change truthful clues, academic mastery or physical card inventory.

The initial test is whether players can discover both named supplies, predict the recipe cost and explain the risk of opening a shared route. Automated checks establish mechanics, reachability and readable feedback; human enjoyment and tactical balance still need playtesting.

## Shared-mechanics revision

The parity audit compared the orbital adapter with Last Stop's current shared investigation, travel, fieldcraft and challenge implementations. It found that an explicit training exclusion disabled the newer investigation rules, while the orbital scene omitted their visible feedback. Mechanics version 1 now enables the same rules in Free Flight and Story Campaign. Older orbital saves upgrade once, retaining elapsed time, cards, evidence, workshop inventory and curriculum progress. Reopening a save does not refill spent calls.

| Capability | Orbital behavior |
| --- | --- |
| Radio investigation | Two calls shared by seekers; only a successfully sent request spends a call. Selected requests still pass through the existing learning check. |
| Physical clue checks | Dock manifest, shuttle liaison and observation array use reachable points on the real deck. The player walks and checks on the game clock; movement cancels. One check per station supplies truthful evidence. A check beyond the starting station restores two calls. |
| Travel decisions | The existing planner compares leaving now with checking a clue first. On connecting journeys, the party can disembark together for a clue and retain its onward destination. |
| Coordinated local search | Partner commands check the concourse, watch the dock or inspect compartments. These labels map to the shared command logic and actual station targets. |
| Late sound leads | At 1:00 and 0:30 remaining, seekers already at the hiding station can receive a brief, timestamped area. It does not follow later movement or reveal a remote station. |
| World feedback | The cutaway shows available clue locations, active-check progress, heard noise, visible footprints and eligible sound-lead areas. Reduced motion retains static cues. Lead selection is cached between public-state changes rather than recomputed each rendered frame. |
| Evidence pictures | Clue previews, saved evidence and the final reveal use the same station geometry and fixtures as gameplay, including opened hatches. A collision-derived schematic is available during asset loading. |
| Short challenges | Escape the station, Three calls, one ORRBI and Travel light retain orbital scenery and characters. The escape variant uses the crafted maintenance hatch. Challenge budgets remain separate from ordinary field investigation; learning cannot issue extra equipment into them. |

Movement, witnessed pursuit, cover inspection, distractions, physical card conservation, route planning, speed controls and saved preferences were already shared and are retained. The policy curriculum and mastery criteria are unchanged. Physical field clues are game-world observations; they do not grant academic mastery or bypass the learning check on radio requests. Generic challenge rules intentionally retain their established budgets. The comparison does not claim new multiplayer, new policy content, or additional station deck layouts.

Free Flight now persists the current station's practice topic instead of overwriting it with the Story objective. Story continues to follow the next incomplete assignment. Validation passed the production build, all 223 rules tests, and twelve distinct orbital browser scenarios across the full and focused runs, including actual field-check completion/refill, learning-gated radio spending, old-save upgrade, 140% text at 880×700, all three challenge launches, story mastery, workshop crafting, hatch traversal and popup contrast. A cold-preload wait is bounded separately from gameplay assertions. Human playtesting remains necessary for pacing and enjoyment.
