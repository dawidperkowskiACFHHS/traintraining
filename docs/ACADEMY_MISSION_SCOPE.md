# ORRbit Academy Mission Scope

Design proposal · November 30, 2026

The [build plan](ACADEMY_BUILD_PLAN.md) completes the first-station walkthrough, learning coverage, layouts, conversion boundaries, and acceptance cases. Its detailed pilot decisions take precedence over the broader catalog below. The [authoring contract](academy-missions/AUTHORING.md) and [pilot content pack](academy-missions/pilot-pack.json) supply the reusable format, nine complete encounters, and 24 bounded variation descriptors.

ORRbit Academy becomes an exploration and puzzle adventure in which each application has a station and each room teaches a topic or workflow. Players investigate a crew member's problem, collect relevant evidence, learn a procedure, perform it in a fictional practice interface, and verify the result. Completing useful work restores the station and opens the next room or destination. A small pet accompanies the player and provides contextual hints.

The central design decision is to make application knowledge useful in the world. A successful handoff can activate a dispatch console; identifying the correct application can establish the next shuttle destination. Each physical reward should follow a clear cause. Optional discoveries can add character and exploration without blocking required learning.

## Scope and evidence

| Status                      | Basis                                                                                                                                                                                                                                                                                                              |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Confirmed in the repository | Phaser 4.2.1, TypeScript, station decks, walking, doors, residents, shuttles, inventory, learning panels, saved progress, source-linked chapters, and a fictional referral demonstration. See [Academy behavior](ACADEMY.md), [curriculum](../src/academy-content.ts), and [field lesson](../src/field-lesson.ts). |
| Proposed direction          | Application stations, topic rooms, reusable challenge templates, performance-based room unlocks, and a pet replacing the following Academy teammate.                                                                                                                                                               |
| Working assumptions         | Adult workplace learners, solo browser play, short resumable sessions, keyboard/mouse and controller access, and offline access to required lessons. Target audience and session length need a pilot.                                                                                                              |
| Still to establish          | The current application inventory, authoritative procedures and labels for each role, reusable media permissions, staff available for content review, and production capacity.                                                                                                                                     |

The curriculum is a November 27, 2026 research snapshot. Some entries explicitly describe older SOPs, draft comparisons, pilots, or changing permissions. The examples below identify what to teach from that snapshot; application owners must establish the content version before a room becomes operational training. A product inventory can support an application-selection puzzle without supplying enough detail for a simulated workflow.

The [first playable adventure](ACADEMY_ADVENTURE.md) now implements the scoped hub and ICCM slice. The broader application/template catalog remains future work; old hide-and-seek assignments remain historical practice. Retain the chosen engine and useful world systems. Godot-specific runtime and test work is outside this Phaser project.

## World and learning structure

| Layer               | Purpose                                                                                                                                       | Suggested size                                                              |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Academy hub         | App Launcher orientation, Knowledge Library, pet introduction, mission board, and return point. These shared resources support every station. | One compact deck.                                                           |
| Application station | Establish the application's purpose, supported roles, and related workflows.                                                                  | Three rooms initially; expand only where there are distinct learning goals. |
| Topic room          | Resolve one understandable problem using one main skill.                                                                                      | Two to four connected encounters.                                           |
| Encounter           | One meaningful decision or manipulation with visible feedback.                                                                                | Roughly one to three minutes as an initial pacing hypothesis.               |
| Station finale      | Apply earlier skills to a different fictional record with less guidance.                                                                      | One integrated mission.                                                     |
| Optional discovery  | Collect a station stamp, find a crew note, or unlock a pet accessory.                                                                         | Short and outside required qualification.                                   |

A workflow such as Home Study referrals belongs inside its parent application station. It should not become an additional application just because the existing course gives it a chapter. Likewise, ICCM Legal can be a room or wing. The station map must distinguish actual applications from shared services, topics, and fictional locations.

Required learning rooms are untimed. The fiction concerns restoring equipment and coordinating fictional station work. Avoid portraying access to help, a person's safety, or a real case outcome as dependent on solving a game quickly. Players can leave a room, consult the Library, and return to their saved state.

### Candidate station coverage

| Destination                | Candidate rooms                                                                                                                    | Content boundary                                                                                                               |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Academy hub                | Choose an application; find an applicable guide; understand access and role scope.                                                 | Existing orientation is a starting point. Verify product names and support routes.                                             |
| ICCM                       | Identify the practice record; prepare and send a referral; verify the handoff. Later wings could address notes or Legal workflows. | The existing fictional referral is the strongest starting slice. Additional procedures need their own reviewed material.       |
| Sponsor Application        | Recognize the application purpose; prepare a fictional handoff; locate the next review destination.                                | Current pack supports orientation. Full screen-level practice needs additional procedures.                                     |
| SVT                        | Distinguish vetting work from application collection; inspect a handoff; check changes.                                            | Keep this distinct from Sponsor Application. Transfer behavior must come from a dated procedure.                               |
| HS/PRS                     | Identify provider work; navigate role-specific resources; verify a receiving-side update.                                          | Existing permissions material carries a rollback warning. Detailed access and workflow challenges depend on refreshed sources. |
| Program Operations Hub     | Route a request; identify relevant program/provider information; find applicable guidance.                                         | Begin with product purpose. Add detailed operations only when procedures are available.                                        |
| Later application stations | Bed Capacity Manager, Facility Mapper, and other applications confirmed in the inventory.                                          | Orientation destinations first. A mention in the portfolio does not justify inventing product workflows.                       |

