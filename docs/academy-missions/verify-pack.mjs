import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const packUrl = new URL('./pilot-pack.json', import.meta.url);
const pack = JSON.parse(fs.readFileSync(packUrl, 'utf8'));
const errors = [];
const check = (condition, message) => {
  if (!condition) errors.push(message);
};
const unique = (values) => new Set(values).size === values.length;
const permutation = (actual, expected) =>
  Array.isArray(actual) &&
  actual.length === expected.length &&
  unique(actual) &&
  actual.every((value) => expected.includes(value));
const index = (rows, name) => {
  check(Array.isArray(rows) && unique(rows.map((row) => row.id)), `${name}: duplicate IDs`);
  return new Map(rows.map((row) => [row.id, row]));
};

assert.equal(pack.formatVersion, '1.0');
assert.equal(pack.status, 'design-only');
const encounters = index(pack.encounters, 'encounters');
const templates = index(pack.templates, 'templates');
const scenarios = index(pack.scenarios, 'scenarios');
const objectives = index(pack.objectives, 'objectives');
const lessons = index(pack.lessons, 'lessons');
index(pack.variants, 'variants');
index(pack.gates, 'gates');
const sourceKeys = pack.sources.map((source) => source.key);
check(unique(sourceKeys), 'sources: duplicate keys');
check(pack.encounters.length === 9, 'pilot needs nine encounters');
check(pack.templates.length === 6, 'pilot needs six templates');
check(pack.scenarios.length === 4, 'pilot needs four scenario records');
check(pack.variants.length === 24, 'catalog needs 24 descriptors');
check(unique(pack.rooms), 'rooms: duplicate IDs');

for (const source of pack.sources) {
  check(fs.existsSync(new URL(source.registry, packUrl)), `${source.key}: missing registry`);
  check(/^\d{4}-\d{2}-\d{2}$/.test(source.date), `${source.key}: invalid source date`);
}
for (const lesson of pack.lessons) {
  check(lesson.steps?.length > 0, `${lesson.id}: missing text fallback`);
  check(
    lesson.sourceKeys.every((key) => sourceKeys.includes(key)),
    `${lesson.id}: source missing`,
  );
  check(['none', 'supported'].includes(lesson.independenceImpact), `${lesson.id}: undefined lesson impact`);
}
for (const scenario of pack.scenarios) {
  const candidates = scenario.candidates;
  const target = candidates.find((record) => record.id === scenario.targetRecordId);
  const matches = candidates.filter(
    (record) =>
      record.subjectId === scenario.subjectId &&
      record.sponsorId === scenario.sponsorId &&
      record.referralId === scenario.referralId &&
      record.existingReferral,
  );
  check(unique(candidates.map((record) => record.id)), `${scenario.id}: duplicate candidates`);
  check(
    candidates.every((record) => !!record.label && !/target|wrong-/i.test(record.label)),
    `${scenario.id}: answer metadata in a candidate label`,
  );
  check(matches.length === 1 && matches[0] === target, `${scenario.id}: ambiguous target`);
  check(scenario.initial.saved && !scenario.initial.sent, `${scenario.id}: incompatible initial state`);
  check(scenario.initial.status === 'Not sent', `${scenario.id}: inconsistent initial label`);
  check(scenario.initial.revision === 0, `${scenario.id}: unexpected initial revision`);
  check(
    !scenario.initial.postSendStatusInspected && !scenario.initial.postSendRecipientsInspected,
    `${scenario.id}: evidence awarded before sending`,
  );
  check(scenario.permission.maySendThisPreparedReferral === true, `${scenario.id}: permission absent`);
}

