import {
  ADVENTURE_KEY,
  ENCOUNTERS,
  PILOT,
  encounter,
  lesson,
  scenario,
  type EncounterId,
  type LessonId,
  type RoomId,
  type ScenarioId,
} from './academy-adventure-content';
import {
  freshFieldTraining,
  validateFieldTraining,
  fieldExercise,
  type FieldTraining,
} from './academy-field-training';

export type Field = 'subjectId' | 'sponsorId' | 'existingReferral' | 'status' | 'notifications';
export interface RecordState {
  saved: boolean;
  sent: boolean;
  status: 'Not sent' | 'Pending';
  revision: number;
  viewed: Partial<Record<Field, number>>;
}
export interface Work {
  scenarioId: ScenarioId;
  selected: string | null;
  confirmed: string | null;
  briefViewed: boolean;
  records: Record<string, RecordState>;
  candidateOrder: string[];
  evidenceOrder: string[];
}
export interface Attempt {
  id: number;
  work: Work;
  eligibility: 'independent' | 'supported' | 'exposed';
  assistance: string[];
  result: null | 'independent' | 'supported' | 'exposed';
}
export interface AdventureSettings {
  textScale: number;
  reducedMotion: boolean;
  sound: boolean;
  suggestions: 'automatic' | 'ask-only';
  quietPet: boolean;
  routeCue: boolean;
}
export interface AdventureState {
  format: 'orrbit-adventure';
  schema: 1;
  layoutVersion?: 2;
  fieldTraining?: FieldTraining;
  contentVersion: string;
  role: 'fictional-practice-operator';
  seed: string;
  location: 'hub' | 'iccm';
  player: { x: number; y: number; facing: number };
  pet: { x: number; y: number; facing: number };
  travel: null | { from: 'hub' | 'iccm'; to: 'hub' | 'iccm'; elapsed: number; duration: number };
  completed: EncounterId[];
  responses: Partial<Record<EncounterId, string | string[]>>;
  guided: Work;
  attempt: Attempt | null;
  history: Attempt[];
  exposed: ScenarioId[];
  journal: { sources: string[]; viewedLessons: string[]; lessonSteps: Record<string, number> };
  hints: Record<string, number>;
  settings: AdventureSettings;
  nudge: { seconds: number; offered: string[]; declined: RoomId[]; lastError: string; repeats: number };
  events: { action: string; scenario: string; detail: string }[];
  view: {
    panel: string | null;
    task: EncounterId;
    detail: 'identity' | 'result' | null;
    notifications: boolean;
    lesson: LessonId;
    returnPanel: string | null;
    journalTab: 'evidence' | 'resources' | 'records';
  };
}
export interface Outcome {
  text: string;
  effect?: 'evidence' | 'send' | 'complete' | 'error' | 'hint';
  changed?: boolean;
  recovery?: 'record' | 'target' | 'status' | 'brief' | 'notifications';
}
const identityFields: Field[] = ['subjectId', 'sponsorId', 'existingReferral'];
const exact = (a: string[], b: string[]) =>
  a.length === b.length && new Set(a).size === a.length && a.every((v) => b.includes(v));
