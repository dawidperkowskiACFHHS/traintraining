# Academy Challenge Authoring Contract

Format 1.0 · Planning baseline · November 30, 2026

The [pilot pack](pilot-pack.json) supplies complete example content for the [first-station build plan](../ACADEMY_BUILD_PLAN.md). It contains six templates, nine encounters, three playable fictional record sets, one reserved transfer-test record, four text resources, and 24 bounded variation descriptors. The pack retains its design-only provenance status. The first playable runtime now bundles and evaluates this content; see [runtime behavior](../ACADEMY_ADVENTURE.md). This does not promote draft procedures to operational approval.

## Content records

| Record    | Required fields and meaning                                                                                                                                                                                                                                   |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Pack      | formatVersion, contentVersion, status, sourceSnapshot, scope, sources, objectives, rooms, gates, templates, scenarios, lessons, encounters, variants, assessment, hints, generation. Status remains design-only until implemented and reviewed.               |
| Source    | key, title, date, registry, status. The registry path resolves relative to the pack. A registry entry establishes traceability, not current policy approval.                                                                                                  |
| Objective | id, skill, claim, encounters. Claim is practice or independent-referral-skill. Every independent claim needs both taught/practiced and independent evidence.                                                                                                  |
| Template  | id, name, responseKind, basis, allowedParameters, bindingRule. Basis identifies a complete encounter used as the starting example. A shared interaction can have a different authored context, such as inspecting an initial state versus verifying a result. |
| Scenario  | id, use, briefId, subjectId, sponsorId, referralId, brief, permission, initial, fictionalRecipients, candidates, targetRecordId. Use is guided, independent, retry, or reserved-transfer. All record and recipient values are synthetic.                      |
| Encounter | id, template, room, requires, scenarioId, objectiveIds, sourceKeys, assessment, prompt, response, success, feedback, defaultFailure, hints, lessonId, result, resume. A hub encounter can have a null scenarioId.                                             |
| Lesson    | id, sourceKeys, kind, steps, independenceImpact. The illustrated referral sequence also declares illustrationsStatus; its complete text remains available without images or video.                                                                            |
| Hint      | level 1–4, text, independenceImpact, action. Impact is none or supported. The fourth hint opens the encounter's lessonId.                                                                                                                                     |
| Feedback  | when, text, impact. The fallback defaultFailure needs text and impact. Impact is none, practice-only, or supported; supported changes the current independent attempt's eligibility.                                                                          |
| Variant   | id, template, demand, parameters. Demand distinguishes cosmetic, scaffolding, and reasoning changes. Parameter names must be allowed by that template.                                                                                                        |
| Gate      | id, requires, opens. Opens identifies a room. Requirements refer to completed encounter IDs and never include a task reachable only inside that same locked room.                                                                                             |

IDs are stable across text corrections. Change contentVersion when an answer, procedure, role assumption, source applicability, required evidence, or hint impact changes. Keep historical attempts against their original content version. A wording correction that changes none of those semantics can retain the learning version while recording an editorial revision during implementation.

## Responses and completion conditions

Supported response kinds are choice, record-confirmation, sequence, workflow, and evidence-selection. The six templates reuse these five interaction kinds: application routing and resource selection both use labeled choices.

Choices and evidence options have stable IDs and learner-facing labels. A sequence declares tokens, labels, and precedence edges. Record confirmation binds candidates and target identity from the scenario. A workflow lists the supported exercise actions. The response describes interaction; the success conditions establish completion.

All conditions in an encounter's success array must pass. Each has a fact plus exactly one operator:

- equals compares a scalar value or an ordered array. Sequence order is significant.
- setEquals compares exactly the listed members, ignoring order. Extra selected evidence fails; selecting every option cannot bypass a question.

Facts come from trusted exercise state and observed interactions. A submitted client answer cannot simply declare its own record inspected, current revision, or completed prerequisites. Inspection is earned by bringing the relevant current field into view through the ordinary detail panel, scrolling, an updated visible field, or assistive focus. No dwell timer or extra acknowledgment is required. Display remaining required evidence; a missing viewed field receives neutral navigation guidance before assessment scoring. The following names define the semantic contract, not a required runtime class structure.

