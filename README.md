# Horizon Discovery

**Horizon Discovery** brings **ORRbit Academy** and **Last Stop** together in one game. Each mode has its own start and continue choices on the shared main menu; Last Stop's **New journey** opens setup directly. Settings, Fullscreen and Credits are shared. Both modes return to the same main menu and keep separate saves.

The shared loading screen, browser/install/Windows icons and compact translucent menu use one handheld-era Earth/rail/orbit identity. The pixel backdrop favors charcoal, plum, orange and forest greens over blue, with an ACF wordmark integrated into a roof sign. Run `npm run assets:icons` to regenerate the icon sizes and pixel wordmark, then `npm run assets:menu` to rebake the backdrop after artwork changes. The main menu loads independently; renderer and scene initialization wait until play begins.

Academy's primary path is now **The missing handoff**: one hub, three fixed ICCM rooms, nine encounters, Pip the space otter, lessons, a mission journal, and a separate save/resume slot. Complete and verify a prepared fictional referral, then try a different record independently. Classic and earlier Academy records keep their own slots. See [the playable release and its content boundaries](docs/ACADEMY_ADVENTURE.md).

The adventure uses WASD/arrows or left stick to walk, E/A to use, F/RB to cycle targets, J for the journal, H/F1 for Pip, M for the map, and Escape/Start for the menu. Its scenarios, evidence, assistance status, and room progress save in a distinct adventure slot.

The following match-oriented station details describe retained previous-practice options. Those decks use the journey seed to vary room spans, hull sizes, side modules, route connections and left/right arrangement. Wall switches sit beside pressure doors. Idle hands are empty; collected parts appear only during transfer and remain in the Bag. Alloy and wire are optional materials for a maintenance shortcut. They are not required for the new orientation.

Academy interactions use **E / controller A** for the highlighted object or person. Click a nearby object to use it; clicking a farther visible object walks toward it. **F / RB** cycles nearby targets without opening a menu; Shift+F cycles back. Collecting, assembly, switching, searching and conversation have short physical feedback. **I or 3** opens the Bag with actual carried parts, their sources and the bypass-kit recipe. Collect alloy and wire, assemble at the Workshop, then use the kit on the shared Cargo / Crew maintenance hatch. Parts persist through saves and travel, and reset for the next hiding turn.

The Academy shuttle has a visible hull, cockpit and properly sized cabin seats, with actual passengers boarding, sitting and disembarking on their real journey clock. The deck map is on the left and curses on the right, matching classic play. Stamina, objectives and tools stack without overlap; Investigation and Training use compact pause-style windows with optional detail.

Academy decks have eight working ORRBI residents: pilot, civilian, trader, security officer, engineer, medic, botanist and dockworker. Each has a directional uniform, recognizable equipment, job-specific conversations and reachable work/break routines. Walk close to see their job and press E to talk. Nearby equipment keeps its own interaction priority when it is closer.

The Academy station repair brings a smaller working deck, quieter steel surfaces, native machinery sprites, an authored pixel crew atlas, clearer role/objective controls and a route-focused Star atlas. Use the fabricator for a noisy masking cycle, repair the relay stand, or take a galley refreshment to recover stamina.

Earlier Story records retain their untimed maintenance assignment. New records begin with the ORRbit and ICCM orientation described above. Curriculum assessment remains separate. Radio clues and prepared truthful replies use the normal game flow without unrelated quiz interruptions. Earlier academic progress and ongoing saved assignments are preserved.

The hiding-turn clarity update adds a compact **Hiding plan** with card choices, reachable cover routes and nearby exit states. Danger distinguishes town arrival, audible movement, nearby inspection, witnessed entry and direct sight. Capture results explain the cause and show recent route/evidence events. Classic replies are ready to send immediately. Cards use town-style pixel vignettes and labeled rules; Investigation groups its questions and keeps current evidence visible. The map uses closer traveler markers, stronger route selection and optional route preferences. Search time labels distinguish elapsed and remaining time; fast-forward is highlighted. **Settings → General → Show player marker** controls the foot ring. Existing saves keep their stored town layouts; new towns have broader, district-specific waterway bends.

