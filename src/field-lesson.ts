import type { State } from './types';

export type LessonAction =
  | 'status'
  | 'introduce'
  | 'demo-next'
  | 'demo-reset'
  | 'read-brief'
  | 'save'
  | 'send'
  | 'check';
export const PRACTICE_BRIEF =
  'Practice record A-104: a fictional Home Study referral has been saved. Its status is Not sent. The receiving team has not received it. Find the missing action, then verify its result.';
export function fieldLesson(s: State, action: LessonAction = 'status') {
  if (!s.training) throw new Error('A station lesson needs an Academy session.');
  const lesson = (s.training.lesson ??= {
    introduced: false,
    demo: 0,
    evidence: false,
    saved: false,
    sent: false,
    checked: false,
  });
  let feedback = '';
  if (action === 'introduce') lesson.introduced = true;
  if (action === 'demo-next') {
    lesson.demo = Math.min(3, lesson.demo + 1);
    if (lesson.demo === 3) lesson.demoSeen = true;
  }
  if (action === 'demo-reset') lesson.demo = 0;
  if (action === 'read-brief') lesson.evidence = true;
  if (action === 'save') {
    lesson.saved = true;
    feedback = lesson.sent
      ? 'Saved. The referral remains Pending; saving again does not undo its handoff.'
      : 'Saved as Not sent. Saving preserves the referral; it has not sent it to the receiving team.';
  }
  if (action === 'send') {
    if (!lesson.evidence)
      feedback =
        'Read practice brief A-104 at the Archive computer first. It tells you what the receiving team is missing.';
    else {
      lesson.saved = true;
      lesson.sent = true;
      feedback =
        'Referral sent. The demo status changed to Pending. Now check the status and notification recipients.';
    }
  }
  if (action === 'check') {
    if (!lesson.sent)
      feedback = 'The record is still Not sent. Which action sends the referral to the receiving team?';
    else {
      lesson.checked = true;
      feedback =
        'Correct. Pending and the notification recipients confirm the handoff in this fictional exercise. Return to the dock instructor to finish.';
    }
  }
  return { ...lesson, feedback };
}
