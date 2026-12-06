import type {
  DailyNutritionTargets,
  UserProfile,
  WorkoutPlan,
} from '../types/fitness';

export interface PhysiologyTargets {
  bmrKcal: number;
  tdeeMinKcal: number;
  tdeeMaxKcal: number;
  targetKcalMin: number;
  targetKcalMax: number;
  proteinMinG: number;
  proteinMaxG: number;
  nutrition: DailyNutritionTargets;
  weeklyTotalSets: number;
  weeklyTotalExercises: number;
  tailoringHighlights: string[];
}

export function getNutritionStrategyLabel(goal: UserProfile['goal']): string {
  switch (goal) {
    case 'fat_loss':
      return '減脂熱量赤字';
    case 'strength':
      return '肌力表現均衡';
    case 'hypertrophy':
    default:
      return '增肌熱量盈餘';
  }
}

export function getNutritionDistributionTip(goal: UserProfile['goal']): string {
  switch (goal) {
    case 'fat_loss':
      return '訓練日碳水集中於練前後維持強度，休息日保持蛋白質足量、略減約 15% 碳水。';
    case 'strength':
      return '大重量訓練日練前 2 小時補足碳水供能，休息日維持蛋白質穩定促進神經恢復。';
    case 'hypertrophy':
    default:
      return '訓練日將主要碳水安排在練前後補能，休息日維持蛋白質不變、略降約 15% 碳水。';
  }
}

/**
 * 依據 Mifflin-St Jeor 公式、生理參數、訓練頻率與目標，
 * 計算每日建議攝取熱量 (TDEE / 目標熱量) 與三大營養素建議克數（蛋白質、碳水、脂肪）。
 */
export function computeDailyNutritionTargets(
  profile: Pick<
    UserProfile,
    | 'gender'
    | 'age'
    | 'weightKg'
    | 'heightCm'
    | 'bodyFatPct'
    | 'goal'
    | 'daysPerWeek'
    | 'sessionDurationMin'
  >,
): DailyNutritionTargets {
  const gender = profile.gender ?? 'male';
  const age = Math.max(15, Math.min(85, profile.age ?? 28));
  const weightKg = Math.max(35, Math.min(220, profile.weightKg || 70));
  const heightCm = Math.max(130, Math.min(230, profile.heightCm || 170));

  // Mifflin-St Jeor BMR
  const rawBmr =
    10 * weightKg + 6.25 * heightCm - 5 * age + (gender === 'female' ? -161 : 5);
  const bmrKcal = Math.round(rawBmr);

  // Activity multiplier calibrated for desk-based lifters (BMR + realistic training/NEAT)
  const days = Math.max(2, Math.min(6, profile.daysPerWeek || 4));
  const durationBoost = (profile.sessionDurationMin || 60) >= 90 ? 0.03 : 0;
  const activityBase =
    days <= 2
      ? 1.28
      : days === 3
        ? 1.34
        : days === 4
          ? 1.4
          : days === 5
            ? 1.46
            : 1.52;
  const activityFactor = activityBase + durationBoost;
  const tdeeKcal = Math.max(
    1200,
    Math.round((bmrKcal * activityFactor) / 10) * 10,
  );

  // Goal-adjusted daily intake target (lean bulk surplus / strength / fat loss deficit)
  let targetOffset = 150;
  if (profile.goal === 'fat_loss') {
    targetOffset = -350;
  } else if (profile.goal === 'strength') {
    targetOffset = 50;
  }
  const targetKcal = Math.max(
    1200,
    Math.round((tdeeKcal + targetOffset) / 10) * 10,
  );

  // Lean body mass estimate when bodyFatPct is provided for accurate protein sizing
  const effectiveFatPct =
    profile.bodyFatPct !== undefined &&
    profile.bodyFatPct >= 5 &&
    profile.bodyFatPct <= 55
      ? profile.bodyFatPct
      : gender === 'female'
        ? 24
        : 18;
  const leanMassKg = weightKg * (1 - effectiveFatPct / 100);
  const proteinBaseWeight =
    effectiveFatPct >= 28 ? leanMassKg * 1.18 : weightKg;

  const proteinPerKg =
    profile.goal === 'fat_loss'
      ? 2.0
      : profile.goal === 'strength'
        ? 1.9
        : 1.85;
  const proteinG = Math.max(
    70,
    Math.round((proteinBaseWeight * proteinPerKg) / 5) * 5,
  );

  // Healthy dietary fat floor + goal proportion
  const fatRatio = profile.goal === 'strength' ? 0.27 : 0.25;
  const minFatG = Math.max(40, Math.round((weightKg * 0.7) / 5) * 5);
  const fatG = Math.max(
    minFatG,
    Math.round(((targetKcal * fatRatio) / 9) / 5) * 5,
  );

  // Remaining calories allocated to carbohydrates
  const remainingKcal = targetKcal - proteinG * 4 - fatG * 9;
  const carbsG = Math.max(80, Math.round(remainingKcal / 4 / 5) * 5);

  return {
    bmrKcal,
    tdeeKcal,
    targetKcal,
    proteinG,
    carbsG,
    fatG,
    strategyLabel: getNutritionStrategyLabel(profile.goal),
    isCustom: false,
    updatedAt: Date.now(),
  };
}

