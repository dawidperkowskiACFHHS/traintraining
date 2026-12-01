import pack from '../docs/academy-missions/pilot-pack.json' with { type: 'json' };

/** The dated authoring pack is bundled locally; no network content is required. */
export const PILOT = pack;
export const ADVENTURE_KEY = 'orrbit-academy-adventure-v1';
export const ENCOUNTERS = ['H01', 'R01', 'R02', 'R03', 'P01', 'P02', 'F01', 'F02', 'F03'] as const;
export type EncounterId = (typeof ENCOUNTERS)[number];
export type ScenarioId = 'A-104' | 'B-207' | 'C-318' | 'D-429';
export type RoomId = 'hub' | 'records' | 'practice' | 'dispatch';
export type LessonId = 'suite-text' | 'source-text' | 'identity-text' | 'referral-text';
export const TITLES: Record<EncounterId, string> = {
  H01: 'Set the destination',
  R01: 'Find the guide',
  R02: 'Confirm the record',
  R03: 'Inspect the starting state',
  P01: 'Connect the procedure',
  P02: 'Complete the practice handoff',
  F01: 'Accept a new assignment',
  F02: 'Complete the handoff',
  F03: 'Verify the result',
};
export const scenario = (id: string) => {
  const value = PILOT.scenarios.find((s) => s.id === id);
  if (!value) throw new Error('Unknown fictional record set.');
  return value;
};
export const lesson = (id: string) => {
  const value = PILOT.lessons.find((s) => s.id === id);
  if (!value) throw new Error('Unknown lesson.');
  return value;
};
export function bindText(text: string, id: ScenarioId) {
  const s = scenario(id);
  return text.replace(
    /\{(briefId|subjectId|sponsorId|referralId)\}/g,
    (_, key: 'briefId' | 'subjectId' | 'sponsorId' | 'referralId') => s[key],
  );
}
export function encounter(id: EncounterId, bound: ScenarioId = 'B-207') {
  const e = structuredClone(PILOT.encounters.find((item) => item.id === id)!);
  if (id.startsWith('F')) {
    e.scenarioId = bound;
    e.success.forEach((condition) => {
      if (condition.fact === 'identity.recordId') condition.equals = scenario(bound).targetRecordId;
    });
    if (id === 'F03') {
      const order = PILOT.assessment.evidenceOrders[
        bound as keyof typeof PILOT.assessment.evidenceOrders
      ] ?? ['current-pending', 'current-notifications', 'old-screenshot', 'button-click'];
      e.response.options = order.map((key) => e.response.options!.find((o) => o.id === key)!);
    }
  }
  e.prompt = bindText(e.prompt, id.startsWith('F') ? bound : 'A-104');
  e.hints = e.hints.map((h) => ({ ...h, text: bindText(h.text, id.startsWith('F') ? bound : 'A-104') }));
  return e;
}

export const REVIEW = {
  status: 'Draft fictional prototype · workflow-owner review pending',
  reviewed: '2026-11-30',
  responsible: 'Referral workflow owner / training content editor',
  claim:
    'Identify, complete, and verify the missing handoff on an existing prepared fictional referral. This does not establish real access, end-to-end referral creation, or downstream completion.',
};