const facts = new Set([
  'route.application',
  'resource.selectedId',
  'identity.recordId',
  'identity.subjectInspected',
  'identity.sponsorInspected',
  'identity.existingReferralInspected',
  'evidence.startingState',
  'sequence.order',
  'workflow.sent',
  'workflow.status',
  'workflow.postSendStatusInspected',
  'workflow.postSendRecipientsInspected',
  'workflow.evidenceIsCurrent',
  'evidence.result',
]);
const responseKinds = new Set([
  'choice',
  'record-confirmation',
  'sequence',
  'workflow',
  'evidence-selection',
]);
for (const encounter of pack.encounters) {
  const name = encounter.id;
  const template = templates.get(encounter.template);
  check(!!template, `${name}: unknown template`);
  check(pack.rooms.includes(encounter.room), `${name}: unknown room`);
  check(
    encounter.requires.every((id) => encounters.has(id)),
    `${name}: unknown prerequisite`,
  );
  check(unique(encounter.requires), `${name}: duplicate prerequisite`);
  check(encounter.scenarioId === null || scenarios.has(encounter.scenarioId), `${name}: unknown scenario`);
  check(
    encounter.sourceKeys.every((key) => sourceKeys.includes(key)),
    `${name}: unknown source`,
  );
  check(lessons.has(encounter.lessonId), `${name}: missing lesson`);
  check(responseKinds.has(encounter.response.kind), `${name}: invalid response kind`);
  check(template?.responseKind === encounter.response.kind, `${name}: template interaction mismatch`);
  check(encounter.success.length > 0, `${name}: no completion conditions`);
  check(encounter.feedback.length > 0 && !!encounter.defaultFailure?.text, `${name}: no failure feedback`);
  check(encounter.result.message && encounter.result.worldEffect, `${name}: missing consequence`);
  check(encounter.hints.length === 4, `${name}: incomplete hint ladder`);
  const visibleCopy = [
    encounter.prompt,
    encounter.result.message,
    ...encounter.hints.map((hint) => hint.text),
  ].join(' ');
  check(
    !/-target|-wrong-subject|-wrong-sponsor/.test(visibleCopy),
    `${name}: internal answer ID in learner copy`,
  );
  encounter.hints.forEach((hint, offset) => {
    check(hint.level === offset + 1 && !!hint.text, `${name}: invalid hint`);
    check(['none', 'supported'].includes(hint.independenceImpact), `${name}: invalid hint impact`);
  });
  for (const objectiveId of encounter.objectiveIds) {
    check(objectives.get(objectiveId)?.encounters.includes(name), `${name}: objective mapping mismatch`);
  }
  const optionIds = encounter.response.options?.map((option) => option.id);
  if (optionIds) check(unique(optionIds), `${name}: duplicate response IDs`);
  for (const condition of encounter.success) {
    check(facts.has(condition.fact), `${name}: unknown fact ${condition.fact}`);
    const operators = ['equals', 'setEquals'].filter((key) => Object.hasOwn(condition, key));
    check(operators.length === 1, `${name}: condition needs one operator`);
    if (Object.hasOwn(condition, 'setEquals')) {
      check(
        Array.isArray(condition.setEquals) &&
          unique(condition.setEquals) &&
          condition.setEquals.length > 0 &&
          condition.setEquals.every((id) => optionIds?.includes(id)),
        `${name}: invalid exact evidence set`,
      );
    }
    if (condition.fact === 'identity.recordId') {
      check(
        condition.equals === scenarios.get(encounter.scenarioId)?.targetRecordId,
        `${name}: wrong target binding`,
      );
    }
    if (condition.fact === 'sequence.order') {
      check(permutation(condition.equals, encounter.response.tokens), `${name}: invalid sequence solution`);
      for (const [before, after] of encounter.response.precedence) {
        check(
          condition.equals.indexOf(before) < condition.equals.indexOf(after),
          `${name}: broken dependency order`,
        );
      }
    }
  }
}

const visiting = new Set();
const ancestors = (id) => {
  check(!visiting.has(id), `${id}: prerequisite cycle`);
  if (visiting.has(id) || !encounters.has(id)) return new Set();
  visiting.add(id);
  const result = new Set();
  for (const parent of encounters.get(id).requires) {
    result.add(parent);
    for (const earlier of ancestors(parent)) result.add(earlier);
  }
  visiting.delete(id);
  return result;
};
for (const id of encounters.keys()) ancestors(id);
for (const gate of pack.gates) {
  check(pack.rooms.includes(gate.opens), `${gate.id}: unknown destination`);
  check(
    gate.requires.every((id) => encounters.has(id)),
    `${gate.id}: unknown requirement`,
  );
  for (const encounter of pack.encounters.filter((item) => item.room === gate.opens)) {
    const prior = ancestors(encounter.id);
    check(
      gate.requires.every((id) => prior.has(id)),
      `${encounter.id}: can bypass declared room gate`,
    );
  }
  check(
    gate.requires.every((id) => encounters.get(id)?.room !== gate.opens),
    `${gate.id}: self-locked requirement`,
  );
}
for (const objective of pack.objectives) {
  const evidence = objective.encounters.map((id) => encounters.get(id));
  check(
    evidence.every((item) => item?.objectiveIds.includes(objective.id)),
    `${objective.id}: broken evidence link`,
  );
  if (objective.claim === 'independent-referral-skill') {
    check(
      evidence.some((item) => item?.assessment === 'practice'),
      `${objective.id}: no practice`,
    );
    check(
      evidence.some((item) => item?.assessment === 'independent-attempt'),
      `${objective.id}: no assessment`,
    );
  }
}

