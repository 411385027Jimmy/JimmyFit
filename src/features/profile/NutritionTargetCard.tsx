import { useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import { Flame, RefreshCw, SlidersHorizontal, X } from 'lucide-react';
import { BottomSheetFrame } from '../../components/BottomSheet';
import type { DailyNutritionTargets, UserProfile } from '../../types/fitness';
import {
  computeDailyNutritionTargets,
  getNutritionDistributionTip,
  getNutritionStrategyLabel,
} from '../../utils/physiology';
import { GOAL_PRESCRIPTIONS, type TrainingGoal } from '../planner/types';

export interface NutritionTargetCardProps {
  userProfile: UserProfile;
  latestWeightKg: number;
  latestBodyFatPct?: number;
  onUpdateProfile: (nextProfile: UserProfile) => void;
}

const GOAL_OPTIONS: TrainingGoal[] = ['hypertrophy', 'fat_loss', 'strength'];
const DAYS_OPTIONS = [2, 3, 4, 5, 6] as const;

export function NutritionTargetCard({
  userProfile,
  latestWeightKg,
  latestBodyFatPct,
  onUpdateProfile,
}: NutritionTargetCardProps) {
  const [editOpen, setEditOpen] = useState(false);

  const effectiveProfileForCalc: UserProfile = {
    ...userProfile,
    weightKg: latestWeightKg || userProfile.weightKg,
    bodyFatPct: latestBodyFatPct ?? userProfile.bodyFatPct,
  };

  const nutrition: DailyNutritionTargets =
    userProfile.nutritionTargets ??
    computeDailyNutritionTargets(effectiveProfileForCalc);

  const [draftGoal, setDraftGoal] = useState<TrainingGoal>(userProfile.goal);
  const [draftDays, setDraftDays] = useState<number>(
    userProfile.daysPerWeek || 4,
  );
  const [draftKcal, setDraftKcal] = useState<string>(
    String(nutrition.targetKcal),
  );
  const [draftProtein, setDraftProtein] = useState<string>(
    String(nutrition.proteinG),
  );
  const [draftCarbs, setDraftCarbs] = useState<string>(
    String(nutrition.carbsG),
  );
  const [draftFat, setDraftFat] = useState<string>(String(nutrition.fatG));
  const [draftIsCustom, setDraftIsCustom] = useState<boolean>(
    Boolean(nutrition.isCustom),
  );

  const openEditor = () => {
    setDraftGoal(userProfile.goal);
    setDraftDays(userProfile.daysPerWeek || 4);
    setDraftKcal(String(nutrition.targetKcal));
    setDraftProtein(String(nutrition.proteinG));
    setDraftCarbs(String(nutrition.carbsG));
    setDraftFat(String(nutrition.fatG));
    setDraftIsCustom(Boolean(nutrition.isCustom));
    setEditOpen(true);
  };

  const handleRecalculateDraft = (
    nextGoal = draftGoal,
    nextDays = draftDays,
  ) => {
    const recalculated = computeDailyNutritionTargets({
      ...effectiveProfileForCalc,
      goal: nextGoal,
      daysPerWeek: nextDays,
    });
    setDraftKcal(String(recalculated.targetKcal));
    setDraftProtein(String(recalculated.proteinG));
    setDraftCarbs(String(recalculated.carbsG));
    setDraftFat(String(recalculated.fatG));
    setDraftIsCustom(false);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const baseCalc = computeDailyNutritionTargets({
      ...effectiveProfileForCalc,
      goal: draftGoal,
      daysPerWeek: draftDays,
    });
    const nextKcal = Math.max(
      1100,
      Math.min(6000, Math.round(Number(draftKcal) || baseCalc.targetKcal)),
    );
    const nextProtein = Math.max(
      50,
      Math.min(400, Math.round(Number(draftProtein) || baseCalc.proteinG)),
    );
    const nextCarbs = Math.max(
      40,
      Math.min(800, Math.round(Number(draftCarbs) || baseCalc.carbsG)),
    );
    const nextFat = Math.max(
      30,
      Math.min(200, Math.round(Number(draftFat) || baseCalc.fatG)),
    );

    const nextTargets: DailyNutritionTargets = {
      bmrKcal: baseCalc.bmrKcal,
      tdeeKcal: baseCalc.tdeeKcal,
      targetKcal: nextKcal,
      proteinG: nextProtein,
      carbsG: nextCarbs,
      fatG: nextFat,
      strategyLabel: getNutritionStrategyLabel(draftGoal),
      isCustom: draftIsCustom,
      updatedAt: Date.now(),
    };

    onUpdateProfile({
      ...userProfile,
      goal: draftGoal,
      daysPerWeek: draftDays,
      weightKg: latestWeightKg || userProfile.weightKg,
      bodyFatPct: latestBodyFatPct ?? userProfile.bodyFatPct,
      nutritionTargets: nextTargets,
      updatedAt: Date.now(),
    });
    setEditOpen(false);
  };

  const strategyBadgeClass =
    userProfile.goal === 'fat_loss'
      ? 'bg-emerald-500/15 text-[#00A846] dark:text-[#00C853]'
      : userProfile.goal === 'strength'
        ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
        : 'bg-[#0066FF]/12 dark:bg-[#1677FF]/20 text-[#0066FF] dark:text-[#4096FF]';

  const tip = getNutritionDistributionTip(userProfile.goal);

  return (
    <>
      <section className="p-5 sm:p-6 rounded-[24px] bg-[#F4F6F8] dark:bg-[#181A20] space-y-5">
        {/* Top Row: Title + Strategy Badge + Adjust Pill */}
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-lg font-extrabold text-[#191F28] dark:text-[#F3F4F6] tracking-tight">
                每日營養與熱量目標
              </h3>
              <span
                className={`px-3 py-1 rounded-full text-[11px] font-bold ${strategyBadgeClass}`}
              >
                {nutrition.strategyLabel}
              </span>
            </div>

            {/* Big Daily Calorie Readout */}
            <div className="flex flex-wrap items-baseline gap-2.5 pt-1">
              <span className="text-3xl sm:text-4xl font-extrabold font-mono tabular-nums tracking-tight text-[#191F28] dark:text-[#F3F4F6]">
                {nutrition.targetKcal.toLocaleString()}
              </span>
              <span className="text-sm font-bold text-[#6B7684] dark:text-[#9CA3AF]">
                kcal / 日
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono tabular-nums font-bold bg-white dark:bg-[#22252E] text-[#6B7684] dark:text-[#9CA3AF]">
                TDEE {nutrition.tdeeKcal.toLocaleString()}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={openEditor}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold bg-white dark:bg-[#22252E] hover:bg-[#EDF1F7] dark:hover:bg-[#2A2E39] text-[#333D4B] dark:text-[#E5E7EB] transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer shrink-0"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#0066FF] dark:text-[#4096FF]" />
            調整
          </button>
        </div>

        {/* Clean 3-Column Macros Display */}
        <div className="grid grid-cols-3 gap-3">
          <div className="p-4 rounded-[20px] bg-white dark:bg-[#22252E] text-center space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#6B7684] dark:text-[#9CA3AF]">
              <span className="w-2 h-2 rounded-full bg-[#0066FF] dark:bg-[#1677FF]" />
              蛋白質
            </div>
            <p className="text-xl sm:text-2xl font-extrabold font-mono tabular-nums text-[#191F28] dark:text-[#F3F4F6]">
              {nutrition.proteinG}
              <span className="text-xs font-semibold text-[#6B7684] dark:text-[#9CA3AF] ml-0.5">
                g
              </span>
            </p>
          </div>

          <div className="p-4 rounded-[20px] bg-white dark:bg-[#22252E] text-center space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#6B7684] dark:text-[#9CA3AF]">
              <span className="w-2 h-2 rounded-full bg-[#00C853]" />
              碳水
            </div>
            <p className="text-xl sm:text-2xl font-extrabold font-mono tabular-nums text-[#191F28] dark:text-[#F3F4F6]">
              {nutrition.carbsG}
              <span className="text-xs font-semibold text-[#6B7684] dark:text-[#9CA3AF] ml-0.5">
                g
              </span>
            </p>
          </div>

          <div className="p-4 rounded-[20px] bg-white dark:bg-[#22252E] text-center space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#6B7684] dark:text-[#9CA3AF]">
              <span className="w-2 h-2 rounded-full bg-amber-500" />
              脂肪
            </div>
            <p className="text-xl sm:text-2xl font-extrabold font-mono tabular-nums text-[#191F28] dark:text-[#F3F4F6]">
              {nutrition.fatG}
              <span className="text-xs font-semibold text-[#6B7684] dark:text-[#9CA3AF] ml-0.5">
                g
              </span>
            </p>
          </div>
        </div>

        {/* Concise Training-Day / Rest-Day Tip */}
        <p className="text-xs sm:text-sm font-medium text-[#4E5968] dark:text-[#9CA3AF] leading-relaxed">
          {tip}
        </p>
      </section>

      {/* Nutrition Target Adjustment Bottom Sheet */}
      <AnimatePresence>
        {editOpen && (
          <BottomSheetFrame
            key="nutrition-editor-sheet"
            onClose={() => setEditOpen(false)}
            ariaLabel="調整每日營養與熱量目標"
            maxWidthClass="sm:max-w-md"
          >
            <div className="px-6 pt-5 pb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Flame className="w-5 h-5 text-[#0066FF] dark:text-[#4096FF]" />
                <h3 className="text-lg font-extrabold text-[#191F28] dark:text-[#F3F4F6]">
                  調整每日營養目標
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                aria-label="關閉營養調整視窗"
                className="w-9 h-9 rounded-full bg-[#F4F6F8] dark:bg-[#22252E] text-[#6B7684] dark:text-[#9CA3AF] hover:text-[#191F28] dark:hover:text-[#F3F4F6] flex items-center justify-center transition-transform duration-150 active:scale-[0.95] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={handleSave}
              className="p-6 pt-2 space-y-5 overflow-y-auto"
            >
              {/* Goal Selector Pills */}
              <div className="space-y-2">
                <span className="text-xs font-bold text-[#4E5968] dark:text-[#9CA3AF] block">
                  飲食與訓練策略
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {GOAL_OPTIONS.map((g) => {
                    const active = draftGoal === g;
                    return (
                      <button
                        key={g}
                        type="button"
                        onClick={() => {
                          setDraftGoal(g);
                          handleRecalculateDraft(g, draftDays);
                        }}
                        className={`py-2.5 px-3 rounded-full text-xs font-bold transition-[transform,background-color,color] duration-150 active:scale-[0.97] cursor-pointer ${
                          active
                            ? 'bg-[#0066FF] dark:bg-[#1677FF] text-white'
                            : 'bg-[#F4F6F8] dark:bg-[#22252E] text-[#4E5968] dark:text-[#9CA3AF]'
                        }`}
                      >
                        {GOAL_PRESCRIPTIONS[g].label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Days Per Week Pills */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#4E5968] dark:text-[#9CA3AF]">
                    每週訓練天數
                  </span>
                  <button
                    type="button"
                    onClick={() => handleRecalculateDraft(draftGoal, draftDays)}
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#0066FF] dark:text-[#4096FF] cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" />
                    依最新體態重算
                  </button>
                </div>
                <div className="grid grid-cols-5 gap-2">
                  {DAYS_OPTIONS.map((d) => {
                    const active = draftDays === d;
                    return (
                      <button
                        key={d}
                        type="button"
                        onClick={() => {
                          setDraftDays(d);
                          handleRecalculateDraft(draftGoal, d);
                        }}
                        className={`py-2 rounded-full text-xs font-mono tabular-nums font-bold transition-[transform,background-color,color] duration-150 active:scale-[0.97] cursor-pointer ${
                          active
                            ? 'bg-[#191F28] dark:bg-[#1677FF] text-white'
                            : 'bg-[#F4F6F8] dark:bg-[#22252E] text-[#4E5968] dark:text-[#9CA3AF]'
                        }`}
                      >
                        {d}天
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Target Calories */}
              <label className="space-y-1.5 block">
                <span className="text-xs font-bold text-[#4E5968] dark:text-[#9CA3AF] block">
                  每日目標熱量 (kcal)
                </span>
                <input
                  type="number"
                  min={1100}
                  max={6000}
                  step={10}
                  value={draftKcal}
                  onChange={(e) => {
                    setDraftKcal(e.target.value);
                    setDraftIsCustom(true);
                  }}
                  className="w-full px-4 py-3 rounded-[20px] bg-[#F4F6F8] dark:bg-[#22252E] text-xl font-mono tabular-nums font-extrabold text-[#191F28] dark:text-[#F3F4F6] focus:outline-none focus:ring-2 focus:ring-[#0066FF] dark:focus:ring-[#1677FF]"
                />
              </label>

              {/* Macros Inputs */}
              <div className="grid grid-cols-3 gap-2.5">
                <label className="space-y-1.5 block">
                  <span className="text-xs font-bold text-[#4E5968] dark:text-[#9CA3AF] block">
                    蛋白質 (g)
                  </span>
                  <input
                    type="number"
                    min={50}
                    max={400}
                    step={5}
                    value={draftProtein}
                    onChange={(e) => {
                      setDraftProtein(e.target.value);
                      setDraftIsCustom(true);
                    }}
                    className="w-full px-3.5 py-2.5 rounded-[18px] bg-[#F4F6F8] dark:bg-[#22252E] text-base font-mono tabular-nums font-bold text-[#191F28] dark:text-[#F3F4F6] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
                  />
                </label>

                <label className="space-y-1.5 block">
                  <span className="text-xs font-bold text-[#4E5968] dark:text-[#9CA3AF] block">
                    碳水 (g)
                  </span>
                  <input
                    type="number"
                    min={40}
                    max={800}
                    step={5}
                    value={draftCarbs}
                    onChange={(e) => {
                      setDraftCarbs(e.target.value);
                      setDraftIsCustom(true);
                    }}
                    className="w-full px-3.5 py-2.5 rounded-[18px] bg-[#F4F6F8] dark:bg-[#22252E] text-base font-mono tabular-nums font-bold text-[#191F28] dark:text-[#F3F4F6] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
                  />
                </label>

                <label className="space-y-1.5 block">
                  <span className="text-xs font-bold text-[#4E5968] dark:text-[#9CA3AF] block">
                    脂肪 (g)
                  </span>
                  <input
                    type="number"
                    min={30}
                    max={200}
                    step={5}
                    value={draftFat}
                    onChange={(e) => {
                      setDraftFat(e.target.value);
                      setDraftIsCustom(true);
                    }}
                    className="w-full px-3.5 py-2.5 rounded-[18px] bg-[#F4F6F8] dark:bg-[#22252E] text-base font-mono tabular-nums font-bold text-[#191F28] dark:text-[#F3F4F6] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
                  />
                </label>
              </div>

              <div className="pt-2 flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setEditOpen(false)}
                  className="flex-1 py-3 rounded-full text-xs font-bold bg-[#F4F6F8] dark:bg-[#22252E] text-[#4E5968] dark:text-[#D1D5DB] hover:bg-[#EDF1F7] dark:hover:bg-[#2A2E39] transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="flex-1 py-3 rounded-full text-sm font-bold bg-[#0066FF] dark:bg-[#1677FF] hover:bg-[#0052CC] text-white transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer"
                >
                  儲存目標
                </button>
              </div>
            </form>
          </BottomSheetFrame>
        )}
      </AnimatePresence>
    </>
  );
}
