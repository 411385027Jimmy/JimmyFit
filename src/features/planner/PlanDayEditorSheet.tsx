import { useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import {
  ArrowDown,
  ArrowUp,
  Play,
  Plus,
  Timer,
  Trash2,
  X,
} from 'lucide-react';
import { BottomSheetFrame } from '../../components/BottomSheet';
import type {
  Exercise,
  PlanDayExercise,
  WorkoutPlan,
  WorkoutPlanDay,
} from '../../types/fitness';
import { ExercisePickerModal } from './ExercisePickerModal';
import { GOAL_PRESCRIPTIONS } from './types';

export interface PlanDayEditorSheetProps {
  plan: WorkoutPlan;
  day: WorkoutPlanDay;
  allExercises: Exercise[];
  exerciseMap: Map<string, Exercise>;
  onUpdateDay: (updatedDay: WorkoutPlanDay) => void;
  onStartDayWorkout: (day: WorkoutPlanDay) => void;
  onClose: () => void;
}

export function PlanDayEditorSheet({
  plan,
  day,
  allExercises,
  exerciseMap,
  onUpdateDay,
  onStartDayWorkout,
  onClose,
}: PlanDayEditorSheetProps) {
  const [pickerOpen, setPickerOpen] = useState(false);

  const handleTitleChange = (title: string) => {
    onUpdateDay({ ...day, title });
  };

  const handleMoveExercise = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= day.exercises.length) return;
    const next = [...day.exercises];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    onUpdateDay({ ...day, exercises: next });
  };

  const handleDeleteExercise = (entryId: string) => {
    onUpdateDay({
      ...day,
      exercises: day.exercises.filter((item) => item.id !== entryId),
    });
  };

  const handlePatchExercise = (
    entryId: string,
    patch: Partial<PlanDayExercise>,
  ) => {
    onUpdateDay({
      ...day,
      exercises: day.exercises.map((item) =>
        item.id === entryId ? { ...item, ...patch } : item,
      ),
    });
  };

  const handleAddExercise = (exercise: Exercise) => {
    const prescription = GOAL_PRESCRIPTIONS[plan.goal];
    const isIso = exercise.archetype === 'ISOLATION';
    const newEntry: PlanDayExercise = {
      id: `pde-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      exerciseId: exercise.id,
      targetSets: isIso
        ? prescription.isolationSets
        : prescription.compoundSets,
      targetRepsRange: isIso
        ? prescription.isolationRepsRange
        : prescription.compoundRepsRange,
      defaultReps: isIso
        ? prescription.isolationDefaultReps
        : prescription.compoundDefaultReps,
      restSeconds: isIso
        ? prescription.isolationRestSeconds
        : prescription.compoundRestSeconds,
    };
    onUpdateDay({
      ...day,
      exercises: [...day.exercises, newEntry],
    });
    setPickerOpen(false);
  };

  return (
    <>
      <BottomSheetFrame
        onClose={onClose}
        ariaLabel={`編輯 Day ${day.dayNumber} 課表`}
        maxWidthClass="sm:max-w-2xl"
      >
        {/* Header */}
        <div className="px-6 pt-5 pb-3 flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-mono tabular-nums font-bold text-[#0066FF] dark:text-[#4096FF]">
              {plan.name} · DAY {day.dayNumber}
            </p>
            <input
              type="text"
              value={day.title}
              onChange={(e) => handleTitleChange(e.target.value)}
              aria-label="訓練日名稱"
              className="mt-0.5 w-full text-lg font-extrabold text-[#191F28] dark:text-[#F3F4F6] bg-transparent focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="關閉單日課表編輯"
            className="w-9 h-9 rounded-full bg-[#F4F6F8] dark:bg-[#22252E] text-[#6B7684] dark:text-[#9CA3AF] flex items-center justify-center transition-transform active:scale-95 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Exercise Rows */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-6 pt-2 space-y-4 bg-white dark:bg-[#181A20]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono tabular-nums font-bold text-[#6B7684] dark:text-[#9CA3AF]">
              共 {day.exercises.length} 個動作
            </span>
            <button
              type="button"
              onClick={() => setPickerOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold bg-[#EFF6FF] dark:bg-[#1677FF]/20 text-[#0066FF] dark:text-[#4096FF] transition-transform duration-150 active:scale-[0.97] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              新增動作
            </button>
          </div>

          {day.exercises.length === 0 ? (
            <div className="p-8 rounded-[24px] bg-[#F4F6F8] dark:bg-[#22252E] text-center space-y-3">
              <p className="text-sm font-bold text-[#4E5968] dark:text-[#9CA3AF]">
                尚未安排動作
              </p>
              <button
                type="button"
                onClick={() => setPickerOpen(true)}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full text-xs font-bold bg-[#0066FF] dark:bg-[#1677FF] text-white transition-transform active:scale-95 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                挑選動作加入
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {day.exercises.map((entry, idx) => {
                const ex = exerciseMap.get(entry.exerciseId);
                return (
                  <div
                    key={entry.id}
                    className="p-4 sm:p-5 rounded-[22px] bg-[#F4F6F8] dark:bg-[#22252E] space-y-3.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-7 h-7 rounded-full bg-white dark:bg-[#181A20] text-[#191F28] dark:text-[#F3F4F6] font-mono tabular-nums text-xs font-extrabold flex items-center justify-center shrink-0">
                          {idx + 1}
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-extrabold text-[#191F28] dark:text-[#F3F4F6] truncate">
                            {ex?.name ?? entry.exerciseId}
                          </p>
                          {ex && (
                            <p className="text-[11px] font-semibold text-[#6B7684] dark:text-[#9CA3AF] truncate">
                              {ex.muscleGroup} · {ex.equipment}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => handleMoveExercise(idx, -1)}
                          aria-label="上移動作"
                          className="w-8 h-8 rounded-full bg-white dark:bg-[#181A20] text-[#4E5968] dark:text-[#9CA3AF] disabled:opacity-30 flex items-center justify-center transition-transform active:scale-95 cursor-pointer"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === day.exercises.length - 1}
                          onClick={() => handleMoveExercise(idx, 1)}
                          aria-label="下移動作"
                          className="w-8 h-8 rounded-full bg-white dark:bg-[#181A20] text-[#4E5968] dark:text-[#9CA3AF] disabled:opacity-30 flex items-center justify-center transition-transform active:scale-95 cursor-pointer"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteExercise(entry.id)}
                          aria-label="刪除動作"
                          className="w-8 h-8 rounded-full bg-white dark:bg-[#181A20] text-[#6B7684] hover:text-red-500 flex items-center justify-center transition-transform active:scale-95 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2.5">
                      <label className="bg-white dark:bg-[#181A20] rounded-[16px] px-3 py-2.5 space-y-1">
                        <span className="text-[10px] font-bold text-[#6B7684] dark:text-[#9CA3AF] block">
                          組數
                        </span>
                        <div className="flex items-center gap-1">
                          <input
                            type="number"
                            min={1}
                            max={12}
                            value={entry.targetSets}
                            onChange={(e) =>
                              handlePatchExercise(entry.id, {
                                targetSets: Math.max(
                                  1,
                                  Math.min(12, Number(e.target.value) || 1),
                                ),
                              })
                            }
                            className="w-full text-sm font-mono tabular-nums font-extrabold text-[#191F28] dark:text-[#F3F4F6] bg-transparent focus:outline-none"
                          />
                          <span className="text-[11px] text-[#6B7684] shrink-0">
                            組
                          </span>
                        </div>
                      </label>

                      <label className="bg-white dark:bg-[#181A20] rounded-[16px] px-3 py-2.5 space-y-1">
                        <span className="text-[10px] font-bold text-[#6B7684] dark:text-[#9CA3AF] block">
                          次數
                        </span>
                        <div className="flex items-center gap-1">
                          <input
                            type="number"
                            min={1}
                            max={50}
                            value={entry.defaultReps}
                            onChange={(e) => {
                              const reps = Math.max(
                                1,
                                Math.min(50, Number(e.target.value) || 1),
                              );
                              handlePatchExercise(entry.id, {
                                defaultReps: reps,
                                targetRepsRange: `${Math.max(1, reps - 2)}–${reps + 2}`,
                              });
                            }}
                            className="w-full text-sm font-mono tabular-nums font-extrabold text-[#191F28] dark:text-[#F3F4F6] bg-transparent focus:outline-none"
                          />
                          <span className="text-[11px] text-[#6B7684] shrink-0">
                            下
                          </span>
                        </div>
                      </label>

                      <label className="bg-white dark:bg-[#181A20] rounded-[16px] px-3 py-2.5 space-y-1">
                        <span className="text-[10px] font-bold text-[#6B7684] dark:text-[#9CA3AF] flex items-center gap-1">
                          <Timer className="w-3 h-3 text-[#0066FF] dark:text-[#4096FF]" />
                          休息
                        </span>
                        <div className="flex items-center gap-1">
                          <input
                            type="number"
                            min={15}
                            max={300}
                            step={15}
                            value={entry.restSeconds}
                            onChange={(e) =>
                              handlePatchExercise(entry.id, {
                                restSeconds: Math.max(
                                  15,
                                  Math.min(300, Number(e.target.value) || 60),
                                ),
                              })
                            }
                            className="w-full text-sm font-mono tabular-nums font-extrabold text-[#191F28] dark:text-[#F3F4F6] bg-transparent focus:outline-none"
                          />
                          <span className="text-[11px] font-mono text-[#6B7684] shrink-0">
                            s
                          </span>
                        </div>
                      </label>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-white dark:bg-[#181A20] flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-3 rounded-full text-xs font-bold bg-[#F4F6F8] dark:bg-[#22252E] text-[#4E5968] dark:text-[#D1D5DB] transition-transform active:scale-[0.97] cursor-pointer"
          >
            完成編輯
          </button>

          <button
            type="button"
            disabled={day.exercises.length === 0}
            onClick={() => {
              onStartDayWorkout(day);
              onClose();
            }}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-5 py-3 rounded-full text-sm font-extrabold bg-[#0066FF] dark:bg-[#1677FF] hover:bg-[#0052CC] text-white disabled:opacity-40 transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
            開始此日訓練
          </button>
        </div>
      </BottomSheetFrame>

      {/* Nested Exercise Picker Sheet for adding exercises to this day */}
      <AnimatePresence>
        {pickerOpen && (
          <ExercisePickerModal
            key="day-editor-exercise-picker"
            mode="add"
            exercises={allExercises}
            excludedIds={day.exercises.map((e) => e.exerciseId)}
            onSelect={handleAddExercise}
            onClose={() => setPickerOpen(false)}
          />
        )}
      </AnimatePresence>
    </>
  );
}