## Challenge categories

Nine categories contain 27 candidate templates. A category describes the main player action; secondary tags can identify the topic, role, application, and supporting skills. These are a catalog for selecting content, not a commitment to build 27 separate mechanics.

| Category                     | Main action                                          | Learning outcome                                         | Typical visible result                                              |
| ---------------------------- | ---------------------------------------------------- | -------------------------------------------------------- | ------------------------------------------------------------------- |
| D · Discover and retrieve    | Find relevant information or evidence.               | Locate and recognize an applicable resource.             | Evidence card enters the journal; a relevant console is identified. |
| R · Route and classify       | Match work to a tool, role, or support route.        | Understand responsibilities and application boundaries.  | A labeled route or work tray activates.                             |
| I · Inspect and compare      | Compare records, requirements, or states.            | Notice mismatches, omissions, and duplicates.            | The specific discrepancy is marked.                                 |
| S · Sequence and connect     | Arrange actions and prerequisites.                   | Understand order, dependencies, and decision points.     | A workflow diagram connects or a machine assembles.                 |
| P · Perform a workflow       | Act in the fictional practice interface.             | Carry out a task and recognize its effects.              | The record changes state and station equipment responds.            |
| T · Troubleshoot and recover | Diagnose a failure and make the smallest correction. | Recover safely and explain the cause.                    | A fault clears without discarding valid work.                       |
| H · Coordinate a handoff     | Send appropriate work and check the receiving side.  | Understand ownership and cross-application boundaries.   | A dispatch arrives and an acknowledgment appears.                   |
| V · Verify and explain       | Inspect evidence that a task succeeded.              | Distinguish an attempted action from a confirmed result. | A verification seal opens the exit.                                 |
| C · Integrated missions      | Combine previously learned skills.                   | Transfer learning to a changed scenario.                 | The station restores service and grants onward clearance.           |

### D Discover and retrieve

| Template                       | Player action and example prompt                                                                                        | Evidence of learning                                                                                 | Safe variations                                                                           |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| D1 Find the applicable guide   | Inspect labeled shelves or search a terminal: “Which resource explains this referral task?” Collect the relevant guide. | Selects the resource by task, scope, and scenario date.                                              | Different task wording, resource locations, search terms, and plausible unrelated guides. |
| D2 Compare source scope        | Compare a training guide, release note, and conversation excerpt: “Which supports this specific instruction?”           | Identifies authority, applicability, and unresolved uncertainty. A newer date alone is insufficient. | Different document types, role scopes, effective dates, and supersession statements.      |
| D3 Assemble an evidence packet | Collect the brief, authorized role card, and relevant record: “What do we need before acting?”                          | Chooses necessary evidence and identifies what is missing.                                           | Evidence distributed across two or three reachable locations; different missing item.     |

Required objects are recognizable and labeled. Progress must not depend on spotting a tiny decorative pixel or searching every container.

### R Route and classify

| Template                   | Player action and example prompt                                                                                         | Evidence of learning                                                                                        | Safe variations                                                                                    |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| R1 Choose the application  | Place a task card at an application console: “Where would you begin this work?”                                          | Matches a task to the application purpose in the scenario's inventory.                                      | Task requests, order of destinations, and plausible applications from the same portfolio.          |
| R2 Match responsibility    | Assign a work item to an authorized fictional role: “Who can perform this action in this scenario?”                      | Uses the provided permission matrix. Seeing an application tile does not establish every permission.        | Reviewed roles and actions with different allowed combinations.                                    |
| R3 Route a support request | Build a support packet and select the documented destination: “What information would help resolve this access problem?” | Supplies relevant user, application, issue, and requested correction; follows the scenario's support route. | Missing details, access versus attribute issue, request for self versus someone else when sourced. |

### I Inspect and compare

| Template                      | Player action and example prompt                                                                          | Evidence of learning                                                                 | Safe variations                                                                                         |
| ----------------------------- | --------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------- |
| I1 Identify a record mismatch | Compare the brief with two or three synthetic records: “Which record matches this assignment?”            | Uses the required identifiers and relationship, rather than a familiar-looking name. | Synthetic identifiers, record order, and the field containing a mismatch.                               |
| I2 Find missing information   | Inspect a practice form against a provided checklist: “What is still missing before the next action?”     | Identifies the required missing field or evidence.                                   | One missing prerequisite initially; several interacting omissions in advanced rooms.                    |
| I3 Detect duplicate work      | Compare a task with an existing or automatically created related record: “Is another record needed here?” | Checks existing work before creating a duplicate.                                    | Related-record presence, record type, and whether the scenario explicitly documents automatic creation. |

### S Sequence and connect

| Template                  | Player action and example prompt                                                                           | Evidence of learning                                                                       | Safe variations                                                    |
| ------------------------- | ---------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------ |
| S1 Order the procedure    | Arrange action cards: “What must happen before sending, and what happens afterward?”                       | Preserves required dependencies; accepts alternative orders where the source permits them. | Reviewed procedures, starting state, and number of steps.          |
| S2 Connect prerequisites  | Link evidence, permission, preparation, action, and verification nodes: “What does this action depend on?” | Explains why a prerequisite matters.                                                       | Different dependency graphs with three to five nodes.              |
| S3 Choose the next branch | Inspect a state and choose the next step: “This record is already pending; what should you inspect next?”  | Responds to the current state instead of replaying every step.                             | Reviewed states and branches; optional steps only when documented. |

