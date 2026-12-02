import type {
  Exercise,
  WorkoutLog,
  WorkoutSet,
} from '../types/fitness';

export type MuscleRegionId =
  | 'chest'
  | 'back'
  | 'shoulders'
  | 'biceps'
  | 'triceps'
  | 'quads'
  | 'hamstrings'
  | 'glutes'
  | 'core';

export interface MuscleRecoveryInfo {
  id: MuscleRegionId;
  label: string;
  filterKey: '胸' | '背' | '腿' | '肩' | '手' | '核心';
  recoveryPercent: number;
  hoursSinceTrained: number | null;
  status: 'FATIGUED' | 'RECOVERING' | 'READY';
}

export const MUSCLE_REGION_META: Record<
  MuscleRegionId,
  { label: string; filterKey: '胸' | '背' | '腿' | '肩' | '手' | '核心' }
> = {
  chest: { label: '胸肌', filterKey: '胸' },
  back: { label: '背部', filterKey: '背' },
  shoulders: { label: '肩部', filterKey: '肩' },
  biceps: { label: '二頭肌', filterKey: '手' },
  triceps: { label: '三頭肌', filterKey: '手' },
  quads: { label: '股四頭肌', filterKey: '腿' },
  hamstrings: { label: '腿後側', filterKey: '腿' },
  glutes: { label: '臀部', filterKey: '腿' },
  core: { label: '核心', filterKey: '核心' },
};

/**
 * 將動作的繁體中文 muscleGroup 對應至解剖熱圖的肌群 ID 陣列
 */
export function mapExerciseToMuscleRegions(
  exercise?: Exercise,
): MuscleRegionId[] {
  if (!exercise) return [];
  const mg = exercise.muscleGroup;
  const regions = new Set<MuscleRegionId>();

  if (mg.includes('胸')) regions.add('chest');
  if (mg.includes('背') || mg.includes('斜方') || mg.includes('菱形') || mg.includes('豎脊')) {
    regions.add('back');
  }
  if (mg.includes('肩') || mg.includes('三角')) regions.add('shoulders');
  if (mg.includes('二頭') || mg.includes('肱肌') || mg.includes('肱橈')) {
    regions.add('biceps');
  }
  if (mg.includes('三頭')) regions.add('triceps');
  if (mg.includes('股四頭')) regions.add('quads');
  if (mg.includes('膕繩') || mg.includes('腿後')) regions.add('hamstrings');
  if (mg.includes('臀')) regions.add('glutes');
  if (mg.includes('核心') || mg.includes('腹')) regions.add('core');

  // 若只寫了「腿部」但未細分，預設對應股四頭與臀
  if (regions.size === 0 && mg.includes('腿')) {
    regions.add('quads');
    regions.add('glutes');
  }

  return Array.from(regions);
}

/**
 * 依據過去 72 小時內的 WorkoutLog 計算九大肌群恢復百分比
 * - 0~24h：20%~40% (FATIGUED 紅/橘)
 * - 24~48h：60%~80% (RECOVERING 黃)
 * - >=48h 或未訓練：100% (READY 螢光綠)
 */
export function computeMuscleRecovery(
  logs: WorkoutLog[],
  exerciseMap: Map<string, Exercise>,
  nowMs = Date.now(),
): Record<MuscleRegionId, MuscleRecoveryInfo> {
  const lastTrainedMs: Partial<Record<MuscleRegionId, number>> = {};
  const windowMs = 72 * 3600 * 1000;

  for (const log of logs) {
    const ageMs = nowMs - log.createdAt;
    if (ageMs < 0 || ageMs > windowMs) continue;

    for (const exLog of log.exercises) {
      const hasCompletedWorkingSet = exLog.sets.some(
        (s) => s.completed && !s.isWarmup,
      );
      if (!hasCompletedWorkingSet) continue;

      const regions = mapExerciseToMuscleRegions(
        exerciseMap.get(exLog.exerciseId),
      );
      for (const r of regions) {
        if (!lastTrainedMs[r] || log.createdAt > lastTrainedMs[r]) {
          lastTrainedMs[r] = log.createdAt;
        }
      }
    }
  }

  const result = {} as Record<MuscleRegionId, MuscleRecoveryInfo>;
  const allIds = Object.keys(MUSCLE_REGION_META) as MuscleRegionId[];

  for (const id of allIds) {
    const meta = MUSCLE_REGION_META[id];
    const lastTs = lastTrainedMs[id];
    if (!lastTs) {
      result[id] = {
        id,
        label: meta.label,
        filterKey: meta.filterKey,
        recoveryPercent: 100,
        hoursSinceTrained: null,
        status: 'READY',
      };
      continue;
    }

    const hours = Math.max(0, (nowMs - lastTs) / (3600 * 1000));
    if (hours < 24) {
      const pct = Math.round(20 + (hours / 24) * 20); // 20% -> 40%
      result[id] = {
        id,
        label: meta.label,
        filterKey: meta.filterKey,
        recoveryPercent: pct,
        hoursSinceTrained: Math.round(hours),
        status: 'FATIGUED',
      };
    } else if (hours < 48) {
      const pct = Math.round(60 + ((hours - 24) / 24) * 20); // 60% -> 80%
      result[id] = {
        id,
        label: meta.label,
        filterKey: meta.filterKey,
        recoveryPercent: pct,
        hoursSinceTrained: Math.round(hours),
        status: 'RECOVERING',
      };
    } else {
      result[id] = {
        id,
        label: meta.label,
        filterKey: meta.filterKey,
        recoveryPercent: 100,
        hoursSinceTrained: Math.round(hours),
        status: 'READY',
      };
    }
  }

  return result;
}

