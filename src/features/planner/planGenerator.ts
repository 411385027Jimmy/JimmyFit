import type {
  Exercise,
  ExperienceLevel,
  MovementArchetype,
  MuscleFocusTag,
  PlanDayExercise,
  WorkoutPlan,
  WorkoutPlanDay,
} from '../../types/fitness';
import {
  ENVIRONMENT_LABELS,
  GOAL_PRESCRIPTIONS,
  type ActiveWorkoutSession,
  type SplitDayFocus,
  type TrainingEnvironment,
  type TrainingGoal,
} from './types';
import {
  createPlannedExerciseItem,
  getTodayIsoDate,
  isExerciseCompatibleWithEnv,
} from './workoutGenerator';

export interface AiPlanGeneratorInput {
  customName?: string;
  goal: TrainingGoal;
  experienceLevel: ExperienceLevel;
  daysPerWeek: number;
  sessionDurationMin: number;
  environment: TrainingEnvironment;
  focusMuscles?: MuscleFocusTag[];
  avoidMuscles?: MuscleFocusTag[];
}

export const EXPERIENCE_LABELS: Record<ExperienceLevel, string> = {
  beginner: '新手入門',
  intermediate: '中階進修',
  advanced: '進階強化',
};

export const MUSCLE_FOCUS_TAGS: MuscleFocusTag[] = [
  '胸',
  '背',
  '腿',
  '肩',
  '手',
  '核心',
];

function uid(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function matchesMuscleTag(
  muscleGroup: string,
  tag: MuscleFocusTag,
): boolean {
  switch (tag) {
    case '胸':
      return muscleGroup.includes('胸');
    case '背':
      return muscleGroup.includes('背');
    case '腿':
      return (
        muscleGroup.includes('腿') ||
        muscleGroup.includes('股') ||
        muscleGroup.includes('臀') ||
        muscleGroup.includes('膕')
      );
    case '肩':
      return muscleGroup.includes('肩') || muscleGroup.includes('三角');
    case '手':
      return (
        muscleGroup.includes('手') ||
        muscleGroup.includes('二頭') ||
        muscleGroup.includes('三頭') ||
        muscleGroup.includes('肱')
      );
    case '核心':
      return muscleGroup.includes('核心') || muscleGroup.includes('腹');
  }
}

interface DayBlueprint {
  title: string;
  focusLabel: string;
  splitFocus: SplitDayFocus;
}

function getWeeklyBlueprints(
  daysPerWeek: number,
  focusMuscles: MuscleFocusTag[],
): DayBlueprint[] {
  const clamped = Math.max(2, Math.min(6, Math.round(daysPerWeek)));
  const focusSuffix =
    focusMuscles.length > 0 ? ` · 加強${focusMuscles.slice(0, 2).join('/')}` : '';

  switch (clamped) {
    case 2:
      return [
        {
          title: '全身強化 A',
          focusLabel: `全身複合動作${focusSuffix}`,
          splitFocus: 'full_body',
        },
        {
          title: '全身強化 B',
          focusLabel: `全身肌群均衡${focusSuffix}`,
          splitFocus: 'full_body',
        },
      ];
    case 3:
      return [
        { title: '推日訓練', focusLabel: '胸 / 肩 / 三頭', splitFocus: 'ppl_push' },
        { title: '拉日訓練', focusLabel: '背 / 後三角 / 二頭', splitFocus: 'ppl_pull' },
        { title: '下肢訓練', focusLabel: '股四頭 / 臀部 / 腿後', splitFocus: 'ppl_legs' },
      ];
    case 4:
      return [
        { title: '上肢強化 A', focusLabel: '胸 / 背 / 肩', splitFocus: 'upper' },
        { title: '下肢強化 A', focusLabel: '深蹲主導 / 臀腿', splitFocus: 'lower' },
        { title: '上肢強化 B', focusLabel: '背 / 胸 / 手臂', splitFocus: 'upper' },
        { title: '下肢強化 B', focusLabel: '髖鉸鏈 / 腿後', splitFocus: 'lower' },
      ];
    case 5:
      return [
        { title: '上肢主訓', focusLabel: '胸 / 背 / 肩', splitFocus: 'upper' },
        { title: '下肢主訓', focusLabel: '股四頭 / 臀腿', splitFocus: 'lower' },
        { title: '推日專項', focusLabel: '胸 / 肩 / 三頭', splitFocus: 'ppl_push' },
        { title: '拉日專項', focusLabel: '背 / 二頭', splitFocus: 'ppl_pull' },
        { title: '腿部強化', focusLabel: '深蹲 / 硬舉 / 核心', splitFocus: 'ppl_legs' },
      ];
    case 6:
    default:
      return [
        { title: '推日 A', focusLabel: '胸主導 / 肩 / 三頭', splitFocus: 'ppl_push' },
        { title: '拉日 A', focusLabel: '寬背 / 二頭', splitFocus: 'ppl_pull' },
        { title: '腿日 A', focusLabel: '深蹲主導 / 股四頭', splitFocus: 'ppl_legs' },
        { title: '推日 B', focusLabel: '肩主導 / 胸 / 三頭', splitFocus: 'ppl_push' },
        { title: '拉日 B', focusLabel: '厚度背 / 肱肌', splitFocus: 'ppl_pull' },
        { title: '腿日 B', focusLabel: '硬舉主導 / 臀腿', splitFocus: 'ppl_legs' },
      ];
  }
}

function matchesFocus(exercise: Exercise, focus: SplitDayFocus): boolean {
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
    case 'lower':
      return archetype === 'SQUAT' || archetype === 'HINGE';
    case 'upper':
      return (
        archetype === 'HORIZONTAL_PUSH' ||
        archetype === 'VERTICAL_PUSH' ||
        archetype === 'PULL' ||
        (archetype === 'ISOLATION' && (isArm || muscleGroup.includes('三角')))
      );
    case 'full_body':
    default:
      return true;
  }
}

