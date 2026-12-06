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
  if (nums.length >= 2) return { min: nums[0], max: nums[1] };
  if (nums.length === 1) return { min: nums[0], max: nums[0] };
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

  const repBounds = parseTargetRepsRange(targetRepsRange);
  const shouldSuggestWeightIncrease = Boolean(
    previousSets &&
      previousSets.length > 0 &&
      previousSets.every((s) => s.completed && s.reps >= repBounds.max),
  );

  return (
    <article className="rounded-[24px] bg-[#F4F6F8] dark:bg-[#181A20] overflow-hidden">
      {/* Card Header */}
      <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <button
          type="button"
          onClick={onToggleExpand}
          className="flex items-center gap-3.5 text-left flex-1 min-w-0 transition-transform duration-150 active:scale-[0.98] cursor-pointer"
        >
          <div
            className={`w-10 h-10 rounded-full flex items-center justify-center text-xs font-mono tabular-nums font-extrabold shrink-0 ${
              allDone
                ? 'bg-[#00C853] text-white'
                : 'bg-white dark:bg-[#22252E] text-[#191F28] dark:text-[#F3F4F6]'
            }`}
          >
            {allDone ? <Check className="w-4 h-4" /> : index + 1}
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h4 className="text-base font-extrabold text-[#191F28] dark:text-[#F3F4F6] truncate">
                {exercise.name}
              </h4>
              {shouldSuggestWeightIncrease && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#00C853]/15 text-[#00A846] dark:text-[#00C853] shrink-0 font-mono tabular-nums">
                  <TrendingUp className="w-3 h-3" />
                  +2.5kg
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-semibold text-[#6B7684] dark:text-[#9CA3AF]">
              <span>{exercise.muscleGroup}</span>
              <span className="font-mono tabular-nums font-bold text-[#0066FF] dark:text-[#4096FF]">
                {completedCount}/{workingSets.length} 組 · {targetRepsRange} 下
              </span>
              <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                <Timer className="w-3 h-3" />
                {restSeconds}s
              </span>
            </div>
          </div>
        </button>

        {/* Action Pills */}
        <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
          <button
            type="button"
            onClick={() => onAnalyzePose(exercise.id)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold bg-[#EFF6FF] dark:bg-[#1677FF]/20 text-[#0066FF] dark:text-[#4096FF] transition-transform duration-150 active:scale-[0.97] cursor-pointer"
          >
            <Activity className="w-3.5 h-3.5" />
            動作分析
          </button>

          <button
            type="button"
            onClick={onReplaceExercise}
            title="同肌群智慧替換"
            aria-label={`替換 ${exercise.name}`}
            className="w-9 h-9 rounded-full bg-white dark:bg-[#22252E] text-[#4E5968] dark:text-[#9CA3AF] flex items-center justify-center transition-transform duration-150 active:scale-[0.95] cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onRemoveExercise}
            title="刪除動作"
            aria-label={`刪除 ${exercise.name}`}
            className="w-9 h-9 rounded-full bg-white dark:bg-[#22252E] text-[#6B7684] dark:text-[#9CA3AF] hover:text-red-500 flex items-center justify-center transition-transform duration-150 active:scale-[0.95] cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onToggleExpand}
            aria-label={isExpanded ? '收合動作卡片' : '展開動作卡片'}
            className="w-9 h-9 rounded-full bg-white dark:bg-[#22252E] text-[#4E5968] dark:text-[#9CA3AF] flex items-center justify-center transition-transform duration-150 active:scale-[0.95] cursor-pointer"
          >
            {isExpanded ? (
              <ChevronUp className="w-4 h-4" />
            ) : (
              <ChevronDown className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>

      {/* Expanded Body (Zero Borders, Zero Nested Tables) */}
      <AnimatePresence initial={false}>
        {isExpanded && (
          <motion.div
            key="exercise-card-body"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={EXPAND_TRANSITION}
            className="overflow-hidden"
          >
            <div className="px-5 pb-5 space-y-5">
              {/* Demo & Instructions */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <ExerciseDemoPlayer exercise={exercise} />

                <div className="p-5 rounded-[20px] bg-white dark:bg-[#22252E] space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#0066FF] dark:text-[#4096FF]">
                      動作要領
                    </span>
                    <span className="text-xs font-semibold text-[#6B7684] dark:text-[#9CA3AF]">
                      {exercise.equipment}
                    </span>
                  </div>
                  <ol className="space-y-2.5 text-xs sm:text-sm text-[#333D4B] dark:text-[#D1D5DB]">
                    {exercise.instructions.map((step, idx) => (
                      <li key={idx} className="flex items-start gap-2.5">
                        <span className="w-5 h-5 rounded-full bg-[#F4F6F8] dark:bg-[#181A20] text-[#0066FF] dark:text-[#4096FF] font-mono tabular-nums text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                          {idx + 1}
                        </span>
                        <span className="leading-relaxed">{step}</span>
                      </li>
                    ))}
                  </ol>
                </div>
              </div>

              {/* Set Controls & Spacious Borderless Set Rows */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#6B7684] dark:text-[#9CA3AF] font-mono tabular-nums">
                    目標 {targetRepsRange} 下 · 休 {restSeconds}s
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    {isBarbellExercise && onOpenPlateCalculator && (
                      <button
                        type="button"
                        onClick={onOpenPlateCalculator}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-bold bg-white dark:bg-[#22252E] text-[#333D4B] dark:text-[#E5E7EB] transition-transform active:scale-[0.97] cursor-pointer"
                      >
                        <Calculator className="w-3.5 h-3.5 text-[#0066FF] dark:text-[#4096FF]" />
                        槓片
                      </button>
                    )}
                    {isBarbellExercise && onGenerateWarmupSets && (
                      <button
                        type="button"
                        onClick={onGenerateWarmupSets}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-bold bg-white dark:bg-[#22252E] text-amber-600 dark:text-amber-300 transition-transform active:scale-[0.97] cursor-pointer"
                      >
                        <Flame className="w-3.5 h-3.5" />
                        熱身組
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={onAddSet}
                      className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full text-xs font-bold bg-[#EFF6FF] dark:bg-[#1677FF]/20 text-[#0066FF] dark:text-[#4096FF] transition-transform active:scale-[0.97] cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      新增一組
                    </button>
                  </div>
                </div>

                <div className="space-y-2.5">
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
                        <div
                          key={set.id}
                          className={`px-4 py-3 rounded-[20px] flex flex-wrap items-center justify-between gap-2.5 transition-colors ${
                            set.completed
                              ? 'bg-[#00C853]/12'
                              : isWarmup
                                ? 'bg-amber-500/10'
                                : 'bg-white dark:bg-[#22252E]'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-[72px]">
                            <span
                              className={`text-xs font-mono tabular-nums font-bold ${
                                isWarmup
                                  ? 'text-amber-600 dark:text-amber-300'
                                  : 'text-[#4E5968] dark:text-[#D1D5DB]'
                              }`}
                            >
                              {isWarmup ? 'WARMUP' : `第 ${currentWorkingIdx + 1} 組`}
                            </span>
                            {prevSet && !isWarmup && (
                              <button
                                type="button"
                                onClick={() =>
                                  onUpdateSet(set.id, {
                                    weightKg: prevSet.weightKg,
                                    reps: prevSet.reps,
                                  })
                                }
                                className="px-2.5 py-0.5 rounded-full text-[11px] font-mono tabular-nums font-bold bg-[#F4F6F8] dark:bg-[#181A20] text-[#6B7684] dark:text-[#9CA3AF] hover:text-[#0066FF] cursor-pointer"
                              >
                                上次 {prevSet.weightKg}×{prevSet.reps}
                              </button>
                            )}
                          </div>

                          <div className="flex items-center gap-2 ml-auto">
                            <div className="inline-flex items-center gap-1 bg-[#F4F6F8] dark:bg-[#181A20] rounded-full px-3 py-1.5">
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
                                className="w-14 bg-transparent text-right text-sm font-mono tabular-nums font-extrabold text-[#191F28] dark:text-[#F3F4F6] focus:outline-none"
                              />
                              <span className="text-[11px] font-mono text-[#6B7684]">
                                kg
                              </span>
                            </div>

                            <div className="inline-flex items-center gap-1 bg-[#F4F6F8] dark:bg-[#181A20] rounded-full px-3 py-1.5">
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
                                className="w-10 bg-transparent text-right text-sm font-mono tabular-nums font-extrabold text-[#191F28] dark:text-[#F3F4F6] focus:outline-none"
                              />
                              <span className="text-[11px] text-[#6B7684]">
                                下
                              </span>
                            </div>

                            <button
                              type="button"
                              onClick={() => onToggleSetComplete(set.id)}
                              aria-label={
                                set.completed
                                  ? '取消完成此組'
                                  : '完成此組並啟動休息計時'
                              }
                              className={`w-9 h-9 rounded-full flex items-center justify-center transition-transform duration-150 active:scale-[0.95] cursor-pointer ${
                                set.completed
                                  ? 'bg-[#00C853] text-white'
                                  : 'bg-[#F4F6F8] dark:bg-[#181A20] text-[#8B95A1] hover:text-[#00C853]'
                              }`}
                            >
                              <Check className="w-4 h-4" />
                            </button>

                            <button
                              type="button"
                              disabled={!isWarmup && workingSets.length <= 1}
                              onClick={() => onDeleteSet(set.id)}
                              aria-label="刪除此組"
                              className="w-8 h-8 rounded-full flex items-center justify-center text-[#8B95A1] hover:text-red-500 disabled:opacity-25 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    });
                  })()}
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </article>
  );
}
