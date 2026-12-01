/** Source-linked foundations practice. It never awards prepared-referral assessment credit. */
export const FIELD_VERSION = 'horizon-foundations-2026-11-30.1';
export interface FieldOption {
  id: string;
  label: string;
  feedback?: string;
}
export interface FieldExercise {
  id: string;
  title: string;
  lesson: string;
  task: string;
  evidence: string[];
  options: FieldOption[];
  correct: string[];
  kind: 'route' | 'sequence';
  result: string;
  source: string;
  worked?: boolean;
  diagram?: string[];
  table?: { caption: string; columns: string[]; rows: string[][]; resultRows?: string[][] };
}
export interface FieldCourse {
  id: string;
  title: string;
  role: string;
  intro: string;
  exercises: FieldExercise[];
}
const option = (id: string, label: string, feedback?: string): FieldOption => ({ id, label, feedback });
export const FIELD_COURSES: FieldCourse[] = [
  {
    id: 'iccm',
    title: 'Care & casework',
    role: 'ICCM',
    intro:
      'Work with a child profile, route a correction, prepare onboarding and connect a planned service to its completed activity.',
    exercises: [
      {
        id: 'iccm-route',
        title: 'Deliver the correction ticket',
        kind: 'route',
        lesson:
          'ICCM displays information from connected tools. Demographic updates belong in Portal, placement information in ICC, and sponsor information in SVT.',
        task: 'Route this fictional correction to the application that maintains it.',
        evidence: [
          'Training child TRAIN-041: country of birth was entered incorrectly.',
          'The demographic field in the ICCM profile is read-only.',
        ],
        options: [
          option('portal', 'Portal · demographic updates'),
          option(
            'icc',
            'ICC · placement information',
            'This correction changes a demographic field. ICC handles placement information.',
          ),
          option(
            'svt',
            'SVT · sponsor information',
            'This is the child’s demographic record. SVT maintains sponsor information.',
          ),
        ],
        correct: ['portal'],
        result:
          'Correction routed to Portal. The ICCM profile will receive the processed update; this exercise does not simulate immediate synchronization.',
        source: 'ICCM snapshot · lines 518–519, 574, 1849 · ICCM PDF pp. 19, 21, 69',
      },
      {
        id: 'iccm-profile',
        title: 'Recover the assigned profile',
        kind: 'route',
        worked: true,
        lesson:
          'Portal ID is carried over from Portal and can be used to find a child in ICCM. Select a roster row to open Case Summary, then use Open Profile.',
        task: 'Open the profile whose complete identifier matches the assignment.',
        evidence: [
          'Assignment: fictional Portal ID TRAIN-CHILD-042.',
          'Training labels and names are invented; these are not official identifier formats.',
        ],
        options: [
          option(
            '024',
            'Case Summary · TRAIN-CHILD-024 → Open Profile',
            'The complete Portal ID differs from the assignment. Compare every part.',
          ),
          option('042', 'Case Summary · TRAIN-CHILD-042 → Open Profile'),
          option(
            '402',
            'Case Summary · TRAIN-CHILD-402 → Open Profile',
            'The digits are in a different order. Return to the assignment card.',
          ),
        ],
        correct: ['042'],
        result:
          'The matching profile opens to Overview. Its Portal ID remains beside the assignment so the record can be checked.',
        source: 'ICCM snapshot · lines 315, 559–572, 1789 · ICCM PDF pp. 11, 20–21, 67',
      },
      {
        id: 'iccm-onboarding',
        title: 'Prepare the onboarding rail',
        kind: 'sequence',
        lesson:
          'The child profile already exists when onboarding starts. Update Care Team before assessments, then complete Initial Intake, Risk and UAC Assessments in that order.',
        task: 'Connect these work tickets into the documented assessment order.',
        evidence: [
          'The synthetic child profile exists. Its Care Team assignment needs updating.',
          'Preparing this rail does not complete onboarding or change the child’s care status.',
        ],
        options: [
          option('team', 'Update Care Team'),
          option('intake', 'Initial Intake Assessment'),
          option('risk', 'Risk Assessment'),
          option('uac', 'UAC Assessment'),
        ],
        correct: ['team', 'intake', 'risk', 'uac'],
        result:
          'Assessment work order prepared. The tickets now form a dependency chain; the assessments themselves still need to be performed.',
        source: 'ICCM snapshot · lines 193–195, 244–245, 394–397 · ICCM PDF pp. 7–9, 14',
      },
      {
        id: 'iccm-service',
        title: 'Connect the service and its note',
        kind: 'sequence',
        lesson:
          'A Care Plan task describes a planned service. A Case Note records a completed activity and links to its matching task. Create a missing additional custom task before adding the related note.',
        diagram: ['Planned service', 'Submitted Care Plan task', 'Completed event', 'Linked Case Note · actual event date'],
        task: 'Prepare a work packet for an Education service and a later completed tutoring session.',
        evidence: [
          'The existing synthetic Care Plan has no matching tutoring task. This is an additional custom service, assigned to Education for this exercise.',
          'A later event card supplies the completed session and its actual event date.',
        ],
        options: [
          option('task', 'Create and submit the missing Education task'),
          option('note', 'Add Case Note → Education → Start Note'),
          option('link', 'Select the matching task and record the completed activity and event date'),
          option('submit', 'Submit the Case Note'),
        ],
        correct: ['task', 'note', 'link', 'submit'],
        result:
          'The plan contains the service task. The completed session is documented separately in Notes, linked to that task.',
        source: 'ICCM snapshot · lines 968–970, 1004–1016, 1184, 1203–1218, 1238–1241 · ICCM PDF pp. 36–39, 44–46',
      },
    ],
  },
  {
    id: 'identification',
    title: 'Build the lead handoff',
    role: 'ICC · DPO',
    intro: 'Work a continuing sponsor lead through the documented route and prepare its handoff to DSA.',
    exercises: [
      {
        id: 'si-route',
        title: 'Route the new lead',
        kind: 'route',
        lesson:
          'DPO uses Sponsor Identification to work potential sponsor leads. DSA receives handed-off cases and vets sponsors in SVT.',
        task: 'Deliver this fictional lead to the team responsible for its first work.',
        evidence: [
          'Lead TRAIN-L-12 has just arrived.',
          'First contact and the participation decision have not happened.',
        ],
        options: [
          option('dpo', 'DPO · Sponsor Identification'),
          option(
            'dsa',
            'DSA · Sponsor Vetting Tool',
            'SVT supports DSA vetting. This lead still needs DPO’s contact and participation steps.',
          ),
          option(
            'privacy',
            'Foundry · K-Anonymity Library',
            'The privacy toolkit handles dataset protection, not first contact with a sponsor lead.',
          ),
        ],
        correct: ['dpo'],
        result:
          'The lead ticket reaches DPO’s Sponsor Identification tray. It is ready for the contact and participation work.',
        source: 'Sponsor Identification snapshot · lines 10–50 · Sponsor Identification PDF pp. 1–2, 4',
      },
      {
        id: 'si-order',
        title: 'Assemble the continuing-lead route',
        kind: 'sequence',
        lesson:
          'The guide names six steps for a lead who continues. Leads who do not proceed can follow the documented closure branch instead.',
        task: 'Arrange the six stage cards for a continuing lead.',
        evidence: [
          'This synthetic lead continues after the participation decision.',
          'Use the guide’s stage order; do not invent additional application-status prerequisites.',
        ],
        options: [
          option('contact', 'Contact Lead'),
          option('status', 'Determine Lead Status'),
          option('sponsorship', 'Create Sponsorship Record'),
          option('application', 'Begin Sponsor Application'),
          option('aris', 'ACG and HHM ARIs'),
          option('handoff', 'Hand Off to DSA'),
        ],
        correct: ['contact', 'status', 'sponsorship', 'application', 'aris', 'handoff'],
        result:
          'The continuing-lead route is connected. Participation is determined before the later sponsorship and handoff work.',
        source: 'Sponsor Identification snapshot · lines 42–58, 75–90, 113–119, 143–170 · Sponsor Identification PDF pp. 2–3, 5–6',
      },
      {
        id: 'si-packet',
        title: 'Repair the handoff packet',
        kind: 'route',
        lesson:
          'Before handoff, check earlier steps and document known adult alternate caregivers and household members with their ARI status, including people without an application in progress.',
        task: 'Choose the repair supported by this fictional packet.',
        evidence: [
          'TRAIN-L-18: confirmed interest, sponsorship record and application assistance are documented.',
          'The known alternate caregiver is entered. A known adult household member appears only in notes and is absent from the ARI table.',
        ],
        options: [
          option('hhm', 'Add the missing household member and record their ARI status'),
          option(
            'send',
            'Hand off immediately',
            'A known adult household member is missing from the packet. Document that person and their ARI status first.',
          ),
          option(
            'duplicate',
            'Create another sponsorship',
            'A sponsorship already exists. A duplicate does not repair the missing person’s entry.',
          ),
        ],
        correct: ['hhm'],
        result:
          'The packet now includes the known adult household member and ARI status. The documented handoff check can continue.',
        source: 'Sponsor Identification snapshot · lines 161–178 · Sponsor Identification PDF pp. 6–7',
      },
    ],
  },
  {
    id: 'vetting',
    title: 'Work the vetting desk',
    role: 'SVT · DSA',
    intro: 'Separate supervisor assignment from case work, find Assessment and repair an existing referral.',
    exercises: [
      {
        id: 'svt-assign',
        title: 'Put assignment with its owner',
        kind: 'route',
        lesson:
          'FFS Supervisors assign cases. They complete the required role assignments and send the assignments to the team together.',
        task: 'Move this fictional unassigned case through the documented assignment action.',
        evidence: ['TRAIN-V-21 is in Unassigned Cases.', 'Its required assignment slots are empty.'],
        options: [
          option('supervisor', 'FFS Supervisor · assign required roles, then Send Assignments to Team'),
          option(
            'worker',
            'Working FFS · bypass assignment and begin assessment',
            'Assigning the team and working an assigned case are different responsibilities.',
          ),
          option(
            'dpo',
            'DPO · certify the assessment',
            'The guide assigns this queue action to the FFS Supervisor.',
          ),
        ],
        correct: ['supervisor'],
        result:
          'The role assignments are sent to the team. The case leaves the unassigned state. Sending team assignments is a separate workflow from sending a referral.',
        source: 'SVT snapshot · lines 27, 50, 77–96, 115–125, 143–154 · SVT PDF pp. 1, 6–8',
      },
      {
        id: 'svt-assessment',
        title: 'Open the assessment work area',
        kind: 'route',
        lesson:
          'The guide names Undergoing Vetting and Begin Assessment as the controls for entering Assessment. This is an interface route, not a complete policy checklist for starting vetting.',
        task: 'Use the documented entry route for this training case.',
        evidence: [
          'TRAIN-V-24 is at the Application stage. Its sponsor record is linked.',
          'The question is which controls open Assessment.',
        ],
        options: [
          option('begin', 'Edit Sponsor Status → Undergoing Vetting → Begin Assessment'),
          option(
            'save',
            'Save the application tab only',
            'The guide names the status change and Begin Assessment action as the route into Assessment.',
          ),
          option(
            'new',
            'Create a second sponsor record',
            'The sponsor record is already linked. Another record does not open Assessment.',
          ),
        ],
        correct: ['begin'],
        result: 'The Assessment work area opens through the documented status and Begin Assessment controls.',
        source: 'SVT snapshot · lines 259–276, 294–299, 320–323 · SVT PDF pp. 12, 14–15',
      },
      {
        id: 'svt-referral',
        title: 'Repair the existing referral',
        kind: 'route',
        worked: true,
        lesson:
          'From Assessment, open an existing Home Study Referral. The source allows editing Home Study Reason directly; it removes the need for cancel/recreate or a separate release request for that change.',
        task: 'Repair this fictional reason without duplicating the existing referral.',
        evidence: [
          'TRAIN-V-28 already has Home Study Referral TRAIN-H-28.',
          'Only the exercise-supplied Home Study Reason needs correction.',
        ],
        options: [
          option('edit', 'Open TRAIN-H-28 and edit Home Study Reason'),
          option(
            'recreate',
            'Cancel and create another referral',
            'Keep the existing referral. Its reason can be edited directly.',
          ),
          option(
            'release',
            'Create a separate release request',
            'The source describes associated release requests as handled automatically in this workflow.',
          ),
        ],
        correct: ['edit'],
        result:
          'The existing referral is retained and its reason is corrected. This scenario does not establish ICCM Send/Pending or notification behavior.',
        source: 'SVT snapshot · lines 483–492, 643–654 · SVT PDF pp. 28, 38–39',
      },
    ],
  },
  {
    id: 'privacy',
    title: 'Protect the data sample',
    role: 'K-Anonymity Library',
    intro:
      'Inspect synthetic groups and balance a stated group-size condition with the information needed for an analysis.',
    exercises: [
      {
        id: 'privacy-linkage',
        title: 'Find the remaining linkage risk',
        kind: 'route',
        lesson:
          'Removing direct identifiers does not remove every reidentification risk. Quasi-identifiers can be linked with other information.',
        task: 'Mark the remaining grouping concern in this synthetic preview.',
        evidence: [
          'Names and contact details have been removed. Columns include ZIP, age and a group count.',
          'For this exercise, the data owner has identified ZIP and age as quasi-identifiers.',
        ],
        options: [
          option('combination', 'ZIP and age together'),
          option(
            'names',
            'Names only · no risk remains after removal',
            'Combinations of remaining attributes can still distinguish people.',
          ),
          option(
            'count',
            'The count proves full anonymity',
            'A count alone does not establish protection against reidentification.',
          ),
        ],
        correct: ['combination'],
        result:
          'ZIP and age are treated together as the selected quasi-identifiers. Further group checks are still needed.',
        source: 'K-Anonymity snapshot · lines 12–21, 28–43, 75–98 · K-Anonymity PDF pp. 1–2, 4',
      },
      {
        id: 'privacy-group',
        title: 'Inspect the small group',
        kind: 'route',
        lesson:
          'For selected quasi-identifiers, each combination must have at least k rows. This exercise uses an owner-selected k of 3; it is not an ORR-wide rule.',
        task: 'Flag the displayed group that needs further transformation or review.',
        evidence: ['ZIP A + age 20–29: 3 rows.', 'ZIP A + age 30–39: 2 rows.'],
        table: {caption:'Synthetic group summary · exercise setting k=3',columns:['ZIP','Age band','Rows'],rows:[['A','20–29','3'],['A','30–39','2']]},
        options: [
          option('two', 'Flag the two-row group'),
          option(
            'both',
            'Flag both groups',
            'Three meets this exercise’s group-size condition. Two is below it.',
          ),
          option(
            'neither',
            'Flag neither group',
            'Check each quasi-identifier combination against k, rather than checking the total dataset size.',
          ),
        ],
        correct: ['two'],
        result:
          'The two-row group is flagged. The three-row group meets this particular condition; that is not a general guarantee that the dataset is safe to share.',
        source: 'K-Anonymity snapshot · lines 40–43, 84–108 · K-Anonymity PDF pp. 2, 4',
      },
      {
        id: 'privacy-utility',
        title: 'Preserve useful detail',
        kind: 'route',
        lesson:
          'Suppression can reduce utility. Compare transformations against both the exercise’s group-size target and its stated analysis needs.',
        task: 'Choose the useful transformation supported by these displayed values.',
        evidence: [
          'Owner-selected k=3; selected quasi-identifiers are ZIP and age.',
          'ZIP A ages: 21, 22, 27. ZIP B ages: 41, 43, 48.',
          'The analysis needs counts by ZIP and ten-year age band.',
        ],
        table: {caption:'Synthetic data · exercise setting k=3',columns:['ZIP','Age values','Rows'],rows:[['A','21, 22, 27','3'],['B','41, 43, 48','3']],resultRows:[['A','20–29','3'],['B','40–49','3']]},
        options: [
          option('bucket', 'Bucket ages into ten-year bands'),
          option(
            'mask',
            'Mask both ZIP and age completely',
            'Complete masking loses the requested ZIP and age-band breakdown.',
          ),
          option(
            'names',
            'Remove names again',
            'Removing names again does not change these quasi-identifier groups.',
          ),
        ],
        correct: ['bucket'],
        result:
          'A/20–29 and B/40–49 each contain three rows while preserving the requested dimensions. This is a constrained teaching example, not a universal privacy guarantee.',
        source: 'K-Anonymity snapshot · lines 14–18, 84–124, 140–148 · K-Anonymity PDF pp. 1, 4–5',
      },
    ],
  },
];
export interface FieldTraining {
  version: typeof FIELD_VERSION;
  activeCourse: string | null;
  index: number;
  stage: 'brief' | 'work' | 'result';
  completed: string[];
  answers: Record<string, string[]>;
  responses: Record<string, string[]>;
  mistakes: Record<string, number>;
}
export function freshFieldTraining(): FieldTraining {
  return {
    version: FIELD_VERSION,
    activeCourse: null,
    index: 0,
    stage: 'brief',
    completed: [],
    answers: {},
    responses: {},
    mistakes: {},
  };
}
export function fieldCourse(f: FieldTraining) {
  return FIELD_COURSES.find((c) => c.id === f.activeCourse);
}
export function fieldExercise(f: FieldTraining) {
  return fieldCourse(f)?.exercises[f.index];
}
export function fieldChoiceOrder(q: FieldExercise) {
  const n = [...q.id].reduce((a, c) => a + c.charCodeAt(0), 0) % q.options.length;
  return [...q.options.slice(n), ...q.options.slice(0, n)];
}
export function startFieldCourse(f: FieldTraining, id: string) {
  const c = FIELD_COURSES.find((c) => c.id === id);
  if (!c) return false;
  f.activeCourse = id;
  f.index = 0;
  f.stage = 'brief';
  return true;
}
export function fieldOrder(f: FieldTraining, q: FieldExercise) {
  return f.responses[q.id] ?? [...q.correct.slice(2), ...q.correct.slice(0, 2)].reverse();
}
export function submitFieldExercise(f: FieldTraining, response: string[]) {
  const q = fieldExercise(f);
  if (!q) return { correct: false, text: 'Choose a field assignment first.' };
  if (response.length !== new Set(response).size || response.some((v) => !q.options.some((o) => o.id === v)))
    return { correct: false, text: 'Use only the displayed work tickets.' };
  f.responses[q.id] = [...response];
  const correct = q.correct.length === response.length && q.correct.every((id, i) => id === response[i]);
  if (correct) {
    if (!f.completed.includes(q.id)) f.completed.push(q.id);
    f.answers[q.id] = [...response];
    f.stage = 'result';
    return { correct: true, text: q.result };
  }
  f.mistakes[q.id] = (f.mistakes[q.id] ?? 0) + 1;
  if (q.kind === 'sequence') {
    const broken = q.correct.slice(1).find((id, i) => response.indexOf(q.correct[i]) > response.indexOf(id));
    const before = broken
      ? q.options.find((o) => o.id === q.correct[q.correct.indexOf(broken) - 1])?.label
      : null;
    return {
      correct: false,
      text: broken
        ? `${before} comes before ${q.options.find((o) => o.id === broken)?.label}. Other placements are retained.`
        : 'Use each work ticket once.',
    };
  }
  return {
    correct: false,
    text:
      q.options.find((o) => o.id === response[0])?.feedback ??
      'Compare the supplied facts with the work this application or role performs.',
  };
}
export function validateFieldTraining(f: FieldTraining) {
  if (
    !f ||
    f.version !== FIELD_VERSION ||
    !(f.activeCourse === null || FIELD_COURSES.some((c) => c.id === f.activeCourse)) ||
    !Number.isInteger(f.index) ||
    f.index < 0 ||
    !['brief', 'work', 'result'].includes(f.stage)
  )
    return false;
  const course = fieldCourse(f);
  if (course && f.index >= course.exercises.length) return false;
  if (
    !Array.isArray(f.completed) ||
    new Set(f.completed).size !== f.completed.length ||
    !f.answers ||
    !f.responses ||
    !f.mistakes
  )
    return false;
  const all = FIELD_COURSES.flatMap((c) => c.exercises);
  for (const [id, answers] of [...Object.entries(f.answers), ...Object.entries(f.responses)]) {
    const q = all.find((q) => q.id === id);
    if (
      !q ||
      !Array.isArray(answers) ||
      answers.length > q.options.length ||
      new Set(answers).size !== answers.length ||
      answers.some((v) => !q.options.some((o) => o.id === v))
    )
      return false;
  }
  if (
    Object.entries(f.mistakes).some(
      ([id, n]) => !all.some((q) => q.id === id) || !Number.isInteger(n) || n < 0,
    )
  )
    return false;
  if (
    f.completed.some((id) => {
      const q = all.find((q) => q.id === id),
        a = f.answers[id];
      return !q || !a || q.correct.length !== a.length || q.correct.some((v, i) => v !== a[i]);
    })
  )
    return false;
  const current = fieldExercise(f);
  return f.stage !== 'result' || (!!current && f.completed.includes(current.id));
}