// ==========================================
// 力量牌位 (Strength Rank) 與 Epley 1RM 計算
// ==========================================

export type StrengthTierId =
  | 'BRONZE'
  | 'SILVER'
  | 'GOLD'
  | 'PLATINUM'
  | 'DIAMOND';

export interface StrengthRankSummary {
  tier: StrengthTierId;
  tierLabel: string;
  nextTierLabel: string | null;
  bodyweightKg: number;
  bestPush1RM: number;
  bestPull1RM: number;
  bestSquat1RM: number;
  totalEstimated1RM: number;
  relativeScore: number;
  progressPercent: number;
  accentHex: string;
}

const STRENGTH_TIERS: Array<{
  id: StrengthTierId;
  label: string;
  minRatio: number;
  accentHex: string;
}> = [
  { id: 'BRONZE', label: '青銅', minRatio: 0, accentHex: '#cd7f32' },
  { id: 'SILVER', label: '白銀', minRatio: 2.0, accentHex: '#cbd5e1' },
  { id: 'GOLD', label: '黃金', minRatio: 3.0, accentHex: '#f59e0b' },
  { id: 'PLATINUM', label: '白金', minRatio: 4.2, accentHex: '#38bdf8' },
  { id: 'DIAMOND', label: '鑽石', minRatio: 5.5, accentHex: '#a78bfa' },
];

export const BODYWEIGHT_STORAGE_KEY = 'ironflow-user-bodyweight-kg';

export function getSavedBodyweightKg(): number {
  try {
    const raw = localStorage.getItem(BODYWEIGHT_STORAGE_KEY);
    const parsed = raw ? Number(raw) : NaN;
    return Number.isFinite(parsed) && parsed >= 30 && parsed <= 200
      ? parsed
      : 70;
  } catch {
    return 70;
  }
}

export function saveBodyweightKg(kg: number): void {
  try {
    const clamped = Math.max(30, Math.min(200, kg));
    localStorage.setItem(BODYWEIGHT_STORAGE_KEY, String(clamped));
  } catch {
    // Ignore storage error
  }
}

/**
 * Epley 公式估算 1RM：weight * (1 + reps / 30)
 */
export function estimateEpley1RM(weightKg: number, reps: number): number {
  if (weightKg <= 0 || reps <= 0) return 0;
  if (reps === 1) return weightKg;
  return Math.round(weightKg * (1 + reps / 30) * 10) / 10;
}

