import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  Calculator,
  Check,
  ChevronDown,
  ChevronUp,
  Flame,
  Plus,
  RefreshCw,
  Timer,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { EXPAND_TRANSITION } from '../../lib/motion';
import type { WorkoutSet } from '../../types/fitness';
import { ExerciseDemoPlayer } from './ExerciseDemoPlayer';
import type { PlannedExerciseItem } from './types';

interface WorkoutExerciseCardProps {
  item: PlannedExerciseItem;
  index: number;
  isExpanded: boolean;
  previousSets?: WorkoutSet[];
  onToggleExpand: () => void;
  onAnalyzePose: (exerciseId: string) => void;
  onReplaceExercise: () => void;
  onRemoveExercise: () => void;
  onUpdateSet: (setId: string, patch: Partial<WorkoutSet>) => void;
  onToggleSetComplete: (setId: string) => void;
  onAddSet: () => void;
  onDeleteSet: (setId: string) => void;
  onOpenPlateCalculator?: () => void;
  onGenerateWarmupSets?: () => void;
}

function parseTargetRepsRange(range: string): { min: number; max: number } {
  const nums = range.match(/\d+/g)?.map(Number) ?? [];
  if (nums.length >= 2) {
    return { min: nums[0], max: nums[1] };
  }
  if (nums.length === 1) {
    return { min: nums[0], max: nums[0] };
  }
  return { min: 8, max: 12 };
}