export function formatDurationLabel(minutes: number): string {
  const clamped = Math.max(15, Math.round(minutes));
  const hrs = Math.floor(clamped / 60);
  const mins = clamped % 60;
  if (hrs === 0) return `${clamped} 分鐘`;
  if (mins === 0) return `${clamped} 分鐘（${hrs} 小時）`;
  return `${clamped} 分鐘（${hrs} 小時 ${mins} 分）`;
}

function computeExercisesPerDay(
  durationMin: number,
  experienceLevel: ExperienceLevel,
): number {
  let count = 4;
  if (durationMin <= 35) count = 3;
  else if (durationMin <= 50) count = 4;
  else if (durationMin <= 70) count = 5;
  else if (durationMin <= 105) count = 6;
  else count = 7;

  if (experienceLevel === 'beginner') {
    count = Math.min(count, 5);
  } else if (experienceLevel === 'advanced') {
    count = Math.min(8, count + 1);
  }
  return Math.max(3, Math.min(8, count));
}

function createPlanDayExercise(
  exercise: Exercise,
  goal: TrainingGoal,
  experienceLevel: ExperienceLevel,
): PlanDayExercise {
  const prescription = GOAL_PRESCRIPTIONS[goal];
  const isIsolation = exercise.archetype === 'ISOLATION';
  let targetSets = isIsolation
    ? prescription.isolationSets
    : prescription.compoundSets;

  if (experienceLevel === 'beginner') {
    targetSets = Math.max(3, targetSets - 1);
  } else if (experienceLevel === 'advanced' && !isIsolation) {
    targetSets = Math.min(5, targetSets + 1);
  }

  return {
    id: uid('pde'),
    exerciseId: exercise.id,
    targetSets,
    targetRepsRange: isIsolation
      ? prescription.isolationRepsRange
      : prescription.compoundRepsRange,
    defaultReps: isIsolation
      ? prescription.isolationDefaultReps
      : prescription.compoundDefaultReps,
    restSeconds: isIsolation
      ? prescription.isolationRestSeconds
      : prescription.compoundRestSeconds,
  };
}