| Fact                                 | Value                       | Evidence requirement                                                                                          |
| ------------------------------------ | --------------------------- | ------------------------------------------------------------------------------------------------------------- |
| route.application                    | Choice ID.                  | The accepted hub application choice.                                                                          |
| resource.selectedId                  | Resource option ID.         | The applicable resource selected for the dated task.                                                          |
| identity.recordId                    | Scenario candidate ID.      | The confirmed candidate, not merely the last opened record.                                                   |
| identity.subjectInspected            | Boolean.                    | Subject field inspected on that confirmed record.                                                             |
| identity.sponsorInspected            | Boolean.                    | Sponsor field inspected on that confirmed record.                                                             |
| identity.existingReferralInspected   | Boolean.                    | Existing-referral information inspected on that record.                                                       |
| evidence.startingState               | Set of evidence option IDs. | Initial-state evidence actually inspected for the target and brief.                                           |
| sequence.order                       | Ordered token IDs.          | Submitted order, with all required tokens exactly once.                                                       |
| workflow.sent                        | Boolean.                    | The bound target referral has undergone the permitted handoff transition.                                     |
| workflow.status                      | Not sent or Pending.        | State of the bound target in this fictional content version.                                                  |
| workflow.postSendStatusInspected     | Boolean.                    | Status inspected after Send at the current target revision.                                                   |
| workflow.postSendRecipientsInspected | Boolean.                    | Notification evidence inspected after Send at the same revision.                                              |
| workflow.evidenceIsCurrent           | Boolean.                    | All required result evidence belongs to the current target/revision, not another record or the demonstration. |
| evidence.result                      | Set of evidence option IDs. | Selected result evidence, backed by the required inspections.                                                 |

The workflow target is always the encounter's bound scenario record. A candidate opened for comparison cannot silently replace it. Any meaningful mutation invalidates earlier result inspection. Repeated Send on the unchanged sent record and unchanged Save are idempotent, preserve the visible result, and do not generate another reward.

Evaluate prerequisites, record state, required inspections, and exact selections together. A correct option label alone cannot bypass a missing action. Success produces the result message and declared world effect once. A failed condition leaves valid existing work intact and uses the specific feedback or defaultFailure.

## Binding scenarios

When starting an encounter, bind its brief, permission, target, candidates, record state, and expected evidence from one scenario. Prompt tokens use a small literal allowlist: briefId, subjectId, sponsorId, and referralId. A token such as {briefId} is substituted as text, never evaluated as code or inserted as unescaped markup.

The first independent attempt binds F01–F03 to B-207. A fresh retry binds all three to C-318 together, including every scenario-specific brief, prompt, hint, acknowledgment, target identity success condition, inspected field, and record state. Preserve the stable encounter IDs while assigning a new attempt ID. Never change just the visible brief and leave B-207 as the hidden correct answer. Persist the scenario's candidate and evidence-option order; the first independent record, retry, and taught record place the correct candidate in different slots. Display the candidate label and synthetic fields, never its internal target/wrong-answer identifier.

A-104 belongs to teaching and ordinary practice variations. B-207 and C-318 are protected from earlier teaching exposure. D-429 belongs only to the facilitated transfer test and cannot enter normal generation. Exposure is tracked by record/scenario across the whole session and saved progress, not only by the most recent attempt. If all available assessment records have been exposed with substantive assistance or errors, subsequent completions are repeated practice until a new authored scenario is available.

The preparation procedure includes a Save stage, but all three playable initial referrals are already prepared and saved. The actual missing-action task does not require a meaningless extra Save click. The S1 ordering exercise explicitly concerns a fresh preparation example. A variant starting Pending and unverified requires current result inspection rather than another transmission.

## Variation limits

