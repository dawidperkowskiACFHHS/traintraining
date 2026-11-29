/** Dated, source-linked training examples. No live case data. */
export const PACK_VERSION = '2026-11-27.1';
export const PACK_DATE = 'November 27, 2026';
export type CrewRole = 'seeker' | 'hider';
export type Track = 'network' | 'casework' | 'vetting' | 'hsprs';
export const TRACKS: Record<Track, { name: string; chapters: number[] }> = {
  network: { name: 'Full Network', chapters: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] },
  casework: { name: 'Care & Casework', chapters: [0, 1, 2, 3, 5, 6, 8, 9] },
  vetting: { name: 'Sponsorship & Vetting', chapters: [0, 1, 3, 4, 5, 8, 9] },
  hsprs: { name: 'Home Study & PRS', chapters: [0, 1, 3, 5, 6, 8, 9] },
};
export interface Source {
  title: string;
  url: string;
  date: string;
  status: string;
}
const tech = 'https://hhsgov.sharepoint.com/sites/UCTechTeamOPRE/Shared%20Documents/';
const sop = tech + '04%20Engineering/User%20Management/ORR%20TECH%20DIVISION%20-%20SOPs/';
export const SOURCES: Record<string, Source> = {
  suite: {
    title: 'ORRbit Messaging and Guidelines',
    date: '2026-09-08',
    status: 'Working product inventory; deployment labels need rechecking',
    url: 'https://hhsgov.sharepoint.com/sites/ORRDivisionofTechnologyDivTechORR-DivTechFedsandContractors/_layouts/15/Doc.aspx?sourcedoc=%7B0DDB9F99-59E2-492C-8E81-86B57BF39E92%7D&action=default',
  },
  iccm: {
    title: 'Portal and ICCM comparison',
    date: '2026-11-23',
    status: 'Draft guide; snapshot scenarios only',
    url: 'https://hhsgov.sharepoint.com/sites/ORRDivisionofTechnologyDivTechORR-DivTechFedsandContractors/_layouts/15/Doc.aspx?sourcedoc=%7B3B332947-F0F7-41D2-9B15-B2D63898E334%7D&action=default',
  },
  home: {
    title: 'Home Study Referrals in ICCM',
    date: '2026-11-17',
    status: 'Published training resource at research date',
    url: 'https://hhsgov.sharepoint.com/sites/BureauofOperations-PublicORR/orrtechnology/_layouts/15/Doc.aspx?sourcedoc=%7B9D04D7EB-469F-4495-8BE2-74678482A88F%7D&action=default',
  },
  access: {
    title: 'Horizon ICCM Access SOP',
    date: '2026-02-25',
    status: 'Older SOP; verify current application labels',
    url: sop + 'Horizon%20ICCM%20Access%20SOP.docx?web=1',
  },
  attributes: {
    title: 'ORRBit Attribute Change SOP',
    date: '2026-02-25',
    status: 'Operational SOP at research date',
    url: sop + 'ORRBit%20Attribute%20Change%20SOP.docx?web=1',
  },
  prs: {
    title: 'PRS App User Access SOP',
    date: '2026-02-25',
    status: 'Older SOP; verify current role mapping',
    url: sop + 'Standard%20Operating%20Procedure%20(SOP)%20for%20PRS%20App%20User%20Access%20R.docx?web=1',
  },
  release: {
    title: 'ICCM release notes',
    date: '2026-11-25',
    status: 'Distributed update; linked page may have newer releases',
    url: 'https://horizon.acf.gov/workspace/documentation/product/ICCM/Release_Notes',
  },
  legal: {
    title: 'ICCM Legal workflow guide and videos',
    date: '2026-11-25',
    status: 'Published resource linked by release announcement',
    url: 'https://horizon.acf.gov/workspace/documentation/product/ICCM/legal_workflow#legal',
  },
  library: {
    title: 'ICCM guides and support',
    date: '2026-11-25',
    status: 'Resource entry point; verify current instructions there',
    url: 'https://horizon.acf.gov/workspace/documentation/product/ICCM/overview',
  },
  roles: {
    title: 'HS/PRS User Roles and Permissions',
    date: '2026-10-27',
    status: 'Announcement later followed by rollback discussion; verify current permissions',
    url: 'https://orr-uc-apps.acf.hhs.gov/s/article/PRS-User-Guide-User-Roles-and-Permissions',
  },
};
export interface Knowledge {
  title: string;
  keywords: string;
  text: string;
  source: string;
}
export interface Question {
  prompt: string;
  correct: string;
  alternatives: string[];
  why: string;
  source: string;
}
export interface Procedure {
  title: string;
  intro: string;
  steps: Question[];
}
export interface Chapter {
  title: string;
  station: string;
  subtitle: string;
  x: number;
  y: number;
  art: string;
  source: string;
  briefing: string;
  knowledge: Knowledge[];
  questions: Question[];
  procedure: Procedure;
}
const q = (
  prompt: string,
  correct: string,
  alternatives: string[],
  why: string,
  source: string,
): Question => ({ prompt, correct, alternatives, why, source });
const k = (title: string, keywords: string, text: string, source: string): Knowledge => ({
  title,
  keywords,
  text,
  source,
});
export const CHAPTERS: Chapter[] = [
  {
    title: 'Welcome Aboard',
    station: 'App Launcher',
    subtitle: 'Find your place in the network',
    x: 150,
    y: 400,
    art: 'hub',
    source: 'suite',
    briefing:
      'Your first assignment is to match common tasks to the right ORRbit application. Start with a short practice run.',
    knowledge: [
      k(
        'What is ORRbit?',
        'orbit orrbit orr bit suite applications systems what is difference',
        'ORRbit is a suite of connected applications supporting different roles and workflows. It is introduced in phases. Learning the application for a task is more useful than assuming every task moved at once.',
        'suite',
      ),
      k(
        'App Launcher',
        'login log in sign in sso tiles access launcher',
        'App Launcher is the access hub for authorized applications. A visible tile and permission to perform a particular action are different things. Request the access appropriate to your responsibilities.',
        'suite',
      ),
      k(
        'Knowledge Library',
        'knowledge library manual guidance policy documentation help find',
        'The Knowledge Library holds policies, guidance, FAQs, software documentation and user resources. Check the source, applicable role, status and effective date before acting.',
        'suite',
      ),
    ],
    questions: [
      q(
        'A colleague says ORRbit is one screen that replaces every workflow at once. What should you explain?',
        'It is a suite of connected applications introduced in phases.',
        ['Every workflow is in ICCM now.', 'ORRbit is only the old Portal with a new name.'],
        'Different products support different work and roll out at different times.',
        'suite',
      ),
      q(
        'Where would you start to open an application you are authorized to use?',
        'App Launcher',
        ['A random shared case link', 'A reporting dashboard'],
        'The launcher is the access hub; authorization still controls what you can do.',
        'suite',
      ),
      q(
        'Where should a crew member look for procedural guidance?',
        'Knowledge Library and the applicable published guide',
        ['A station nickname', 'An unverified conversation fragment'],
        'Use the guidance source, not the game fiction, to determine the procedure.',
        'suite',
      ),
      q(
        'You can see an application tile. Does that establish permission for every action?',
        'No. Action permissions depend on the appropriate role.',
        ['Yes, the tile grants all actions.', 'Only if you refresh twice.'],
        'Access and specific role permissions are separate.',
        'suite',
      ),
    ],
    procedure: {
      title: 'Route a support mission',
      intro: 'A fictional colleague needs to learn where to work. Build a reliable route.',
      steps: [
        q(
          'First, orient the colleague. What is the network?',
          'A suite of connected applications',
          ['A single universal form', 'A policy approval body'],
          'ORRbit connects applications.',
          'suite',
        ),
        q(
          'Next, find the published task instructions.',
          'Open the relevant guide in the Knowledge Library',
          ['Guess from the tile icon', 'Use the oldest screenshot available'],
          'Find the instructions before acting.',
          'suite',
        ),
        q(
          'Finally, enter the authorized application.',
          'Use its App Launcher tile with the appropriate access',
          ['Borrow a colleague’s account', 'Request every role'],
          'Use individual, appropriate access.',
          'suite',
        ),
      ],
    },
  },
  {
    title: 'Your Role, Your Tools',
    station: 'Crew Credentials',
    subtitle: 'Access, responsibilities and support',
    x: 335,
    y: 525,
    art: 'relay',
    source: 'attributes',
    briefing:
      'The credential relay is rejecting a crew member. Diagnose the access request without giving everyone command privileges.',
    knowledge: [
      k(
        'Request ICCM access',
        'access permission login cannot open iccm account request me someone else pilot',
        'The February 2026 ICCM SOP directs ACF users to the App Launcher Access Request Form, choose Me or Someone Else, select the application and provide justification. Its older label is Horizon ICCM Pilot. Verify the current label. The stated target is two business days, not a guarantee for every situation.',
        'access',
      ),
      k(
        'Correct attributes and groups',
        'attribute group bureau division position title wrong role helpdesk ticket supervisor abac rbac',
        'An attribute-change ticket includes full name, email, affected system, issue, requested change and supervisor approval when the requester is not the supervisor. Helpdesk validates attributes and business need, documents changes and escalates upstream issues.',
        'attributes',
      ),
      k(
        'Request PRS access',
        'prs hsprs onboarding training program administrator welcome',
        'The PRS SOP has the Program Administrator collect user details and confirm training, then submit an access request. Helpdesk validates, provisions and sends a welcome message. Verify current roles because later permissions changes were being reviewed.',
        'prs',
      ),
    ],
    questions: [
      q(
        'A user’s division is wrong and access does not match their duties. What is a useful first action?',
        'Submit an attribute issue with the current and expected information.',
        ['Grant every group.', 'Create a second identity.'],
        'Correct the source attribute or escalate the upstream problem.',
        'attributes',
      ),
      q(
        'Someone requests a role unrelated to their duties. What should validation establish?',
        'The business need and applicable approval',
        ['Their game rank', 'Whether they can name the role'],
        'Roles are assigned for work responsibilities.',
        'attributes',
      ),
      q(
        'What should the ticket record contain after a correction?',
        'What was validated, changed, when and by whom, with escalation references if any',
        ['Only “fixed”', 'Only a screenshot without context'],
        'The SOP requires a documented operational trail.',
        'attributes',
      ),
      q(
        'A required detail is missing from an access request. What happens next?',
        'Ask for the missing information before provisioning.',
        ['Guess the requested group.', 'Close the ticket as complete.'],
        'Complete intake supports accurate provisioning.',
        'attributes',
      ),
    ],
    procedure: {
      title: 'Repair the credential relay',
      intro: 'Training user Avery reports the wrong division and missing access.',
      steps: [
        q(
          'Collect the request.',
          'Identify user, affected application, current issue and requested correction.',
          ['Record only “cannot log in.”', 'Ask for their password.'],
          'A useful ticket identifies the actual issue without collecting passwords.',
          'attributes',
        ),
        q(
          'Validate before changing.',
          'Verify the attributes and applicable supervisor approval.',
          ['Grant administrator access.', 'Change several users for consistency.'],
          'Check the attribute and authorization first.',
          'attributes',
        ),
        q(
          'The attributes are correct but automatic group assignment is wrong.',
          'Escalate the group issue with current attributes and expected behavior; document the reference.',
          ['Keep changing accurate attributes.', 'Close the ticket without notes.'],
          'The SOP routes correct-attribute group issues for escalation.',
          'attributes',
        ),
      ],
    },
  },
  {
    title: 'The Casework Station',
    station: 'ICCM',
    subtitle: 'Care, notes, reviews and legal work',
    x: 530,
    y: 415,
    art: 'station',
    source: 'iccm',
    briefing:
      'ICCM station needs a clear casework handoff. Practice with an invented training record, not a real child’s case.',
    knowledge: [
      k(
        'ICCM and Portal',
        'iccm portal difference casework care plan case notes risk assessment case review isp narrative health medical',
        'In the November 23 draft comparison, ICCM supports assessments, Care Plans, Case Notes, Case Reviews, Care Team, legal information, travel restrictions and case categories. Portal still handles health records, incident submission and remaining transition workflows. Use this as a dated training example and check current published guidance.',
        'iccm',
      ),
      k(
        'Care Plans and Case Notes',
        'care plan isp individual service plan case notes running narrative services activities',
        'The comparison describes the Care Plan as replacing the ISP, and Case Notes as the place for ongoing service activities and case updates. They serve different purposes. ICCM-entered Care Plans and Case Notes do not appear in Portal in that snapshot.',
        'iccm',
      ),
      k(
        'Legal workflow',
        'legal attorney friend court nta notice appear hearings proceeding',
        'The November 25 announcement describes attorneys selected from the Care Team and Friends of the Court recorded in a proceeding without a Care Team assignment. Review the published Legal guide and videos for current instructions.',
        'legal',
      ),
    ],
    questions: [
      q(
        'In the November 23 comparison, where do ongoing service activity updates belong?',
        'ICCM Case Notes',
        ['The ship’s navigation log only', 'A new access request'],
        'Case Notes document ongoing activity; the Care Plan describes services.',
        'iccm',
      ),
      q(
        'In that same snapshot, should a user assume ICCM Case Notes appear in Portal?',
        'No. The comparison says those ICCM records do not write back to Portal.',
        ['Yes, every field syncs both ways.', 'Only if the user closes the browser.'],
        'Each workflow has its own data direction.',
        'iccm',
      ),
      q(
        'Where would you find the current instructions for attorney and proceeding information?',
        'The published ICCM Legal guide',
        ['A flight chart', 'An unrelated access SOP'],
        'Use the task-specific guide.',
        'legal',
      ),
      q(
        'In the snapshot, which record describes the services a child will receive?',
        'Care Plan',
        ['App Launcher access request', 'Ship concealment record'],
        'Care Plans and service activity notes are different records.',
        'iccm',
      ),
    ],
    procedure: {
      title: 'Prepare a casework handoff',
      intro: 'Use the November 23 comparison as the stated scenario reference.',
      steps: [
        q(
          'The training record needs a service plan.',
          'Open the Care Plan workflow in ICCM.',
          ['Create an access request.', 'Write only a flight clue.'],
          'The snapshot routes care planning to ICCM.',
          'iccm',
        ),
        q(
          'An ongoing service activity needs documenting.',
          'Add an appropriate Case Note.',
          ['Replace the service plan with an access ticket.', 'Assume verbal handoff is the only record.'],
          'Ongoing activity belongs in Case Notes.',
          'iccm',
        ),
        q(
          'The next worker needs medical details.',
          'Consult current health guidance and the Portal health record identified in the snapshot.',
          [
            'Assume all health data is already visible in ICCM.',
            'Infer health details from an IME completion indicator.',
          ],
          'A completion indicator is not the clinical record.',
          'iccm',
        ),
      ],
    },
  },
  {
    title: 'Following the Evidence',
    station: 'Knowledge Library',
    subtitle: 'Find the guidance that actually applies',
    x: 405,
    y: 205,
    art: 'archive',
    source: 'library',
    briefing:
      'The archive contains conflicting transmissions. Restore its beacon by checking sources, roles and dates instead of trusting the newest-looking message.',
    knowledge: [
      k(
        'Read status and effective dates',
        'policy procedures sop draft final approval effective date source latest conflict uncertain',
        'A modified date alone does not establish approval or an effective date. Separate published instructions, drafts, pilots and proposed changes. Check the applicable role and ask the policy or procedure owner when the evidence conflicts.',
        'library',
      ),
      k(
        'Protect training records',
        'privacy confidential sensitive pii data fictional simulation child sponsor records',
        'Academy exercises use fictional records. Do not enter real child, sponsor or case information into this training console. The Knowledge Library and published guides are the source locations for actual record-handling instructions.',
        'library',
      ),
    ],
    questions: [
      q(
        'A draft uploaded yesterday conflicts with a published instruction. What is the sound next step?',
        'Check approval, effective date and applicability; clarify with the owner.',
        ['Always follow the newer upload.', 'Treat both as simultaneously binding.'],
        'Recency and authority are different properties.',
        'library',
      ),
      q(
        'A workflow was demonstrated to two pilot users. What does that establish?',
        'Pilot availability, not universal rollout.',
        ['Every user has the feature.', 'The pilot replaced all policy.'],
        'Availability depends on rollout scope.',
        'suite',
      ),
      q(
        'Which example belongs in this training console?',
        'An invented scenario without real case identifiers',
        ['A real child’s full record', 'An exported sponsor packet'],
        'Practice on fictional records.',
        'library',
      ),
      q(
        'The sources do not answer your specific question. What is appropriate?',
        'State the uncertainty and seek the applicable owner’s clarification.',
        ['Invent the missing rule.', 'Treat a similar workflow as proof.'],
        'Unsupported detail should remain unresolved.',
        'library',
      ),
    ],
    procedure: {
      title: 'Verify a transmission',
      intro: 'A fictional message says “the new process starts now,” but the attached guide says Draft.',
      steps: [
        q(
          'Inspect the reference.',
          'Check its owner, status, scope and effective date.',
          ['Judge by its cover image.', 'Use the upload date alone.'],
          'Status and applicability matter.',
          'library',
        ),
        q(
          'Resolve the conflict.',
          'Find the published applicable guidance and request clarification on the draft.',
          ['Treat Draft as Approved.', 'Stop recording any work.'],
          'A draft needs confirmation before being treated as effective.',
          'library',
        ),
        q(
          'Record the outcome.',
          'Keep the source and date with the clarified instruction.',
          ['Remove all provenance.', 'Call the training game the policy source.'],
          'Keep the real source traceable.',
          'library',
        ),
      ],
    },
  },
  {
    title: 'The Sponsorship Route',
    station: 'Sponsor App · SVT',
    subtitle: 'Follow the application and vetting handoff',
    x: 710,
    y: 210,
    art: 'twin',
    source: 'suite',
    briefing:
      'Two linked stations have different jobs. Trace the handoff without assuming that every application edit automatically updates every assessment.',
    knowledge: [
      k(
        'Sponsor App and SVT',
        'sponsor sponser vet vetting svt application assessment difference sponsor app dsa dpo certification',
        'The Sponsor Application supports digital sponsor applications. SVT supports sponsor vetting and eligibility review. They are connected workflows, but are not interchangeable. Verify current transfer behavior rather than assuming every field synchronizes automatically.',
        'suite',
      ),
      k(
        'Sponsor-related Home Study',
        'dsa ffs discretionary sponsor related home study svt',
        'The November Home Study guide identifies SVT as the DSA-FFS workflow for sponsor-related and discretionary Home Study referrals and for adding information to DCA-FFS-started referrals.',
        'home',
      ),
    ],
    questions: [
      q(
        'Which tool supports sponsor vetting and eligibility review?',
        'SVT',
        ['Knowledge Library only', 'Bed Capacity Manager'],
        'SVT is the Sponsor Vetting Tool.',
        'suite',
      ),
      q(
        'Which tool collects digital sponsor applications?',
        'Sponsor Application',
        ['Facility Mapper', 'Tableau'],
        'Application collection and vetting are separate linked work.',
        'suite',
      ),
      q(
        'A sponsor edits an application. What should the reviewer avoid assuming?',
        'That every change has already transferred into every SVT field.',
        ['That a published guide may help.', 'That the workflow has multiple roles.'],
        'Confirm current transfer behavior and the receiving record.',
        'suite',
      ),
      q(
        'According to the November Home Study guide, where does DSA FFS continue its Home Study work?',
        'SVT',
        ['Bed Capacity Manager', 'An App Launcher attribute form'],
        'The guide separates DSA and DCA workflows.',
        'home',
      ),
    ],
    procedure: {
      title: 'Trace the sponsorship handoff',
      intro: 'A fictional application arrives at the twin stations.',
      steps: [
        q(
          'Identify the collection tool.',
          'Sponsor Application',
          ['Program Operations Hub', 'Facility Mapper'],
          'The application collects sponsor information.',
          'suite',
        ),
        q(
          'Identify the vetting workflow.',
          'SVT',
          ['Knowledge Library search history', 'A ship’s cargo form'],
          'Vetting belongs to the appropriate vetting workflow.',
          'suite',
        ),
        q(
          'An edited value looks different between systems.',
          'Verify the source record and current transfer instructions before acting.',
          ['Copy every field blindly.', 'Declare the application approved.'],
          'A discrepancy needs verification, not an invented decision.',
          'suite',
        ),
      ],
    },
  },
  {
    title: 'Home Study Junction',
    station: 'Home Study',
    subtitle: 'A saved referral is not a sent referral',
    x: 840,
    y: 395,
    art: 'station',
    source: 'home',
    briefing:
      'A referral beacon is silent. Its record was saved, but no transmission left the station. Practice the complete sequence.',
    knowledge: [
      k(
        'Start, save and send a Home Study referral',
        'home study hs referral save send not sent pending dca ffs sponsorship status notifications cancel',
        'In the November 17 guide, DCA FFS starts child-related referrals in ICCM. Check the child, sponsor and existing referrals first. Save Home Study Referral leaves status Not sent. Send Home Study Referral sends it; verify Pending. Saving and sending are separate actions.',
        'home',
      ),
      k(
        'Related records and notifications',
        'release request duplicate automatic notifications cancellation case coordinator case manager',
        'The guide says creation in ICCM automatically creates a Portal Release Request and Home Study Referral. Do not manually duplicate the Release Request. Notifications go to the listed assigned roles; case managers should inform relevant case coordinators of updates and cancellations. The guide points to Policy Guide and MAP section 2.4.2 for referral requirements.',
        'home',
      ),
    ],
    questions: [
      q(
        'The Home Study referral status is Not sent after Save. What is the next action when it is ready?',
        'Select Send Home Study Referral and verify Pending.',
        ['Save repeatedly.', 'Assume the provider received it.'],
        'Saving does not send the referral.',
        'home',
      ),
      q(
        'What should you check before starting another referral?',
        'The child, sponsorship and existing referral records',
        ['Only the station color', 'Only the latest navigation clue'],
        'Check for the correct record and duplicates.',
        'home',
      ),
      q(
        'The guide says ICCM created a related Release Request automatically. What should you avoid?',
        'Manually creating a duplicate Release Request.',
        ['Checking the referral status.', 'Reviewing the sponsor.'],
        'Automatic creation changes the manual preparation needed.',
        'home',
      ),
      q(
        'Who should inform relevant case coordinators of referral updates?',
        'The case manager',
        ['The ship’s autopilot', 'A random application user'],
        'The guide explicitly calls out the case-manager handoff.',
        'home',
      ),
    ],
    procedure: {
      title: 'Home Study referral console',
      intro: 'Training record SIM-104 · DCA FFS · fictional sponsorship. Follow the November 17 guide.',
      steps: [
        q(
          'Before creating a referral, inspect the record.',
          'Confirm child, selected sponsor and existing referrals.',
          ['Start a referral for the first name shown.', 'Create a duplicate Release Request first.'],
          'Choose the correct sponsorship and check existing referrals.',
          'home',
        ),
        q(
          'The referral is prepared but not yet finalized.',
          'Save Home Study Referral.',
          ['Declare it transmitted.', 'Delete the sponsorship.'],
          'Save preserves the entered information.',
          'home',
        ),
        q(
          'Status: Not sent. The referral is now ready.',
          'Send Home Study Referral.',
          ['Save again and stop.', 'Wait for a ship scan.'],
          'Sending is a separate action.',
          'home',
        ),
        q(
          'Verify the result.',
          'Confirm Pending and review notification recipients.',
          ['Assume success without checking.', 'Manually create another release request.'],
          'Check status and the recipient list.',
          'home',
        ),
      ],
    },
  },
  {
    title: 'Across the Network',
    station: 'HS / PRS · Portal',
    subtitle: 'Work across systems without losing the handoff',
    x: 1035,
    y: 515,
    art: 'relay',
    source: 'home',
    briefing:
      'The legacy outpost and the provider station are both active. Route work using the scenario’s dated guidance, and check the receiving system.',
    knowledge: [
      k(
        'HS/PRS',
        'hsprs hs prs post release services provider case management',
        'HS/PRS supports Home Study and Post-Release Services case management. The referral workflow spans ICCM for DCA FFS, SVT for DSA FFS and provider work in HS/PRS. Use the relevant guide for each role.',
        'suite',
      ),
      k(
        'Portal during transition',
        'legacy portal health incidents transfer discharge medical ime record transition old',
        'The November 23 draft comparison retains Portal for health information, incident entry, transfers and discharge, and remaining transition workflows. ICCM displays some Portal information after processing. An IME-complete indicator is not the health record. Verify current published guidance before operational use.',
        'iccm',
      ),
      k(
        'HS/PRS permissions',
        'hsprs permissions roles poh rollback new access',
        'The October permissions announcement was followed by a November stakeholder discussion of rollback and role anomalies. The linked roles page is a reference location; do not assume the earlier rollout announcement describes today’s access.',
        'roles',
      ),
    ],
    questions: [
      q(
        'Which application supports provider Home Study and Post-Release Services case management?',
        'HS/PRS',
        ['Facility Mapper', 'The flight replay'],
        'HS/PRS is the provider case-management application in this suite.',
        'suite',
      ),
      q(
        'In the November comparison, an IME completion indicator is visible in ICCM. What does it establish?',
        'Completion status, not the full medical record.',
        ['All medical details are visible.', 'The health module has been fully replaced.'],
        'An indicator and the underlying record are different.',
        'iccm',
      ),
      q(
        'An older permission announcement conflicts with a later rollback notice. What should you do?',
        'Verify the current role mapping and report the specific access issue.',
        [
          'Assume the initial announcement still applies unchanged.',
          'Request all roles to bypass the issue.',
        ],
        'Use current access evidence and an appropriate request.',
        'roles',
      ),
      q(
        'Should a transition be treated as complete because one workflow moved?',
        'No. Verify each workflow and its applicable role.',
        ['Yes, all systems can be retired together.', 'Yes, if the station icon is green.'],
        'The rollout is phased.',
        'suite',
      ),
    ],
    procedure: {
      title: 'Coordinate a cross-system case',
      intro: 'This scenario explicitly uses the November research snapshot.',
      steps: [
        q(
          'Identify provider Home Study and PRS case management.',
          'HS/PRS',
          ['Tableau', 'App Launcher attribute editor'],
          'Select the tool for provider case work.',
          'suite',
        ),
        q(
          'A worker needs the full health record in this snapshot.',
          'Follow the Portal health workflow and current published instructions.',
          [
            'Infer medical details from the ICCM completion indicator.',
            'Use a navigation clue as documentation.',
          ],
          'The snapshot keeps the health record in Portal.',
          'iccm',
        ),
        q(
          'The receiving worker cannot access the needed view.',
          'Submit the role-specific access issue with current and expected behavior.',
          ['Share another worker’s account.', 'Assume a missing screen means no work is required.'],
          'An access issue needs diagnosis.',
          'attributes',
        ),
      ],
    },
  },
  {
    title: 'Operations Central',
    station: 'Program Operations',
    subtitle: 'Capacity, oversight and reporting',
    x: 1060,
    y: 235,
    art: 'hub',
    source: 'suite',
    briefing:
      'Operations needs the right specialist stations. Learn the broader portfolio without assuming this course teaches every screen in every product.',
    knowledge: [
      k(
        'Capacity and placement',
        'bed capacity manager facility mapper intake icc placements step transfer center',
        'The September portfolio lists ICC for referral intake, Bed Capacity Manager for bed capacity and availability, Facility Mapper for facility identification and placement planning, and Placements/STEP for placement decisions. Transfer Center was listed as a pilot; those availability labels need current verification.',
        'suite',
      ),
      k(
        'Program oversight and analytics',
        'poh program operations hub pm program management contacts monitoring compliance dcpi tableau databricks analytics reporting',
        'The portfolio describes POH for program operations and provider information; PM Tool for program, grant and operational management; Contacts App for contacts; Monitoring & Compliance for oversight; DCPI for child protection investigations; and Tableau/Databricks for reporting and analytics. These descriptions are orientation, not complete product procedures.',
        'suite',
      ),
    ],
    questions: [
      q(
        'You need to identify the tool for bed capacity and availability.',
        'Bed Capacity Manager',
        ['Sponsor Application', 'ICCM Legal'],
        'Match the task to the portfolio description.',
        'suite',
      ),
      q(
        'Which tools are identified for reporting and analytics?',
        'Tableau / Databricks',
        ['Sponsor Application only', 'The PRS access request form'],
        'The portfolio identifies the reporting tools separately.',
        'suite',
      ),
      q(
        'Which application is described as supporting program operations and provider information?',
        'Program Operations Hub (POH)',
        ['SVT only', 'The star chart'],
        'POH supports program operations.',
        'suite',
      ),
      q(
        'A September inventory labels a tool Pilot. What does that prove about today?',
        'Only its reported status at that time; check current rollout.',
        ['It is universally available today.', 'It never existed.'],
        'A dated inventory is a snapshot.',
        'suite',
      ),
    ],
    procedure: {
      title: 'Route the operations requests',
      intro: 'Three fictional requests arrive at Operations Central.',
      steps: [
        q(
          'Request: identify bed availability.',
          'Bed Capacity Manager',
          ['Sponsor Application', 'Knowledge Library as the bed database'],
          'Choose the capacity tool.',
          'suite',
        ),
        q(
          'Request: understand program operations and provider information.',
          'Program Operations Hub',
          ['The ship’s scanner', 'Sponsor signatures'],
          'Choose the program operations tool.',
          'suite',
        ),
        q(
          'Request: find the current procedure for a reporting task.',
          'Consult the relevant reporting guide and authorized analytics tool.',
          ['Invent a data export procedure.', 'Assume the orientation lesson covers every reporting screen.'],
          'Orientation directs you to the proper procedure; it does not replace it.',
          'suite',
        ),
      ],
    },
  },
  {
    title: 'Changing Tracks',
    station: 'Update Relay',
    subtitle: 'Handle changes, pilots and unresolved questions',
    x: 905,
    y: 100,
    art: 'archive',
    source: 'release',
    briefing:
      'New transmissions are arriving. Separate a released feature from an early design, and keep your training record tied to the version you learned.',
    knowledge: [
      k(
        'Read release notes',
        'release updates new change dangerousness danger assessment cat 1 exemption sponsor vetting packet documents orr only',
        'The November 25 ICCM announcement renamed Dangerousness Analysis to Danger Assessment and described Danger Assessment, Sponsor Vetting Packet and Cat 1 Exemption as ORR-only document types. Program staff would not see such a document after saving it. Consult current release notes for later changes.',
        'release',
      ),
      k(
        'Versioned learning',
        'version latest changes policy approval pilot draft training graduate pass certification',
        'Academy progress belongs to the bundled content version and the chapters and roles actually completed. A game completion is a practice achievement, not organizational certification or proof of knowing every ORR policy. Revisit updated guidance and practice changed workflows.',
        'library',
      ),
    ],
    questions: [
      q(
        'The November release says an uploaded document type is ORR-only. A program user cannot see it after saving. What should you check?',
        'The document type’s visibility rules in the applicable release guidance.',
        ['Immediately upload many duplicates.', 'Assume every document was deleted.'],
        'Visibility can depend on document type and role.',
        'release',
      ),
      q(
        'A proposed feature is in QA with a tentative release date. How should you describe it?',
        'Planned and subject to testing and approval.',
        ['Available to every user now.', 'A new legal requirement.'],
        'Testing status is not production availability or policy.',
        'library',
      ),
      q(
        'A procedure changes after you finish training. What should happen?',
        'Review the new source and practice the affected workflow.',
        ['Assume your old completion covers every change.', 'Ignore the new effective date.'],
        'Learning needs to stay aligned with the procedure version.',
        'library',
      ),
      q(
        'Does completing this game establish official organizational certification?',
        'No. It records practice on specified content and roles.',
        ['Yes, every ORR policy is certified.', 'Yes, game rank grants access.'],
        'Practice achievement and official authorization are separate.',
        'library',
      ),
    ],
    procedure: {
      title: 'Evaluate the update',
      intro: 'A fictional team receives three different kinds of change notices.',
      steps: [
        q(
          'A published release note describes changed document visibility.',
          'Check the affected role and apply the current documented behavior.',
          ['Treat it as a grant of all access.', 'Ignore role restrictions.'],
          'Read the actual scope.',
          'release',
        ),
        q(
          'A design mockup describes a future workflow.',
          'Label it proposed and verify release and policy status.',
          ['Train it as already mandatory.', 'Overwrite published guidance with the mockup.'],
          'Design intent is not effective guidance.',
          'library',
        ),
        q(
          'An updated procedure affects your work.',
          'Review the source, effective date and affected workflow; complete refresher practice.',
          ['Keep using the old steps indefinitely.', 'Assume completing a game grants new permissions.'],
          'Reconcile changes with real instructions.',
          'library',
        ),
      ],
    },
  },
  {
    title: 'Final Assignment',
    station: 'Command Observatory',
    subtitle: 'Bring the network back into alignment',
    x: 640,
    y: 65,
    art: 'observatory',
    source: 'home',
    briefing:
      'The network is ready for its final alignment. Complete mixed problems, a cross-system handoff and an explanation in each role. Your flight result and learning record remain separate.',
    knowledge: [
      k(
        'Prepare for the final assignment',
        'final exam challenge test everything review graduation',
        'Use the archive to review application purposes, role-specific access, Home Study Save versus Send, source status and date handling. The final assignment draws questions from the chapters in your selected learning track. Complete both roles for a track practice qualification.',
        'library',
      ),
    ],
    questions: [],
    procedure: {
      title: 'Restore the final beacon',
      intro: 'A fictional worker has an access issue and a referral that is saved but not sent.',
      steps: [
        q(
          'The worker’s role is incorrect.',
          'Validate the access issue through the documented request process.',
          ['Share someone else’s credentials.', 'Use the game rank to bypass permissions.'],
          'Appropriate individual access comes first.',
          'attributes',
        ),
        q(
          'In the dated Home Study scenario, the referral is ready and Not sent.',
          'Send Home Study Referral, then verify Pending.',
          ['Save repeatedly and assume delivery.', 'Create duplicate records.'],
          'Save and Send have different effects.',
          'home',
        ),
        q(
          'A draft says the next step will change soon.',
          'Verify approval and effective date using the applicable published source.',
          ['Treat the draft as effective immediately.', 'Trust the game’s star map as policy.'],
          'Use actual guidance, including status and date.',
          'library',
        ),
        q(
          'Close the handoff.',
          'Check the receiving record, notifications and any outstanding questions.',
          ['Assume every cross-system field synced instantly.', 'Delete the source references.'],
          'A complete handoff includes verification.',
          'home',
        ),
      ],
    },
  },
];
export const KNOWLEDGE = CHAPTERS.flatMap((chapter, chapterIndex) =>
  chapter.knowledge.map((item) => ({ ...item, chapter: chapterIndex })),
);
export function searchKnowledge(query: string) {
  const words =
    query
      .toLowerCase()
      .replace(/sponser/g, 'sponsor')
      .match(/[a-z0-9]+/g)
      ?.filter(
        (w) =>
          w.length > 2 &&
          ![
            'the',
            'and',
            'what',
            'how',
            'can',
            'you',
            'does',
            'that',
            'this',
            'for',
            'with',
            'about',
            'please',
            'explain',
            'tell',
            'give',
            'would',
            'should',
            'where',
            'when',
            'which',
            'into',
            'have',
            'will',
            'from',
            'help',
          ].includes(w),
      ) ?? [];
  if (!words.length) return [];
  return KNOWLEDGE.map((item) => ({
    item,
    score: words.reduce(
      (s, w) =>
        s +
        (item.title.toLowerCase().includes(w)
          ? 4
          : item.keywords.includes(w)
            ? 2
            : item.text.toLowerCase().includes(w)
              ? 1
              : 0),
      0,
    ),
  }))
    .filter((x) => x.score >= Math.max(2, Math.ceil(words.length / 2)))
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((x) => x.item);
}