const expectedOrders = {
  D1: ['referral-guide', 'access-guide', 'unrelated-update'],
  R1: ['iccm', 'launcher', 'library'],
  I1: ['target', 'wrong-subject', 'wrong-sponsor'],
  S1: ['check-records', 'save', 'send', 'verify'],
  V1: ['current-pending', 'current-notifications', 'old-screenshot', 'button-click'],
};
const orderParameters = {
  D1: 'resourceOrder',
  R1: 'optionOrder',
  I1: 'candidateOrder',
  S1: 'initialOrder',
  V1: 'evidenceOrder',
};
for (const template of pack.templates) {
  check(encounters.has(template.basis), `${template.id}: unknown basis`);
  check(
    pack.variants.filter((variant) => variant.template === template.id).length === 4,
    `${template.id}: expected four variants`,
  );
}
for (const variant of pack.variants) {
  const template = templates.get(variant.template);
  check(!!template, `${variant.id}: unknown template`);
  check(
    ['cosmetic', 'scaffolding', 'reasoning'].includes(variant.demand),
    `${variant.id}: invalid demand type`,
  );
  check(
    Object.keys(variant.parameters).every((key) => template?.allowedParameters.includes(key)),
    `${variant.id}: unsupported parameter`,
  );
  if (variant.parameters.scenarioId) {
    check(
      pack.generation.ordinaryPracticeScenarioIds.includes(variant.parameters.scenarioId),
      `${variant.id}: protected or unknown scenario in practice`,
    );
  }
  const orderParameter = orderParameters[variant.template];
  if (orderParameter) {
    check(
      permutation(variant.parameters[orderParameter], expectedOrders[variant.template]),
      `${variant.id}: invalid permutation`,
    );
  }
  if (variant.template === 'P1') {
    check(
      ['saved-not-sent', 'pending-unverified'].includes(variant.parameters.startingCondition),
      `${variant.id}: unsupported state`,
    );
    check(
      ['expanded', 'compact', 'none'].includes(variant.parameters.guidance),
      `${variant.id}: unsupported guidance`,
    );
  }
}
check(
  pack.assessment.encounterIds.every((id) => encounters.get(id)?.assessment === 'independent-attempt'),
  'assessment: invalid encounter group',
);
check(
  scenarios.get(pack.assessment.firstScenario)?.use === 'independent',
  'assessment: invalid first record',
);
check(scenarios.get(pack.assessment.freshRetryScenario)?.use === 'retry', 'assessment: invalid retry record');
check(
  scenarios.get(pack.assessment.reservedTransferScenario)?.use === 'reserved-transfer',
  'assessment: invalid transfer record',
);
const position = (id) => {
  const scenario = scenarios.get(id);
  return scenario.candidates.findIndex((candidate) => candidate.id === scenario.targetRecordId);
};
check(
  unique(['A-104', pack.assessment.firstScenario, pack.assessment.freshRetryScenario].map(position)),
  'assessment: learning and assessment target positions must differ',
);
for (const [scenarioId, order] of Object.entries(pack.assessment.evidenceOrders)) {
  check(
    scenarios.has(scenarioId) && permutation(order, expectedOrders.V1),
    `${scenarioId}: invalid assessment evidence order`,
  );
}
check(encounters.get('F01').prompt.includes('{briefId}'), 'assessment: prompt must bind the active brief');
check(
  pack.assessment.introduction && pack.assessment.statusLabels.length === 3,
  'assessment: missing pre-attempt explanation or status',
);
for (const id of pack.assessment.encounterIds) {
  const encounter = encounters.get(id);
  check(
    encounter.scenarioId === pack.assessment.firstScenario,
    `${id}: initial assessment scenario mismatch`,
  );
  check(
    ![encounter.prompt, ...encounter.hints.map((hint) => hint.text), encounter.result.message].some((value) =>
      value.includes('B-207'),
    ),
    `${id}: hard-coded assessment brief in copy`,
  );
}
check(
  pack.generation.assessmentProtectedScenarioIds.includes(pack.assessment.firstScenario) &&
    pack.generation.assessmentProtectedScenarioIds.includes(pack.assessment.freshRetryScenario),
  'assessment: first/retry records are not protected',
);
check(
  !pack.generation.ordinaryPracticeScenarioIds.some(
    (id) =>
      pack.generation.assessmentProtectedScenarioIds.includes(id) ||
      pack.generation.reservedExcluded.includes(id),
  ),
  'generation: practice overlaps protected scenarios',
);
check(
  pack.generation.reservedExcluded.includes(pack.assessment.reservedTransferScenario),
  'generation: transfer record is not reserved',
);
check(!!pack.generation.variantUse, 'generation: practice effects and credit need an explicit boundary');
check(
  !pack.hints.automaticAdvancesLevel && pack.hints.alwaysAvailableThroughHelp,
  'hints: inaccessible or revealing automatic help',
);

if (errors.length) {
  console.error(errors.join('\n'));
  process.exitCode = 1;
} else {
  console.log(
    `Planning pack valid: ${encounters.size} encounters, ${templates.size} templates, ${pack.variants.length} variants, ${scenarios.size} scenarios, ${objectives.size} objectives.`,
  );
  console.log(
    `Static references, dependencies, exact evidence sets, and protected scenario separation passed. Registry: ${fileURLToPath(new URL(pack.sources[0].registry, packUrl))}`,
  );
}