Ordering and linking must also work through select-and-move controls, keyboard commands, and controller focus. Dragging is optional.

### P Perform a workflow

| Template                              | Player action and example prompt                                                                      | Evidence of learning                                                       | Safe variations                                                             |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| P1 Guided practice                    | Watch or read a short demonstration, then act: “Use the practice console to complete this handoff.”   | Performs the action and sees the resulting state.                          | Different synthetic record and guidance level; stable procedure and labels. |
| P2 Complete a practice form           | Enter or choose the necessary information: “Prepare this fictional request using the brief.”          | Produces a valid practice result with the required evidence.               | Synthetic values, missing fields, and valid role scope.                     |
| P3 Apply the same skill independently | Receive a new record without highlighted steps: “Complete this task and show how you know it worked.” | Repeats the skill on changed content, with assistance recorded separately. | New identifiers, different initial state, and removed prompts.              |

The practice interface should expose a small, accurate portion of the workflow. A full replica of every application screen is outside the initial scope.

### T Troubleshoot and recover

| Template                            | Player action and example prompt                                                                                               | Evidence of learning                                                                 | Safe variations                                                         |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------ | ----------------------------------------------------------------------- |
| T1 Repair an incomplete handoff     | Inspect a saved, unsent practice record: “The team has not received it. What is missing?”                                      | Distinguishes saving, sending, and checking the result.                              | Different record and starting point within the reviewed state sequence. |
| T2 Diagnose blocked access          | Compare the action, role card, and access message: “Is the problem the record, the permission, or the application choice?”     | Identifies the supported cause and the appropriate next route.                       | Different explicit permission matrices and source-backed support steps. |
| T3 Resolve conflicting instructions | Compare two instructions with different scope or status: “Can either support this action for this role today in the scenario?” | Uses applicability and supersession; selects “verify first” when neither settles it. | Older SOP, later update, draft, and explicit rollback scenarios.        |

Mistakes preserve correct prior work. A retry changes the relevant decision or task; it does not force the player to walk back through completed rooms.

### H Coordinate a handoff

| Template                    | Player action and example prompt                                                                   | Evidence of learning                                                                  | Safe variations                                                                 |
| --------------------------- | -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| H1 Prepare a dispatch       | Select the required record and intended recipient: “What needs to go to whom?”                     | Checks the scenario's required content and recipient before sending.                  | Synthetic recipients and dispatch requirements defined by a reviewed procedure. |
| H2 Check the receiving side | Inspect sending and receiving consoles: “What confirms the handoff, and what is still unverified?” | Distinguishes sent, received, pending, and completed only as defined in the scenario. | Different supported states and visible acknowledgment evidence.                 |
| H3 Reconcile a change       | Compare an update with a related record: “What must be checked after this change?”                 | Verifies transfer behavior instead of assuming automatic synchronization.             | Fields, update timing, and explicitly documented synchronization rules.         |

### V Verify and explain

| Template                 | Player action and example prompt                                                                            | Evidence of learning                                                          | Safe variations                                                                |
| ------------------------ | ----------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| V1 Confirm the outcome   | Inspect status and required evidence: “Show what proves the task reached its intended state.”               | Selects the correct evidence; an animation or button click alone cannot pass. | Reviewed result states, evidence placement, and plausible incomplete outcomes. |
| V2 Predict the effect    | Before acting, select the expected change: “What will Save do at this point?” Then compare with the result. | Connects the action to its consequence.                                       | Supported actions and starting states.                                         |
| V3 Explain with evidence | Select a statement and highlight the supporting field or passage: “Why is this ready for the next team?”    | Gives a reason supported by visible evidence.                                 | Different misconceptions and supporting passages.                              |

Open text can support reflection, but required completion should have an inspectable scoring rule. Avoid pretending an unreviewed automatic text score measures professional judgment.

### C Integrated missions

| Template                   | Player action and example prompt                                                   | Evidence of learning                                             | Safe variations                                              |
| -------------------------- | ---------------------------------------------------------------------------------- | ---------------------------------------------------------------- | ------------------------------------------------------------ |
| C1 Restore dispatch        | Gather the brief, choose the record, complete the handoff, and verify it.          | Combines the station's taught skills on a new record.            | Changed record, initial state, and evidence order.           |
| C2 Coordinate two stations | Complete a task in one application and verify the documented handoff in another.   | Understands application boundaries and the receiving-side check. | Reviewed application pair and handoff type.                  |
| C3 Handle a changed brief  | A new source or relevant update changes the plan: “What must you check or revise?” | Re-evaluates evidence and explains which actions remain valid.   | Explicit changes to role, applicability date, or task state. |

Introduce every required component before a finale. A capstone should combine familiar decisions, with no surprise product knowledge or unrelated combination lock.

## Questions and teaching content

Questions appear where they help the action: before a consequential choice, after a mismatch, or during verification. A room can teach through inspection and practice without stopping for a multiple-choice question at every door.

The bank below contains draft examples tied to the repository's source keys. Exact labels and responsibilities inherit the chosen source version. Wrong choices should reflect plausible misunderstandings rather than obviously irrelevant joke answers.