export function computeStrengthRank(
  logs: WorkoutLog[],
  exerciseMap: Map<string, Exercise>,
  bodyweightKg: number,
): StrengthRankSummary {
  const safeBW = Math.max(35, bodyweightKg || 70);
  let bestPush1RM = 0;
  let bestPull1RM = 0;
  let bestSquat1RM = 0;

  for (const log of logs) {
    for (const exLog of log.exercises) {
      const ex = exerciseMap.get(exLog.exerciseId);
      if (!ex) continue;

      let bestForEx = 0;
      for (const s of exLog.sets) {
        if (!s.completed || s.isWarmup || s.weightKg <= 0) continue;
        const est = estimateEpley1RM(s.weightKg, s.reps);
        if (est > bestForEx) bestForEx = est;
      }
      if (bestForEx <= 0) continue;

      if (
        ex.archetype === 'HORIZONTAL_PUSH' ||
        ex.archetype === 'VERTICAL_PUSH'
      ) {
        if (bestForEx > bestPush1RM) bestPush1RM = bestForEx;
      } else if (ex.archetype === 'PULL' || ex.archetype === 'HINGE') {
        if (bestForEx > bestPull1RM) bestPull1RM = bestForEx;
      } else if (ex.archetype === 'SQUAT') {
        if (bestForEx > bestSquat1RM) bestSquat1RM = bestForEx;
      }
    }
  }

  const totalEstimated1RM =
    Math.round((bestPush1RM + bestPull1RM + bestSquat1RM) * 10) / 10;
  const relativeScore =
    Math.round((totalEstimated1RM / safeBW) * 100) / 100;

  let currentIdx = 0;
  for (let i = 0; i < STRENGTH_TIERS.length; i += 1) {
    if (relativeScore >= STRENGTH_TIERS[i].minRatio) {
      currentIdx = i;
    }
  }

  const current = STRENGTH_TIERS[currentIdx];
  const next = STRENGTH_TIERS[currentIdx + 1] ?? null;

  let progressPercent = 100;
  if (next) {
    const span = Math.max(0.1, next.minRatio - current.minRatio);
    progressPercent = Math.max(
      0,
      Math.min(100, Math.round(((relativeScore - current.minRatio) / span) * 100)),
    );
  }

  return {
    tier: current.id,
    tierLabel: current.label,
    nextTierLabel: next?.label ?? null,
    bodyweightKg: safeBW,
    bestPush1RM,
    bestPull1RM,
    bestSquat1RM,
    totalEstimated1RM,
    relativeScore,
    progressPercent,
    accentHex: current.accentHex,
  };
}

export interface BrokenPRItem {
  exerciseId: string;
  exerciseName: string;
  new1RM: number;
  previous1RM: number;
}

/**
 * 比較本次完訓紀錄與過去歷史紀錄，找出打破最佳 1RM 的 PR 項目
 */
export function computeBrokenPRs(
  currentLog: WorkoutLog,
  previousLogs: WorkoutLog[],
  exerciseMap: Map<string, Exercise>,
): BrokenPRItem[] {
  const historicalBest: Record<string, number> = {};

  for (const log of previousLogs) {
    if (log.id === currentLog.id) continue;
    for (const exLog of log.exercises) {
      for (const s of exLog.sets) {
        if (!s.completed || s.isWarmup || s.weightKg <= 0) continue;
        const est = estimateEpley1RM(s.weightKg, s.reps);
        if (est > (historicalBest[exLog.exerciseId] ?? 0)) {
          historicalBest[exLog.exerciseId] = est;
        }
      }
    }
  }

  const broken: BrokenPRItem[] = [];
  for (const exLog of currentLog.exercises) {
    let sessionBest = 0;
    for (const s of exLog.sets) {
      if (!s.completed || s.isWarmup || s.weightKg <= 0) continue;
      const est = estimateEpley1RM(s.weightKg, s.reps);
      if (est > sessionBest) sessionBest = est;
    }

    const prevBest = historicalBest[exLog.exerciseId] ?? 0;
    if (sessionBest > 0 && sessionBest > prevBest) {
      broken.push({
        exerciseId: exLog.exerciseId,
        exerciseName:
          exerciseMap.get(exLog.exerciseId)?.name ?? exLog.exerciseId,
        new1RM: sessionBest,
        previous1RM: prevBest,
      });
    }
  }

  return broken;
}

/**
 * 依據第一組正式組重量，產生 2~3 組漸進暖身組（不計入正式容量統計）
 */
export function generateWarmupSetsForWeight(
  workingWeightKg: number,
): WorkoutSet[] {
  const round2_5 = (v: number) => Math.max(20, Math.round(v / 2.5) * 2.5);
  const baseWeight = Math.max(20, workingWeightKg);
  const now = Date.now().toString(36);

  const specs: Array<{ weightKg: number; reps: number }> = [];
  if (baseWeight <= 30) {
    specs.push({ weightKg: 20, reps: 10 });
  } else if (baseWeight <= 55) {
    specs.push({ weightKg: 20, reps: 10 });
    specs.push({ weightKg: round2_5(baseWeight * 0.65), reps: 5 });
  } else {
    specs.push({ weightKg: 20, reps: 10 });
    specs.push({ weightKg: round2_5(baseWeight * 0.5), reps: 6 });
    specs.push({ weightKg: round2_5(baseWeight * 0.75), reps: 3 });
  }

  return specs.map((spec, idx) => ({
    id: `warmup-${now}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
    setNumber: idx + 1,
    weightKg: spec.weightKg,
    reps: spec.reps,
    isWarmup: true,
    completed: false,
  }));
}
