import type { State } from './types';

/** One eligibility rule for radio costs, field checks, planning and presentation. */
export function fieldInvestigation(s: State) {
  return !!(
    s.rules.fieldInvestigation &&
    s.investigation &&
    !s.coach &&
    !s.challenge &&
    (!s.training || s.training.mechanicsVersion === 1)
  );
}