| ID and source             | Example question                                                                                                | Expected answer or action                                                                                      | Misconception to address                                                        |
| ------------------------- | --------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| Q01 · suite               | “You need to open an application you are authorized to use. Where do you start?”                                | App Launcher, according to the scenario's orientation.                                                         | Confusing the access hub with a work application or a guidance library.         |
| Q02 · suite               | “Does a visible application tile establish permission to perform every action?”                                 | No; check the role and action permissions.                                                                     | Visibility equals unrestricted access.                                          |
| Q03 · library             | “You know which application you need. Where would you find the procedure for this task?”                        | The relevant guide through the provided resource entry point.                                                  | The launcher itself supplies every procedure.                                   |
| Q04 · home                | “Which record should you act on before preparing this referral?”                                                | Match the brief's required identifiers, sponsorship, and existing referral evidence.                           | A matching name alone is sufficient.                                            |
| Q05 · home                | “The practice referral has been saved and still says Not sent. What action makes the handoff when it is ready?” | Send Home Study Referral, then inspect Pending and the required notification evidence for this dated exercise. | Repeatedly saving transmits the record.                                         |
| Q06 · home                | “What does Save prove at this point?”                                                                           | The information was saved; it does not establish transmission.                                                 | A successful save acknowledgment means another team received it.                |
| Q07 · home                | “Which evidence is needed before this room can count the handoff as verified?”                                  | The scenario's expected status and notification recipients.                                                    | Clicking Send or seeing the console light up is enough.                         |
| Q08 · home                | “The related Release Request already exists automatically in this scenario. What should you do?”                | Inspect the existing related record and avoid manually creating a duplicate.                                   | Every workflow requires another manual record.                                  |
| Q09 · suite               | “Which application collects digital sponsor applications, and which supports vetting review?”                   | Sponsor Application and SVT respectively, within the dated portfolio.                                          | Connected applications are interchangeable.                                     |
| Q10 · suite               | “An application changed. Does that establish that every linked assessment updated?”                             | No; check the scenario's documented transfer behavior and receiving record.                                    | A change in one place proves synchronization everywhere.                        |
| Q11 · suite               | “Which tool is identified for bed capacity and availability?”                                                   | Bed Capacity Manager in the scenario's portfolio.                                                              | Every placement-related task belongs in the same application.                   |
| Q12 · suite               | “Which tool is described as supporting program operations and provider information?”                            | Program Operations Hub in the scenario's portfolio.                                                            | A casework tool necessarily owns all provider information.                      |
| Q13 · access / attributes | “The brief says the user's attribute is wrong. What information is needed to route the correction?”             | Identify the affected user, application, issue, and requested correction; use the reviewed route.              | Create a second account or keep retrying the task without diagnosing the issue. |
| Q14 · iccm / release      | “A newer message conflicts with an older guide. What makes it applicable?”                                      | Relevant product, role, effective date, status, and explicit scope or supersession.                            | The newest timestamp automatically wins.                                        |
| Q15 · roles               | “A permission announcement was followed by a rollback. What can this evidence establish?”                       | The scenario needs current permission verification; the announcement alone cannot settle access.               | An announced permission remains in force indefinitely.                          |
| Q16 · suite               | “A dated inventory labels a product Pilot. Can you assume everyone can use it now?”                             | No; verify availability for the relevant role and environment.                                                 | A portfolio entry is a current universal deployment guarantee.                  |
| Q17 · library             | “None of these resources supports the requested action. What should happen next?”                               | Identify the gap and consult the documented support or authoritative guidance route.                           | Guessing is necessary to progress.                                              |
| Q18 · home                | “The referral is Pending. Does that mean all downstream work is complete?”                                      | This exercise verifies the defined handoff only; broader completion needs its own evidence and procedure.      | One status proves the entire business process is finished.                      |

### Example question with corrective feedback

Prompt: “The referral is saved and marked Not sent. The receiving team has not received it. It is ready for handoff. What next?”

| Choice                                                            | Result and explanation                                                                                                                                          |
| ----------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Save again and finish                                             | “Saving preserves your work. This record still has not been sent. Check which action performs the handoff.” Retain the saved practice record.                   |
| Send, then verify the expected status and notification recipients | Complete the corresponding practice actions. Verification succeeds only after the expected evidence is inspected.                                               |
| Create a second referral                                          | “First inspect the existing referral. A second record does not complete this handoff and may duplicate the work.” Let the player return to the existing record. |

### Learning materials

Use one concise resource for the skill at hand: an annotated screen sequence, a short demonstration, a captioned video segment, or a worked example. Each has a clear task title, source/version, replay controls, and a text alternative. Demonstration and practice use the same field names and terminology.

Where a source video is long, author a task-specific entry point or short permitted excerpt. Required media must be available in the target delivery environment; a broken external link cannot lock a room. The first playable slice can use illustrated steps while video availability and reuse rights are established.

Watching a video does not establish task mastery. The player must perform or explain the relevant action. In the pilot, learners may complete required encounters without opening the teaching media. A separate station test-out route follows only when it can assess all skills claimed by that route. Any separately mandated attendance requirement would need its own explicit content rule.

## Generating challenge variations

Generate from reviewed templates and constrained scenario data. The generator changes the situation while preserving the lesson's supported rules. Cosmetic changes alone are useful for freshness, but they do not create a new learning objective.