The Academy station update adds tapered ORRBI silhouettes, full side faces and planted walking, crew accessories, full-size berths, four deck layouts, and automatic sliding pressure doors. Click the local deck map to expand it, walk to a room or assign your partner. The regional network has numbered stops, route highlighting, pan/zoom controls and grouped arrivals. Shuttle cabins show the actual traveling crew and keep route planning, notes, cards and stamp activities available.

In Academy, **V** opens appearance settings with six accessory choices. Sprint stamina appears during use and recovery; exhausted crew can sprint again at 25%. Procedure practice resumes its saved step by role and chapter. Classic and Academy saves remain separate, with named Continue actions on the title screen.

**Start training** opens Story Campaign with ten chapters, four learning tracks and separate seeker/hider mastery. **Explore the stations** opens Free Flight. After orientation, walk the station corridors, conceal yourself in cargo cover, find the crew and board orbital shuttles. Field terminals provide sourced questions, demonstrations, practice and assessments. Sensor requests and hider replies retain the shared clue and card rules; curriculum work stays in the field manual. Press **F1** for the field manual and **F2** to ask about ORRbit. Orbital matches, classic matches and training records save separately.

The bundled Academy pack is a **November 27, 2026 research snapshot, pending policy-owner review**. It uses fictional records and simplified workflow simulations. Questions search the included guidance locally; there is no live work-system connection or unrestricted policy-generating model. A practice qualification covers the selected lessons and roles, not all ORR policy or official certification. See [Academy content and verification contract](docs/ACADEMY.md) and [space asset sources](public/art/space/ART-SOURCES.md). The orbital cast preserves the supplied ORRBI reference silhouettes and uses an authored pixel atlas with six shell-color variants. The earlier equipment illustrations and tile atlas can be recreated with `node scripts/make-space-sprites.mjs`.

## Windows release candidate

Run `npm run release:windows` to generate `releases/Last-Stop-Windows.zip`, then extract it and double-click **Last Stop.exe**. Generated releases are kept outside Git. The launcher uses a dedicated Edge app window and bundled offline assets; players do not need Node or a terminal. Requires 64-bit Windows, Microsoft Edge and .NET Framework 4.8. This candidate is unsigned. To move an existing browser/development match, export it from the old game and import it through Settings → Saves & recovery in the Windows app. Source/development instructions follow below.

Choose **Learn to play** for a hands-on introduction covering both roles. **New journey** defaults to Quick (six-minute searches, three turns unless a tie needs another set); Classic retains six-point matches and ten-minute searches. Difficulty explains the seeker speed and sight changes before play.

Map stays visible; **Menu**, Escape or controller Start opens the paused field-tools menu. Q opens Ask and N opens Notes. Settings separates General, Sound, Controls, NPCs, Saves and Help into named tabs. All options apply immediately.

The soundscape is original, synthesized locally: music, footsteps, cover, cards, question/answer cues and vehicle ambience. Separate master/music/effects/ambience levels persist between sessions. Save imports are validated and a previous autosave can be recovered through Settings. No analytics or reports are uploaded automatically.

For release verification run `npm test`, `npm run release:windows`, `npm run verify:release`, and `npm run test:browser` in sequence. The browser tests currently use the local dev server. `node scripts/balance-check.mjs` records deterministic match baselines. [Playtest protocol](docs/PLAYTEST.md) separates automated checks from real-player and physical-controller gates.

A playable single-player travel and deduction game. Walk through original pixel towns, take scheduled trains, hide from Mira and Kit, then team up to find them. Places, characters and adaptation rules are original. Orbital environment artwork includes a credited Space Station 14 sprite subset.

New journeys give residential houses a larger interior behind the same small street entrance. A 22×16-tile home contains a bedroom, kitchen and sitting room, with real furniture collision, sight-blocking partitions and working doors/windows. Seekers and companions use the same doorways. Older saved worlds keep their stored layouts; saves made inside a larger home resume there normally.

## Run

Requires Node.js 22.12 or newer and npm. Tested with Node 22.19 on Windows and Microsoft Edge.

```sh
git clone https://github.com/dawidperkowskiACFHHS/traintraining.git
cd traintraining
npm ci
npm run dev
```