| Template | Parameters                                      | Constraints                                                                                                                                                                                                              |
| -------- | ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| D1       | resourceOrder, titleWording, briefPresentation. | Order is a permutation of the resource IDs. Full, task-first, and date-first titles retain the same facts and applicable referral guide.                                                                                 |
| R1       | optionOrder, requestWording, briefPresentation. | Order is a permutation of application-choice IDs. All pilot wording variants concern the same ICCM referral task.                                                                                                        |
| I1       | scenarioId, candidateOrder, mismatchEmphasis.   | Ordinary practice uses A-104. Candidate suffixes map to that scenario's target, wrong-subject, and wrong-sponsor candidates. Emphasis may change guidance, never record truth.                                           |
| S1       | initialOrder, presentation.                     | Shuffle the same four tokens. Keep all precedence dependencies for the fresh preparation example; do not randomly redefine the procedure.                                                                                |
| P1       | scenarioId, startingCondition, guidance.        | Ordinary practice uses A-104. Initial state is saved-not-sent or pending-unverified. The latter binds saved=true, sent=true, Pending, and both post-send inspection flags false. Guidance is expanded, compact, or none. |
| V1       | scenarioId, evidenceOrder, presentation.        | Result-verification variants use the current target after a successful Send; neither inspection is pre-awarded. Evidence order is a permutation containing both correct and both incorrect options.                      |

The 24 descriptors are a bounded variation catalog, not 24 new skills or additional mandatory levels. Most alter presentation or scaffolding. A pending-unverified P1 variant changes the decision, because transmission is already complete. Added variants must identify whether they change appearance, support, or reasoning demand. Ordinary variations are isolated practice copies: force assessment=practice, use a practice-only result, and do not mutate the live mission or satisfy its completion IDs. This also applies when the basis is the F03 capstone example.

Generation order is objective and content version, compatible template, allowed scenario, complete binding, option ordering, validation, then save the chosen result. Required resources use authored reachable slots. The first build does not randomize floor geometry. Source status, role meaning, transition rules, and valid evidence never become random variables.

## Assistance and assessment

F01–F03 share one eligibility state. Explain it before accepting the new assignment, keep the current state visible, and distinguish opening a record from the Confirm record commitment. Supported feedback or an answer-revealing hint makes that attempt supported; subsequent correct work still completes the mission. Starting a new compatible assessment record creates a new attempt, not a reset of all room progress. A previously earned independent result remains in history when replaying with help.

Apply each lesson's independenceImpact whenever its content is displayed during an active attempt, regardless of whether entry was Help, journal, a resource card, workflow shortcut, replay, text fallback, or a relevant external procedure link. Identity/referral worked content is supported; unrelated suite/source-orientation text is neutral. If the resource remains displayed when the attempt starts, apply its impact at once. Ordinary briefs, record fields, and source metadata are neutral. A neutral instruction to open an unviewed field is not a substantive incorrect completion claim.

The automatic nudge is an invitation to ask for help. It does not reveal the next action or advance the hint ladder. Pause/settings/navigation menus and protected reference/media reading suppress it; active challenge decision panels remain eligible, including the repeated-error offer. Required help controls remain available even when Pip is hidden, quiet, or offscreen. Navigation hints and accessibility options are neutral. Authors must classify hint impact by what the wording reveals, rather than relying only on its level.

## Authoring and review workflow

1. Select the learning objective and narrow the completion claim.
2. Find the applicable source passage and record date, status, role, and reviewer function. A dated inventory supports purpose matching; it does not establish a screen-level procedure.
3. Author a complete canonical encounter, including its state, success evidence, wrong-action feedback, all four hints, text fallback, and result.
4. Add synthetic scenarios and bind identifiers, candidates, and answers together. Protect assessment and transfer records from practice exposure.
5. Add only permitted variants and identify their type of change.
6. Run the pack checks, then have a second reader solve the encounter using its supplied information. Review each hint and misconception against the source.
7. When implemented, verify the physical route, actual interactions, pause/resume, alternate inputs, reduced motion, and all success predicates in the browser.

Run the static planning checks from the repository root:

    node docs/academy-missions/verify-pack.mjs

These checks validate references, declared data shapes, objective coverage, scenario bindings, prerequisite/gate consistency, allowed parameters, and protected-record separation. They do not establish current policy accuracy, physical deck reachability, successful runtime loading, or learning transfer. Those have separate acceptance cases in the build plan.