export function freshWork(id: ScenarioId): Work {
  const sc = scenario(id);
  return {
    scenarioId: id,
    selected: null,
    confirmed: null,
    briefViewed: false,
    candidateOrder: sc.candidates.map((c) => c.id),
    evidenceOrder:
      id === 'A-104'
        ? ['current-pending', 'current-notifications', 'old-screenshot', 'button-click']
        : [...PILOT.assessment.evidenceOrders[id]],
    records: Object.fromEntries(
      sc.candidates.map((c) => [
        c.id,
        { saved: true, sent: false, status: 'Not sent', revision: 0, viewed: {} },
      ]),
    ),
  };
}
export function freshAdventure(preferences: Partial<AdventureSettings> = {}): AdventureState {
  return {
    format: 'orrbit-adventure',
    schema: 1,
    layoutVersion: 2,
    fieldTraining: freshFieldTraining(),
    contentVersion: PILOT.contentVersion,
    role: 'fictional-practice-operator',
    seed: 'referral-pilot-1',
    location: 'hub',
    player: { x: 8.5, y: 11.5, facing: 0 },
    pet: { x: 10.5, y: 11.5, facing: 3 },
    travel: null,
    completed: [],
    responses: {},
    guided: freshWork('A-104'),
    attempt: null,
    history: [],
    exposed: [],
    journal: { sources: [], viewedLessons: [], lessonSteps: {} },
    hints: {},
    settings: {
      textScale: 1,
      reducedMotion: false,
      sound: true,
      suggestions: 'automatic',
      quietPet: false,
      routeCue: false,
      ...preferences,
    },
    nudge: { seconds: 0, offered: [], declined: [], lastError: '', repeats: 0 },
    events: [],
    view: {
      panel: null,
      task: 'H01',
      detail: null,
      notifications: false,
      lesson: 'suite-text',
      returnPanel: null,
      journalTab: 'evidence',
    },
  };
}
export function nextEncounter(s: AdventureState): EncounterId {
  return ENCOUNTERS.find((id) => !s.completed.includes(id)) ?? 'F03';
}
export function roomOpen(s: AdventureState, room: RoomId) {
  return (
    room === 'hub' ||
    room === 'records' ||
    (room === 'practice'
      ? ['R01', 'R02', 'R03'].every((id) => s.completed.includes(id as EncounterId))
      : s.completed.includes('P02'))
  );
}
export function workFor(s: AdventureState, id: EncounterId) {
  return id.startsWith('F') ? (s.attempt?.work ?? null) : s.guided;
}
export function attemptLabel(s: AdventureState) {
  const mode = s.attempt?.eligibility;
  return mode === 'independent'
    ? 'Independent attempt'
    : mode === 'supported'
      ? 'Supported practice'
      : mode === 'exposed'
        ? 'Previously exposed practice'
        : 'Guided practice';
}
export function logAction(s: AdventureState, action: string, detail = '') {
  s.events.push({ action, scenario: s.attempt?.work.scenarioId ?? 'A-104', detail });
  if (s.events.length > 600) s.events.shift();
}
export function progress(s: AdventureState) {
  s.nudge.seconds = 0;
  s.nudge.lastError = '';
  s.nudge.repeats = 0;
}
function support(s: AdventureState, reason: string) {
  const a = s.attempt;
  if (!a || a.result) return;
  if (a.eligibility === 'independent') a.eligibility = 'supported';
  if (!a.assistance.includes(reason)) a.assistance.push(reason);
  if (!s.exposed.includes(a.work.scenarioId)) s.exposed.push(a.work.scenarioId);
}
export function displayLesson(s: AdventureState, id: LessonId, entry: string) {
  if (!s.journal.viewedLessons.includes(id)) s.journal.viewedLessons.push(id);
  if (lesson(id).independenceImpact === 'supported') support(s, `Worked resource: ${id} (${entry})`);
  logAction(s, 'resource', `${id}: ${entry}`);
}
export function recordWorkedGuidance(s: AdventureState, label: string) {
  support(s, label);
  logAction(s, 'resource', label);
}
export function startAttempt(s: AdventureState, transfer = false, visibleLessons: LessonId[] = []): Outcome {
  if (!s.completed.includes('P02'))
    return { text: 'Verify the practice handoff before accepting a new assignment.' };
  if (s.attempt && !s.attempt.result) return { text: 'Your current assignment is still active.' };
  const used = [
    ...s.history.map((a) => a.work.scenarioId),
    ...(s.attempt ? [s.attempt.work.scenarioId] : []),
  ];
  const id: ScenarioId = transfer
    ? 'D-429'
    : !used.includes('B-207')
      ? 'B-207'
      : !used.includes('C-318')
        ? 'C-318'
        : 'B-207';
  const exposed = used.includes(id) || s.exposed.includes(id);
  s.attempt = {
    id: Math.max(0, ...s.history.map((a) => a.id), s.attempt?.id ?? 0) + 1,
    work: freshWork(id),
    eligibility: exposed ? 'exposed' : 'independent',
    assistance: [],
    result: null,
  };
  s.completed = s.completed.filter((key) => !key.startsWith('F'));
  for (const key of ['F01', 'F02', 'F03'] as EncounterId[]) {
    delete s.responses[key];
    delete s.hints[key];
  }
  visibleLessons.forEach((key) => displayLesson(s, key, 'visible at acceptance'));
  progress(s);
  logAction(s, 'accept-assignment', id);
  return { text: `Assignment ${id} accepted. Opening and comparing records is safe.`, changed: true };
}
function finish(s: AdventureState, id: EncounterId): Outcome {
  if (s.completed.includes(id))
    return { text: 'Already recorded. Your evidence and room access are retained.' };
  s.completed.push(id);
  progress(s);
  logAction(s, 'complete', id);
  if (id === 'R01') s.journal.sources = ['home'];
  if (id === 'F03' && s.attempt) {
    s.attempt.result = s.attempt.eligibility;
    if (!s.exposed.includes(s.attempt.work.scenarioId)) s.exposed.push(s.attempt.work.scenarioId);
    s.history.push(structuredClone(s.attempt));
  }
  const causal =
    id === 'R03' && roomOpen(s, 'practice')
      ? ' Practice door opened: guide, record, and incomplete-handoff evidence are recorded.'
      : id === 'R01' && roomOpen(s, 'practice')
        ? ' Practice door opened: all three records-bay discoveries are recorded.'
        : id === 'P02'
          ? ' Dispatch door opened because you verified the practice handoff.'
          : id === 'F03'
            ? ' Dispatch acknowledged. Pilot complete; onward clearance recorded.'
            : '';
  return {
    text:
      (id === 'F03'
        ? `Referral ${s.attempt!.work.scenarioId} verified. ${s.attempt!.result === 'independent' ? 'Independent identification, handoff, and verification recorded.' : 'Practice completion recorded.'}`
        : encounter(id, s.attempt?.work.scenarioId).result.message) + causal,
    effect: id === 'F03' || id === 'P02' ? 'complete' : 'evidence',
    changed: true,
  };
}
function failure(
  s: AdventureState,
  id: EncounterId,
  text: string,
  substantive = true,
  recovery?: Outcome['recovery'],
): Outcome {
  if (substantive && id.startsWith('F')) support(s, text);
  const key = id + ':' + text;
  if (s.nudge.lastError === key) s.nudge.repeats++;
  else {
    s.nudge.lastError = key;
    s.nudge.repeats = 1;
  }
  logAction(s, substantive ? 'decision-feedback' : 'viewing-guidance', text);
  return { text, effect: substantive ? 'error' : undefined, changed: true, recovery };
}
export function prerequisites(s: AdventureState, id: EncounterId) {
  return encounter(id).requires.every((key) => s.completed.includes(key as EncounterId));
}
export function openRecord(s: AdventureState, id: EncounterId, candidate: string): Outcome {
  const w = workFor(s, id);
  if (!w || !w.candidateOrder.includes(candidate)) return { text: 'Choose an available practice record.' };
  w.selected = candidate;
  logAction(s, 'open-record', scenario(w.scenarioId).candidates.find((c) => c.id === candidate)!.label);
  return { text: 'Record opened for comparison.', changed: true };
}
export function observe(s: AdventureState, id: EncounterId, fields: Field[]) {
  const w = workFor(s, id);
  if (!w?.selected) return false;
  const r = w.records[w.selected];
  let changed = false;
  fields.forEach((f) => {
    if (r.viewed[f] !== r.revision) {
      r.viewed[f] = r.revision;
      changed = true;
    }
  });
  if (changed) {
    progress(s);
    logAction(s, 'inspect', fields.join(', '));
  }
  return changed;
}
export function currentEvidence(w: Work) {
  const r = w.records[scenario(w.scenarioId).targetRecordId];
  return (
    w.selected === w.confirmed &&
    w.confirmed === scenario(w.scenarioId).targetRecordId &&
    r.sent &&
    r.status === 'Pending' &&
    r.viewed.status === r.revision &&
    r.viewed.notifications === r.revision
  );
}
export function decide(
  s: AdventureState,
  id: EncounterId,
  action: string,
  value?: string | string[],
  visibleFields: Field[] = [],
): Outcome {
  if (s.completed.includes(id) && ['choice', 'sequence', 'evidence', 'verify', 'confirm'].includes(action))
    return { text: 'Already recorded. Your evidence and room access are retained.' };
  const e = encounter(id, s.attempt?.work.scenarioId);
  const legalActions: Record<string, string[]> = {
    choice: ['choice'],
    sequence: ['sequence'],
    'record-confirmation': ['confirm'],
    'evidence-selection': ['evidence'],
    workflow: ['save', 'send', 'duplicate', 'verify'],
  };
  if (!legalActions[e.response.kind].includes(action))
    return { text: 'Choose an action offered by this workstation. Your record is unchanged.' };
  if (!prerequisites(s, id))
    return {
      text: `Complete ${e.requires.filter((key) => !s.completed.includes(key as EncounterId)).join(', ')} first. Valid work is retained.`,
    };
  if (id.startsWith('F') && !s.attempt) return { text: 'Accept the new assignment first.' };
  if (action === 'choice' && e.response.options) {
    const option = e.response.options.find((o) => o.id === value);
    if (!option) return { text: 'Choose one of the listed options.' };
    s.responses[id] = String(value);
    const correct = e.success[0].equals;
    if (value !== correct)
      return failure(
        s,
        id,
        e.feedback.find((f) => f.when === `choice:${value}`)?.text ?? e.defaultFailure.text,
      );
    return finish(s, id);
  }
  if (action === 'sequence') {
    if (!Array.isArray(value) || !exact(value, ['check-records', 'save', 'send', 'verify']))
      return { text: 'Use each of the four stages once.' };
    s.responses.P01 = [...value];
    const order = ['check-records', 'save', 'send', 'verify'];
    const broken = order.slice(1).find((token, i) => value.indexOf(order[i]) > value.indexOf(token));
    if (broken)
      return failure(
        s,
        id,
        `First broken dependency: ${e.response.labels![order[order.indexOf(broken) - 1] as keyof typeof e.response.labels]} must come before ${e.response.labels![broken as keyof typeof e.response.labels]}. Other placements are retained.`,
      );
    return finish(s, id);
  }
  const w = workFor(s, id);
  if (!w) return { text: 'Accept the assignment first.' };
  const sc = scenario(w.scenarioId),
    r = w.selected ? w.records[w.selected] : null;
  if (action === 'confirm') {
    if (!r || !identityFields.every((f) => r.viewed[f] === r.revision))
      return failure(
        s,
        id,
        'Open the record details to view the subject, sponsor, and existing referral first.',
        false,
      );
    if (w.selected !== sc.targetRecordId) {
      const c = sc.candidates.find((c) => c.id === w.selected)!;
      return failure(
        s,
        id,
        `The ${c.subjectId !== sc.subjectId ? 'subject' : 'sponsor'} differs from the brief. Compare the required identifiers before confirming.`,
      );
    }
    w.confirmed = w.selected;
    return finish(s, id);
  }
  if (action === 'evidence') {
    if (!Array.isArray(value)) return { text: 'Select the evidence for this result.' };
    if (!value.length) return failure(s, id, 'Select the evidence you want to submit first.', false);
    s.responses[id] = [...value];
    if (id === 'R03') {
      if (!r) return failure(s, id, 'Open a case file to inspect its current status.', false, 'record');
      if (w.selected !== w.confirmed)
        return failure(
          s,
          id,
          'This is a comparison file. Return to your confirmed record before reporting its evidence.',
          false,
          'target',
        );
      if (value.includes('saved-icon')) return failure(s, id, e.defaultFailure.text);
      if (!value.includes('not-sent'))
        return failure(
          s,
          id,
          'Your report needs the current status as well as the brief’s handoff finding. Inspect the status and pin the evidence it provides.',
          true,
          'status',
        );
      if (!value.includes('handoff-missing'))
        return failure(
          s,
          id,
          'The status is pinned. Add the brief’s finding about the receiving handoff.',
          true,
          'brief',
        );
      if (!exact(value, ['not-sent', 'handoff-missing']))
        return failure(s, id, 'Use only evidence from this record’s current status and brief.');
      if (w.selected !== sc.targetRecordId || r.viewed.status !== r.revision)
        return failure(
          s,
          id,
          'Inspect this confirmed record’s current status before checking the report.',
          false,
          'status',
        );
      if (!w.briefViewed)
        return failure(s, id, 'Read the assignment brief before checking the report.', false, 'brief');
      if (r.status !== 'Not sent')
        return failure(s, id, 'The starting-state evidence no longer describes the current record.');
      return finish(s, id);
    }
    if (!exact(value, ['current-pending', 'current-notifications']))
      return failure(
        s,
        id,
        value.includes('old-screenshot')
          ? 'An earlier screenshot is stale evidence. Use the current target record after the handoff.'
          : value.includes('button-click')
            ? 'A button click alone does not establish the result. Compare the current status and notification evidence.'
            : 'The report needs both current result observations. Compare the status and notification evidence on the same referral.',
      );
    if (w.selected !== sc.targetRecordId || !r?.sent)
      return failure(
        s,
        id,
        'This is not a sent result on the confirmed record. Return to that referral and inspect its handoff.',
        true,
        'target',
      );
    if (!currentEvidence(w))
      return failure(
        s,
        id,
        r.viewed.status !== r.revision
          ? 'Inspect the updated status on this referral.'
          : 'Open the notification evidence for this referral’s current revision.',
        false,
        r.viewed.status !== r.revision ? 'status' : 'notifications',
      );
    return finish(s, id);
  }
  if (!r) return failure(s, id, 'Open the record details first.', false);
  if (action === 'save') {
    r.saved = true;
    logAction(s, 'save');
    return { text: `Saved. Status remains ${r.status}.`, changed: true };
  }
  if (action === 'duplicate')
    return failure(
      s,
      id,
      'The prepared referral already exists. Another record would not complete its handoff.',
    );
  if (action === 'send') {
    if (w.selected !== sc.targetRecordId)
      return failure(s, id, 'This is not the confirmed target. Return to the intended record.');
    if (!identityFields.every((f) => r.viewed[f] === r.revision) && !r.sent)
      return failure(s, id, 'Open the subject, sponsor, and existing-referral details first.', false);
    if (w.confirmed !== w.selected || !r.saved || !sc.permission.maySendThisPreparedReferral)
      return failure(s, id, 'Confirm the intended prepared record before sending.');
    if (r.sent) return { text: 'Already sent. The same dispatch and Pending result are retained.' };
    r.sent = true;
    r.status = 'Pending';
    r.revision++;
    r.viewed = Object.fromEntries(
      identityFields.filter((f) => r.viewed[f] !== undefined).map((f) => [f, r.revision]),
    );
    observe(s, id, visibleFields);
    progress(s);
    logAction(s, 'send', sc.referralId);
    if (id === 'F02') finish(s, 'F02');
    return {
      text: `Referral ${sc.referralId} sent once. Status changed to Pending.`,
      effect: 'send',
      changed: true,
    };
  }
  if (action === 'verify') {
    if (w.selected !== sc.targetRecordId || !r.sent)
      return failure(
        s,
        id,
        'This record is still Not sent or is not the intended referral. The handoff is incomplete.',
      );
    if (!currentEvidence(w))
      return failure(
        s,
        id,
        r.viewed.status !== r.revision
          ? 'Inspect the updated status on this record.'
          : 'Open this record’s notification evidence, then verify the handoff.',
        false,
        r.viewed.status !== r.revision ? 'status' : 'notifications',
      );
    return finish(s, id);
  }
  return { text: 'Choose an available action.' };
}
export function requestHint(s: AdventureState, id: EncounterId): Outcome {
  const e = encounter(id, s.attempt?.work.scenarioId),
    level = Math.min(4, (s.hints[id] ?? 0) + 1);
  s.hints[id] = level;
  const hint = e.hints[level - 1];
  if (hint.independenceImpact === 'supported') support(s, `Hint ${level}: ${id}`);
  logAction(s, 'hint', `${id} level ${level}`);
  return { text: hint.text, effect: 'hint', changed: true };
}
export function nudgeEligible(
  s: AdventureState,
  room: RoomId,
  active: boolean,
  recentInput: boolean,
  dt: number,
) {
  const step = nextEncounter(s),
    key = `${s.attempt?.id ?? 0}:${step}`;
  if (
    !active ||
    !recentInput ||
    s.settings.suggestions !== 'automatic' ||
    s.nudge.declined.includes(room) ||
    s.completed.includes('F03')
  )
    return false;
  s.nudge.seconds += dt;
  if (!s.nudge.offered.includes(key) && (s.nudge.seconds >= 90 || s.nudge.repeats >= 2)) {
    s.nudge.offered.push(key);
    return true;
  }
  return false;
}
export function beginTravel(s: AdventureState): Outcome {
  if (s.location === 'hub' && !s.completed.includes('H01'))
    return { text: 'Set ICCM at the mission console before boarding.' };
  if (s.travel) return { text: 'The shuttle is already underway.' };
  s.travel = { from: s.location, to: s.location === 'hub' ? 'iccm' : 'hub', elapsed: 0, duration: 8 };
  logAction(s, 'board-shuttle', s.travel.to);
  return { text: 'Boarding the shuttle with Pip.', changed: true };
}
export function advanceTravel(s: AdventureState, seconds: number) {
  if (!s.travel) return false;
  s.travel.elapsed = Math.min(s.travel.duration, s.travel.elapsed + seconds);
  if (s.travel.elapsed < s.travel.duration) return false;
  s.location = s.travel.to;
  s.travel = null;
  s.player = { x: s.location === 'hub' ? 8.5 : 17.5, y: s.location === 'hub' ? 11.5 : 21.5, facing: 0 };
  s.pet = { x: s.player.x + 1.5, y: s.player.y, facing: 3 };
  progress(s);
  logAction(s, 'arrive', s.location);
  return true;
}

