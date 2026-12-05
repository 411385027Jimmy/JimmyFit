import { useState } from 'react';
import {
  Check,
  ChevronRight,
  Copy,
  Edit3,
  Play,
  Plus,
  SlidersHorizontal,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type {
  Exercise,
  WorkoutPlan,
  WorkoutPlanDay,
} from '../../types/fitness';
import { ENVIRONMENT_LABELS, GOAL_PRESCRIPTIONS } from './types';

export interface MyPlansSectionProps {
  plans: WorkoutPlan[];
  activePlanId: string | null;
  exerciseMap: Map<string, Exercise>;
  onSelectPlan: (planId: string) => void;
  onRenamePlan: (planId: string, nextName: string) => void;
  onDuplicatePlan: (planId: string) => void;
  onDeletePlan: (planId: string) => void;
  onOpenAiGenerator: () => void;
  onOpenQuickFreeWorkout: () => void;
  onEditDay: (plan: WorkoutPlan, day: WorkoutPlanDay) => void;
  onStartDayWorkout: (plan: WorkoutPlan, day: WorkoutPlanDay) => void;
}

export function MyPlansSection({
  plans,
  activePlanId,
  exerciseMap,
  onSelectPlan,
  onRenamePlan,
  onDuplicatePlan,
  onDeletePlan,
  onOpenAiGenerator,
  onOpenQuickFreeWorkout,
  onEditDay,
  onStartDayWorkout,
}: MyPlansSectionProps) {
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');

  const activePlan =
    plans.find((p) => p.id === activePlanId) ?? plans[0] ?? null;

  const startRename = (plan: WorkoutPlan) => {
    setRenamingId(plan.id);
    setRenameDraft(plan.name);
  };

  const commitRename = (planId: string) => {
    const trimmed = renameDraft.trim();
    if (trimmed) {
      onRenamePlan(planId, trimmed);
    }
    setRenamingId(null);
  };

  return (
    <section className="space-y-4">
      {/* Central Gymwork-style "Create AI Plan" Callout Card */}
      <button
        type="button"
        onClick={onOpenAiGenerator}
        className="w-full p-5 sm:p-6 rounded-xl bg-[#F4F6F8] hover:bg-[#EDF1F7] transition-[transform,background-color] duration-150 active:scale-[0.98] text-center space-y-2.5 cursor-pointer"
      >
        <div className="w-11 h-11 mx-auto rounded-xl bg-[#0066FF] text-white flex items-center justify-center">
          <Sparkles className="w-5 h-5" />
        </div>
        <p className="text-base sm:text-lg font-bold text-[#191F28] tracking-tight">
          「幫我建立專屬個人化課表」
        </p>
        <div className="inline-flex items-center gap-1 text-xs font-semibold text-[#0066FF]">
          <span>建立 AI 課表</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </div>
      </button>

      {/* Section Title: My Plans */}
      <div className="flex items-center justify-between pt-1">
        <div className="flex items-baseline gap-2">
          <h3 className="text-lg font-bold text-[#191F28] tracking-tight">
            我的課表
          </h3>
          <span className="text-xs font-mono tabular-nums font-semibold text-[#6B7684]">
            {plans.length} 套
          </span>
        </div>
        <button
          type="button"
          onClick={onOpenAiGenerator}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold text-[#0066FF] bg-[#EFF6FF] hover:bg-blue-100 transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          新課表
        </button>
      </div>

      {/* Plans List */}
      {plans.length === 0 ? (
        <div className="p-6 rounded-xl bg-[#F4F6F8] text-center space-y-2">
          <p className="text-sm font-semibold text-[#4E5968]">
            尚未建立週課表，點擊上方「建立 AI 課表」立即排定每週訓練計畫。
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {plans.map((plan) => {
            const isActive = activePlan?.id === plan.id;
            const isRenaming = renamingId === plan.id;

            return (
              <div
                key={plan.id}
                className={`rounded-xl bg-[#F4F6F8] border transition-colors overflow-hidden ${
                  isActive ? 'border-[#0066FF]' : 'border-transparent'
                }`}
              >
                {/* Plan Card Header */}
                <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0 flex-1 space-y-1">
                    {isRenaming ? (
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={renameDraft}
                          autoFocus
                          onChange={(e) => setRenameDraft(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') commitRename(plan.id);
                            if (e.key === 'Escape') setRenamingId(null);
                          }}
                          className="flex-1 min-w-0 px-2.5 py-1 rounded-lg bg-white border border-[#0066FF] text-sm font-bold text-[#191F28] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => commitRename(plan.id)}
                          aria-label="儲存課表名稱"
                          className="p-1.5 rounded-lg bg-[#0066FF] text-white transition-transform duration-150 active:scale-[0.97] cursor-pointer"
                        >
                          <Check className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onSelectPlan(plan.id)}
                        className="text-left w-full group cursor-pointer"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="text-base font-bold text-[#191F28] group-hover:text-[#0066FF] transition-colors truncate">
                            {plan.name}
                          </h4>
                          {isActive && (
                            <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-[#0066FF] text-white shrink-0">
                              使用中
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#6B7684] mt-0.5">
                          <span className="font-mono tabular-nums font-semibold text-[#333D4B]">
                            每週 {plan.days.length} 天
                          </span>{' '}
                          · {GOAL_PRESCRIPTIONS[plan.goal].label} ·{' '}
                          {ENVIRONMENT_LABELS[plan.environment]} ·{' '}
                          <span className="font-mono tabular-nums">
                            {plan.sessionDurationMin} 分鐘
                          </span>
                        </p>
                      </button>
                    )}
                  </div>

                  {/* Plan Management Actions */}
                  <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                    {!isActive && (
                      <button
                        type="button"
                        onClick={() => onSelectPlan(plan.id)}
                        className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-white hover:bg-[#EFF6FF] text-[#0066FF] transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer"
                      >
                        設為啟用
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => startRename(plan)}
                      title="重新命名課表"
                      aria-label={`重新命名 ${plan.name}`}
                      className="p-2 rounded-lg bg-white hover:bg-[#EDF1F7] text-[#4E5968] hover:text-[#191F28] transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDuplicatePlan(plan.id)}
                      title="複製課表"
                      aria-label={`複製 ${plan.name}`}
                      className="p-2 rounded-lg bg-white hover:bg-[#EDF1F7] text-[#4E5968] hover:text-[#191F28] transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeletePlan(plan.id)}
                      title="刪除課表"
                      aria-label={`刪除 ${plan.name}`}
                      className="p-2 rounded-lg bg-white hover:bg-red-50 text-[#6B7684] hover:text-red-600 transition-[transform,background-color,color] duration-150 active:scale-[0.97] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Active Plan Days List */}
                {isActive && (
                  <div className="px-4 pb-4 pt-2 border-t border-[#E5E8EB] bg-white space-y-2">
                    <p className="text-[11px] font-semibold text-[#6B7684]">
                      點擊任一訓練日即可調整動作順序、組數、次數與休息時間
                    </p>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                      {plan.days.map((day) => {
                        const previewNames = day.exercises
                          .slice(0, 3)
                          .map(
                            (e) =>
                              exerciseMap
                                .get(e.exerciseId)
                                ?.name.split(' (')[0] ?? e.exerciseId,
                          )
                          .join(' · ');
                        return (
                          <div
                            key={day.id}
                            className="p-3.5 rounded-xl bg-[#F4F6F8] flex flex-col justify-between gap-3"
                          >
                            <div className="space-y-1">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-mono tabular-nums font-bold text-[#0066FF]">
                                  DAY {day.dayNumber}
                                </span>
                                <span className="text-[11px] font-mono tabular-nums text-[#6B7684]">
                                  {day.exercises.length} 動作
                                </span>
                              </div>
                              <p className="text-sm font-bold text-[#191F28] truncate">
                                {day.title}
                              </p>
                              <p className="text-xs text-[#6B7684] truncate">
                                {previewNames || '尚無動作'}
                              </p>
                            </div>

                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => onEditDay(plan, day)}
                                className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-semibold bg-white hover:bg-[#EDF1F7] text-[#333D4B] transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer"
                              >
                                <SlidersHorizontal className="w-3.5 h-3.5" />
                                編輯課表
                              </button>
                              <button
                                type="button"
                                disabled={day.exercises.length === 0}
                                onClick={() => onStartDayWorkout(plan, day)}
                                className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-semibold bg-[#0066FF] hover:bg-[#0052CC] text-white disabled:opacity-40 transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer"
                              >
                                <Play className="w-3.5 h-3.5 fill-current" />
                                開始訓練
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Gymwork Dual Action Bar: Free Workout (Charcoal) + AI Custom Workout (Electric Blue) */}
      <div className="grid grid-cols-2 gap-3 pt-1">
        <button
          type="button"
          onClick={onOpenQuickFreeWorkout}
          className="py-3 px-4 rounded-xl text-sm font-bold bg-[#333D4B] hover:bg-[#191F28] text-white transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer"
        >
          自由訓練
        </button>
        <button
          type="button"
          onClick={onOpenAiGenerator}
          className="inline-flex items-center justify-center gap-1.5 py-3 px-4 rounded-xl text-sm font-bold bg-[#0066FF] hover:bg-[#0052CC] text-white transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer"
        >
          <Sparkles className="w-4 h-4" />
          AI 客製化運動
        </button>
      </div>
    </section>
  );
}
