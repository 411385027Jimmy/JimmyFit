import type { Exercise, WorkoutLog, WorkoutSet } from '../../types/fitness';

export type TrainingGoal = 'hypertrophy' | 'strength' | 'fat_loss';

export type TrainingEnvironment = 'full_gym' | 'dumbbell_only' | 'bodyweight';

export type SplitFamily = 'ppl' | 'upper_lower' | 'full_body';

export type SplitDayFocus =
  | 'ppl_push'
  | 'ppl_pull'
  | 'ppl_legs'
  | 'upper'
  | 'lower'
  | 'full_body';

export interface PlannerConfig {
  goal: TrainingGoal;
  environment: TrainingEnvironment;
  splitFamily: SplitFamily;
  splitFocus: SplitDayFocus;
}

export interface PlannedExerciseItem {
  exercise: Exercise;
  targetRepsRange: string;
  restSeconds: number;
  sets: WorkoutSet[];
}

export interface ActiveWorkoutSession {
  id: string;
  date: string;
  createdAt: number;
  title: string;
  config: PlannerConfig;
  items: PlannedExerciseItem[];
  completedAt?: number;
  /** 若此訓練由某套週課表載入，記錄來源 planId 與 dayId 以便連動同步 */
  sourcePlanId?: string;
  sourceDayId?: string;
}

export interface GoalPrescription {
  label: string;
  subtitle: string;
  compoundSets: number;
  compoundRepsRange: string;
  compoundDefaultReps: number;
  compoundRestSeconds: number;
  isolationSets: number;
  isolationRepsRange: string;
  isolationDefaultReps: number;
  isolationRestSeconds: number;
}

export const GOAL_PRESCRIPTIONS: Record<TrainingGoal, GoalPrescription> = {
  hypertrophy: {
    label: '肌肥大',
    subtitle: '8–12 下 · 中高容量',
    compoundSets: 4,
    compoundRepsRange: '8–12',
    compoundDefaultReps: 10,
    compoundRestSeconds: 90,
    isolationSets: 3,
    isolationRepsRange: '10–15',
    isolationDefaultReps: 12,
    isolationRestSeconds: 60,
  },
  strength: {
    label: '力量突破',
    subtitle: '3–6 下 · 高強度大重量',
    compoundSets: 5,
    compoundRepsRange: '3–6',
    compoundDefaultReps: 5,
    compoundRestSeconds: 150,
    isolationSets: 3,
    isolationRepsRange: '6–10',
    isolationDefaultReps: 8,
    isolationRestSeconds: 90,
  },
  fat_loss: {
    label: '減脂塑形',
    subtitle: '12–15+ 下 · 高代謝密度',
    compoundSets: 3,
    compoundRepsRange: '12–15',
    compoundDefaultReps: 12,
    compoundRestSeconds: 45,
    isolationSets: 3,
    isolationRepsRange: '15–20',
    isolationDefaultReps: 15,
    isolationRestSeconds: 30,
  },
};

export const ENVIRONMENT_LABELS: Record<TrainingEnvironment, string> = {
  full_gym: '全套健身房',
  dumbbell_only: '僅啞鈴',
  bodyweight: '居家徒手',
};

export const SPLIT_FOCUS_LABELS: Record<SplitDayFocus, string> = {
  ppl_push: '推日 (胸/肩/三頭)',
  ppl_pull: '拉日 (背/二頭)',
  ppl_legs: '腿日 (股四/臀腿)',
  upper: '上肢日 (胸/背/肩/手)',
  lower: '下肢日 (深蹲/硬舉)',
  full_body: '全身綜合訓練',
};

export function toWorkoutLog(session: ActiveWorkoutSession): WorkoutLog {
  return {
    id: session.id,
    date: session.date,
    createdAt: session.createdAt,
    title: session.title,
    exercises: session.items.map((item) => ({
      exerciseId: item.exercise.id,
      sets: item.sets,
    })),
    notes: `${GOAL_PRESCRIPTIONS[session.config.goal].label} · ${ENVIRONMENT_LABELS[session.config.environment]} · ${SPLIT_FOCUS_LABELS[session.config.splitFocus]}`,
  };
}