Open **http://127.0.0.1:5187**. New journey keeps journey type, format, difficulty, 20/30/40 stations and world seed together in one popup, with visible choices instead of dropdowns. Guided introduction shows its fixed training rules. No account, external map, inference service or runtime asset download is needed.

**Ollama NPC AI is enabled by default.** The game connects to the local Ollama server at `http://127.0.0.1:11434`, discovers installed local models and automatically selects the smallest. In **Settings → Local NPC AI**, choose another installed model, reconnect, or switch to classic NPCs. Your choice persists between sessions. The game never downloads a model automatically.

If Ollama is installed but stopped, open its desktop app or run `ollama serve` in another terminal. If no models are installed, add one using Ollama, then select Reconnect. The game remains playable with classic NPC behavior while a model is unavailable, loading or thinking. An unavailable connection retries periodically.

The model guides questions, travel/search choices, hiding destinations/corners and legal card plays. Mira and Kit retain distinct personalities. Model dialogue is shown as a **Plan**, while questions and clue answers remain calculated by the game. Each NPC gets its own role-appropriate observations; seekers receive no hidden hider position. The simulation validates every action and retains collision, cooldowns, costs, visibility and capture rules. No executable tools or arbitrary model commands are accepted.

The integration uses Ollama’s official [model discovery](https://docs.ollama.com/api/tags) and [chat API with structured output](https://docs.ollama.com/api/chat). If a browser connection is blocked, check Ollama’s [local origin configuration](https://docs.ollama.com/faq). Running the game through the localhost development/preview server is recommended.

```sh
npm test                 # deterministic simulation and rules tests
npm run build           # type check and produce dist/
npm run preview         # serve the production build
npm run test:browser     # browser interaction tests; start npm run dev first
npm run audit:stealth   # cover coverage, isolated captures and sprint measurements
npm run assets:icons    # export browser, install, touch and Windows icons
npm run assets:menu     # bake the shared title artwork without runtime generation
npm run profile:startup -- current --play # cold production startup profile (port 5191)
npm run assets          # regenerate the 24 bundled original card illustrations
npm run format          # format project source and documentation
```

Browser tests use installed Microsoft Edge. On another platform change `channel: 'msedge'` in `playwright.config.ts` to a locally installed Chrome channel, or remove `channel` and run `npx playwright install chromium`.

For repeatable startup measurements, first run `npm run build` and `npm run preview -- --port 5191 --strictPort`. Then run `npm run profile:startup -- current --play`; it records three cold production runs with 4× CPU throttling under `artifacts/performance/`. `STARTUP_PROFILE_URL` selects another preview address; `PLAYWRIGHT_EXECUTABLE_PATH` can specify the browser executable. `node scripts/verify-startup.mjs` separately checks offline reload/play and desktop keepalive at that address.

## Play

**WASD / arrows** walk. Click an accessible tile to walk there. **E** interacts, opens railway planning near the station, talks to residents, or explicitly tags a visible hider within reach. **M** opens the regional map; **Q**, **N**, **T**, **C** open questions, notes, teammate commands and the card guide. **Space** pauses everyone. The visible clock buttons select **1×, 2×, 4× or 8×** speed; **[ / ]** steps between rates. Menu also cycles speed with keyboard/controller input. Escape closes a panel. Movement, interaction, map and pause bindings can be changed in Settings.

Hold **Shift** or the controller **right trigger** to sprint at 1.65× walking speed. The on-screen **Sprint** toggle also works with click-to-walk. Sprinting makes a character visible from farther away along clear sightlines. Both sprint and hide keys can be rebound in Settings.

Stand inside a bush or hedge, or just behind a crate, then press **H**, controller **X**, or click **Hide** to conceal yourself. The button lights up when cover is close enough. Stay still: movement or pressing Hide again breaks concealment. Seekers can discover and tag you by inspecting from close range; cover is not invulnerability. Walls, trees and crates also block actual sightlines. Your chosen cover is retained when local search begins. You can keep moving within the district and hide again beside walls, trees, stalls, benches or other solid cover.

Seekers focus on a chase instead of asking questions when either teammate sees you or is following a recent sighting. Break actual sightlines and change position to lose them; they search the last observed point rather than tracking unseen movement. Hiding in front of them does not erase the chase. A witnessed furniture entry is remembered and inspected, and **Spot seen** warns when your hiding place is known. Exceptionally sheltered hedges or a wardrobe in a room with both lights off and blinds closed can grant a single natural-20 escape chance (5%), only when every witness is more than three tiles away. Lucky attempts have a 30-second cooldown and survive saves; repeatedly tapping Hide cannot reroll them. Close inspection still works.

New games generate irregular settlement locations, curved railways, winding streets, offset buildings, rivers and uneven shorelines. Start a new match to see the new geography and cover placements. Existing saved worlds keep their original layouts and remain playable.

New towns also have recognizable café awnings, book displays, shop windows, residential gardens and industrial loading bays. Larger interiors offer preparation areas, shelf aisles, divided rooms and stock rooms with connected passages. Gates, windows, switches, blinds and moved displays show their actual state. Travelers peek, inspect, rummage, squeeze through windows and wait expressively. Café steam, a porter’s luggage trolley, residents using counters/tables, working clocks and live departure boards add activity around useful places. Pause and reduced-motion settings apply. Start a new journey for the revised layouts; existing saves retain their stored streets and furniture.

Menu → Notebook expands the live notebook; its close button folds it away. Menu also contains settings, saves and secondary tools; Escape or controller Start opens it. Cards peek out from the bottom in a small fan. Hover, focus, **R**, or controller **LB** opens the hand. Arrows/stick browse, **Enter / A** inspects, and **Escape / B** stows. Moving or successfully playing a card also stows the hand. Required rewards, reactions and overflow choices remain fully visible.

Click your portrait, press **V**, or select **Customize character** in the match menu or Settings to edit your traveler. Choose a skin tone, hairstyle, hair color, shirt, trousers, and no accessory, a cap, or a backpack. Four walking previews update together; **Randomize** creates another combination. **Save appearance** applies the look to the world, portraits, and regional/replay map marker. **Cancel**, Escape, or gamepad B leaves it unchanged. Your look is saved locally between sessions and new matches, and included in exported match saves. Older saves remain compatible.

Gamepad **View / Back** opens the editor. Use the d-pad to focus a selector, **A** to edit, d-pad to change its value, and **A** again to finish editing. Navigate to **Save appearance** and press A to keep it, or B to cancel. The editor pauses the game clock. Reduced motion starts its walking preview paused; **Animate preview** explicitly enables it.

To hide, choose **New journey → Start game** to begin the head start, plan a timely trip on the map, and select **Walk to platform & travel**. This walks to the platform, waits for scheduled departures, transfers and disembarks. Choose **Hide in [district]** beyond the common starting station before the deadline. A lasting confirmation names your chosen district while the remaining head start gives you time to find cover. A light foot ring identifies your traveler. New towns have enterable cafés, homes, libraries and small shopping arcades with different furniture and routes; roofs cut away inside. Existing saves retain their stored town layouts.

When a question arrives while hiding, the field map, survey kit, radar, travel log, compass or camera shows the calculated truthful reply immediately. Review it, then **Send reply**. There are no incorrect-answer choices. A camera preview shows the actual image sent. The clock stays paused, and reaction cards remain available.

To seek, open Ask to see all six question sections. Hover or focus an icon for its full question, anchor, hider reward and availability; click an available icon to ask. Review the notebook’s verified exclusions, station postcards and personal theories. Both seekers share one cooldown. Tell your teammate to follow, search the current district, inspect the nearest hiding corner, meet at a station, handle a curse, or suggest a plan. Your teammate suggests a question in **Ask**, showing its origin and hider reward before you approve; you can choose your own question instead. Enable automatic questioning in **Settings > Controls & assistance** if preferred. The teammate follows the party leader, boards the same service, shares observations and can tag the hider. Commands to meet or handle a curse route the party together.

When seekers reach the hiding district, manual movement remains available. Break sightlines, hide again or play a card. Emergency Exit adds a six-second 25% speed burst to a bounded, visible, capturable relocation. The private local-endgame trigger does not reveal a district to the seekers.

Orange curses delay movement or investigation. Blue tools change your options. Purple bonuses count only while retained. Inspect a hand card to read its rules and select any **additional** discard costs. A pending question and human reward selection tactically pause every participant. Match printed stamps to clear paperwork, or enable automatic simplified resolution. Seekers perform shared errands together.

Click a reward card to read its full rules, then **Take [card]** (or **Select [card]** when choosing several). The last required choice adds the cards to your hand immediately. The regional map uses a metro diagram with lettered service lines, interchange rings, explicit exclusions and named seeker markers; unknown opponents remain hidden and old sightings show their age.

## Local stealth and short challenges

New journeys combine investigation with the timetable. Seekers share two radio calls; one physical field clue per district can narrow the map, and checking a different district restores two calls. Station boards, traveling witnesses and landmark viewpoints offer different comparisons. Investigation keeps every question icon and three pictured places visible in one view. Select a question to read it before asking; click a place to walk there and check automatically. Witness opportunities follow real service departures, so compare leaving now with checking a clue in Map → Plan. Choose the first train, bus, ferry or foot service where available; boarding and transfers remain assisted. On a connecting journey, Get off for a clue stops both seekers together and remembers the onward destination.

At the final district, assign your partner to check the courtyard, watch a rear exit or search rooms while you investigate another route. Checked rooms can be occupied again. With 1:00 and 0:30 left, seekers already in the hiding district hear a temporary area clue; it never tracks later movement. The clock shows the remaining search time. At timeout the score settles, then a skippable photograph reveals the actual final hiding place. Practice results offer Practice again, Start full journey and Main menu directly. Guided lessons, short challenges and older classic saves keep their prior investigation rules. Orbital assignments now use the shared two-call investigation loop, with dock manifests, shuttle liaisons and observation arrays supplying physical clues and radio refills. Older orbital saves upgrade once while retaining match, workshop and learning progress.

Press **E / controller A** near an object or click its action prompt to use it directly. The small arrow beside the prompt, or **Menu → Nearby objects & distractions**, opens a compact menu with other nearby actions, distractions and optional Details. **H / controller X** enters a nearby hiding place or leaves your current one. Selecting a hiding place from slightly farther away walks into it automatically. Movement leaves hiding; climbing out from under a counter takes a short moment.

- **Wardrobes, changing rooms, café booths and counters** have different visibility, inspection times and exit costs. Seekers choose Inspect and stay nearby until the inspection completes; moving cancels it. A wardrobe must be inspected before its occupant can be tagged. Open booths can expose someone at very close range.
- **Noise and crowds:** running and opening doors make audible leads; walls reduce how far sound carries. Crowds, café chatter, rain and an actual passing train soften noise. Stand still in a crowd to blend in; walking or sprinting makes you stand out. Visible running can leave a brief genuine footprint trail.
- **Distractions:** leave false footprints in front of you or throw a noisemaker at nearby clear ground/an object. They share an 18-second cooldown. Seekers investigate sounds and visible footprints, then move on. Neither changes verified answers, exclusions or the fixed hiding district.
- **Rooms and routes:** switches dim rooms, blinds reduce street silhouettes, and movable stools/displays change actual collision and sightlines. Window escapes, back doors, shopping service passages and courtyard gates appear where the stored geometry has a reachable connection. Opening one makes a shared route; movement through it is physical. Furniture cannot be moved into a person, an interaction point or a position that severs existing paths.
- **Active errands:** at bridge, tourist and scenic tasks, follow the three displayed steps. Correct beats add two seconds of progress, with a 1.5-second beat cooldown. Standing at the target still progresses normally; NPCs can also help. Stamp paperwork retains its own puzzle.
- **Soundscapes and replay:** cafés/crowds have a synthesized conversational murmur, stations have PA chimes, rain has an outdoor/roof treatment, and indoors muffles the ambience. Separate mixer controls and master mute apply. The replay explains the largest verified exclusion, recorded exposure and local leads; click an event to jump to its time and read its location.

Choose **Short challenges** on the title screen or in Menu: **Escape the shopping district** (open a side route and reach the platform within 120 seconds), **Three questions, one hider** (three candidate districts, a shared three-question budget and 150 seconds), or **Travel light** (survive 90 seconds without cards). Challenges use fixed seeds and normal movement, visibility, capture and save rules. They do not award full-match standings. Existing saves keep their towns; compatible local interactions are derived from their stored geometry on first visit.

The default head start is 120 game seconds and the search cap is 600. Search survival plus the best two qualifying retained bonuses, capped at +120 seconds, determines hiding scores. Everyone hides from the same starting station during a set. Rank the three turns for 3/1/0 points, with survival breaking bonus-score ties. Exact ties share placement points. Forfeits receive zero. A unique leader at six or more wins only after a complete set; a tied lead requires another set.

## Saves and accessibility

The game autosaves to browser local storage every seven seconds while playing, on a window/tab handoff, and at round transitions. **Save** writes immediately. **Settings → Export save** creates a portable JSON file; **Match menu → Import save** restores it. Saved state includes the generated region, clock, exact journeys, random stream, hand/deck/discards, pending choices, active curses and tools, sampled puzzle completion times, knowledge, notes, event log, results and settings. Backgrounding the game pauses it; elapsed offline time never adds score. Loading resumes at normal speed.

Settings include 100–140% text size, reduced camera motion/animation, optional pause while reading panels, simplified paperwork, sound, and keyboard rebinding. A standard gamepad supports walking, interaction, map, pause and panel focus/selection. Hardware controllers have not been physically tested; automated tests exercise the standard browser gamepad mapping.

## Project map

- [Architecture and rule decisions](docs/ARCHITECTURE.md)
- [Art direction](docs/ART_DIRECTION.md)
- [Foundation assessment and research](docs/RESEARCH.md)
- [Verification and current limits](docs/VERIFICATION.md)
- [Third-party notices](THIRD_PARTY_NOTICES.md)

This is an original digital adaptation inspired by travel hide-and-seek. It is not an official rules implementation or affiliated production.

## Illustrated adventure update

The world fills the screen beneath compact floating controls. The title menu, smooth readable fonts, illustrated cards, pocket notebook and larger selected states share one adventure style. New journeys get a fresh seed by default; entering an explicit seed reproduces the region and initial question preferences. Useful legal questions still take priority over seeded tie choices. Train, bus and ferry rides show animated vehicle interiors and passing scenery, and respect pause and reduced-motion settings.

## Services and compact windows

New regions use frequent local trains (every 12 game-clock seconds), faster bullet services between major stations (every 32s), buses that connect gaps in the railway (every 18s), coastal ferries (every 24s), and immediate footpaths. Buses can encounter deterministic road traffic, which affects real arrival time and pauses their progress; known delays appear in the planner. Existing saved edges retain their stored schedules. Start a new journey for the revised network and timing.

The metro map labels service lines L1/L2 (local), H1/H2 (bullet), Bus, F (ferry) and W (walking), with distinct colours and dash patterns. Journey keeps total time, wait, stops and Travel together; Departures shows the selected station's actual next services and intervals; Station contains details and notes. Windows use concise task layouts without automatic pagination or scrolling. The guide shows all 24 card titles; the notebook keeps complete clue/event history through named reading views.

Local trains, bullet trains, buses and ferries have distinct boarding silhouettes and interiors. City terminals, railway junctions, market stations, seaside/lakeside stations and small rural shelters reuse the town palette with different structures. Visual station upgrades do not alter collision or boarding positions.

Route planning is available under Map → Plan. Choose earliest arrival (2s interchange), extra transfer time (8s), or avoid buses, and leave now or in 15/30/60 game seconds. Journey shows the selected path; Travel books that preference and departure threshold for both seekers. Live boarding recalculates against the time the party actually reaches the platform. Timetable arrival is a disruption-free comparison; live arrival includes seeded delays and cancelled departures. Incident-free percentages are independent per-leg estimates, not guaranteed arrival odds. The planner shows the shortest interchange and scheduled service interval so you can judge the cost of missing a ride. Planning pauses the clock; 0.5× speed offers a slower running game without changing the rules. Existing saves support these choices.

The orbital environment uses native station sprites, connected bulkheads and room-specific furnishings. Imported art retains its CC-BY-SA 3.0 or CC0 license, separate from the project code license. See [station art credits](public/art/space/station-kit/ATTRIBUTION.html) and [source manifest](public/art/space/station-kit/sources.json).