/**
 * 依據 Mifflin-St Jeor 公式、每週訓練天數、體脂率與目標，
 * 計算每日建議蛋白質克數、TDEE 熱量區間、三大營養素與週訓練總組數。
 */
export function computePhysiologyTargets(
  profile: UserProfile,
  plan: WorkoutPlan,
): PhysiologyTargets {
  const nutrition = computeDailyNutritionTargets(profile);
  const tdeeCenter = nutrition.tdeeKcal;

  // Goal-adjusted daily intake range
  let targetMinOffset = 100;
  let targetMaxOffset = 200;
  if (profile.goal === 'fat_loss') {
    targetMinOffset = -450;
    targetMaxOffset = -250;
  } else if (profile.goal === 'strength') {
    targetMinOffset = 0;
    targetMaxOffset = 120;
  }

  const tdeeMinKcal = Math.max(1200, Math.round((tdeeCenter - 120) / 10) * 10);
  const tdeeMaxKcal = Math.max(
    tdeeMinKcal + 150,
    Math.round((tdeeCenter + 120) / 10) * 10,
  );
  const targetKcalMin = Math.max(
    1200,
    Math.round((tdeeCenter + targetMinOffset) / 10) * 10,
  );
  const targetKcalMax = Math.max(
    targetKcalMin + 120,
    Math.round((tdeeCenter + targetMaxOffset) / 10) * 10,
  );

  const proteinMinG = Math.max(65, nutrition.proteinG - 10);
  const proteinMaxG = Math.max(proteinMinG + 15, nutrition.proteinG + 10);

  const weeklyTotalSets = plan.days.reduce(
    (sum, day) =>
      sum + day.exercises.reduce((dSum, ex) => dSum + ex.targetSets, 0),
    0,
  );
  const weeklyTotalExercises = plan.days.reduce(
    (sum, day) => sum + day.exercises.length,
    0,
  );

  const tailoringHighlights =
    plan.physiologyNotes && plan.physiologyNotes.length > 0
      ? plan.physiologyNotes
      : [
          `每週 ${plan.days.length} 天分化，總計 ${weeklyTotalSets} 組有效訓練容量`,
        ];

  return {
    bmrKcal: nutrition.bmrKcal,
    tdeeMinKcal,
    tdeeMaxKcal,
    targetKcalMin,
    targetKcalMax,
    proteinMinG,
    proteinMaxG,
    nutrition,
    weeklyTotalSets,
    weeklyTotalExercises,
    tailoringHighlights,
  };
}