| Part of a challenge | Required authored information                                                                         |
| ------------------- | ----------------------------------------------------------------------------------------------------- |
| Identity            | Template, application, room, topic, role, difficulty, content version, and stable challenge ID.       |
| Learning contract   | What the player should be able to do, prerequisite skills, and observable evidence of success.        |
| Scenario            | Fictional brief, relevant records, initial states, permitted actions, and expected consequences.      |
| Resources           | Source keys and applicability, teaching asset, required props, reachable locations, and dependencies. |
| Decisions           | Prompt, valid answers or actions, plausible misconceptions, and feedback for each supported failure.  |
| Assistance          | Observation hint, relationship hint, next-action hint, and optional worked demonstration.             |
| Completion          | Resulting state plus required verification; room reward and changes to the world.                     |
| Variation rules     | Allowed substitutions, compatible combinations, and invalid combinations to reject.                   |
| Resume data         | Selected scenario, evidence found, current state, attempt, and assistance already provided.           |

Safe variables include synthetic identifiers, crew names, record order, resource placement within a reachable area, reviewed initial states, distractors, and the amount of guidance. Procedure order, required permissions, business rules, status meanings, and deadlines change only through an explicit reviewed content variant.

Select the learning objective and role first, then a compatible template and scenario. Validate dependencies and evidence before placing objects. Save the selected scenario so reloading preserves the same problem and answer. A retry for independent practice draws a different compatible record when one is available; if the same example is reused, record it as repeated practice.

Difficulty comes from applying knowledge: fewer prompts, more plausible alternatives, combined prerequisites, or a different supported starting state. Longer walks, smaller text, hidden hotspots, time pressure, and ambiguous wording should not create difficulty.

### Example variation family

| Variant | Initial condition                                                                           | Player's key decision                                 | Stable learning objective                                   |
| ------- | ------------------------------------------------------------------------------------------- | ----------------------------------------------------- | ----------------------------------------------------------- |
| A       | Correct fictional record; prepared and unsent.                                              | Send, then verify.                                    | Saving and sending are different, and verification matters. |
| B       | Similar-looking wrong record beside the correct unsent record.                              | Identify the correct record before acting.            | The same handoff skill with record identification added.    |
| C       | Correct record already sent; verification incomplete.                                       | Inspect the result instead of repeating transmission. | Act from current state and verify the handoff.              |
| D       | A required prerequisite is missing, explicitly identified in the scenario's reviewed rules. | Resolve the prerequisite before sending.              | Apply the handoff procedure with a supported dependency.    |

A valid generator must ensure that every required clue is available before its use, mandatory objects remain reachable, and no key is locked behind its own dependency. Every problem needs a valid completion path and every supported wrong action needs understandable feedback. Accept equivalent correct paths when the procedure permits them. World decoration and optional discoveries must not change the answer.

## First playable station

Build one Academy hub and one ICCM station with three rooms. Use six reusable mechanics: D1 resource retrieval, R1 application routing, I1 record comparison, S1 step ordering, P1 practice workflow, and V1 outcome verification. The slice contains nine encounters; the independent mission composes these mechanics.

| Area                  | Encounters                                                                                                                   | What the player learns                                                                  | Visible consequence                                                             |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| Hub                   | R1: route the fictional request to ICCM.                                                                                     | Distinguish the launcher, guidance resources, and the application.                      | ICCM becomes the clearly named destination.                                     |
| Room 1 · Records bay  | D1: collect the applicable guide. I1: match brief A-104 to its record. V1: identify evidence that the handoff is incomplete. | Find guidance, identify the record, and interpret the starting state.                   | Three evidence slots fill and the practice bay opens.                           |
| Room 2 · Practice bay | S1: arrange the procedure. P1: complete a supported demonstration record.                                                    | Carry out preparation, saving, sending, and checking as defined by the content version. | The dispatch mechanism activates and opens the verification bay.                |
| Room 3 · Dispatch bay | I1: inspect new record B-207. P1: complete the task without highlighted steps. V1: show the required result evidence.        | Transfer the skill and distinguish success from an attempted action.                    | A dispatch arrives, the station signs off the mission, and onward travel opens. |

Allow roughly 15–25 minutes for this first station as a planning hypothesis. Three playable fictional records separate teaching, first independent completion, and a fresh retry. A fourth record is reserved for the facilitated transfer test. Protect assessment records from earlier practice exposure, counterbalance candidate order, and preserve the chosen presentation on resume. Shorter sessions can stop after any encounter and resume exactly there.

### Status label correction

The earlier field demonstration used Unsubmitted; runtime practice now consistently uses Not sent, matching the bundled Home Study chapter. The fictional pilot selects Not sent and Pending from the November 17 resource snapshot and uses them consistently across screens, prompts, hints, and success checks. Confirm the vocabulary before operational release. Do not silently treat different labels as equivalent in a replica of a real procedure. If the interface deliberately simplifies a status, label it as a training simplification and explain the mapping.

## Pet companion

The proposed companion is Pip, a small fictional space otter with rounded paws, a broad tail, a cream muzzle, and a simple star-shaped tag. The otter provides a distinctive silhouette beside the taller ORRBI crew. The name and species remain easy art-direction choices to revise before sprite production; a station cat is a simpler familiar alternative, and a small floating creature would reduce leg animation while changing the grounded pet feel.

