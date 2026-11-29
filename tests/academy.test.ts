import { describe, it, expect } from 'vitest';
import { CHAPTERS, PACK_VERSION, TRACKS, SOURCES, searchKnowledge } from '../src/academy-content';
import {
  freshProgress,
  readProgress,
  unlocked,
  qualified,
  createAssessment,
  answerAssessment,
  finishAssessment,
  choices,
} from '../src/academy-engine';

describe('Academy learning contract', () => {
  it('covers ten chapters with traceable answer sources and usable procedures', () => {
    expect(CHAPTERS).toHaveLength(10);
    for (const c of CHAPTERS) {
      expect(c.procedure.steps.length).toBeGreaterThanOrEqual(3);
      for (const question of [...c.questions, ...c.procedure.steps]) {
        expect(SOURCES[question.source]?.url).toMatch(/^https:\/\//);
        expect(new Set([question.correct, ...question.alternatives]).size).toBe(3);
        expect(choices(question, 15)).toContain(question.correct);
      }
    }
  });
  it('requires an independent complete assessment and keeps both roles separate', () => {
    const p = freshProgress(),
      a = createAssessment(p, 'seeker', 0);
    expect(finishAssessment(p, a)).toBe(false);
    expect(unlocked(p, 'seeker', 1)).toBe(false);
    for (let i = 0; i < a.questions.length; i++) {
      a.index = i;
      answerAssessment(a, a.questions[i].correct);
      if (i < a.questions.length - 1) a.answered = false;
    }
    expect(finishAssessment(p, a)).toBe(true);
    expect(unlocked(p, 'seeker', 1)).toBe(false);
    p.fieldPractice!.seeker = { at: '2026-11-29T12:00:00Z' };
    expect(unlocked(p, 'seeker', 1)).toBe(true);
    expect(unlocked(p, 'hider', 1)).toBe(false);
    expect(qualified(p)).toBe(false);
    expect(p.completed.seeker[0].attempts).toBe(1);
  });
  it('does not allow correcting an answer to erase an independent-assessment mistake', () => {
    const p = freshProgress(),
      a = createAssessment(p, 'hider', 0);
    answerAssessment(a, 'not supported');
    answerAssessment(a, a.questions[0].correct);
    expect(a.clean).toBe(false);
    for (let i = 1; i < a.questions.length; i++) {
      a.index = i;
      a.answered = false;
      answerAssessment(a, a.questions[i].correct);
    }
    expect(finishAssessment(p, a)).toBe(false);
    const retry = createAssessment(p, 'hider', 0);
    expect(retry.clean).toBe(true);
    expect(retry.questions[0].prompt).not.toBe(a.questions[0].prompt);
    expect(p.attempts['hider-0']).toBe(2);
  });
  it('completes every track in both roles, then supports review without deleting mastery', () => {
    for (const track of Object.keys(TRACKS) as (keyof typeof TRACKS)[]) {
      const p = freshProgress();
      p.track = track;
      p.fieldPractice = { seeker: { at: '2026-11-29T12:00:00Z' }, hider: { at: '2026-11-29T12:00:00Z' } };
      for (const role of ['seeker', 'hider'] as const)
        for (const chapter of TRACKS[track].chapters) {
          expect(unlocked(p, role, chapter)).toBe(true);
          const a = createAssessment(p, role, chapter);
          for (let i = 0; i < a.questions.length; i++) {
            a.index = i;
            a.answered = false;
            answerAssessment(a, a.questions[i].correct);
          }
          expect(finishAssessment(p, a)).toBe(true);
        }
      expect(qualified(p)).toBe(true);
      const a = createAssessment(p, 'hider', 0, true);
      for (let i = 0; i < a.questions.length; i++) {
        a.index = i;
        a.answered = false;
        answerAssessment(a, a.questions[i].correct);
      }
      expect(finishAssessment(p, a)).toBe(true);
      expect(p.reviewed['hider-0']).toBeTruthy();
      expect(qualified(readProgress(JSON.stringify(p)))).toBe(true);
    }
  });
  it('rejects malformed data, invalidates old content and preserves achievements across track changes', () => {
    expect(() => readProgress('[]')).toThrow();
    expect(() => readProgress('null')).toThrow();
    const p = freshProgress();
    p.completed.seeker[4] = { at: new Date().toISOString(), attempts: 1 };
    p.track = 'network';
    const restored = readProgress(JSON.stringify(p));
    expect(restored.completed.seeker[4]).toBeTruthy();
    expect(unlocked(restored, 'seeker', 5)).toBe(false);
    p.version = 'old-pack';
    const updated = readProgress(JSON.stringify(p));
    expect(updated.version).toBe(PACK_VERSION);
    expect(updated.completed.seeker).toEqual({});
    expect(updated.previousVersions).toContain('old-pack');
    expect(
      readProgress(
        JSON.stringify({ ...freshProgress(), completed: { seeker: { 0: { at: 'invalid', attempts: -1 } } } }),
      ).completed.seeker,
    ).toEqual({});
  });
  it('retrieves relevant source passages and refuses unsupported questions', () => {
    expect(searchKnowledge('How do I send a Home Study referral?')[0].title).toMatch(/Home Study/);
    expect(searchKnowledge('sponser vetting SVT')[0].text).toContain('SVT');
    expect(searchKnowledge('What is the moon made of?')).toEqual([]);
    expect(searchKnowledge('What is ORRbit?')[0].title).toBe('What is ORRbit?');
  });
  it('restores valid procedure work without carrying it into another role or chapter', () => {
    const p = freshProgress();
    p.practice = {
      'seeker-5-practice': { step: 1, answer: null, hint: true },
      'hider-5-practice': { step: 999, answer: null, hint: false },
    };
    const restored = readProgress(JSON.stringify(p));
    expect(restored.practice?.['seeker-5-practice']).toEqual({ step: 1, answer: null, hint: true });
    expect(restored.practice?.['hider-5-practice']).toBeUndefined();
    expect(restored.practice?.['seeker-4-practice']).toBeUndefined();
  });
});
