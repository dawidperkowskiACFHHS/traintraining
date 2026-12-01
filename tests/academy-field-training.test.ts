import { describe, it, expect } from 'vitest';
import {
  FIELD_COURSES,
  freshFieldTraining,
  startFieldCourse,
  fieldExercise,
  fieldChoiceOrder,
  submitFieldExercise,
  validateFieldTraining,
} from '../src/academy-field-training';
import {
  freshAdventure,
  readAdventure,
  recordWorkedGuidance,
  startAttempt,
  decide,
  openRecord,
  observe,
} from '../src/academy-adventure-state';
import { scenario } from '../src/academy-adventure-content';
function guided() {
  const s = freshAdventure();
  decide(s, 'H01', 'choice', 'iccm');
  decide(s, 'R01', 'choice', 'referral-guide');
  openRecord(s, 'R02', scenario('A-104').targetRecordId);
  observe(s, 'R02', ['subjectId', 'sponsorId', 'existingReferral']);
  decide(s, 'R02', 'confirm');
  s.guided.briefViewed = true;
  observe(s, 'R03', ['status']);
  decide(s, 'R03', 'evidence', ['not-sent', 'handoff-missing']);
  decide(s, 'P01', 'sequence', ['check-records', 'save', 'send', 'verify']);
  decide(s, 'P02', 'send');
  observe(s, 'P02', ['status', 'notifications']);
  decide(s, 'P02', 'verify');
  return s;
}

describe('supplied-document field assignments', () => {
  it('has thirteen source-linked synthetic work tickets across the four requested subjects', () => {
    const all = FIELD_COURSES.flatMap((c) => c.exercises);
    expect(FIELD_COURSES.map((c) => c.id)).toEqual(['iccm', 'identification', 'vetting', 'privacy']);
    expect(all).toHaveLength(13);
    expect(new Set(all.map((q) => q.id)).size).toBe(13);
    for (const q of all) {
      expect(q.source).toMatch(/snapshot · lines/);
      expect(q.evidence.length).toBeGreaterThan(0);
      expect(q.lesson.length).toBeGreaterThan(20);
      expect(
        fieldChoiceOrder(q)
          .map((o) => o.id)
          .sort(),
      ).toEqual(q.options.map((o) => o.id).sort());
    }
  });
  for (const course of FIELD_COURSES)
    it(`retains practice answers and recovery for ${course.title}`, () => {
      const f = freshFieldTraining();
      startFieldCourse(f, course.id);
      for (let i = 0; i < course.exercises.length; i++) {
        f.index = i;
        f.stage = 'work';
        const q = fieldExercise(f)!;
        const wrong =
          q.kind === 'sequence'
            ? [...q.correct].reverse()
            : [q.options.find((o) => !q.correct.includes(o.id))!.id];
        const miss = submitFieldExercise(f, wrong);
        expect(miss.correct).toBe(false);
        expect(f.responses[q.id]).toEqual(wrong);
        expect(f.completed).not.toContain(q.id);
        expect(submitFieldExercise(f, q.correct).correct).toBe(true);
        expect(validateFieldTraining(f)).toBe(true);
        submitFieldExercise(f, q.correct);
        expect(f.completed.filter((id) => id === q.id)).toHaveLength(1);
      }
      const saved = JSON.parse(JSON.stringify(f));
      expect(validateFieldTraining(saved)).toBe(true);
      expect(saved.completed).toHaveLength(course.exercises.length);
    });
  it('does not grant core referral completion or independent credit', () => {
    const s = freshAdventure(),
      f = s.fieldTraining!,
      before = JSON.stringify(s.completed);
    startFieldCourse(f, 'privacy');
    f.stage = 'work';
    submitFieldExercise(f, fieldExercise(f)!.correct);
    expect(JSON.stringify(s.completed)).toBe(before);
    expect(s.attempt).toBeNull();
    expect(s.history).toHaveLength(0);
    expect(readAdventure(JSON.stringify(s)).fieldTraining).toEqual(f);
  });
  it('tracks a worked field example through the same active-attempt boundary', () => {
    const s = guided();
    startAttempt(s);
    const f = s.fieldTraining!;
    startFieldCourse(f, 'vetting');
    f.index = 2;
    s.view.panel = 'field';
    expect(() => readAdventure(JSON.stringify(s))).toThrow('assistance');
    recordWorkedGuidance(s, 'Field practice: svt-referral');
    const restored = readAdventure(JSON.stringify(s));
    expect(restored.attempt!.eligibility).toBe('supported');
    expect(restored.attempt!.assistance).toContain('Field practice: svt-referral');
  });
  it('rejects invented practice completion and incompatible course versions', () => {
    const f = freshFieldTraining();
    f.completed = ['privacy-group'];
    expect(validateFieldTraining(f)).toBe(false);
    f.completed = [];
    (f as { version: string }).version = 'future';
    expect(validateFieldTraining(f)).toBe(false);
  });
});