export function WorkoutExerciseCard({
  item,
  index,
  isExpanded,
  previousSets,
  onToggleExpand,
  onAnalyzePose,
  onReplaceExercise,
  onRemoveExercise,
  onUpdateSet,
  onToggleSetComplete,
  onAddSet,
  onDeleteSet,
  onOpenPlateCalculator,
  onGenerateWarmupSets,
}: WorkoutExerciseCardProps) {
  const { exercise, sets, targetRepsRange, restSeconds } = item;
  const workingSets = sets.filter((s) => !s.isWarmup);
  const completedCount = workingSets.filter((s) => s.completed).length;
  const allDone =
    workingSets.length > 0 && completedCount === workingSets.length;
  const isBarbellExercise = exercise.equipment.includes('槓鈴');

  // 雙重漸進（Double Progression）判斷：上次訓練所有正式組皆達到目標次數上限
  const repBounds = parseTargetRepsRange(targetRepsRange);
  const shouldSuggestWeightIncrease = Boolean(
    previousSets &&
      previousSets.length > 0 &&
      previousSets.every((s) => s.completed && s.reps >= repBounds.max),
  );

  return (
    <article
      className={`rounded-xl bg-[#F4F6F8] dark:bg-[#181A20] border transition-colors overflow-hidden ${
        allDone
          ? 'border-[#00C853]/50'
          : isExpanded
            ? 'border-[#D1D6DB] dark:border-white/15'
            : 'border-transparent'
      }`}
    >
      {/* Card Header */}
      <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <button
          type="button"
          onClick={onToggleExpand}
          className="flex items-start sm:items-center gap-3 text-left flex-1 min-w-0 transition-transform duration-150 active:scale-[0.98] cursor-pointer"
        >
          <div
            className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-mono tabular-nums font-bold shrink-0 ${
              allDone
                ? 'bg-emerald-100 dark:bg-[#00C853]/20 text-emerald-700 dark:text-[#00C853]'
                : 'bg-white dark:bg-[#22252E] text-[#333D4B] dark:text-[#E5E7EB]'
            }`}
          >
            {allDone ? <Check className="w-4 h-4" /> : index + 1}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h4 className="text-sm sm:text-base font-bold text-[#191F28] dark:text-[#F3F4F6] truncate">
                {exercise.name}
              </h4>
              {shouldSuggestWeightIncrease && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-emerald-50 dark:bg-[#00C853]/15 text-emerald-700 dark:text-[#00C853] border border-emerald-200 dark:border-[#00C853]/30 shrink-0 font-mono tabular-nums">
                  <TrendingUp className="w-3 h-3" />
                  建議加重 +2.5kg（挑戰 {repBounds.min} 下）
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#6B7684] dark:text-[#9CA3AF] mt-0.5">
              <span>{exercise.muscleGroup}</span>
              <span className="font-mono tabular-nums font-semibold text-[#0066FF] dark:text-[#4096FF]">
                {completedCount}/{workingSets.length} 組 · {targetRepsRange} 下
              </span>
              <span className="inline-flex items-center gap-1 font-mono tabular-nums text-[#4E5968] dark:text-[#9CA3AF]">
                <Timer className="w-3 h-3" />
                休 {restSeconds}s
              </span>
            </div>
          </div>
        </button>

        {/* Action Buttons beside title */}
        <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
          <button
            type="button"
            onClick={() => onAnalyzePose(exercise.id)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#EFF6FF] dark:bg-[#1677FF]/20 hover:bg-blue-100 dark:hover:bg-[#1677FF]/30 text-[#0066FF] dark:text-[#4096FF] border border-[#BFDBFE] dark:border-[#1677FF]/40 transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer"
          >
            <Activity className="w-3.5 h-3.5" />
            動作分析
          </button>

          <button
            type="button"
            onClick={onReplaceExercise}
            title="同肌群智慧替換"
            aria-label={`替換 ${exercise.name}`}
            className="p-2 rounded-lg bg-white dark:bg-[#22252E] hover:bg-[#EDF1F7] dark:hover:bg-[#2A2E39] text-[#4E5968] dark:text-[#9CA3AF] hover:text-[#191F28] dark:hover:text-[#F3F4F6] transition-[transform,background-color,color] duration-150 active:scale-[0.97] cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onRemoveExercise}
            title="刪除動作"
            aria-label={`刪除 ${exercise.name}`}
            className="p-2 rounded-lg bg-white dark:bg-[#22252E] hover:bg-red-50 dark:hover:bg-red-500/15 text-[#6B7684] dark:text-[#9CA3AF] hover:text-red-600 dark:hover:text-red-400 transition-[transform,background-color,color] duration-150 active:scale-[0.97] cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onToggleExpand}
            aria-label={isExpanded ? '收合動作卡片' : '展開動作卡片'}
            className="p-2 rounded-lg bg-white dark:bg-[#22252E] hover:bg-[#EDF1F7] dark:hover:bg-[#2A2E39] text-[#4E5968] dark:text-[#9CA3AF] transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer"
          >
            {isExpanded ? (
              <ChevronUp className="w-4 h-4" />
            ) : (
              <ChevronDown className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>

      {/* Expanded Body: Top Demo + Instructions, Bottom Interactive Set Table */}
      <AnimatePresence initial={false}>
        {isExpanded && (
          <motion.div
            key="exercise-card-body"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={EXPAND_TRANSITION}
            className="overflow-hidden border-t border-[#E5E8EB] dark:border-white/[0.08]"
          >
            <div className="p-4 space-y-5 bg-white dark:bg-[#13151B]">
              {/* Top: Demo & Instructions */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <ExerciseDemoPlayer exercise={exercise} />

                <div className="p-4 rounded-xl bg-[#F4F6F8] dark:bg-[#181A20] space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#0066FF] dark:text-[#4096FF]">
                      動作要領提示
                    </span>
                    <span className="text-xs text-[#6B7684] dark:text-[#9CA3AF]">
                      器材：{exercise.equipment}
                    </span>
                  </div>
                  <ol className="space-y-2 text-xs sm:text-sm text-[#333D4B] dark:text-[#D1D5DB]">
                    {exercise.instructions.map((step, idx) => (
                      <li key={idx} className="flex items-start gap-2.5">
                        <span className="w-5 h-5 rounded-md bg-white dark:bg-[#22252E] text-[#0066FF] dark:text-[#4096FF] font-mono tabular-nums text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                          {idx + 1}
                        </span>
                        <span className="leading-relaxed">{step}</span>
                      </li>
                    ))}
                  </ol>
                </div>
              </div>

              {/* Bottom: Interactive Set Log Table */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[#4E5968] dark:text-[#9CA3AF]">
                    組數紀錄表（目標{' '}
                    <span className="font-mono tabular-nums font-semibold text-[#191F28] dark:text-[#F3F4F6]">
                      {targetRepsRange}
                    </span>{' '}
                    下 · 組間休{' '}
                    <span className="font-mono tabular-nums font-semibold text-[#191F28] dark:text-[#F3F4F6]">
                      {restSeconds}s
                    </span>
                    ）
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {isBarbellExercise && onOpenPlateCalculator && (
                      <button
                        type="button"
                        onClick={onOpenPlateCalculator}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-[#F4F6F8] dark:bg-[#22252E] hover:bg-[#EDF1F7] dark:hover:bg-[#2A2E39] text-[#333D4B] dark:text-[#E5E7EB] transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer"
                      >
                        <Calculator className="w-3.5 h-3.5 text-[#0066FF] dark:text-[#4096FF]" />
                        槓片計算
                      </button>
                    )}
                    {isBarbellExercise && onGenerateWarmupSets && (
                      <button
                        type="button"
                        onClick={onGenerateWarmupSets}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-[#F4F6F8] dark:bg-[#22252E] hover:bg-amber-50 dark:hover:bg-amber-500/15 text-amber-700 dark:text-amber-300 transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer"
                      >
                        <Flame className="w-3.5 h-3.5 text-amber-500" />
                        生成熱身組
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={onAddSet}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-[#EFF6FF] dark:bg-[#1677FF]/20 hover:bg-blue-100 dark:hover:bg-[#1677FF]/30 text-[#0066FF] dark:text-[#4096FF] border border-[#BFDBFE] dark:border-[#1677FF]/40 transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      新增一組
                    </button>
                  </div>
                </div>

                <div className="overflow-x-auto rounded-xl border border-[#E5E8EB] dark:border-white/[0.08] bg-white dark:bg-[#181A20]">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#E5E8EB] dark:border-white/[0.08] bg-[#F4F6F8] dark:bg-[#22252E] text-[11px] font-semibold text-[#6B7684] dark:text-[#9CA3AF]">
                        <th className="py-2.5 px-3">組別</th>
                        <th className="py-2.5 px-3">上次紀錄</th>
                        <th className="py-2.5 px-3">重量 (kg)</th>
                        <th className="py-2.5 px-3">次數</th>
                        <th className="py-2.5 px-3 text-center">完成</th>
                        <th className="py-2.5 px-2 text-right">移除</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EEF0F3] dark:divide-white/[0.06]">
                      {(() => {
                        let workingIdx = 0;
                        return sets.map((set) => {
                          const isWarmup = Boolean(set.isWarmup);
                          const currentWorkingIdx = isWarmup ? -1 : workingIdx++;
                          const prevSet = !isWarmup
                            ? (previousSets?.[currentWorkingIdx] ??
                              previousSets?.[previousSets.length - 1])
                            : undefined;

                          return (
                            <tr
                              key={set.id}
                              className={`transition-colors ${
                                set.completed
                                  ? 'bg-emerald-50/70 dark:bg-[#00C853]/10'
                                  : isWarmup
                                    ? 'bg-amber-50/50 dark:bg-amber-500/[0.06]'
                                    : 'hover:bg-[#F8FAFC] dark:hover:bg-white/[0.02]'
                              }`}
                            >
                              <td className="py-2.5 px-3 font-mono tabular-nums text-xs font-semibold text-[#333D4B] dark:text-[#D1D5DB]">
                                {isWarmup ? (
                                  <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30">
                                    WARMUP
                                  </span>
                                ) : (
                                  `第 ${currentWorkingIdx + 1} 組`
                                )}
                              </td>
                              <td className="py-2 px-3">
                                {isWarmup ? (
                                  <span className="text-[11px] text-[#8B95A1]">
                                    暖身組（不計容量）
                                  </span>
                                ) : prevSet ? (
                                  <button
                                    type="button"
                                    title="點擊一鍵帶入上次重量與次數"
                                    onClick={() =>
                                      onUpdateSet(set.id, {
                                        weightKg: prevSet.weightKg,
                                        reps: prevSet.reps,
                                      })
                                    }
                                    className="inline-flex items-center px-2 py-1 rounded-md text-xs font-mono tabular-nums text-[#4E5968] dark:text-[#9CA3AF] hover:text-[#0066FF] dark:hover:text-[#4096FF] bg-[#F4F6F8] dark:bg-[#22252E] hover:bg-[#EFF6FF] dark:hover:bg-[#1677FF]/20 transition-[transform,background-color,color] duration-150 active:scale-[0.97] cursor-pointer whitespace-nowrap"
                                  >
                                    上次: {prevSet.weightKg}kg × {prevSet.reps}
                                  </button>
                                ) : (
                                  <span className="text-xs font-mono tabular-nums text-[#B0B8C1] dark:text-[#6B7280]">
                                    —
                                  </span>
                                )}
                              </td>
                              <td className="py-2 px-3">
                                <input
                                  type="number"
                                  min={0}
                                  step={2.5}
                                  aria-label={
                                    isWarmup
                                      ? '熱身組重量'
                                      : `第 ${currentWorkingIdx + 1} 組重量`
                                  }
                                  value={set.weightKg}
                                  onChange={(e) =>
                                    onUpdateSet(set.id, {
                                      weightKg: Math.max(
                                        0,
                                        Number(e.target.value) || 0,
                                      ),
                                    })
                                  }
                                  className="w-20 sm:w-24 px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#22252E] border border-[#D1D6DB] dark:border-white/10 text-sm font-mono tabular-nums font-semibold text-[#191F28] dark:text-[#F3F4F6] focus:outline-none focus:border-[#0066FF] dark:focus:border-[#1677FF]"
                                />
                              </td>
                              <td className="py-2 px-3">
                                <input
                                  type="number"
                                  min={1}
                                  step={1}
                                  aria-label={
                                    isWarmup
                                      ? '熱身組次數'
                                      : `第 ${currentWorkingIdx + 1} 組次數`
                                  }
                                  value={set.reps}
                                  onChange={(e) =>
                                    onUpdateSet(set.id, {
                                      reps: Math.max(
                                        1,
                                        Number(e.target.value) || 1,
                                      ),
                                    })
                                  }
                                  className="w-16 sm:w-20 px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#22252E] border border-[#D1D6DB] dark:border-white/10 text-sm font-mono tabular-nums font-semibold text-[#191F28] dark:text-[#F3F4F6] focus:outline-none focus:border-[#0066FF] dark:focus:border-[#1677FF]"
                                />
                              </td>
                              <td className="py-2 px-3 text-center">
                                <button
                                  type="button"
                                  onClick={() => onToggleSetComplete(set.id)}
                                  aria-label={
                                    set.completed
                                      ? '取消完成此組'
                                      : '完成此組並啟動休息計時'
                                  }
                                  className={`inline-flex items-center justify-center w-8 h-8 rounded-lg border transition-[transform,background-color,color,border-color] duration-150 active:scale-[0.95] cursor-pointer ${
                                    set.completed
                                      ? 'bg-[#00C853] text-white border-[#00C853]'
                                      : 'bg-[#F4F6F8] dark:bg-[#22252E] text-[#8B95A1] border-[#D1D6DB] dark:border-white/10 hover:border-[#00C853] hover:text-[#00C853]'
                                  }`}
                                >
                                  <Check className="w-4 h-4" />
                                </button>
                              </td>
                              <td className="py-2 px-2 text-right">
                                <button
                                  type="button"
                                  disabled={!isWarmup && workingSets.length <= 1}
                                  onClick={() => onDeleteSet(set.id)}
                                  aria-label="刪除此組"
                                  className="p-1.5 rounded-lg text-[#8B95A1] hover:text-red-600 dark:hover:text-red-400 disabled:opacity-30 transition-transform duration-150 active:scale-[0.95] cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </td>
                            </tr>
                          );
                        });
                      })()}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </article>
  );
}