export function generateWeeklyWorkoutPlan(
  allExercises: Exercise[],
  input: AiPlanGeneratorInput,
): WorkoutPlan {
  const focusMuscles = input.focusMuscles ?? [];
  const avoidMuscles = input.avoidMuscles ?? [];

  let envPool = allExercises.filter((ex) =>
    isExerciseCompatibleWithEnv(ex, input.environment),
  );
  if (envPool.length === 0) envPool = allExercises;

  // Exclude avoided muscles unless doing so empties the pool
  if (avoidMuscles.length > 0) {
    const filtered = envPool.filter(
      (ex) => !avoidMuscles.some((tag) => matchesMuscleTag(ex.muscleGroup, tag)),
    );
    if (filtered.length >= 3) {
      envPool = filtered;
    }
  }

  const blueprints = getWeeklyBlueprints(input.daysPerWeek, focusMuscles);
  const perDayCount = computeExercisesPerDay(
    input.sessionDurationMin,
    input.experienceLevel,
  );

  const days: WorkoutPlanDay[] = blueprints.map((bp, dayIdx) => {
    let dayPool = envPool.filter((ex) => matchesFocus(ex, bp.splitFocus));
    if (dayPool.length < 2) {
      dayPool = envPool;
    }

    // Score & rotate across days so Day A and Day B have natural exercise variety
    const scored = [...dayPool].sort((a, b) => {
      const aFocus = focusMuscles.some((tag) =>
        matchesMuscleTag(a.muscleGroup, tag),
      )
        ? 0
        : 1;
      const bFocus = focusMuscles.some((tag) =>
        matchesMuscleTag(b.muscleGroup, tag),
      )
        ? 0
        : 1;
      if (aFocus !== bFocus) return aFocus - bFocus;

      const aComp = a.archetype === 'ISOLATION' ? 1 : 0;
      const bComp = b.archetype === 'ISOLATION' ? 1 : 0;
      if (aComp !== bComp) return aComp - bComp;

      // Deterministic rotation for B-days
      if (dayIdx % 2 === 1) {
        return b.id.localeCompare(a.id);
      }
      return a.id.localeCompare(b.id);
    });

    const picked: Exercise[] = [];
    const seenArch = new Set<MovementArchetype>();

    for (const ex of scored) {
      if (picked.length >= perDayCount) break;
      if (!seenArch.has(ex.archetype)) {
        picked.push(ex);
        seenArch.add(ex.archetype);
      }
    }

    // If user requested focus muscles, ensure at least 1 matching exercise per day if available
    if (focusMuscles.length > 0 && picked.length < perDayCount) {
      const bonus = envPool.find(
        (ex) =>
          focusMuscles.some((tag) => matchesMuscleTag(ex.muscleGroup, tag)) &&
          !picked.some((p) => p.id === ex.id),
      );
      if (bonus) picked.push(bonus);
    }

    for (const ex of scored) {
      if (picked.length >= perDayCount) break;
      if (!picked.some((p) => p.id === ex.id)) {
        picked.push(ex);
      }
    }

    return {
      id: uid('day'),
      dayNumber: dayIdx + 1,
      title: bp.title,
      focusLabel: bp.focusLabel,
      splitFocus: bp.splitFocus,
      exercises: picked.map((ex) =>
        createPlanDayExercise(ex, input.goal, input.experienceLevel),
      ),
    };
  });

  const goalLabel = GOAL_PRESCRIPTIONS[input.goal].label;
  const focusPrefix =
    focusMuscles.length > 0 ? `${focusMuscles.slice(0, 2).join('')}加強 · ` : '';
  const defaultName = `${focusPrefix}${goalLabel} ${input.daysPerWeek} 天課表 (${ENVIRONMENT_LABELS[input.environment]})`;

  const now = Date.now();
  return {
    id: uid('plan'),
    name: input.customName?.trim() || defaultName,
    goal: input.goal,
    environment: input.environment,
    experienceLevel: input.experienceLevel,
    daysPerWeek: input.daysPerWeek,
    sessionDurationMin: input.sessionDurationMin,
    focusMuscles: focusMuscles.length > 0 ? focusMuscles : undefined,
    avoidMuscles: avoidMuscles.length > 0 ? avoidMuscles : undefined,
    days,
    createdAt: now,
    updatedAt: now,
  };
}

export function createSessionFromPlanDay(
  plan: WorkoutPlan,
  day: WorkoutPlanDay,
  exerciseMap: Map<string, Exercise>,
): ActiveWorkoutSession {
  const splitFamily =
    day.splitFocus === 'full_body'
      ? 'full_body'
      : day.splitFocus === 'upper' || day.splitFocus === 'lower'
        ? 'upper_lower'
        : 'ppl';

  const items = day.exercises
    .map((entry) => {
      const ex = exerciseMap.get(entry.exerciseId);
      if (!ex) return null;
      const base = createPlannedExerciseItem(ex, plan.goal);
      const defaultWeight = base.sets[0]?.weightKg ?? 0;
      const sets = Array.from({ length: Math.max(1, entry.targetSets) }, (_, i) => ({
        id: uid('set'),
        setNumber: i + 1,
        weightKg: defaultWeight,
        reps: entry.defaultReps,
        completed: false,
      }));
      return {
        exercise: ex,
        targetRepsRange: entry.targetRepsRange,
        restSeconds: entry.restSeconds,
        sets,
      };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);

  return {
    id: uid('workout'),
    date: getTodayIsoDate(),
    createdAt: Date.now(),
    title: `${plan.name} · Day ${day.dayNumber} ${day.title}`,
    config: {
      goal: plan.goal,
      environment: plan.environment,
      splitFamily,
      splitFocus: day.splitFocus,
    },
    items,
    sourcePlanId: plan.id,
    sourceDayId: day.id,
  };
}
