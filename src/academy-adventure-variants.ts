import { PILOT, encounter, scenario, type EncounterId } from './academy-adventure-content';
import { freshWork, type Work } from './academy-adventure-state';
import { adventureDeck, HUB_OBJECTS, ICCM_OBJECTS, route } from './academy-adventure-world';

/** Bounded authoring preview. These copies cannot be merged into live mission progress. */
export interface PracticeVariant {
  format: 'orrbit-practice-variant';
  contentVersion: string;
  seed: string;
  descriptorId: string;
  demand: string;
  parameters: Record<string, unknown>;
  challenge: ReturnType<typeof encounter>;
  work: Work;
  assessment: 'practice';
  completionEffect: 'practice-only';
  sourceStatus: string[];
}
const permutation = (values: string[], expected: string[]) =>
  values.length === expected.length &&
  new Set(values).size === values.length &&
  values.every((v) => expected.includes(v));
export function expandPracticeVariant(descriptorId: string, seed = 'pilot-variation-1'): PracticeVariant {
  const descriptor = PILOT.variants.find((v) => v.id === descriptorId);
  if (!descriptor) throw new Error('Unknown authored variation.');
  const template = PILOT.templates.find((t) => t.id === descriptor.template)!;
  const parameters: Record<string, unknown> = structuredClone(descriptor.parameters);
  if (Object.keys(parameters).some((key) => !template.allowedParameters.includes(key)))
    throw new Error('Unsupported variation parameter.');
  if (parameters.scenarioId && parameters.scenarioId !== 'A-104')
    throw new Error('Ordinary practice cannot expose an assessment or transfer record.');
  const challenge = encounter(template.basis as EncounterId, 'A-104'),
    work = freshWork('A-104');
  challenge.assessment = 'practice';
  challenge.scenarioId = template.id === 'R1' ? null : 'A-104';
  challenge.result = {
    message: 'Isolated practice completed. No mission or independent credit is awarded.',
    worldEffect: 'practice-only',
  };
  const order = parameters.resourceOrder ?? parameters.optionOrder ?? parameters.evidenceOrder;
  if (Array.isArray(order) && challenge.response.options) {
    if (
      !permutation(
        order,
        challenge.response.options.map((o) => o.id),
      )
    )
      throw new Error('Options must be an exact permutation.');
    challenge.response.options = order.map((id) => challenge.response.options!.find((o) => o.id === id)!);
  }
  if (Array.isArray(parameters.candidateOrder)) {
    const values = parameters.candidateOrder.map((suffix) => 'A-104-' + suffix);
    if (!permutation(values, work.candidateOrder))
      throw new Error('Candidates must bind to the complete practice scenario.');
    work.candidateOrder = values;
  }
  if (Array.isArray(parameters.initialOrder)) {
    if (!permutation(parameters.initialOrder, ['check-records', 'save', 'send', 'verify']))
      throw new Error('Sequence stages are incompatible.');
    challenge.response.tokens = [...parameters.initialOrder];
  }
  const target = scenario('A-104').targetRecordId;
  if (parameters.startingCondition === 'pending-unverified' || template.id === 'V1') {
    const r = work.records[target];
    r.sent = true;
    r.status = 'Pending';
    r.revision = 1;
    r.viewed = {};
  }
  if (parameters.evidenceOrder) work.evidenceOrder = [...(parameters.evidenceOrder as string[])];
  const titled = parameters.titleWording;
  if (titled === 'task-first')
    challenge.response.options = challenge.response.options?.map((o) => ({
      ...o,
      label:
        o.id === 'referral-guide'
          ? 'Referral preparation and handoff — Home Study Referrals in ICCM, November 17, 2026.'
          : o.label,
    }));
  if (titled === 'date-first')
    challenge.response.options = challenge.response.options?.map((o) => ({
      ...o,
      label:
        o.id === 'referral-guide'
          ? 'November 17, 2026 — Home Study Referrals in ICCM; referral preparation and handoff.'
          : o.label,
    }));
  const request: Record<string, string> = {
    'prepared-referral': 'Which application handles this prepared referral?',
    'complete-casework-handoff': 'Where would you complete this prepared casework handoff?',
    'inspect-existing-referral':
      'Which application would you use to inspect this existing casework referral?',
    'verify-referral-handoff': 'Which application contains this casework referral handoff for verification?',
  };
  if (typeof parameters.requestWording === 'string') challenge.prompt = request[parameters.requestWording];
  // Guidance controls presentation; requested Help always retains the authored hint ladder.
  const value: PracticeVariant = {
    format: 'orrbit-practice-variant',
    contentVersion: PILOT.contentVersion,
    seed,
    descriptorId,
    demand: descriptor.demand,
    parameters,
    challenge,
    work,
    assessment: 'practice',
    completionEffect: 'practice-only',
    sourceStatus: challenge.sourceKeys.map((key) => PILOT.sources.find((s) => s.key === key)!.status),
  };
  validatePracticeVariant(value);
  return value;
}
export function validatePracticeVariant(value: PracticeVariant) {
  if (
    value.format !== 'orrbit-practice-variant' ||
    value.contentVersion !== PILOT.contentVersion ||
    !value.seed ||
    value.assessment !== 'practice' ||
    value.completionEffect !== 'practice-only' ||
    value.challenge.assessment !== 'practice' ||
    value.challenge.result.worldEffect !== 'practice-only'
  )
    throw new Error('A generated copy cannot award live mission or independent completion.');
  if (
    value.work.scenarioId !== 'A-104' ||
    (value.challenge.scenarioId !== null && value.challenge.scenarioId !== 'A-104')
  )
    throw new Error('Protected record leaked into ordinary practice.');
  const sc = scenario('A-104');
  if (
    !permutation(
      value.work.candidateOrder,
      sc.candidates.map((c) => c.id),
    )
  )
    throw new Error('Wrong scenario candidate binding.');
  if (value.challenge.success.some((c) => c.fact === 'identity.recordId' && c.equals !== sc.targetRecordId))
    throw new Error('Wrong target binding.');
  if (!value.sourceStatus.length || value.sourceStatus.some((v) => !v))
    throw new Error('Missing source review status.');
  const reference = value.challenge.requires;
  const visited = new Set<string>(),
    active = new Set<string>();
  const visit = (id: string) => {
    if (active.has(id)) throw new Error('Prerequisite cycle.');
    if (visited.has(id)) return;
    const e = PILOT.encounters.find((e) => e.id === id);
    if (!e) throw new Error('Unknown prerequisite.');
    active.add(id);
    e.requires.forEach(visit);
    active.delete(id);
    visited.add(id);
  };
  reference.forEach(visit);
  const hub = value.challenge.room === 'hub',
    deck = adventureDeck(hub ? 'hub' : 'iccm');
  for (const d of deck.doors ?? []) {
    d.locked = false;
    d.openness = 1;
  }
  const slot = (hub ? HUB_OBJECTS : ICCM_OBJECTS).find(
    (o) => o.encounter === value.challenge.id || (value.challenge.id === 'F03' && o.id === 'verification'),
  );
  if (!slot || !route(deck, deck.platform, slot).length)
    throw new Error('The required authored resource has no accessible placement.');
}
