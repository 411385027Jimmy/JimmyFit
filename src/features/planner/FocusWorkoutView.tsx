import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  Calculator,
  Check,
  ChevronDown,
  ChevronUp,
  Flame,
  Minus,
  Plus,
  RefreshCw,
  Save,
  ScanLine,
  Timer,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { EXPAND_TRANSITION, NAV_SPRING } from '../../lib/motion';
import type { WorkoutSet } from '../../types/fitness';
import { ExerciseDemoPlayer } from './ExerciseDemoPlayer';
import type { ActiveWorkoutSession } from './types';
import { WorkoutExerciseCard } from './WorkoutExerciseCard';

export interface FocusWorkoutViewProps {
  session: ActiveWorkoutSession;
  stats: { totalSets: number; completedSets: number; totalVolumeKg: number };
  previousSetsMap: Record<string, WorkoutSet[]>;
  expandedExerciseIds: string[];
  isSaving: boolean;
  onExitFocusView: () => void;
  onCloseSession: () => void;
  onOpenScanner: () => void;
  onToggleExpand: (exerciseId: string) => void;
  onAnalyzePose: (exerciseId: string) => void;
  onAddExercise: () => void;
  onReplaceExercise: (exerciseIndex: number) => void;
  onRemoveExercise: (exerciseIndex: number) => void;
  onUpdateSet: (
    exerciseIndex: number,
    setId: string,
    patch: Partial<WorkoutSet>,
  ) => void;
  onToggleSetComplete: (exerciseIndex: number, setId: string) => void;
  onAddSet: (exerciseIndex: number) => void;
  onDeleteSet: (exerciseIndex: number, setId: string) => void;
  onOpenPlateCalculator: (exerciseIndex: number) => void;
  onGenerateWarmupSets: (exerciseIndex: number) => void;
  onFinishWorkout: () => void;
}

function parseTargetRepsRange(range: string): { min: number; max: number } {
  const nums = range.match(/\d+/g)?.map(Number) ?? [];
  if (nums.length >= 2) return { min: nums[0], max: nums[1] };
  if (nums.length === 1) return { min: nums[0], max: nums[0] };
  return { min: 8, max: 12 };
}