/** Parse into a new value; a rejected import never mutates the active session. */
export function readAdventure(raw: string): AdventureState {
  if (raw.length > 2_000_000) throw new Error('This file is too large for an adventure save.');
  let s: AdventureState;
  try {
    s = JSON.parse(raw);
  } catch {
    throw new Error('The save is not readable JSON. Your current work is retained.');
  }
  const reject = (ok: unknown, why: string): void => {
    if (!ok) throw new Error(why + ' Your current work is retained.');
  };
  reject(
    s?.format === 'orrbit-adventure' && s.schema === 1,
    'This is not a supported adventure save. Previous assignments remain historical practice.',
  );
  reject(s.layoutVersion === undefined || s.layoutVersion === 2, 'Unsupported station layout.');
  reject(
    s.contentVersion === PILOT.contentVersion,
    'This content version is incompatible. Identification, handoff, and verification need review; retain this file as historical evidence.',
  );
  reject(s.role === 'fictional-practice-operator', 'The saved assessment role is incompatible.');
  reject(
    typeof s.seed === 'string' && ['hub', 'iccm'].includes(s.location),
    'The adventure location is invalid.',
  );
  reject(
    Array.isArray(s.completed) &&
      exact(s.completed, [...new Set(s.completed)]) &&
      s.completed.every((id) => ENCOUNTERS.includes(id)),
    'Unknown or duplicate encounter completion.',
  );
  for (const id of s.completed)
    reject(
      encounter(id).requires.every((key) => s.completed.includes(key as EncounterId)),
      `Missing prerequisite for ${id}.`,
    );
  reject(
    s.responses && typeof s.responses === 'object' && !Array.isArray(s.responses),
    'Invalid saved response choices.',
  );
  for (const [id, value] of Object.entries(s.responses)) {
    reject(['H01', 'R01', 'R03', 'P01', 'F03'].includes(id), 'Unknown saved response.');
    const e = encounter(id as EncounterId);
    if (id === 'P01')
      reject(
        Array.isArray(value) && exact(value, ['check-records', 'save', 'send', 'verify']),
        'Invalid procedure placement.',
      );
    else if (id === 'H01' || id === 'R01')
      reject(
        typeof value === 'string' && e.response.options!.some((o) => o.id === value),
        'Invalid choice option.',
      );
    else
      reject(
        Array.isArray(value) &&
          value.length === new Set(value).size &&
          value.every((v) => e.response.options!.some((o) => o.id === v)),
        'Invalid evidence selection.',
      );
  }
  reject(
    Array.isArray(s.history) &&
      s.history.length < 1000 &&
      Array.isArray(s.exposed) &&
      s.exposed.every((id) => ['B-207', 'C-318', 'D-429'].includes(id)),
    'Invalid attempt history.',
  );
  const checkWork = (w: Work, id?: ScenarioId) => {
    reject(
      w && (id ? w.scenarioId === id : ['B-207', 'C-318', 'D-429'].includes(w.scenarioId)),
      'Invalid scenario binding.',
    );
    const sc = scenario(w.scenarioId),
      expected = freshWork(w.scenarioId);
    reject(
      Array.isArray(w.candidateOrder) &&
        JSON.stringify(w.candidateOrder) === JSON.stringify(expected.candidateOrder),
      'Candidate ordering or binding changed.',
    );
    reject(
      Array.isArray(w.evidenceOrder) &&
        JSON.stringify(w.evidenceOrder) === JSON.stringify(expected.evidenceOrder),
      'Result ordering or binding changed.',
    );
    reject(w.selected === null || w.candidateOrder.includes(w.selected), 'Unknown selected record.');
    reject(w.confirmed === null || w.confirmed === sc.targetRecordId, 'Invalid confirmed record.');
    reject(
      typeof w.briefViewed === 'boolean' &&
        w.records &&
        exact(Object.keys(w.records), expected.candidateOrder),
      'Invalid record details.',
    );
    for (const [key, r] of Object.entries(w.records)) {
      reject(
        r.saved === true &&
          typeof r.sent === 'boolean' &&
          r.revision === (r.sent ? 1 : 0) &&
          r.status === (r.sent ? 'Pending' : 'Not sent'),
        'Incompatible referral state.',
      );
      reject(
        !r.sent || (key === sc.targetRecordId && w.confirmed === key),
        'Dispatch has no confirmed intended record.',
      );
      reject(
        r.viewed &&
          Object.entries(r.viewed).every(
            ([f, v]) =>
              [...identityFields, 'status', 'notifications'].includes(f) &&
              Number.isInteger(v) &&
              v >= 0 &&
              v <= r.revision,
          ),
        'Invalid inspected field revision.',
      );
    }
    if (w.confirmed)
      reject(
        identityFields.every((f) => w.records[w.confirmed!].viewed[f] === w.records[w.confirmed!].revision),
        'Confirmation lacks inspected identity fields.',
      );
  };
  checkWork(s.guided, 'A-104');
  const checkAttempt = (a: Attempt, historic: boolean) => {
    reject(
      a &&
        Number.isInteger(a.id) &&
        a.id > 0 &&
        ['independent', 'supported', 'exposed'].includes(a.eligibility) &&
        Array.isArray(a.assistance) &&
        a.assistance.every((x) => typeof x === 'string'),
      'Invalid assistance record.',
    );
    checkWork(a.work);
    reject(a.result === null || a.result === a.eligibility, 'Assessment result contradicts assistance.');
    reject(
      a.eligibility !== 'independent' || a.assistance.length === 0,
      'Independent evidence includes supported assistance.',
    );
    if (historic || a.result)
      reject(
        a.result && currentEvidence({ ...a.work, selected: scenario(a.work.scenarioId).targetRecordId }),
        'Historical completion lacks current verification.',
      );
  };
  s.history.forEach((a) => checkAttempt(a, true));
  if (s.attempt) checkAttempt(s.attempt, false);
  const historyIds = new Set<number>(),
    priorScenarios = new Set<string>();
  for (const a of s.history) {
    reject(!historyIds.has(a.id), 'Duplicate attempt completion.');
    reject(
      a.eligibility !== 'independent' || !priorScenarios.has(a.work.scenarioId),
      'A previously completed record cannot earn fresh independent credit.',
    );
    reject(
      a.eligibility !== 'supported' || a.assistance.length > 0,
      'Supported practice has no assistance or decision record.',
    );
    reject(s.exposed.includes(a.work.scenarioId), 'Completed scenario exposure is absent.');
    historyIds.add(a.id);
    priorScenarios.add(a.work.scenarioId);
  }
  if (s.attempt) {
    const prior = s.history.filter((a) => a.id !== s.attempt!.id);
    reject(
      s.attempt.eligibility !== 'independent' ||
        !prior.some((a) => a.work.scenarioId === s.attempt!.work.scenarioId),
      'This active record was previously exposed.',
    );
    reject(
      s.attempt.eligibility === 'independent' || s.exposed.includes(s.attempt.work.scenarioId),
      'The assistance exposure record is absent.',
    );
    if (s.attempt.result)
      reject(
        s.history.some(
          (a) =>
            a.id === s.attempt!.id &&
            a.result === s.attempt!.result &&
            a.work.scenarioId === s.attempt!.work.scenarioId,
        ),
        'Completed attempt history is absent.',
      );
  }
  reject(!s.completed.some((id) => id.startsWith('F')) || s.attempt, 'Assessment has no bound attempt.');
  reject(!s.completed.includes('R01') || s.journal?.sources?.includes('home'), 'Guide evidence is absent.');
  reject(
    !s.completed.includes('R02') || s.guided.confirmed === scenario('A-104').targetRecordId,
    'Guided record evidence is absent.',
  );
  reject(
    !s.completed.includes('R03') ||
      (s.guided.briefViewed && exact((s.responses.R03 as string[]) ?? [], ['not-sent', 'handoff-missing'])),
    'Starting-state evidence is absent.',
  );
  reject(!s.completed.includes('H01') || s.responses.H01 === 'iccm', 'Routing evidence is absent.');
  reject(
    !s.completed.includes('P01') ||
      JSON.stringify(s.responses.P01) === JSON.stringify(['check-records', 'save', 'send', 'verify']),
    'Procedure evidence is absent.',
  );
  // Selection can legitimately change after completion; verification was earned on the target.
  const verifiedTarget = (w: Work) =>
    currentEvidence({ ...w, selected: scenario(w.scenarioId).targetRecordId });
  reject(
    !s.completed.includes('P02') || verifiedTarget(s.guided),
    'Practice completion lacks current result evidence.',
  );
  reject(!s.completed.includes('F01') || s.attempt?.work.confirmed, 'Independent record evidence is absent.');
  reject(
    !s.completed.includes('F02') ||
      s.attempt?.work.records[scenario(s.attempt.work.scenarioId).targetRecordId].sent,
    'Independent handoff evidence is absent.',
  );
  reject(
    !s.completed.includes('F03') ||
      (s.attempt?.result &&
        verifiedTarget(s.attempt.work) &&
        exact((s.responses.F03 as string[]) ?? [], ['current-pending', 'current-notifications'])),
    'Final verification evidence is absent.',
  );
  reject(
    s.journal &&
      Array.isArray(s.journal.sources) &&
      Array.isArray(s.journal.viewedLessons) &&
      s.journal.viewedLessons.every((id) => PILOT.lessons.some((l) => l.id === id)) &&
      s.journal.lessonSteps &&
      typeof s.journal.lessonSteps === 'object' &&
      Object.entries(s.journal.lessonSteps).every(([id, step]) =>
        PILOT.lessons.some(
          (l) => l.id === id && Number.isInteger(step) && step >= 0 && step < l.steps.length,
        ),
      ),
    'Invalid resource journal.',
  );
  reject(
    s.hints &&
      Object.entries(s.hints).every(
        ([id, v]) => ENCOUNTERS.includes(id as EncounterId) && Number.isInteger(v) && v >= 0 && v <= 4,
      ),
    'Invalid hint progress.',
  );
  reject(
    s.settings &&
      typeof s.settings.reducedMotion === 'boolean' &&
      typeof s.settings.sound === 'boolean' &&
      typeof s.settings.textScale === 'number' &&
      s.settings.textScale >= 1 &&
      s.settings.textScale <= 1.4 &&
      ['automatic', 'ask-only'].includes(s.settings.suggestions) &&
      typeof s.settings.quietPet === 'boolean' &&
      typeof s.settings.routeCue === 'boolean',
    'Invalid accessibility preferences.',
  );
  reject(
    s.nudge &&
      Number.isFinite(s.nudge.seconds) &&
      s.nudge.seconds >= 0 &&
      Array.isArray(s.nudge.offered) &&
      Array.isArray(s.nudge.declined) &&
      s.nudge.declined.every((r) => ['hub', 'records', 'practice', 'dispatch'].includes(r)) &&
      typeof s.nudge.lastError === 'string' &&
      Number.isInteger(s.nudge.repeats),
    'Invalid help suggestion state.',
  );
  reject(
    Array.isArray(s.events) &&
      s.events.length <= 600 &&
      s.events.every(
        (e) => typeof e.action === 'string' && typeof e.scenario === 'string' && typeof e.detail === 'string',
      ),
    'Invalid action record.',
  );
  const panels = [
    'field',
    'brief',
    'task',
    'help',
    'lesson',
    'journal',
    'sources',
    'settings',
    'map',
    'pilot',
    'complete',
    'history',
    'variants',
    'transfer',
    'restart',
  ];
  reject(
    s.view &&
      (s.view.panel === null || panels.includes(s.view.panel)) &&
      ENCOUNTERS.includes(s.view.task) &&
      [null, 'identity', 'result'].includes(s.view.detail) &&
      typeof s.view.notifications === 'boolean' &&
      PILOT.lessons.some((l) => l.id === s.view.lesson) &&
      (s.view.returnPanel === null || panels.includes(s.view.returnPanel)),
    'Invalid saved learning panel.',
  );
  s.view.journalTab ??= 'evidence';
  reject(['evidence', 'resources', 'records'].includes(s.view.journalTab), 'Invalid journal section.');
  s.fieldTraining ??= freshFieldTraining();
  reject(validateFieldTraining(s.fieldTraining), 'Invalid field-practice record.');
  if (s.view.panel === 'field' && fieldExercise(s.fieldTraining)?.worked && s.attempt && !s.attempt.result)
    reject(
      s.attempt.eligibility !== 'independent',
      'Visible worked field guidance is missing its assistance record.',
    );
  for (const p of [s.player, s.pet])
    reject(
      p &&
        Number.isFinite(p.x) &&
        Number.isFinite(p.y) &&
        p.x >= 1 &&
        p.y >= 1 &&
        p.x < (s.location === 'hub' ? 17 : 35) &&
        p.y < (s.location === 'hub' ? 13 : 23) &&
        [0, 1, 2, 3].includes(p.facing),
      'Invalid saved actor position.',
    );
  if (s.travel)
    reject(
      ['hub', 'iccm'].includes(s.travel.from) &&
        s.travel.from === s.location &&
        s.travel.to !== s.travel.from &&
        ['hub', 'iccm'].includes(s.travel.to) &&
        s.travel.duration === 8 &&
        s.travel.elapsed >= 0 &&
        s.travel.elapsed < 8,
      'Invalid shuttle journey.',
    );
  return s;
}
export { ADVENTURE_KEY };
