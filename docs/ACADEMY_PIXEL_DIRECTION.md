# Academy pixel adventure

## Visual rules

| Axis      | Checkable rule                                                                                                                                                                                                                                                       |
| --------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Identity  | Preserve the supplied ORRBI shell, broad white face, small attached hands/feet and yellow antenna; keep the existing directional crew atlas and Pip. Outfits leave face and antenna clear.                                                                           |
| Scale     | 32 source pixels per 16 world units; 32×36 ORRBI and 32×32 Pip. Native frames retain their scale; the player-following full-screen camera uses 6×/4× world zoom for integer 3×/2× source pixels. Windows never resize or zoom the camera.                            |
| Shapes    | Low, broad control desks; shell-width seats with open antenna clearance; continuous bulkheads and recessed two-cell doorways. Furniture art stays inside its blocked footprint.                                                                                      |
| Values    | Quiet floors around #344754–#435c70, dark contact edges #172b40, steel highlights #92acb7. Crew, paper evidence and active instruments retain higher contrast.                                                                                                       |
| Palette   | Navy/steel structure, muted wood archive shelves, teal instruments, warm gold route markers. Records: blue archive; Practice: muted violet workbench; Dispatch: teal operations. Symbols and labels reinforce every gate.                                            |
| Light     | Upper-left highlights, dark lower contact edges. Imported fixtures share a measured restricted steel/wood ramp; no blur, bloom or smooth gradient lighting.                                                                                                          |
| Detail    | Furnish the existing blocked cells; keep approaches and central lanes quiet. Archive books, linked procedure bench, receiving cabinet and dock machinery identify function.                                                                                          |
| Universe  | Local deterministic PixelPlanets shader exports. The same named world appears in observation glass, station map/route preview and flight. No runtime fetch or generator.                                                                                             |
| Interface | Centered navy terminal windows, pale text, steel/cyan pixel frames, amber primary commands and compact portrait dialogue. Cartridge short headings, Atkinson long instructions/identifiers; text preference applies to HUD too. No pale task bodies or side docking. |
| Feedback  | Distance-driven footsteps, nearby console gestures, saved-state doors and boarding. Remote reading stays at rest. Small evidence/receipt cues; no routine shake, flash, freeze or input lock.                                                                        |

## Review baseline and decision

Confirmed in the baseline: exterior ICCM map cells were drawn as walls; animation cadence used wall time; all open windows selected the console gesture; several HUD headings ignored text scale. The current case-file structure, assistance rules, authored approaches and earned gates already support the learning path and remain authoritative. Room recognition by learners is unknown and requires an uncoached human session.

The complete flight-control hub is the first review slice: library, manifest desk, crew rest, mission control, dock storage/machinery, window landmark and shuttle. Capture and inspect this station before applying the shared kit to Records, Practice and Dispatch. Keep the authored geometry and strict version-2 save positions stable. Seeded exploration remains in its existing mode with the finished Town geometry serialized; Academy never calls that generator.

Review coverage: audience/comprehension, theme, actions/information, level space, interface/accessibility and characters. Puzzle and challenge/economy rules remain outside this presentation change; multiplayer/social design does not apply to this single-player adventure. Human recognition, comfort and educational transfer remain unknown. The tradeoff is richer functional landmarks against quiet circulation: dressing uses existing footprints, while the floor lanes remain usable. See the [verification record](VERIFICATION.md#academy-pixel-adventure--november-30-2026) for the completed experiment and its limits.

## Validation

Compare baseline and finished screenshots at normal play scale, compact 880×700 at 140%, and narrow layout. Inspect greyscale world contrast and a six-fixture contact sheet. Exercise the nine encounters and return dock, every clearance state, remote reading, blocked movement, boarding in both directions, offline startup and flight/task resume. Automated checks establish state and reachability; human comprehension and physical controller feel remain separate evidence gates.
