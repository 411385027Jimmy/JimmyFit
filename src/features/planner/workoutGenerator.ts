import type { Exercise, MovementArchetype, WorkoutSet } from '../../types/fitness';
import {
  GOAL_PRESCRIPTIONS,
  SPLIT_FOCUS_LABELS,
  type ActiveWorkoutSession,
  type PlannedExerciseItem,
  type PlannerConfig,
  type SplitDayFocus,
  type TrainingEnvironment,
  type TrainingGoal,
} from './types';

function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function isExerciseCompatibleWithEnv(
  exercise: Exercise,
  env: TrainingEnvironment,
): boolean {
  if (env === 'full_gym') return true;
  const eq = exercise.equipment;
  if (env === 'dumbbell_only') {
    return eq.includes('啞鈴') || eq.includes('徒手');
  }
  // bodyweight
  return eq.includes('徒手') || eq.includes('單槓');
}

function defaultWeightForExercise(
  exercise: Exercise,
  goal: TrainingGoal,
): number {
  const eq = exercise.equipment;
  if (eq === '徒手' || eq === '單槓') return 0;

  const strengthBoost = goal === 'strength' ? 1.25 : goal === 'fat_loss' ? 0.8 : 1;

  if (eq.includes('槓鈴')) {
    if (exercise.archetype === 'SQUAT' || exercise.archetype === 'HINGE') {
      return Math.round((60 * strengthBoost) / 2.5) * 2.5;
    }
    if (exercise.archetype === 'VERTICAL_PUSH') {
      return Math.round((30 * strengthBoost) / 2.5) * 2.5;
    }
    return Math.round((45 * strengthBoost) / 2.5) * 2.5;
  }

  if (eq.includes('滑輪機')) {
    return Math.round((35 * strengthBoost) / 2.5) * 2.5;
  }

  // 啞鈴
  if (exercise.archetype === 'ISOLATION') {
    return Math.round((8 * strengthBoost) / 2) * 2;
  }
  return Math.round((14 * strengthBoost) / 2) * 2;
}

export function createPlannedExerciseItem(
  exercise: Exercise,
  goal: TrainingGoal,
): PlannedExerciseItem {
  const prescription = GOAL_PRESCRIPTIONS[goal];
  const isIsolation = exercise.archetype === 'ISOLATION';

  const setCount = isIsolation
    ? prescription.isolationSets
    : prescription.compoundSets;
  const targetRepsRange = isIsolation
    ? prescription.isolationRepsRange
    : prescription.compoundRepsRange;
  const defaultReps = isIsolation
    ? prescription.isolationDefaultReps
    : prescription.compoundDefaultReps;
  const restSeconds = isIsolation
    ? prescription.isolationRestSeconds
    : prescription.compoundRestSeconds;

  const defaultWeight = defaultWeightForExercise(exercise, goal);

  const sets: WorkoutSet[] = Array.from({ length: setCount }, (_, idx) => ({
    id: createId('set'),
    setNumber: idx + 1,
    weightKg: defaultWeight,
    reps: defaultReps,
    completed: false,
  }));

  return {
    exercise,
    targetRepsRange,
    restSeconds,
    sets,
  };
}

function matchesSplitFocus(
  exercise: Exercise,
  focus: SplitDayFocus,
): boolean {
  const { archetype, muscleGroup } = exercise;
  const isArm =
    muscleGroup.includes('二頭') ||
    muscleGroup.includes('三頭') ||
    muscleGroup.includes('肱');

  switch (focus) {
    case 'ppl_push':
      return (
        archetype === 'HORIZONTAL_PUSH' ||
        archetype === 'VERTICAL_PUSH' ||
        muscleGroup.includes('三頭') ||
        muscleGroup.includes('中三角')
      );
    case 'ppl_pull':
      return (
        archetype === 'PULL' ||
        muscleGroup.includes('二頭') ||
        muscleGroup.includes('肱肌')
      );
    case 'ppl_legs':
      return archetype === 'SQUAT' || archetype === 'HINGE';
    case 'upper':
      return (
        archetype === 'HORIZONTAL_PUSH' ||
        archetype === 'VERTICAL_PUSH' ||
        archetype === 'PULL' ||
        (archetype === 'ISOLATION' && (isArm || muscleGroup.includes('三角')))
      );
    case 'lower':
      return archetype === 'SQUAT' || archetype === 'HINGE';
    case 'full_body':
      return true;
  }
}

function pickBalancedExercises(
  pool: Exercise[],
  focus: SplitDayFocus,
): Exercise[] {
  const desiredCount = focus === 'full_body' || focus === 'upper' ? 5 : 4;

  if (focus === 'full_body') {
    const targetArchetypes: MovementArchetype[] = [
      'SQUAT',
      'HORIZONTAL_PUSH',
      'PULL',
      'HINGE',
      'VERTICAL_PUSH',
    ];
    const picked: Exercise[] = [];
    for (const arch of targetArchetypes) {
      const match = pool.find(
        (ex) => ex.archetype === arch && !picked.some((p) => p.id === ex.id),
      );
      if (match) picked.push(match);
    }
    for (const ex of pool) {
      if (picked.length >= desiredCount) break;
      if (!picked.some((p) => p.id === ex.id)) {
        picked.push(ex);
      }
    }
    return picked;
  }

  // 優先挑選複合動作，再補孤立動作
  const compounds = pool.filter((ex) => ex.archetype !== 'ISOLATION');
  const isolations = pool.filter((ex) => ex.archetype === 'ISOLATION');
  const ordered = [...compounds, ...isolations];

  const picked: Exercise[] = [];
  // 確保涵蓋不同動作原型
  const seenArchetypes = new Set<MovementArchetype>();
  for (const ex of ordered) {
    if (picked.length >= desiredCount) break;
    if (!seenArchetypes.has(ex.archetype)) {
      picked.push(ex);
      seenArchetypes.add(ex.archetype);
    }
  }
  for (const ex of ordered) {
    if (picked.length >= desiredCount) break;
    if (!picked.some((p) => p.id === ex.id)) {
      picked.push(ex);
    }
  }
  return picked;
}

export function generateWorkoutSession(
  allExercises: Exercise[],
  config: PlannerConfig,
): ActiveWorkoutSession {
  const envFiltered = allExercises.filter((ex) =>
    isExerciseCompatibleWithEnv(ex, config.environment),
  );

  // 若居家徒手在拉日只有單槓引體向上，確保至少能選出合適動作
  let focusFiltered = envFiltered.filter((ex) =>
    matchesSplitFocus(ex, config.splitFocus),
  );

  if (focusFiltered.length === 0) {
    focusFiltered = envFiltered;
  }

  // 居家徒手優先把純徒手排在單槓前，避免沒有單槓時全依賴器材
  if (config.environment === 'bodyweight') {
    focusFiltered = [...focusFiltered].sort((a, b) => {
      const aPure = a.equipment === '徒手' ? 0 : 1;
      const bPure = b.equipment === '徒手' ? 0 : 1;
      return aPure - bPure;
    });
  }

  const selected = pickBalancedExercises(focusFiltered, config.splitFocus);
  const items = selected.map((ex) =>
    createPlannedExerciseItem(ex, config.goal),
  );

  return {
    id: createId('workout'),
    date: getTodayIsoDate(),
    createdAt: Date.now(),
    title: `今日課表 · ${SPLIT_FOCUS_LABELS[config.splitFocus]}`,
    config,
    items,
  };
}