The public-source search did not establish an official ACF or ORR animal mascot or a documented historical pet connection. Pip therefore has an original game identity. For an agency-history Easter egg, the tag or pet bed could carry 1980: the Refugee Act of 1980 established ORR. This is a proposed historical reference, not an animal association. See the [Refugee Act, section 411](https://www.govinfo.gov/content/pkg/STATUTE-94/pdf/STATUTE-94-Pg102.pdf#page=10).

### Role and behavior

- Replace the following Academy teammate with Pip in adventure mode. Crew members remain at their jobs as quest givers and instructors.
- Follow a short distance behind the player and settle beside consoles during reading or practice. Pip never blocks a doorway, interaction, camera view, or required object.
- Catch up along a valid route. If the player changes rooms or travels, reunite out of view or during the transition; avoid visible wall crossing.
- Ride the shuttle and curl up near the player's seat. Optional petting gives a short friendly reaction without a care meter or required resource.
- Provide authored help for the current challenge. Pip does not invent application guidance or answer unsupported policy questions.
- Offer the same hints through a persistent Help action when the pet is offscreen or its animation is disabled. Reaching the pet physically cannot become a prerequisite for help.

### Hint ladder

| Level            | Purpose                                                    | Example for the incomplete handoff                                                       |
| ---------------- | ---------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| 1 · Observation  | Direct attention to relevant evidence.                     | “Let's look at the referral status.”                                                     |
| 2 · Relationship | Connect the evidence to a learned rule.                    | “Saving keeps the record. The receiving team still needs a handoff.”                     |
| 3 · Next action  | Name the next useful operation.                            | “Use Send Home Study Referral when this record is ready, then check the result.”         |
| 4 · Worked help  | Open the applicable step or demonstrate a similar example. | Replay the send-and-verify segment, then return to the player's unchanged practice task. |

Talking to Pip offers “Remind me of the goal,” “Give me a hint,” “Show the lesson,” and “Just saying hello.” Each requested hint advances only as far as necessary. The first hint can target a missed observation, an unfamiliar term, or a misunderstood rule according to the actual challenge state.

### Assistance when the player stalls

Starting tuning values are hypotheses for the pilot:

- After 90 seconds of active play without meaningful progress, Pip gives one quiet attention cue and a brief optional, nonspoiling nudge. Require recent player input so an unattended game does not keep prompting.
- Two repetitions of the same unsuccessful choice can offer the corresponding observation hint earlier.
- Protected reference reading, video playback, text entry, pause/settings/navigation menus, pause, lost window focus, and ordinary shuttle travel do not accumulate stall time. An active challenge decision panel remains eligible for quiet help offers, including after repeated errors. Finding new relevant evidence or completing a valid step resets it.
- An automatic nudge does not advance the hint ladder. Stronger hints require a request. Limit automatic nudges to one per unresolved step; declining suppresses further offers for that room unless the player asks for help.
- Offer Automatic suggestions or Ask only, plus a separate Quiet pet setting. The Help action stays available in every setting.

Navigation help and accessibility accommodations do not reduce learning credit. Explain and display the current attempt status before the independent assignment. Track answer-revealing hints and worked resources through every entry point, including Help, the journal, and lesson replay. Supported assistance still permits mission completion and onward access, with independent skill evidence recorded separately. Offer a fresh authored retry when available; previously exposed scenarios become repeated practice. There is no public hint penalty or speed leaderboard.

## Player actions and world responses

| Action                               | Input and interaction                                             | Saved or observable result                            | Presentation work                                                  |
| ------------------------------------ | ----------------------------------------------------------------- | ----------------------------------------------------- | ------------------------------------------------------------------ |
| Walk, turn, and optionally sprint    | Existing movement controls and click-to-walk.                     | Arrive at a reachable interaction point.              | Reuse crew locomotion and doors; sprint is optional for learning.  |
| Inspect an object or record          | Existing contextual Use action and selectable record fields.      | Add evidence or mark inspected information.           | Face the target, short lean/reach, then readable evidence.         |
| Collect or present evidence          | Use a nearby resource, then choose the evidence card when needed. | Journal gains an item or a task accepts it.           | Brief hand transfer and a small journal acknowledgment.            |
| Talk to a crew member                | Contextual Talk.                                                  | Receive brief, response, or acknowledgment.           | Face each other; short integrated gesture and anchored dialogue.   |
| Read or watch a lesson               | Open a resource, with replay and text alternative.                | Resume point and resource reference retained.         | Terminal-use pose; reading and playback controls.                  |
| Arrange a sequence or match a task   | Select/move or optional drag.                                     | Explicit ordering or matching decision.               | Card placement, clear slot labels, dependency connection.          |
| Enter or change practice information | Accessible form controls.                                         | Fictional record changes according to the procedure.  | Console-use gesture, input confirmation, changed field/state.      |
| Save, send, or verify                | Distinct named actions with context.                              | Separate saved, transmitted, and checked evidence.    | Different acknowledgments; verification controls the room reward.  |
| Request help or pet Pip              | Talk/Help and an optional Pet action.                             | Hint level or brief social interaction.               | Pet faces player, perks up, points, or reacts to touch.            |
| Finish a room                        | Verify the outcome.                                               | Completion and actual onward access persist.          | Console, door, dispatch, crew response, and mission journal agree. |
| Travel or resume                     | Choose an available destination or Continue.                      | Same scenario, evidence, assistance, and world state. | Reuse shuttle boarding; Pip accompanies the player.                |

Use the existing contextual interaction language and a single mission journal for goal, evidence, resources, and progress. Keep one immediate objective visible. A bag can hold physical props; a journal holds documents and record references, avoiding an arbitrary inventory-capacity puzzle for required learning evidence.

## Animation and asset scope

### Pet sprite budget

Use the same source-pixel density, upper-left light, nearest-neighbor display, floor baseline, and depth sorting as the existing station art. A 32 × 32 pet canvas can contain a body about two-thirds the crew's standing height, with room for the tail. Match the actual crew at normal gameplay zoom before producing the full sheet. The pet must remain identifiable without its color or nameplate.

| State                 | Facings and frames                                    | Total frames | Trigger                                                            |
| --------------------- | ----------------------------------------------------- | ------------ | ------------------------------------------------------------------ |
| Idle and blink        | Four facings, two frames each.                        | 8            | Standing near the player.                                          |
| Walk                  | Four facings, six frames each.                        | 24           | Following at ordinary speed.                                       |
| Catch-up trot         | Four facings, six frames each.                        | 24           | Closing a visible gap without teleporting.                         |
| Notice and offer help | Four facings, three frames each.                      | 12           | An eligible stall or direct interaction.                           |
| Indicate a target     | Four facings, three frames each.                      | 12           | An accepted contextual hint; identify a relevant reachable object. |
| Celebrate             | Four facings, four frames each.                       | 16           | A meaningful room completion.                                      |
| Sit and curl          | One shared front-facing sequence, four frames.        | 4            | Reading or seated travel; turn before playing it.                  |
| Petting reaction      | One shared front-facing sequence, four frames.        | 4            | Optional friendly interaction.                                     |
| Total                 | Eight states, with turning handled by facing changes. | 104          | Initial planning budget, subject to one animated movement test.    |

Quiet pet mode uses static poses. Decorative motion stops with pause and respects reduced motion. Pet dialogue and an on-demand hint remain understandable without animation or audio.

### Shared assets and feedback

| Asset family              | Reuse or author                                                                                                                                                  | Required states or events                                                                                                           |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Player and crew           | Reuse walking, facing, and existing console/conversation gestures where they read clearly. Add a small integrated inspection or transfer gesture only if needed. | Idle, moving, inspecting, using console, receiving/presenting evidence.                                                             |
| Station structure         | Reuse hull, pressure doors, furniture, and reachable interaction points. Dress three recognizable topic bays.                                                    | Closed, accessible, opened, occupied threshold; visible state matches collision.                                                    |
| Evidence props            | Author a common card, guide, role card, practice-record, and acknowledgment treatment.                                                                           | Available, collected, selected, accepted, and missing requirement.                                                                  |
| Practice console          | Reuse terminal art and author a small set of workflow screens.                                                                                                   | Ready, incomplete, saved, sent, verified, and explanatory error.                                                                    |
| Dispatch mechanism        | Add one reusable visible mission payoff.                                                                                                                         | Waiting, dispatching, acknowledged, and restored. No false completion before the required state.                                    |
| Learning interface        | Extend existing learning panels.                                                                                                                                 | Brief, resource, practice, feedback, hint, and completion; source/version reachable.                                                |
| Pet portrait and help cue | Derive from the pet sprites and matching small icons.                                                                                                            | Available help, requested hint, and quiet static alternative.                                                                       |
| Sound                     | Reuse suitable cues; add a coherent small set as needed.                                                                                                         | Evidence pickup, accepted action, recoverable error, hint offer, verified result, and soft pet chirp. Each has a visual equivalent. |

Routine actions receive a short cue plus a visible state change. A room finale can add a pet celebration and a crew acknowledgment. Keep learning actions free of camera shake and hit-stop. Animation never substitutes for checking the result, and repeated input must not duplicate a dispatch or reward. Reduced motion preserves the final state and all information.

## Progress and assessment

Track completion by application, topic, actual scenario role, and content version. The adventure no longer needs seeker/hider as learning roles. Preserve old records with their original meaning; an old quiz achievement does not automatically prove the new practical skill.

Distinguish resource viewed, supported practice completed, independent task completed, and station mission completed. The journal explains which evidence remains. A learner can revisit a resource at any time. Completion grants a room opening, useful station change, or onward clearance. Optional stamps and pet accessories can recognize exploration without becoming prerequisites for professional learning.

Restore the same challenge, record values, completed actions, assistance level, and world changes on resume. Importing progress cannot unlock a room whose required evidence is absent or whose content version no longer matches. A content update should identify the affected skill for review while preserving the historical record of previous work.

## Accessibility and pacing

All required actions work with keyboard and controller as well as pointer input. Provide alternatives to dragging and timed holds, readable text scaling, visible focus, captions/transcripts, and shape/text alongside state colors. Keep the Help action available while learning interfaces are open. No essential clue depends on sound, animation, color alone, or searching behind an unreadable foreground object.

At 880 × 700 with 140% text, every decision, feedback message, and final action must remain reachable. Use existing reduced-motion and volume preferences. Split long teaching into task-sized segments and retain progress when a session ends. Test pet hints with slower readers; difficulty should not be inferred from time spent reading.

## Delivery stages

| Stage                             | Concrete deliverable                                                                                                            | Exit condition                                                                                                             |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| 1 · Content and interaction proof | Reviewed referral vocabulary and states; three room briefs; paper or clickable flow; one pet movement/offer-help sample.        | A learner can explain the mission, next useful action, and success evidence without a facilitator translating the fiction. |
| 2 · First playable station        | Hub, three rooms, six reusable mechanics, nine encounters, three playable record sets, saved progress, and the pet hint ladder. | Actual world interaction, retries, independent completion, resume, and visible unlocks work.                               |
| 3 · Variation pilot               | Four reviewed variations for each of the six selected templates, giving 24 content variants rather than 24 new mechanics.       | Variants remain solvable and teach the same objective; new records test transfer rather than remembered answer positions.  |
| 4 · Second application            | A station with its own reviewed topic rooms and an appropriate subset of the catalog.                                           | Adding it demonstrates reusable content authoring with limited new interaction work.                                       |
| 5 · Broader suite                 | Expand only the supported application inventory, role paths, handoffs, and remaining useful templates.                          | Each station has an owner, current content baseline, learning evidence, and maintained assets.                             |

The first station's production effort must be measured before committing to a suite-wide calendar. The main effort drivers are content review, the faithful practice interaction, adventure progression and save compatibility, pet animation, and verification across input and display settings. Additional question text is relatively inexpensive after those foundations work; new application screens and branching procedures may be substantial new work.

Multiplayer, a full application replica, free-form procedural policy questions, mandatory streaming video, pet care/economy, and deep simulation of every listed application are outside the first station.

## Main challenges and decisions

| Challenge                                               | Why it matters                                                                                | Smallest useful response and validation                                                                                                                                  |
| ------------------------------------------------------- | --------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Accurate, changing product content                      | A polished puzzle can teach an obsolete step or status.                                       | Resolve the referral-label conflict first. Keep source, role, and version with each challenge; have a domain reviewer verify every answer, state, and hint in the slice. |
| Learning becoming a repeated quiz gate                  | Correct guesses can open doors without teaching usable actions.                               | Require a changed practice state and inspected evidence. Compare performance on a new fictional record after the station.                                                |
| Repetitive generated rooms                              | Renaming a record does not create a new reasoning task.                                       | Alternate retrieval, comparison, action, and verification. Ask testers to identify whether later rooms require a new decision.                                           |
| Arbitrary world puzzles                                 | Collecting colored keys can distract from the intended skill.                                 | Tie every required object to the task. Remove a prop when its learning or navigation purpose cannot be explained.                                                        |
| Generic repair themes overwhelming application identity | Every station can feel like the same broken machine.                                          | Let station-specific tasks produce the payoff; vary room furnishings and crew problems while reusing controls.                                                           |
| Procedural dead ends                                    | Random placement or incompatible states can make a mission impossible.                        | Validate prerequisites, reachability, supported state combinations, and correct alternatives before presenting a variant.                                                |
| Guessing through independent work                       | Repeated attempts can resemble understanding.                                                 | Provide feedback in practice, then use a changed compatible scenario for independent completion. Observe action and result evidence.                                     |
| Pet interruptions and spoilers                          | Frequent prompts can annoy learners or solve the task for them.                               | Count active stalled play only, start with one nonspoiling nudge, and test Ask only against Automatic suggestions.                                                       |
| Companion visual and navigation cost                    | A cute sprite can block objects, clip walls, or require excessive animation.                  | Verify one walk, doorway, console, and shuttle sequence before producing all 104 planned frames.                                                                         |
| Conversion from hide-and-seek                           | Search timers, partner commands, cards, and old progression can leak into adventure missions. | Audit entry, HUD, pause, travel, save/resume, and completion as a complete adventure path. Preserve the original game's behavior separately.                             |
| Content authoring throughput                            | Adding a station may require more bespoke work than expected.                                 | Measure a second template and second application using the same authoring contract before promising breadth.                                                             |
| Unsupported claims of mastery                           | In-game completion does not establish job readiness.                                          | Call the record practice completion. Observe transfer on a new scenario; any organizational qualification needs its own definition and review.                           |

## Validation plan

Start with five representative learners, including people with little application knowledge and an experienced user who can expose misleading simplifications. This is an initial usability and learning probe, not a statistical efficacy study. Have a separate domain reviewer check the teaching content.

Proposed pilot decision rules:

- At least four of five learners identify the room goal and a useful first action without facilitator help.
- At least four of five complete a new fictional referral task and point to the required result evidence without a solution-revealing hint after the lesson.
- No learner has required reading or video interrupted by an automatic stall hint. Observe at least one deliberately triggered stall to confirm the offer is useful and dismissible.
- Every learner can recover from a supported mistake and resume an interrupted encounter without losing valid work.
- A keyboard-only pass reaches every interaction, hint, retry, and completion action. Review controller focus and enlarged text separately.
- A second author can produce a valid variation using the template fields without inventing product rules. Record the time and review corrections required.

Record wrong actions, hint requests, repeated misconceptions, and where the player leaves the mission. Do not treat faster completion as stronger learning. An optional later follow-up on another record can probe retention; it is additional evidence, not established by the first playtest.

Before a playable release, automated checks should cover completion predicates, state changes, repeated actions, generated prerequisites/reachability, content references, assistance tracking, and save/resume. Browser verification should walk through the actual station, solve a supported error, use the pet, and finish the independent task. Visually inspect doors, evidence transfers, the pet at occlusion boundaries, and result animations at normal zoom and with reduced motion. Use the project's existing test stack for that implementation work.

## Decisions carried into implementation

Proceed with the [completed build plan](ACADEMY_BUILD_PLAN.md): one hub, the three-room ICCM slice, six selected mechanics, three playable record sets plus a reserved transfer record, and Pip as the provisional pet concept. Keep all 27 templates available as an expansion catalog. The prototype's dated vocabulary and fictional role are specified; operational source confirmation remains a release gate. Validate the first station's learning and adventure value, and the cost of a second application's content, before expanding the whole suite.
