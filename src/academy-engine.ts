import { CHAPTERS, PACK_VERSION, TRACKS, type CrewRole, type Track, type Question } from './academy-content';

export const ACADEMY_KEY = 'last-stop-academy-v1';
export interface Completion {
  at: string;
  attempts: number;
}
export interface AcademyProgress {
  fieldVersion?: 1;
  fieldPractice?: Partial<Record<CrewRole, { at: string; legacy?: boolean }>>;
  version: string;
  track: Track;
  completed: Record<CrewRole, Record<string, Completion>>;
  attempts: Record<string, number>;
  reviewed: Record<string, string>;
  previousVersions: string[];
  practice?: Record<string, { step: number; answer: boolean | null; hint: boolean }>;
}
export function freshProgress(): AcademyProgress {
  return {
    fieldVersion: 1,
    fieldPractice: {},
    version: PACK_VERSION,
    track: 'network',
    completed: { seeker: {}, hider: {} },
    attempts: {},
    reviewed: {},
    previousVersions: [],
    practice: {},
  };
}
export function readProgress(raw: string | null): AcademyProgress {
  const result = freshProgress();
  if (!raw) return result;
  const data = JSON.parse(raw);
  if (!data || typeof data !== 'object' || typeof data.version !== 'string')
    throw new Error('Choose an Academy progress file.');
  if (data.track && Object.hasOwn(TRACKS, data.track)) result.track = data.track;
  result.previousVersions = Array.isArray(data.previousVersions)
    ? data.previousVersions.filter((v: unknown) => typeof v === 'string').slice(-12)
    : [];
  if (data.version !== PACK_VERSION) {
    result.previousVersions = [...new Set([...result.previousVersions, data.version.slice(0, 60)])];
    return result;
  }
  for (const role of ['seeker', 'hider'] as CrewRole[])
    for (let i = 0; i < CHAPTERS.length; i++) {
      const value = data.completed?.[role]?.[i];
      if (
        value &&
        typeof value.at === 'string' &&
        Number.isFinite(Date.parse(value.at)) &&
        Number.isInteger(value.attempts) &&
        value.attempts > 0 &&
        value.attempts < 100000
      )
        result.completed[role][i] = { at: value.at, attempts: value.attempts };
    }
  // Retain achievements when changing tracks. Unlocking still checks every prerequisite.
  for (const [key, value] of Object.entries(data.attempts ?? {}))
    if (
      /^(seeker|hider)-[0-9]$/.test(key) &&
      Number.isInteger(value) &&
      Number(value) >= 0 &&
      Number(value) < 100000
    )
      result.attempts[key] = Number(value);
  for (const [key, value] of Object.entries(data.reviewed ?? {}))
    if (/^(seeker|hider)-[0-9]$/.test(key) && typeof value === 'string' && Number.isFinite(Date.parse(value)))
      result.reviewed[key] = value;
  for (const [key, value] of Object.entries(data.practice ?? {})) {
    const match = /^(seeker|hider)-([0-9])-(practice|demo)$/.exec(key);
    const draft = value as { step: number; answer: boolean | null; hint: boolean };
    if (
      match &&
      draft &&
      Number.isInteger(draft.step) &&
      draft.step >= 0 &&
      draft.step < CHAPTERS[Number(match[2])].procedure.steps.length &&
      (draft.answer === null || typeof draft.answer === 'boolean') &&
      typeof draft.hint === 'boolean'
    )
      result.practice![key] = { step: draft.step, answer: draft.answer, hint: draft.hint };
  }
  for (const role of ['seeker', 'hider'] as CrewRole[]) {
    const saved = data.fieldPractice?.[role];
    if (saved && typeof saved.at === 'string' && Number.isFinite(Date.parse(saved.at)))
      result.fieldPractice![role] = { at: saved.at, ...(saved.legacy ? { legacy: true } : {}) };
    else if (data.fieldVersion !== 1) {
      const prior = Object.values(result.completed[role])[0];
      if (prior) result.fieldPractice![role] = { at: prior.at, legacy: true };
    }
  }
  return result;
}
export function campaignObjective(progress: AcademyProgress, role: CrewRole) {
  const sequence = TRACKS[progress.track].chapters;
  if (!progress.fieldPractice?.[role]) return sequence[0];
  return sequence.find((i) => !progress.completed[role][i]) ?? 9;
}
export function unlocked(progress: AcademyProgress, role: CrewRole, chapter: number) {
  const sequence = TRACKS[progress.track].chapters;
  const position = sequence.indexOf(chapter);
  return (
    position >= 0 &&
    (position === 0 || !!progress.fieldPractice?.[role]) &&
    sequence.slice(0, position).every((i) => !!progress.completed[role][i])
  );
}
export function qualified(progress: AcademyProgress) {
  return (['seeker', 'hider'] as CrewRole[]).every((role) =>
    TRACKS[progress.track].chapters.every((i) => !!progress.completed[role][i]),
  );
}
export interface Assessment {
  chapter: number;
  role: CrewRole;
  questions: Question[];
  index: number;
  clean: boolean;
  answered: boolean;
  lastCorrect: boolean;
  feedback: string;
  missed: string[];
  review: boolean;
}
export function createAssessment(
  progress: AcademyProgress,
  role: CrewRole,
  chapter: number,
  review = false,
): Assessment {
  const key = `${role}-${chapter}`;
  const attempt = (progress.attempts[key] ?? 0) + 1;
  progress.attempts[key] = attempt;
  const c = CHAPTERS[chapter];
  const pool =
    chapter === 9
      ? TRACKS[progress.track].chapters.filter((i) => i !== 9).flatMap((i) => CHAPTERS[i].questions)
      : c.questions;
  const count = chapter === 9 ? Math.min(8, pool.length) : 3;
  const selected: Question[] = [];
  // Alternate objective variants and choice order across attempts and roles.
  for (let n = 0; n < count; n++)
    selected.push(pool[(n + attempt - 1 + (role === 'hider' ? 1 : 0)) % pool.length]);
  const explanation: Question = {
    prompt: `Explain your ${role === 'seeker' ? 'investigation' : 'preparation'}: why must you verify the receiving status and applicable source?`,
    correct:
      'Because a saved action, a sent action and an effective instruction are different; verify each relevant result.',
    alternatives: [
      'Because completing the game automatically changes the real system.',
      'Because the latest-looking screen always overrides the published procedure.',
    ],
    why: 'Explain the actual system state and the source that supports the next action. Flight rewards do not establish policy or perform real work.',
    source: 'home',
  };
  return {
    chapter,
    role,
    questions: [...selected, ...c.procedure.steps, explanation],
    index: 0,
    clean: true,
    answered: false,
    lastCorrect: false,
    feedback: '',
    missed: [],
    review,
  };
}
export function answerAssessment(assessment: Assessment, answer: string) {
  if (assessment.answered || assessment.index >= assessment.questions.length) return false;
  const question = assessment.questions[assessment.index];
  assessment.lastCorrect = answer === question.correct;
  assessment.clean &&= assessment.lastCorrect;
  assessment.answered = true;
  assessment.feedback = question.why;
  if (!assessment.lastCorrect) assessment.missed.push(question.prompt);
  return assessment.lastCorrect;
}
export function finishAssessment(
  progress: AcademyProgress,
  assessment: Assessment,
  now = new Date().toISOString(),
) {
  if (!assessment.clean || !assessment.answered || assessment.index !== assessment.questions.length - 1)
    return false;
  if (!unlocked(progress, assessment.role, assessment.chapter)) return false;
  const key = `${assessment.role}-${assessment.chapter}`;
  if (assessment.review) progress.reviewed[key] = now;
  else
    progress.completed[assessment.role][assessment.chapter] = {
      at: now,
      attempts: progress.attempts[key] ?? 1,
    };
  return true;
}
export function choices(question: Question, seed = 0) {
  const result = [question.correct, ...question.alternatives];
  // Deterministic shuffle, without publishing the answer in the DOM.
  let rng = Math.imul(seed + 1, 2654435761) >>> 0 || 1;
  for (let i = result.length - 1; i > 0; i--) {
    rng = (Math.imul(rng, 1664525) + 1013904223) >>> 0;
    const j = rng % (i + 1);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}
