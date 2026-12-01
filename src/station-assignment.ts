import type { State } from './types';
import { trainingTerminal } from './orbital-deck';
import { walkable, lineOfSight } from './local';
import { stationWorkshop } from './fieldcraft';

export function stationAssignmentActive(s: State) {
  const task = s.training?.fieldPractice;
  return (
    s.training?.mode === 'story' &&
    !!task &&
    !task.verified &&
    task.round === s.round &&
    task.role === (s.hider === 0 ? 'hider' : 'seeker') &&
    s.phase === 'headstart'
  );
}

export function beginStationAssignment(s: State) {
  if (s.training?.mode !== 'story' || s.phase !== 'headstart') return;
  const role = s.hider === 0 ? 'hider' : 'seeker';
  if (s.training.fieldPractice?.role === role && s.training.fieldPractice.round === s.round) return;
  s.training.fieldPractice = { role, station: s.actors[0].station, round: s.round, lesson: true };
}

export function stationAssignmentStatus(s: State) {
  const task = s.training?.fieldPractice;
  const station = task?.station ?? s.actors[0].station;
  const town = s.world.stations[station].local;
  const bag = stationWorkshop(s);
  const hatches = town.features?.filter((f) => f.id.startsWith('space-hatch')) ?? [];
  const opened =
    hatches.length === 2 &&
    hatches.every((f) => f.open && f.passage && walkable(town, f.passage.x, f.passage.y));
  const steps = task?.lesson
    ? [
        {
          label: 'Meet your ORRBI instructor at the dock terminal',
          done: !!s.training?.lesson?.introduced,
          feature: 'dock-terminal',
        },
        {
          label: 'Watch the ICCM handoff demo at the dock terminal',
          done: !!s.training?.lesson?.demoSeen || s.training?.lesson?.demo === 3,
          feature: 'dock-terminal',
        },
        {
          label: 'Read practice brief A-104 at the Archive computer',
          done: !!s.training?.lesson?.evidence,
          feature: 'space-training-library',
        },
        {
          label: 'Send the referral and check its result at the Operations computer',
          done: !!s.training?.lesson?.checked,
          feature: 'space-training-iccm',
        },
        {
          label: 'Return to the dock instructor to finish orientation',
          done: !!task.verified,
          feature: 'dock-terminal',
        },
      ]
    : [
        {
          label: 'Collect alloy in Cargo',
          done: !!bag?.searched.includes(`${station}:space-alloy`),
          feature: 'space-alloy',
        },
        {
          label: 'Collect wire in the Archive',
          done: !!bag?.searched.includes(`${station}:space-wire`),
          feature: 'space-wire',
        },
        {
          label: 'Assemble a bypass kit in the Workshop',
          done: !!task?.assembled,
          feature: 'space-workbench',
        },
        { label: 'Open the Cargo / Crew maintenance hatch', done: opened, feature: 'space-hatch-cargo' },
        {
          label: 'Verify the open route at the dock terminal',
          done: !!task?.verified,
          feature: 'dock-terminal',
        },
      ];
  const next = steps.find((step) => !step.done);
  const terminal = trainingTerminal(town);
  const nearby =
    s.actors[0].station === station &&
    Math.hypot(s.actors[0].x - terminal.x, s.actors[0].y - terminal.y) < 2 &&
    lineOfSight(town, s.actors[0], terminal);
  return { steps, next, station, nearby, verified: !!task?.verified };
}
export type StationAssignmentSummary = ReturnType<typeof stationAssignmentStatus> & { error?: string };

/** A completion requires real inventory changes, a shared open passage and physical verification. */
export function verifyStationAssignment(s: State): string | null {
  const task = s.training?.fieldPractice;
  if (
    s.training?.mode !== 'story' ||
    !task ||
    task.round !== s.round ||
    task.role !== (s.hider === 0 ? 'hider' : 'seeker')
  )
    return 'Start station field practice with a new Story assignment first.';
  const status = stationAssignmentStatus(s);
  if (!status.nearby) return 'Return to the dock terminal on your practice deck to verify the route.';
  if (status.steps.slice(0, 4).some((step) => !step.done))
    return task.lesson
      ? 'Meet the instructor, watch the demo, read brief A-104 and complete the ICCM exercise first.'
      : 'Collect the supplies, assemble a kit and open the shared maintenance hatch first.';
  if (!task.verified) {
    task.verified = true;
    s.phaseAt = s.time;
  }
  s.message = task.lesson
    ? 'Orientation complete. You found the guidance, used the practice brief and verified an ICCM handoff. Your field exercise is ready.'
    : 'Station field practice verified. The maintenance route is open to every crew member.';
  return null;
}
