# Art direction

## Station repair standard

Station residents use the same 32×36 frames, four facings, upper-left light, dark outlines and planted footsteps as the traveling crew. Eight jobs each have a complete 144-frame outfit: pilot (navy flight jacket, peaked cap and headset), civilian (violet jacket, cream scarf and day bag), trader (brown apron, sample satchel and ledger), security (slate armor, shield badge and radio), engineer (ochre hardhat, overalls and wrench), medic (ivory coat, cyan medical marks and bag), botanist (straw hat, green apron and seed pouch), and dockworker (hardhat, reflective vest and cargo case). Clothing keeps the white face and antenna clear. Job meaning uses silhouettes and equipment as well as color. These are working station residents; Mira and Kit retain their fixed identities. Show job labels only nearby and include the job in the Talk action.

The station is a compact working habitat. Furnishings form recognizable work bays, rest areas and supply stations; the crew, doors and usable equipment carry the strongest contrast.

| Axis         | Rule                                                                                                                                                                                                |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Grid         | 32 source pixels per 16-unit movement cell; integer sprite coordinates and nearest-neighbour presentation.                                                                                          |
| Crew         | Preserve tapered colorful ORRBI silhouettes, white faces and yellow antennae; use opaque clustered pixels, consistent outlines and planted steps. The shipped crew atlas is the runtime art source. |
| Structure    | Long continuous steel wall faces; structural supports every four cells. Interior floor seams stay below 10% opacity and do not outline every cell brightly.                                         |
| Palette      | Blue-grey structure, quiet desaturated room floors, cyan information and amber physical equipment. Action meaning also uses labels and shapes.                                                      |
| Furnishings  | Upper-left light, dark lower edge, small contact shadow; native licensed machine modules inside matching full-size housings. No whole animation sheet stretched into a prop.                        |
| Layout       | Shorten the hull and room edges while keeping two-cell doors, clear approaches, hiding opportunities and a shared maintenance route. Group tools and stores around the machines that use them.      |
| Detail       | Tools, circuit assemblies, pipe connections, bedding folds and labelled supply drawers distinguish function. Keep walking lanes quiet.                                                              |
| Feedback     | Equipment changes actual saved state. Cyan/amber status lamps and concise messages acknowledge a completed action. Reduced motion retains static status cues.                                       |
| Interface    | Show role, immediate goal and countdown. Name actions by their result. Atlas highlights current station, direct links and numbered route stops; secondary labels stay subdued.                      |
| Review slice | Check Workshop, adjacent corridor, one crew member, a doorway and the atlas at normal gameplay zoom; verify collision, sight and actual interaction as well as screenshots.                         |

## Academy scale and material standard

| Axis            | Checkable rule                                                                                                                                               |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Native grid     | 32 source pixels per movement cell; ORRBI frames are 32×36. No individual prop uses a coarser pixel grid.                                                    |
| Body            | Tapered shell is 18×21 source pixels; level crown and narrower hips in every view; white face, saturated shell, gold antenna tip. No horizontal stride roll. |
| Furnishings     | Small props 1×1 cells; berths 2×1; cargo and machines 2×2; work surfaces 3–4×1–2. A berth mattress fits the full 18×21 body.                                 |
| Perspective     | Shared overhead floor plane and foot baseline. Depth follows the bottom of each footprint.                                                                   |
| Light and edges | Consistent upper-left highlights, dark lower edges, and restrained contact shadows.                                                                          |
| Materials       | Steel has quiet broad planes; glass has sparse reflections; fabric uses muted fills; vegetation has clustered leaves and soil; rubber seals remain dark.     |
| Detail          | Quiet flooring; recognizable handles, pillows, tools, screen diagrams and containers. No illegible decorative text in sprites.                               |
| Gameplay        | Door symbols supplement colors; accessories never change collision or concealment. Inspections record past checks.                                           |
| Standard room   | Workshop is the representative room. Review the crew, furniture, machines, doors and bench together at gameplay zoom.                                        |

## Academy inhabited-station pass

