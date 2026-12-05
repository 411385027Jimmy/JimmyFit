import type { UserProfile, WorkoutPlan } from '../types/fitness';

export interface PhysiologyTargets {
  bmrKcal: number;
  tdeeMinKcal: number;
  tdeeMaxKcal: number;
  targetKcalMin: number;
  targetKcalMax: number;
  proteinMinG: number;
  proteinMaxG: number;
  weeklyTotalSets: number;
  weeklyTotalExercises: number;
  tailoringHighlights: string[];
}

/**
 * 依據 Mifflin-St Jeor 公式、每週訓練天數、體脂率與目標，
 * 計算每日建議蛋白質克數、TDEE 熱量區間與週訓練總組數。
 */
export function computePhysiologyTargets(
  profile: UserProfile,
  plan: WorkoutPlan,
): PhysiologyTargets {
  const gender = profile.gender ?? 'male';
  const age = Math.max(15, Math.min(85, profile.age ?? 28));
  const weightKg = Math.max(35, Math.min(220, profile.weightKg || 70));
  const heightCm = Math.max(130, Math.min(230, profile.heightCm || 170));

  // Mifflin-St Jeor BMR
  const rawBmr =
    10 * weightKg + 6.25 * heightCm - 5 * age + (gender === 'female' ? -161 : 5);
  const bmrKcal = Math.round(rawBmr);

  // Activity multiplier based on weekly training frequency & session length
  const days = Math.max(2, Math.min(6, profile.daysPerWeek || 4));
  const durationBoost = profile.sessionDurationMin >= 90 ? 0.06 : 0;
  const activityBase =
    days <= 2
      ? 1.375
      : days === 3
        ? 1.46
        : days === 4
          ? 1.55
          : days === 5
            ? 1.64
            : 1.72;
  const activityFactor = activityBase + durationBoost;
  const tdeeCenter = Math.round(bmrKcal * activityFactor);

  // Goal-adjusted daily intake range
  let targetMinOffset = -100;
  let targetMaxOffset = 100;
  if (profile.goal === 'fat_loss') {
    targetMinOffset = -450;
    targetMaxOffset = -250;
  } else if (profile.goal === 'hypertrophy') {
    targetMinOffset = 150;
    targetMaxOffset = 320;
  } else {
    targetMinOffset = 0;
    targetMaxOffset = 200;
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

  // Lean body mass estimate when bodyFatPct is provided for more accurate protein sizing
  const effectiveFatPct =
    profile.bodyFatPct !== undefined &&
    profile.bodyFatPct >= 5 &&
    profile.bodyFatPct <= 55
      ? profile.bodyFatPct
      : gender === 'female'
        ? 24
        : 18;
  const leanMassKg = weightKg * (1 - effectiveFatPct / 100);

  let proteinPerKgMin = 1.6;
  let proteinPerKgMax = 2.0;
  if (profile.goal === 'fat_loss') {
    proteinPerKgMin = 1.8;
    proteinPerKgMax = 2.2;
  } else if (profile.goal === 'strength') {
    proteinPerKgMin = 1.7;
    proteinPerKgMax = 2.1;
  }

  // Blend total weight & lean mass so high-BF users don't get unrealistically high protein
  const proteinBaseWeight =
    effectiveFatPct >= 28 ? leanMassKg * 1.18 : weightKg;
  const proteinMinG = Math.max(
    65,
    Math.round((proteinBaseWeight * proteinPerKgMin) / 5) * 5,
  );
  const proteinMaxG = Math.max(
    proteinMinG + 15,
    Math.round((proteinBaseWeight * proteinPerKgMax) / 5) * 5,
  );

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
    bmrKcal,
    tdeeMinKcal,
    tdeeMaxKcal,
    targetKcalMin,
    targetKcalMax,
    proteinMinG,
    proteinMaxG,
    weeklyTotalSets,
    weeklyTotalExercises,
    tailoringHighlights,
  };
}