export function FocusWorkoutView({
  session,
  stats,
  previousSetsMap,
  expandedExerciseIds,
  isSaving,
  onExitFocusView,
  onOpenScanner,
  onToggleExpand,
  onAnalyzePose,
  onAddExercise,
  onReplaceExercise,
  onRemoveExercise,
  onUpdateSet,
  onToggleSetComplete,
  onAddSet,
  onDeleteSet,
  onOpenPlateCalculator,
  onGenerateWarmupSets,
  onFinishWorkout,
}: FocusWorkoutViewProps) {
  const [viewMode, setViewMode] = useState<'focus' | 'list'>('focus');
  const [activeExIdx, setActiveExIdx] = useState<number>(() => {
    const firstIncomplete = session.items.findIndex((item) =>
      item.sets.some((s) => !s.isWarmup && !s.completed),
    );
    return firstIncomplete >= 0 ? firstIncomplete : 0;
  });
  const [selectedSetId, setSelectedSetId] = useState<string | null>(null);
  const [showDemo, setShowDemo] = useState(false);

  const safeIdx = Math.min(activeExIdx, Math.max(0, session.items.length - 1));
  const currentItem = session.items[safeIdx] ?? null;

  const selectExerciseIndex = (nextIdx: number) => {
    setActiveExIdx(nextIdx);
    setSelectedSetId(null);
    setShowDemo(false);
  };

  const activeSet: WorkoutSet | null = currentItem
    ? (currentItem.sets.find((s) => s.id === selectedSetId) ??
      currentItem.sets.find((s) => !s.completed) ??
      currentItem.sets[currentItem.sets.length - 1] ??
      null)
    : null;

  const progressPct =
    stats.totalSets > 0
      ? Math.round((stats.completedSets / stats.totalSets) * 100)
      : 0;

  const currentWorkingSets = currentItem
    ? currentItem.sets.filter((s) => !s.isWarmup)
    : [];
  const currentDoneCount = currentWorkingSets.filter((s) => s.completed).length;
  const isCurrentExerciseAllDone =
    currentWorkingSets.length > 0 &&
    currentDoneCount === currentWorkingSets.length;

  const activeWorkingIdx =
    currentItem && activeSet && !activeSet.isWarmup
      ? currentWorkingSets.findIndex((s) => s.id === activeSet.id)
      : -1;

  const previousSets = currentItem
    ? previousSetsMap[currentItem.exercise.id]
    : undefined;
  const activePrevSet =
    activeWorkingIdx >= 0
      ? (previousSets?.[activeWorkingIdx] ??
        previousSets?.[previousSets.length - 1])
      : undefined;

  const repBounds = currentItem
    ? parseTargetRepsRange(currentItem.targetRepsRange)
    : { min: 8, max: 12 };
  const shouldSuggestWeightIncrease = Boolean(
    previousSets &&
      previousSets.length > 0 &&
      previousSets.every((s) => s.completed && s.reps >= repBounds.max),
  );

  const isBarbell = Boolean(currentItem?.exercise.equipment.includes('槓鈴'));
  const hasNextExercise = safeIdx < session.items.length - 1;

  const handleCompleteActiveSet = () => {
    if (!currentItem || !activeSet) return;
    const wasCompleted = activeSet.completed;
    onToggleSetComplete(safeIdx, activeSet.id);
    if (!wasCompleted) {
      // Advance selection to next incomplete set automatically
      const nextUnfinished = currentItem.sets.find(
        (s) => s.id !== activeSet.id && !s.completed,
      );
      setSelectedSetId(nextUnfinished?.id ?? null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Minimal Focus Top Bar */}
      <div className="flex items-center justify-between gap-2 pt-1">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onExitFocusView}
            aria-label="返回首頁"
            className="w-10 h-10 rounded-full bg-[#F4F6F8] dark:bg-[#181A20] hover:bg-[#EDF1F7] dark:hover:bg-[#22252E] text-[#191F28] dark:text-[#F3F4F6] flex items-center justify-center transition-transform duration-150 active:scale-[0.95] cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-extrabold text-[#191F28] dark:text-[#F3F4F6] truncate tracking-tight">
              {session.title}
            </h2>
            <p className="text-xs font-mono tabular-nums font-bold text-[#0066FF] dark:text-[#4096FF]">
              {stats.completedSets}/{stats.totalSets} 組 ·{' '}
              {stats.totalVolumeKg.toLocaleString()} kg
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* Focus / List Mode Switcher Pill */}
          <div className="inline-flex items-center p-1 rounded-full bg-[#F4F6F8] dark:bg-[#181A20]">
            {(
              [
                { id: 'focus', label: '專注' },
                { id: 'list', label: '總覽' },
              ] as const
            ).map((m) => {
              const active = viewMode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setViewMode(m.id)}
                  className={`relative px-3 py-1.5 rounded-full text-xs font-bold transition-transform duration-150 active:scale-[0.97] cursor-pointer ${
                    active
                      ? 'text-white'
                      : 'text-[#6B7684] dark:text-[#9CA3AF]'
                  }`}
                >
                  {active && (
                    <motion.div
                      layoutId="workout-view-mode-pill"
                      transition={NAV_SPRING}
                      className="absolute inset-0 rounded-full bg-[#191F28] dark:bg-[#1677FF]"
                    />
                  )}
                  <span className="relative z-10">{m.label}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={onOpenScanner}
            aria-label="掃描器材"
            className="w-10 h-10 rounded-full bg-[#F4F6F8] dark:bg-[#181A20] hover:bg-[#EDF1F7] dark:hover:bg-[#22252E] text-[#191F28] dark:text-[#F3F4F6] flex items-center justify-center transition-transform duration-150 active:scale-[0.95] cursor-pointer shrink-0"
          >
            <ScanLine className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Slim Global Workout Progress Bar */}
      <div className="h-2 rounded-full bg-[#F4F6F8] dark:bg-[#181A20] overflow-hidden">
        <div
          className="h-full rounded-full bg-[#0066FF] dark:bg-[#1677FF] transition-all duration-300"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {session.items.length === 0 ? (
        <div className="p-8 rounded-[24px] bg-[#F4F6F8] dark:bg-[#181A20] text-center space-y-4">
          <p className="text-sm font-bold text-[#4E5968] dark:text-[#9CA3AF]">
            目前課表尚無動作，新增動作開始記錄。
          </p>
          <button
            type="button"
            onClick={onAddExercise}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-full text-sm font-bold bg-[#0066FF] dark:bg-[#1677FF] text-white transition-transform duration-150 active:scale-[0.97] cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            新增動作
          </button>
        </div>
      ) : viewMode === 'focus' && currentItem ? (
        <div className="space-y-5">
          {/* Exercise Selector Pills Row */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
            {session.items.map((item, idx) => {
              const workSets = item.sets.filter((s) => !s.isWarmup);
              const done =
                workSets.length > 0 && workSets.every((s) => s.completed);
              const active = idx === safeIdx;
              const shortName = item.exercise.name.split(' (')[0];

              return (
                <button
                  key={`${item.exercise.id}-${idx}`}
                  type="button"
                  onClick={() => selectExerciseIndex(idx)}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap transition-[transform,background-color,color] duration-150 active:scale-[0.97] cursor-pointer shrink-0 ${
                    active
                      ? 'bg-[#0066FF] dark:bg-[#1677FF] text-white'
                      : done
                        ? 'bg-[#00C853]/15 text-[#00A846] dark:text-[#00C853]'
                        : 'bg-[#F4F6F8] dark:bg-[#181A20] text-[#4E5968] dark:text-[#9CA3AF]'
                  }`}
                >
                  {done ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : (
                    <span className="font-mono tabular-nums">{idx + 1}.</span>
                  )}
                  <span>{shortName}</span>
                </button>
              );
            })}
          </div>

          {/* Single Focused Active Exercise Hero Card */}
          <section className="p-5 sm:p-6 rounded-[28px] bg-[#F4F6F8] dark:bg-[#181A20] space-y-5">
            {/* Exercise Title & Meta */}
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-3 py-1 rounded-full text-[11px] font-mono tabular-nums font-bold bg-white dark:bg-[#22252E] text-[#0066FF] dark:text-[#4096FF]">
                    {safeIdx + 1} / {session.items.length}
                  </span>
                  <span className="text-xs font-bold text-[#6B7684] dark:text-[#9CA3AF]">
                    {currentItem.exercise.muscleGroup}
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs font-mono tabular-nums font-bold text-[#6B7684] dark:text-[#9CA3AF]">
                    <Timer className="w-3.5 h-3.5" />
                    {currentItem.restSeconds}s
                  </span>
                </div>
                <h3 className="text-xl sm:text-2xl font-extrabold text-[#191F28] dark:text-[#F3F4F6] tracking-tight leading-snug">
                  {currentItem.exercise.name}
                </h3>
                {shouldSuggestWeightIncrease && (
                  <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-mono tabular-nums font-bold bg-[#00C853]/15 text-[#00A846] dark:text-[#00C853]">
                    <TrendingUp className="w-3 h-3" />
                    建議加重 +2.5kg（挑戰 {repBounds.min} 下）
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowDemo((v) => !v)}
                  aria-label={showDemo ? '收合動作示範' : '查看動作示範'}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-full text-xs font-bold bg-white dark:bg-[#22252E] text-[#333D4B] dark:text-[#E5E7EB] transition-transform duration-150 active:scale-[0.95] cursor-pointer"
                >
                  示範
                  {showDemo ? (
                    <ChevronUp className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </div>

            {/* Quick Tool Pills Row */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onAnalyzePose(currentItem.exercise.id)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold bg-[#EFF6FF] dark:bg-[#1677FF]/20 text-[#0066FF] dark:text-[#4096FF] transition-transform duration-150 active:scale-[0.97] cursor-pointer"
              >
                <Activity className="w-3.5 h-3.5" />
                動作分析
              </button>
              {isBarbell && (
                <button
                  type="button"
                  onClick={() => onOpenPlateCalculator(safeIdx)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold bg-white dark:bg-[#22252E] text-[#333D4B] dark:text-[#E5E7EB] transition-transform duration-150 active:scale-[0.97] cursor-pointer"
                >
                  <Calculator className="w-3.5 h-3.5 text-[#0066FF] dark:text-[#4096FF]" />
                  槓片計算
                </button>
              )}
              {isBarbell && (
                <button
                  type="button"
                  onClick={() => onGenerateWarmupSets(safeIdx)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold bg-white dark:bg-[#22252E] text-amber-600 dark:text-amber-400 transition-transform duration-150 active:scale-[0.97] cursor-pointer"
                >
                  <Flame className="w-3.5 h-3.5" />
                  熱身組
                </button>
              )}
              <button
                type="button"
                onClick={() => onReplaceExercise(safeIdx)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold bg-white dark:bg-[#22252E] text-[#4E5968] dark:text-[#9CA3AF] transition-transform duration-150 active:scale-[0.97] cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                替換
              </button>
              <button
                type="button"
                onClick={() => {
                  onRemoveExercise(safeIdx);
                  selectExerciseIndex(Math.max(0, safeIdx - 1));
                }}
                aria-label="移除此動作"
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-bold bg-white dark:bg-[#22252E] text-[#6B7684] dark:text-[#9CA3AF] hover:text-red-500 transition-transform duration-150 active:scale-[0.97] cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Expandable Exercise Demo & Instructions */}
            <AnimatePresence initial={false}>
              {showDemo && (
                <motion.div
                  key="focus-demo"
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={EXPAND_TRANSITION}
                  className="overflow-hidden"
                >
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-1">
                    <ExerciseDemoPlayer exercise={currentItem.exercise} />
                    <div className="p-5 rounded-[20px] bg-white dark:bg-[#22252E] space-y-3">
                      <span className="text-xs font-bold text-[#0066FF] dark:text-[#4096FF] block">
                        動作要領 · {currentItem.exercise.equipment}
                      </span>
                      <ol className="space-y-2.5 text-xs sm:text-sm text-[#333D4B] dark:text-[#D1D5DB]">
                        {currentItem.exercise.instructions.map((step, idx) => (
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
                </motion.div>
              )}
            </AnimatePresence>

            {/* Focused Active Set Input Stage */}
            {activeSet && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-extrabold text-[#191F28] dark:text-[#F3F4F6] font-mono tabular-nums">
                    {activeSet.isWarmup
                      ? 'WARMUP 熱身組'
                      : `第 ${activeWorkingIdx + 1} 組 / 共 ${currentWorkingSets.length} 組`}
                    <span className="text-xs font-semibold text-[#6B7684] dark:text-[#9CA3AF] ml-2">
                      目標 {currentItem.targetRepsRange} 下
                    </span>
                  </span>

                  {activePrevSet && !activeSet.isWarmup && (
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateSet(safeIdx, activeSet.id, {
                          weightKg: activePrevSet.weightKg,
                          reps: activePrevSet.reps,
                        })
                      }
                      className="px-3 py-1 rounded-full text-xs font-mono tabular-nums font-bold bg-white dark:bg-[#22252E] text-[#0066FF] dark:text-[#4096FF] transition-transform duration-150 active:scale-[0.97] cursor-pointer"
                    >
                      帶入上次 {activePrevSet.weightKg}kg × {activePrevSet.reps}
                    </button>
                  )}
                </div>

                {/* Weight & Reps Large Native Input Controls */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-4 rounded-[22px] bg-white dark:bg-[#22252E] space-y-2.5">
                    <span className="text-xs font-bold text-[#6B7684] dark:text-[#9CA3AF] block text-center">
                      重量 (kg)
                    </span>
                    <div className="flex items-center justify-between gap-1">
                      <button
                        type="button"
                        aria-label="減少 2.5 公斤"
                        onClick={() =>
                          onUpdateSet(safeIdx, activeSet.id, {
                            weightKg: Math.max(0, activeSet.weightKg - 2.5),
                          })
                        }
                        className="w-9 h-9 rounded-full bg-[#F4F6F8] dark:bg-[#181A20] text-[#191F28] dark:text-[#F3F4F6] flex items-center justify-center transition-transform active:scale-90 cursor-pointer shrink-0"
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                      <input
                        type="number"
                        min={0}
                        step="any"
                        aria-label="目前組重量"
                        value={activeSet.weightKg}
                        onChange={(e) =>
                          onUpdateSet(safeIdx, activeSet.id, {
                            weightKg: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        className="w-full min-w-0 text-center bg-transparent text-2xl font-mono tabular-nums font-extrabold text-[#191F28] dark:text-[#F3F4F6] focus:outline-none"
                      />
                      <button
                        type="button"
                        aria-label="增加 2.5 公斤"
                        onClick={() =>
                          onUpdateSet(safeIdx, activeSet.id, {
                            weightKg: activeSet.weightKg + 2.5,
                          })
                        }
                        className="w-9 h-9 rounded-full bg-[#F4F6F8] dark:bg-[#181A20] text-[#191F28] dark:text-[#F3F4F6] flex items-center justify-center transition-transform active:scale-90 cursor-pointer shrink-0"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="p-4 rounded-[22px] bg-white dark:bg-[#22252E] space-y-2.5">
                    <span className="text-xs font-bold text-[#6B7684] dark:text-[#9CA3AF] block text-center">
                      次數 (下)
                    </span>
                    <div className="flex items-center justify-between gap-1">
                      <button
                        type="button"
                        aria-label="減少 1 下"
                        onClick={() =>
                          onUpdateSet(safeIdx, activeSet.id, {
                            reps: Math.max(1, activeSet.reps - 1),
                          })
                        }
                        className="w-9 h-9 rounded-full bg-[#F4F6F8] dark:bg-[#181A20] text-[#191F28] dark:text-[#F3F4F6] flex items-center justify-center transition-transform active:scale-90 cursor-pointer shrink-0"
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                      <input
                        type="number"
                        min={1}
                        step={1}
                        aria-label="目前組次數"
                        value={activeSet.reps}
                        onChange={(e) =>
                          onUpdateSet(safeIdx, activeSet.id, {
                            reps: Math.max(1, Number(e.target.value) || 1),
                          })
                        }
                        className="w-full min-w-0 text-center bg-transparent text-2xl font-mono tabular-nums font-extrabold text-[#191F28] dark:text-[#F3F4F6] focus:outline-none"
                      />
                      <button
                        type="button"
                        aria-label="增加 1 下"
                        onClick={() =>
                          onUpdateSet(safeIdx, activeSet.id, {
                            reps: activeSet.reps + 1,
                          })
                        }
                        className="w-9 h-9 rounded-full bg-[#F4F6F8] dark:bg-[#181A20] text-[#191F28] dark:text-[#F3F4F6] flex items-center justify-center transition-transform active:scale-90 cursor-pointer shrink-0"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Big Electric Blue Pill CTA: 完成這組 / 下一個動作 */}
                {isCurrentExerciseAllDone && hasNextExercise ? (
                  <button
                    type="button"
                    onClick={() => selectExerciseIndex(safeIdx + 1)}
                    className="w-full py-4 px-6 rounded-full text-base font-extrabold bg-[#00C853] hover:bg-[#00B248] text-white inline-flex items-center justify-center gap-2 transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer"
                  >
                    <span>本動作已完成 · 下一個動作</span>
                    <ArrowRight className="w-5 h-5" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleCompleteActiveSet}
                    className={`w-full py-4 px-6 rounded-full text-base font-extrabold inline-flex items-center justify-center gap-2 transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer ${
                      activeSet.completed
                        ? 'bg-[#00C853] text-white'
                        : 'bg-[#0066FF] dark:bg-[#1677FF] hover:bg-[#0052CC] text-white'
                    }`}
                  >
                    <Check className="w-5 h-5" strokeWidth={2.6} />
                    <span>{activeSet.completed ? '已完成這組（點擊取消）' : '完成這組'}</span>
                  </button>
                )}
              </div>
            )}

            {/* Spacious Borderless Set List for Current Exercise */}
            <div className="pt-2 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#6B7684] dark:text-[#9CA3AF]">
                  全部組數
                </span>
                <button
                  type="button"
                  onClick={() => onAddSet(safeIdx)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-bold bg-white dark:bg-[#22252E] text-[#0066FF] dark:text-[#4096FF] transition-transform duration-150 active:scale-[0.97] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  新增一組
                </button>
              </div>

              <div className="space-y-2.5">
                {(() => {
                  let workCounter = 0;
                  return currentItem.sets.map((s) => {
                    const isWarmup = Boolean(s.isWarmup);
                    const wNum = isWarmup ? -1 : ++workCounter;
                    const isSelected = activeSet?.id === s.id;
                    return (
                      <div
                        key={s.id}
                        onClick={() => setSelectedSetId(s.id)}
                        className={`px-4 py-3 rounded-full flex items-center justify-between gap-3 cursor-pointer transition-[background-color,box-shadow] ${
                          isSelected
                            ? 'bg-white dark:bg-[#22252E] ring-2 ring-[#0066FF] dark:ring-[#1677FF]'
                            : s.completed
                              ? 'bg-[#00C853]/12'
                              : 'bg-white/75 dark:bg-[#22252E]/65 hover:bg-white dark:hover:bg-[#22252E]'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className={`text-xs font-mono tabular-nums font-bold ${
                              isWarmup
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-[#6B7684] dark:text-[#9CA3AF]'
                            }`}
                          >
                            {isWarmup ? '暖身' : `第 ${wNum} 組`}
                          </span>
                          <span className="text-sm font-mono tabular-nums font-extrabold text-[#191F28] dark:text-[#F3F4F6]">
                            {s.weightKg} kg × {s.reps}
                          </span>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onToggleSetComplete(safeIdx, s.id);
                            }}
                            aria-label={s.completed ? '取消完成' : '標記完成'}
                            className={`w-8 h-8 rounded-full flex items-center justify-center transition-transform active:scale-90 cursor-pointer ${
                              s.completed
                                ? 'bg-[#00C853] text-white'
                                : 'bg-[#F4F6F8] dark:bg-[#181A20] text-[#8B95A1]'
                            }`}
                          >
                            <Check className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            disabled={!isWarmup && currentWorkingSets.length <= 1}
                            onClick={(e) => {
                              e.stopPropagation();
                              onDeleteSet(safeIdx, s.id);
                            }}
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
          </section>
        </div>
      ) : (
        /* Overview List Mode (Zero Nested Boxes) */
        <div className="space-y-4">
          {session.items.map((item, idx) => (
            <WorkoutExerciseCard
              key={`${item.exercise.id}-${idx}`}
              item={item}
              index={idx}
              isExpanded={expandedExerciseIds.includes(item.exercise.id)}
              previousSets={previousSetsMap[item.exercise.id]}
              onToggleExpand={() => onToggleExpand(item.exercise.id)}
              onAnalyzePose={onAnalyzePose}
              onReplaceExercise={() => onReplaceExercise(idx)}
              onRemoveExercise={() => onRemoveExercise(idx)}
              onUpdateSet={(setId, patch) => onUpdateSet(idx, setId, patch)}
              onToggleSetComplete={(setId) => onToggleSetComplete(idx, setId)}
              onAddSet={() => onAddSet(idx)}
              onDeleteSet={(setId) => onDeleteSet(idx, setId)}
              onOpenPlateCalculator={() => onOpenPlateCalculator(idx)}
              onGenerateWarmupSets={() => onGenerateWarmupSets(idx)}
            />
          ))}
        </div>
      )}

      {/* Bottom Action Capsules */}
      <div className="grid grid-cols-2 gap-3 pt-2">
        <button
          type="button"
          onClick={onAddExercise}
          className="inline-flex items-center justify-center gap-2 py-3.5 px-5 rounded-full text-sm font-bold bg-[#333D4B] dark:bg-[#22252E] hover:bg-[#191F28] dark:hover:bg-[#2A2E39] text-white transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          新增動作
        </button>

        <button
          type="button"
          disabled={isSaving || session.items.length === 0}
          onClick={onFinishWorkout}
          className="inline-flex items-center justify-center gap-2 py-3.5 px-5 rounded-full text-sm font-bold bg-[#0066FF] dark:bg-[#1677FF] hover:bg-[#0052CC] text-white disabled:opacity-50 transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer"
        >
          <Save className="w-4 h-4" />
          {isSaving ? '儲存中...' : '完成並儲存'}
        </button>
      </div>
    </div>
  );
}