ORRBI have a taller, tapered capsule silhouette with a level crown and sloping shoulders: saturated bodies, white faces, expressive eyes, pink cheeks and a flexible antenna with a bright yellow tip. Keep tiny integrated hands and feet. Mira wears a headset; Kit has a scarf and small bag. Other crew use a cap, antenna band or goggles. Accessories wrap correctly around side and rear views and never affect stealth rules. North uses the same tapered shell and upper-left lighting; side views have an eight-pixel-wide three-quarter face and one near eye. Walking uses alternating foot contacts beneath a horizontally stable shell, a stable vertical baseline with a three-pixel lifted swing foot and a following antenna. Sprinting adds forward lean and longer strides. Keep body volume constant through direction and stride changes. Movement frames advance every 0.16 traveled cells, with foot contact every 0.32 cells; blocked movement rests the feet. Contact shadows stay within an 11-by-3 world-unit ellipse. Use the same 32-by-36 source grid for every crew member.

Room materials are quiet steel plates: archive garden sage (#303c36), cargo muted grey (#363b43), quarters warm grey (#3d3b40), operations teal (#243c48) and workshop amber brown (#3e3b39). Room lamps use matching warm/cool accents; wall caps remain pale steel, faces blue grey and bases dark navy. Keep seams and wear lower contrast than characters, reachable objects and entrances. Hydroponic beds occupy existing rack footprints, preserving clear aisles. The operations chart glows cyan; the assembly bench has an amber work surface, parts mat, circuit assembly, tools and drawers.

Furniture and walls sort on the same floor baseline as character feet. A foreground wall covering the controlled character fades to 18%; nearby open door hardware fades to 22%; this changes presentation only. Pressure doors slide over 0.32 simulation seconds. Closed panels block movement and sight; routes may plan through an operable closed door. Locked, unpowered and blocked doors deny access, and occupied thresholds stay open. Symbols supplement entrance colors. Pausing freezes machinery and reduced motion removes decorative cycles. Normal view uses a 4x camera; Menu offers saved 2x Wide and 6x Close views. Photographs use the same fixture drawing and geometry as play.

The Academy HUD uses a small location tag at upper left, a quiet phase/time strip at upper right, and an always-visible deck minimap below it. L expands the map. Critical actions, evidence and compact equipment stack at bottom left, with focus/hover tips above the stack. Hidden opponents never enter either map. The atlas has an original dark pixel-space backdrop, irregularly spaced station silhouettes, subdued service arcs and emphasized selected routes. All Academy menus and popups use the approved indigo/cream/gold handheld treatment; reserve Cartridge for headings and short actions, and Atkinson for paragraphs and full question choices. Preserve curriculum, radio costs, crafting, shared hatch, counterplay and match rules.

The game pairs an illustrated indie-adventure interface with colorful pixel towns. Dusk navy plaques, smooth ivory lettering and brass details float over the full-screen world; blue identifies actions and selection. Town art is authored in this project. Academy environment art combines original additions with the credited Space Station 14 subset; preserve its per-file credits and licenses under `public/art/space/station-kit/`.

| Axis             | Rule                                                                                                                                                             |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Shape            | Broad, stepped roofs; squared windows; round, layered tree crowns; 16-pixel world grid                                                                           |
| Scale            | Travelers use a 24×32 canvas; structures and props use the same 16-pixel tile density; no filtered sprite scaling                                                |
| Value            | Travelers, open doorways and station signs carry a dark outline or light focal edge; paths are visibly lighter than grass                                        |
| Ground palette   | Sage grass `#a8c67e`, olive shadow `#92b56c`, ochre paths `#ddce9e`                                                                                              |
| Water            | Restrained teal `#72b7bb`, with short pixel wave highlights and visible banks                                                                                    |
| Roofs            | Terracotta `#bc6d53`, teal `#4d9085`, gold `#d4a34f`, slate `#74848c`; consistent roof-tile pitch                                                                |
| Interface        | Dusk navy `#102634`, ivory `#eff5f5`, blue `#447fd7`, brass `#ecc787`; Atkinson body text, Barlow titles and consistent game borders                             |
| Travelers        | Human: apricot coat and cap; Mira: teal; Kit: plum; a light foot ring identifies the controlled traveler; no decorative arrow cursors                            |
| Cards            | Thick dark outlines, recurring travelers, warm travel-disaster jokes; orange curses, blue/teal tools, purple bonuses; category names and symbols duplicate color |
| Detail hierarchy | Texture remains quiet on paths; props cluster near markets, gardens, station platforms and landmarks                                                             |
| Lighting         | One restrained daylight palette, short lower/right shadows, no unrelated glow or realistic lighting assets                                                       |
| Motion           | Four directions and alternating step frames; a smooth camera, passing train and soft event ticks; very small card/result camera nudge, removable in Settings     |

Town art lives in `src/art.ts` and is rasterized locally into Phaser textures. Interior roofs are cut away for the occupied building. The same drawing function supplies evidence postcards, preventing invented photo clues. Individual district landmarks have matching original silhouettes: lighthouse, oak, windmill, boathouse, water tower and clock garden.

Residential homes in new worlds use separate 22×16-tile rooms behind their original street footprints. Retain the 16-pixel tile density and character size across the doorway; scale comes from more walkable space. Bedroom, kitchen and sitting areas share warm boards and sage partitions, with quiet rugs, clear doorway gaps and a bright entrance threshold. Center the active interior against a uniform dark surround, showing no other houses or outside terrain. The existing short fade respects reduced motion. Older saved worlds retain their original rooms.

New towns open every generated building. Cafés use tiled seating and a service counter, homes use beds, kitchen counters and a sitting area, libraries use shelf aisles, and small shopping arcades use shop counters, displays and a side entrance. Stored furnishings own both their drawn footprint and their blocked tiles. Existing saves retain their stored buildings and collision. Actors and residents sort from the same foot baseline.

The regional transit diagram uses quiet pale water and warm white paper beneath bold service lines. The detailed seeded atlas remains in spatial answer instruments. Diagram geometry and label placement are deterministic and never advance the gameplay random stream. Mira and Kit use emoji markers with names; dashed outlines and an age distinguish old sightings. Never add a marker for an unknown opponent.

Local interactive objects keep the existing timber, sage, plum and ivory palette and the same pixel density. Draw recognizably different wardrobes, curtains, booths, counters and switches. A small gold frame marks nearby reachable actions; show only the nearest object label to avoid overlapping signs. Open passages remove their closed object silhouette. Dim floors, closed blinds and moved furnishings must agree with collision and the evidence photograph. Crowd travelers reuse the original resident sprites on walkable ground. Noise rings and footprints appear only for the player or perceptible local leads. Sparse rain streaks stop with reduced motion. Use visible button surfaces and focus outlines; do not reintroduce decorative arrow cursors.

Geography is organic within the existing pixel style: winding streets, staggered building footprints, rivers with actual bridge crossings, uneven coast/lake edges and seeded vegetation. The simulated region retains irregular settlement clusters, stored railway bends and landscape features; the transit sheet renders those same connections as horizontal, vertical and 45-degree paths. Map labels shift around stations to reduce overlap. These are fictional locations, with the same geography used by questions and travel markers.

Bushes and hedges use the established dark-to-light green ramp and stepped leaf clusters. Crates use the existing ochre wood and dark framing. Their collision/inspection positions come from `Town.cover`, shared by art and rules. Foreground cover occludes the character; a faint local silhouette, foot ring and explicit In cover state keep the controlled traveler readable. Sprint uses quicker walking frames and the existing reduced-motion setting, without additional camera shake.

The customizable traveler extends the existing MIT-licensed original 24×32 sprite through palette swaps and small pixel silhouettes. It offers six skin tones, five hairstyles, six hair colors, eight shirts, six trousers and three accessory states (none, cap, backpack). Keep the same proportions, pixel density, daylight, dark shoes and small foot shadow as the other townspeople. Light eye details retain facial readability across the skin palette. NPC artwork is unchanged. No external sprite pack or new art dependency is required.

`playerCanvas` is the common renderer for gameplay frames, portrait PNGs and the map/replay marker. Four-direction walking previews use an unfiltered 96×128 atlas made from those same frames, displayed at an integer 3× scale. Each facing cycles through idle, left step, idle and right step. The editor preview is a draft; only Save appearance updates the applied traveler. Its compact selectors and cobalt focus styling follow the existing game menus. Selected colors include a name and swatch.

Classic cards now display cached 96×64 pixel vignettes from `src/card-art.ts`, using the original 24×32 traveler sprites, flat town colors, upper-left highlights and one broad pictogram. Render without filtering, with quiet scenery and readable rules outside the art. The 24 earlier illustrations remain in `public/art/cards` as preserved source assets. Finished WebP assets total about 2.65 MB. The original prompt set is retained in `docs/art-prompts.json`; archived PNG masters are in `artifacts/source-art`. The title illustration belongs to the same cast and palette. No existing franchise characters, card frames or logos are used.

Visual review uses actual browser screenshots at 1280×800, 1366×768 and 1440×900, with additional gameplay captures at 1440×1000. The world fills the viewport; compact floating controls and the hand overlay it. The tray folds away during travel so the traveler and moving scenery remain visible. Text scaling affects card widths and copy as well as notebook and body text. A color is never the sole indicator of a role, category, exclusion, selected cost or status. Tile collision, doorway appearance and visible blocking silhouettes must agree. The complete interface contract is in `DESIGN.md`.

## Environmental occlusion and travel

Buildings and trees have depth-sorted foreground layers, so the traveler can pass behind them. World signs use high-resolution smooth text above the pixel-art terrain. Cover recognition includes walkable space beside physical walls, trees, crates and substantial street furniture. Public patrol probes derive from town geometry, never a secret hider position.

`journey-scene.ts` draws distinct train, bus, ferry and walking scenes from the current timetable leg. Window scenery has layered parallax; train luggage racks, handholds, bus dashboard and wheel, seating and reflections establish the vehicle. The customized traveler and any companions on the same service appear inside. Animation uses authoritative game time and respects pause and reduced motion.

The distilled interface keeps only navigation and immediate gameplay controls over the world. Native settings sections and a small field-tools drawer replace always-visible secondary controls. Transit uses one destination plaque. The soundscape is synthesized locally from original tones and seeded noise; music, effects and ambience remain independent of the simulation RNG and respect user volume/mute preferences.

## Purposeful buildings and town life

Cafés use broad striped awnings and cup silhouettes; libraries display books and an open-book fascia; shopping arcades have large display windows; homes have flower boxes and, where grass allows, garden beds beside their approaches. Railway architecture adds long roof monitors, ribbed loading shutters and hazard-marked bays. Market towns have denser shop rows and narrow cross-alleys. Forest towns retain their small timber buildings and tree-lined clearings. All use the existing 16-pixel grid, palette, outlines and lighting.

New interiors derive furniture and collision from `interiorPlan` in `src/interiors.ts`. Larger cafés have a preparation area behind the counter, libraries have traversable shelf aisles, homes separate sleeping and sitting areas, and larger arcades have stock-room partitions with a real doorway. Small buildings use compact plans. Every walkable room tile must connect to the platform; stalls must leave front doors clear. Existing saves retain their stored furniture, buildings and streets.

Object graphics read authoritative state: raised/lowered blinds, on/off switch levers, hinged open gates and doors, and open window panels. Moved displays have wheels and leave a lighter floor patch with wheel marks. Evidence photographs use the same object-state renderer. Peeking, rummaging, inspection, window squeezing and waiting extend the original traveler poses; these change only presentation, never actor coordinates or visibility rules. Reduced motion keeps state cues while freezing frame animation.

`src/town-life.ts` adds café steam, animated clock hands, a two-row departure board, a luggage trolley and lunch cups. Steam uses game time; the board reads actual route-planner departures, and clock hands follow the existing resident clock. The trolley follows the porter's real walking errand and parks beside the platform otherwise. Residents visit reachable shop counters, garden beds and café tables. Residents inside another closed building remain hidden. These details stop with the game clock; reduced motion removes decorative steam motion. New platform luggage and gardens belong to new worlds, while compatible visual details also appear on existing worlds.

## Transit and interaction readability

The regional transit sheet uses flat warm white paper, quiet pale cyan water, saturated green/orange/blue/berry railway inks and dark station outlines. Straight and 45-degree service paths, letter badges, double-circle interchanges and a complete named legend carry the visual identity. Selection adds a dark route casing without recolouring the services. Crosses and readable muted station names reinforce exclusions. No external map artwork is used, and town artwork remains available in play and evidence photographs.

Investigation groups its small line icons into six named shelves above one shared reading area. Original object sprites appear at the direct action prompt and in the compact nearby menu; extra descriptions are disclosed on request. Object outlines, world labels and the direct action use the same nearby target. Text and highlights describe actual object state and respect game pause, scale and reduced-motion settings.

The transit sheet removes redundant headings and district prose from its primary journey view. It groups consecutive stops by service line and keeps the full route decision visible. Window composition follows task hierarchy rather than pagination. Original vehicle silhouettes distinguish a white streamlined bullet train, blue local carriage, short gold bus and ferry. City terminals use glass and broad canopies, rail junctions use industrial steel, market stations use awnings, and rural stops use small timber shelters; coastal and lakeside stations add their own materials and details. Original architecture is shared between the world and evidence photographs.

## Orbital station tile rules

- Shape and scale: a 16-unit movement cell rendered from 32-pixel source art; fixtures stay within their declared blocked footprint. Camera scale is an integer; smoothing stays off.
- View: continuous overhead cutaway, including unoccupied rooms. No roof or painted door may contradict an open cell.
- Value: black-blue void, mid-value steel floors, lighter wall caps. Crew and the usable console have the strongest light-dark separation.
- Palette roles: desaturated steel for scenery, warm yellow for the dock and concourse, cyan for the training console. Signs and doorway shape repeat each meaning without relying on hue alone.
- Detail: broad 32-pixel floor panels, small fasteners at panel corners, quiet walking routes; machinery detail stays in blocked cells.
- Edges and materials: hard pixel edges, matte metal, consistent upper-left highlights and lower-right shade; no filtered raster backdrops in play.
- Lighting: shared flat station light; room lighting can darken its room without drawing a new wall.
- Verification: every room door, interior task spot, hiding spot and console approach must remain reachable from the dock. Inspect actual walking and compact UI captures before delivery. A new pack must pass the same geometry and value checks.

## Station environment kit

Use a continuous cutaway station with connected beveled steel bulkheads. Structural walls have a broad light cap and a dark lower face; supports break the run every four cells rather than outlining every tile. Floors use 32-pixel source sprites rendered at native display density over the existing 16-unit movement grid. Quiet steel panels unify the rooms; painted work bays, furnishings and grating at real thresholds communicate function. Keep all props inside blocked cells and leave every threshold and interaction approach open.

Room silhouettes carry their purpose: bookshelves in the archive, cargo racks and crates in storage, beds and wardrobes in quarters, screens in operations, and reinforced machinery in the workshop. Reserve cyan screens and a readable interaction prompt for the training terminal. Signs use one 8-pixel source face with no duplicated labels above actors. The controlled crew member keeps the strongest outline. Use restrained upper-left light and one shared cool steel palette; avoid random scratches on walking surfaces. Imported sprite sources and licenses live with the kit.

Keep one actionable readiness message, one compact assignment link, and one primary decision in training. Source details and optional study aids remain disclosed. Show a short correct/retry response once; preserve the question context until the player advances.

## ORRBI species

Use the supplied ORRBI pack as the cast reference. The current authored renderer uses a tapered capsule, broad white face, expressive navy eyes, pink cheeks, tiny integrated limbs and a flexible gold-tipped antenna on a 32×36 source grid. Side views retain a broad three-quarter face; avoid compressing it into a narrow vertical stripe. Blue identifies the player; teal, coral, amber, violet and another bright blue distinguish crew. HUD portraits and map markers use the same renderer. Classic customization remains separate.

## Compact working deck

Reduce the pressure hull from 42x38 to 37x34 movement cells, keeping actor scale and the 4x camera unchanged. The main concourse has five clear cells between its partitions. Furniture keeps its physical scale; shorten empty aisles rather than shrinking objects. Preserve the five room functions and two-cell main thresholds. Add steel tool racks, galley fittings, oxygen cylinders and notices in small functional groups. Blue-grey metal and cream labels remain the base; amber corner brackets identify salvage and the workbench. Each interactable also has a named E/A prompt. A slatted maintenance hatch in the cargo/quarters partition must visibly change from shut to an open passage. Keep crafting optional and explain its one recipe locally, with a compact parts count in the existing HUD.

Material targets: space #060d17, hull shadow #1c2d3c, steel face #3d5365, steel cap #94a8b5, floor #252b32, console #18374b, interaction amber #dfc58b and bedding #d6d7d7. The compact crew-quarter render measured mean CIE76 delta-E 7.55 with 24 clusters (threshold 12). Small bedding and amber accents are underrepresented by dominant-color clustering; their shape, labels and grayscale separation were checked directly. New authored fixtures use the same 32px source grid as the existing kit; sprites display at 2x source density at the normal camera scale.
