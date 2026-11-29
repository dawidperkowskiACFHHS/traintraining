# Last Stop: art and interface direction

## Core experience

Explore a colorful railway region, hide in its towns, and investigate as a coordinated pair of seekers. The world fills the viewport. Keep ordinary play free of permanent panels; show a window when a player is making a decision or reading something they requested. Preserve Phaser 4.2.1 and the shared authoritative simulation.

## Visual language

The title is an illustrated indie-game title screen with a clear vertical menu and small utility links. Gameplay borrows the economical windows, cursors and limited interface palette of handheld RPGs. Do not draw console hardware, chrome, decorative status tiles or a surrounding emulator shell.

Use dark plum (#40374d), pale silver (#c8c7d1), cool green-white (#f3f6e8), muted berry for selected routes and restrained red/amber for danger and timed tasks. The original pixel window border is the 12px nine-slice in public/ui/game-window.svg, rendered at integer scale. Its frame belongs to open menus and dialogue, not every label. Selected answers use both a cursor and a pale fill; selected cards retain a checkmark. Never rely only on color.

The compact ordinary HUD contains location, the persistent HIDER/SEEKER role, the clock and Menu. Small translucent plum backplates and restrained shadows keep labels legible over bright scenery. Separate header grid cells and lower left/center/right control lanes prevent overlap. Map and nearby movement/cover actions sit at the edge of play. The next action appears once. Set/turn/scores, saves, settings, commands and help live in Menu. Escape/controller Start opens this paused menu; existing M/Q/N/T/C shortcuts remain. Notebook can be expanded from Menu. It starts closed. Required answer/reward/overflow decisions remain visible and protect the clock.

Cards rest below the screen in a small fan. Hover, keyboard focus, R or controller LB reveals the hand; focused cards lift. Enter/A inspects, Escape/B or movement stows. Opening Menu also stows the hand. The title, reward, costs and full rules stay readable independently of the illustrations. Printed card colors distinguish curses, tools and bonuses. Illustrations use original expressive adventure characters, ink and cel shading, without franchise characters or copied frames.

Card readers pair the original illustration with compact type, timing and cost facts, the complete rule text, and one primary action. Avoid repeating the summary above the same rules. Additional discards use a labeled selection count, visible checkmarks and pressed states. Bonuses offer Keep in hand; playable cards offer Play card, with an adjacent reason when unavailable. Flavor notes and the guide's general hand/scoring reference use optional disclosures. The background hand recedes while a panel is open and returns through the existing mouse, keyboard and controller flow.

Rewards keep the choices beside a stable rules-and-action area. At narrower desktop sizes, the choices become compact illustrated rows; at small widths, the reader stacks below them. Selecting a card must not shift the choices, and required rewards still need an explicit Take/Select action. Keep every choice, title, full rules and action reachable at 140% text. Feedback from an action in a popup belongs inside that popup. Routine feedback from an earlier screen must not follow the player into a new decision. Ordinary transient notices share one quiet location; passing announcements recede while a popup or another notice is active. Keep clock behavior and card rules authoritative.

## Typography and access

Atkinson Hyperlegible Next supplies readable interface copy and world signs. Pixelify Sans supplies only short gameplay headings, the role label and timer. Barlow Condensed supplies the large title logotype. Avoid pixel fonts for questions, instructions, paragraphs and card rules. Body text starts at 16px and scales to 140%. Preserve keyboard focus, semantic button labels, gamepad navigation, reduced motion and complete fit-screen decisions at 880×700 with enlarged text. Do not add scrolling or automatic pagination to game windows.

Expandable details use consistent drawn plus/minus marks beside their labels. Suppress browser disclosure triangles throughout the interface, including reference and help panels.

The incoming-question window sits near the bottom and pairs the question with an interactive field kit and a truthful reply ticket. Keep reward copy short, and put the map and reaction cards behind optional disclosure. There are no wrong-answer choices: compare stations, trace distances, sweep radar, compare the journey, follow a compass or take a real scene photograph, then send the authoritative reply. Preparation spends nothing and reaction cards remain available. Panel clock labels must match actual simulation behavior. Paperwork runs on the clock; required replies/rewards freeze everyone.

## World and characters

Use 16px terrain tiles, 24×32 travelers, consistent pixel outlines and upper-left lighting. Character faces and accessories must read at the normal game zoom. Twelve poses cover idle, walk, run, crouch, hide, interact, caught, peek, rummage, inspect, squeeze and wait in all four directions. Action poses follow real interactions and never move actor collision or alter visibility. Customization applies to gameplay, previews, portraits and map markers. Reduced motion freezes expressive animation and particles while retaining actual character movement and state cues.

| District | Materials                                    | Tactical structure                                       |
| -------- | -------------------------------------------- | -------------------------------------------------------- |
| City     | Cool stone, slate roofs, taller pale facades | Courtyards, larger blocks and garden walls               |
| Market   | Ochre paving and varied awnings              | Dense stalls, narrow cross-alleys and covered approaches |
| Coast    | Sand, pale walls and teal roofs              | Shore promenade, inland loop and pier                    |
| Lake     | Grass and timber shore paths                 | Horseshoe around water and sheltered inland path         |
| Forest   | Earth, timber cabins and pines               | Connected clearings and thin trails                      |
| Hill     | Rocky grass, warm roofs and retaining walls  | Switchbacks and short connectors                         |
| Rail     | Concrete, brick warehouses and metal         | Open yards, loading barriers and service lanes           |
| Rural    | Garden rows, cottages and hedges             | Winding lanes and sheltered field edges                  |

Seed variation changes bends, footprints, trees and cover within each family. All doors and task locations remain reachable. Old saved worlds retain their geography. Foreground roofs, trees, stalls and cover fade to 35% over the human character, with a faint silhouette above them. This never bypasses opponent visibility checks. Terrain is drawn separately to avoid opaque duplicate scenery under a faded object. The regional map uses a transit diagram; town architecture remains in the world and evidence photographs.

Nearby physical cover has a subtle outline. Concealed and spotted have separate labels and signals; close inspection still reveals cover. Only show E/A: Tag when the same range and sightline checks allow capture. Results explain why a tag succeeded. Sprint increases visibility along clear sightlines. Do not add stamina without human evidence that it improves the loop.

## Residents and dialogue

Residents have station-specific names and recognizable porter, gardener and shopkeeper outfits. Actual saved routines visit reachable work, errands, benches, lunch and home locations. They yield personal space and pause for conversation. Two game minutes advance one local hour from 08:00; lunch and evening routines reflect this clock. Only the visited town is simulated actively; residents elsewhere do not run a continuous economic simulation.

Ollama may choose among legal local activities and supply a short line using occupation, local hour, recent memories and visible nearby people. It receives no hidden districts, private cards or correct answers. Bounded memory and dialogue are saved. Local routines continue while a model is slow, unavailable or disabled. Talk always has an immediate authored response. World-anchored speech bubbles retain the full conversation in Notes. Small gestures accompany speaking; reduced motion removes them. Never present invented model dialogue as authoritative investigation evidence.

## Travel and pacing

A destination remains visible on the walk to the platform. The reserved service approaches and stops; dim through trains are labeled NON-STOP. Boarding shows the party entering the correct vehicle using real journey time. Ferries dock and foot journeys show walking. Inside trains, buses and ferries, scenery gradually reflects the destination. Keep one route plaque, with progress and time, rather than several repeated windows. The clock always exposes 1× normal speed and 2×, 4×, 8× fast-forward, with a visible selected state. Bracket keys step between rates; Menu also cycles rates for controller access. Keep the tucked hand counter above the card art and place movement controls above Map.

Seeded service conditions provide occasional faster trips, signal delays and brief repair stops. Planning includes the actual condition in the ETA. Repairs pause route progress and scenery, explain the remaining stop and resume automatically. Both seekers share the exact booked legs and conditions; no solo boarding or teleportation. Incidents are bounded and never cancel a match or require a modal.

Quick search is six minutes for new sessions; Classic remains ten. Existing saves retain their rules. NPC preparation can be skipped by advancing the same simulation. The hider's choices and at most two short sight-based escapes stay legal and visible when observed. Teammate questions default to suggestions requiring approval; automatic questioning is an explicit assistance setting. Clue notices and map exclusions explain what changed. Curses lead directly to a location/hold task and a clear completion notice.

## Identity and verification

The original cobalt train-and-ticket mark remains the browser, installed-app and Windows icon. Masters are public/brand/last-stop-mark.svg and last-stop-small.svg; regenerate with npm run assets:icons. Keep third-party font licenses and upstream attribution.

Inspect settled play, a dialogue decision, an open hand and a journey at normal playing size, plus 140% text and reduced motion. Use the real save-import and input paths for browser verification. Run deterministic rules, complete-match timing, public-geometry hiding coverage and packaged offline checks. Automated captures do not establish human fun, controller hardware compatibility or minimum hardware; track those in docs/PLAYTEST.md and docs/VERIFICATION.md.

## Capture feedback and compact results

A new authoritative capture triggers a short presentation before results: a world contact ring/burst, a reaching seeker, a caught pose, a brief tag chime and a TAG announcement naming both participants. Continue, Enter, E or controller A skips it. Effects use real time and never change actor positions, tag reach, survival or scoring. Required scoring still happens immediately. Reduced motion removes shake, bounce, sprite stretch and moving particles; a static marker/pose remains. Loading a completed save cannot replay the moment.

Results use one compact window with survival, bonus, score and the three-traveler standings. Repeated framing and excessive padding are removed; detailed scoring rules are expandable. Timeouts and forfeits remain distinct from actual tags.
The introduction's first seeking question is protected from NPC reaction cards so the learner always reaches the evidence step. Ordinary matches and later questions keep their normal card behavior. The hand counter stays stationary between its tucked and open states; the fanned cards lift above it so explicit mouse stowing cannot reopen it through a layout change.

## Investigation and nearby actions

Investigation exposes 23 questions through six stable named sections, with one compact row of question icons for the selected section. Each compact icon has a short visible label and a full accessible question name. Hover or keyboard/controller focus reveals the full question, its anchor, asking station, hider reward and legality in one reserved reading area. Clicking an available icon asks through the authoritative rules. Disabled questions remain inspectable without sending. A teammate suggestion stays secondary below the picker. Fit the complete question decision at 140% text. Use semantic categories, never a scrolling question list or automatic pages.

The nearest usable object has an explicit action prompt with its original pixel sprite, object name and current key/controller hint. Click or E/A performs that action; More nearby objects opens a small undimmed corner menu. Keep Tag and resident conversations ahead of ordinary objects. The corner menu offers short verbs, optional Details and compact distraction controls. Preserve pauses, inspection duration, physical reach, object cooldowns, noise and evidence rules. A local object marker identifies the same target; it must not imply an action through a wall.

## Regional transit diagram

Use warm white paper (#fcfbf6), dark ink (#263d45), seven distinct service colours and letter/name redundancy. Main railway strokes are 5 diagram units; auxiliary foot, ferry and bus routes use distinct dash patterns. Horizontal, vertical and 45-degree connections join the stored station locations. Double-circle interchanges indicate multiple railway lines; excluded stations retain a cross and a readable muted label. A dark outline highlights the selected itinerary while preserving each line colour. Line letters appear both on the network and in the full service legend.

Geography stays pale and schematic. Buildings, terrain textures and decorative wavelets do not compete with route tracing. Place station labels clear of nodes, other labels and routes. Known traveler markers move along the displayed service geometry, including reverse journeys, and preserve hidden-position and stale-sighting rules. Only the diagram changes: distances, timetables, world generation, evidence and saved geography retain their authoritative values.

## Fit-screen decisions

During active play, keep choices visible and avoid dropdown menus. Maps use service icons, route buttons and departure-time buttons; towns are picked directly on the map. Card categories and nearby distraction targets are direct buttons. Browse clues, diary entries and replay events on a labeled timeline. Keep native selects for occasional setup, appearance and settings choices rather than routine gameplay. Do not replace a dropdown with an unlabeled icon or hide the cost, result or unavailable-state explanation.

Every window has one task. Keep the information and action needed for that decision together. No generic Previous/Next pagination, clipped content, hidden scroll bars or shrinking the entire interface to force it to fit. Named sections are appropriate when they represent distinct tasks, such as Sound versus Controls, or Journey versus Station notes.

The map's default view contains the network, service legend and selected trip. Show the destination, total time, initial walk/wait, service codes, same-line segments, intermediate stops, known delays and Travel together. Consecutive stops on the same service line share one itinerary entry; transfers count line/service changes. District descriptions, annotations and full exclusion reasoning belong in Station; the actual next departures belong in Departures. The service comparison uses a short table rather than a paragraph/card wall. The map never has pagination.

Settings uses General, Sound, Controls, NPCs, Saves and Help. The card guide is an index of all 24 titles; selecting one opens its original artwork and full rules. The notebook retains every verified clue, personal note and recorded event, selected in Clues, My notes or Diary. Objects and Distractions are separate nearby tasks. Required answer/reward decisions keep their complete controls visible. Verify actual bounds and content overflow at normal text and 140%, including long itineraries and protected decisions.

Route decisions belong together on the region map: first service, departure threshold, earliest-arrival/extra-transfer-time/bus-avoidance preferences, itinerary, timetable versus live arrival, and clearly labelled incident estimates. Keep the booking action beside the itinerary and show the same chosen path on the diagram. Preserve the booking through saving and platform approach. Cancelled departures must be unavailable in actual routing. Do not present incident-free estimates as probabilities of catching a particular connection or hide already known disruption. Half-speed play slows the entire simulation consistently.

World action buttons use one pale cool surface (#f1f4eb), plum text (#40374d), a thin muted border and a restrained soft shadow. Do not nest yellow buttons inside dark action containers. Apply the same control treatment to objective actions, Map, Menu, movement, nearby-object actions and the hand toggle; keep information plaques distinct. Hover uses a cool tint; selection also uses an underline. Reset inherited light text and text shadows inside these pale controls.

Player condition, contextual action and objective occupy separate measured lanes at the lower left. Do not put duplicate interact text over objects when the same action is already in the HUD. Status, hiding feedback, objective notes and conversation bubbles reuse the existing game-window.svg handheld frame; action buttons retain the single pale surface. Conditions and actions must remain separate at enlarged text sizes.

## Investigation during a journey

During active play, keep choices visible and directly actionable. Use pictured places, service and timing buttons, and district selection on the map instead of dropdowns. Use a labelled timeline for long clue, diary and replay histories, retaining the selected entry in full. Configuration screens may use compact selectors; ordinary gameplay should not require opening a selector to discover its available actions.

New classic-world and orbital journeys share two seeker radio calls. One field check per district supplies truthful evidence; checks beyond the starting district also restore two calls. Guided lessons, short challenges and classic saves without the new rule retain their established investigation rules. Older orbital assignments adopt mechanics version 1 once, without resetting evidence, workshop inventory or academic progress. Their field locations are the dock manifest, shuttle liaison and observation array; radio requests retain the learning gate. The starting district is excluded when a new-rule search begins because the hider must leave it. Neither recommendations nor route forecasts may inspect the hidden district.

Investigation is one visible decision surface: all 22 question icons appear in six compact groups alongside photographs of the station board, scheduled witness location and landmark viewpoint in the current town. No tabs or dropdowns hide these choices. Selecting a question reveals its complete wording, radio cost, hider reward and availability before the separate Ask action. Each pictured place names its walking/checking time and explicitly offers Walk here & check. Explain that walking and checking are automatic, that checking supplies a clue without a radio call, and that only one place per district rewards a clue. Unavailable places retain a reason beside the picture. The partner supplies an initial useful question rather than a separate recommendations screen. Movement cancels a check; saved progress resumes normally, and the world marks the selected destination.

The region map has one station overview, with no Journey/Plan/Times/Station tabs. Keep first-service, route and departure-time buttons visible beside the itinerary and booking action. Show all service types in the selected station's departure list together. Station identity, clue status, exclusion reason and landmark remain beside the timetable; the clue-delay comparison, forecasts and editable notes use space below the diagram. Compact screens can scroll vertically instead of hiding choices behind tabs, dropdowns or disclosures. A clue-first choice remembers the onward destination without committing the player before the new evidence arrives. On-board clue stops disembark the whole party; later transfers remain assisted. Show only first services that leave the player's current station, and honour that choice in the authoritative route and saved booking.

When one candidate remains and the player arrives, the same window focuses on local search. The partner can check the courtyard, watch an exit or inspect rooms independently, while ordinary party travel still reunites them. These are public-geometry tasks. A checked room is not permanently clear. With 1:00 and 0:30 left, seekers already in the hiding district receive an eighteen-second area clue. The smaller second area and both deadlines are announced in Local search; the hider receives a warning. Leads retain their original area as the hider moves and do not expose distant districts.

The HUD retains elapsed survival and adds remaining search time. Practice is named during setup and ordinary play. Practice results omit full-match standings and unfinished hiding turns, and offer Practice again, Start full journey and Main menu. Match results retain rotation, replay and saving. A new timeout settles scoring before a brief, skippable photograph of the actual final hiding place. Loading completed results does not replay the reveal. Preserve the existing framed windows, readable body font, keyboard/controller controls and reduced-motion behavior; add no new illustration style or decorative dashboard panels.
