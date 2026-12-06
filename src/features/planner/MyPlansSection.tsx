import { useState } from 'react';
import {
  Check,
  Copy,
  Edit3,
  Play,
  Plus,
  SlidersHorizontal,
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
      {/* Section Title */}
      <div className="flex items-center justify-between px-1">
        <div className="flex items-baseline gap-2.5">
          <h3 className="text-lg font-extrabold text-[#191F28] dark:text-[#F3F4F6] tracking-tight">
            我的課表
          </h3>
          <span className="text-xs font-mono tabular-nums font-bold text-[#6B7684] dark:text-[#9CA3AF]">
            {plans.length} 套
          </span>
        </div>
        <button
          type="button"
          onClick={onOpenAiGenerator}
          className="inline-flex items-center gap-1 px-4 py-2 rounded-full text-xs font-bold text-[#0066FF] dark:text-[#4096FF] bg-[#EFF6FF] dark:bg-[#1677FF]/15 hover:bg-blue-100 dark:hover:bg-[#1677FF]/25 transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          新課表
        </button>
      </div>

      {/* Plans List */}
      {plans.length === 0 ? (
        <div className="p-6 rounded-[24px] bg-[#F4F6F8] dark:bg-[#181A20] text-center">
          <p className="text-sm font-semibold text-[#6B7684] dark:text-[#9CA3AF]">
            尚未建立週課表，點擊上方「AI 調整／生成課表」立即排課。
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {plans.map((plan) => {
            const isActive = activePlan?.id === plan.id;
            const isRenaming = renamingId === plan.id;

            return (
              <div
                key={plan.id}
                className="rounded-[24px] bg-[#F4F6F8] dark:bg-[#181A20] p-5 sm:p-6 space-y-5"
              >
                {/* Plan Card Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0 flex-1 space-y-1">
                    {isRenaming ? (
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={renameDraft}
                          autoFocus
                          onChange={(e) => setRenameDraft(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') commitRename(plan.id);
                            if (e.key === 'Escape') setRenamingId(null);
                          }}
                          className="flex-1 min-w-0 px-4 py-2 rounded-full bg-white dark:bg-[#22252E] text-sm font-bold text-[#191F28] dark:text-[#F3F4F6] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
                        />
                        <button
                          type="button"
                          onClick={() => commitRename(plan.id)}
                          aria-label="儲存課表名稱"
                          className="w-9 h-9 rounded-full bg-[#0066FF] dark:bg-[#1677FF] text-white flex items-center justify-center transition-transform active:scale-95 cursor-pointer shrink-0"
                        >
                          <Check className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onSelectPlan(plan.id)}
                        className="text-left w-full group cursor-pointer space-y-1"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="text-base sm:text-lg font-extrabold text-[#191F28] dark:text-[#F3F4F6] group-hover:text-[#0066FF] dark:group-hover:text-[#4096FF] transition-colors truncate">
                            {plan.name}
                          </h4>
                          {isActive && (
                            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#0066FF] dark:bg-[#1677FF] text-white shrink-0">
                              使用中
                            </span>
                          )}
                        </div>
                        <p className="text-xs font-semibold text-[#6B7684] dark:text-[#9CA3AF]">
                          <span className="font-mono tabular-nums font-bold text-[#333D4B] dark:text-[#E5E7EB]">
                            每週 {plan.days.length} 天
                          </span>{' '}
                          · {GOAL_PRESCRIPTIONS[plan.goal].label} ·{' '}
                          {ENVIRONMENT_LABELS[plan.environment]} ·{' '}
                          <span className="font-mono tabular-nums font-bold">
                            {plan.sessionDurationMin} 分鐘
                          </span>
                        </p>
                      </button>
                    )}
                  </div>

                  {/* Plan Management Action Pills */}
                  <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                    {!isActive && (
                      <button
                        type="button"
                        onClick={() => onSelectPlan(plan.id)}
                        className="px-3.5 py-2 rounded-full text-xs font-bold bg-white dark:bg-[#22252E] text-[#0066FF] dark:text-[#4096FF] transition-transform duration-150 active:scale-[0.97] cursor-pointer"
                      >
                        啟用
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => startRename(plan)}
                      title="重新命名課表"
                      aria-label={`重新命名 ${plan.name}`}
                      className="w-9 h-9 rounded-full bg-white dark:bg-[#22252E] text-[#4E5968] dark:text-[#9CA3AF] hover:text-[#191F28] dark:hover:text-[#F3F4F6] flex items-center justify-center transition-transform duration-150 active:scale-[0.95] cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDuplicatePlan(plan.id)}
                      title="複製課表"
                      aria-label={`複製 ${plan.name}`}
                      className="w-9 h-9 rounded-full bg-white dark:bg-[#22252E] text-[#4E5968] dark:text-[#9CA3AF] hover:text-[#191F28] dark:hover:text-[#F3F4F6] flex items-center justify-center transition-transform duration-150 active:scale-[0.95] cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeletePlan(plan.id)}
                      title="刪除課表"
                      aria-label={`刪除 ${plan.name}`}
                      className="w-9 h-9 rounded-full bg-white dark:bg-[#22252E] text-[#6B7684] dark:text-[#9CA3AF] hover:text-red-500 flex items-center justify-center transition-transform duration-150 active:scale-[0.95] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Active Plan Days — Spacious Vertical List (No Nested Grid Boxes) */}
                {isActive && (
                  <div className="space-y-4 pt-1">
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
                          className="p-4 sm:p-5 rounded-[20px] bg-white dark:bg-[#22252E] flex flex-col sm:flex-row sm:items-center justify-between gap-3.5"
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-mono tabular-nums font-extrabold text-[#0066FF] dark:text-[#4096FF]">
                                DAY {day.dayNumber}
                              </span>
                              <span className="text-xs font-mono tabular-nums font-bold text-[#6B7684] dark:text-[#9CA3AF]">
                                {day.exercises.length} 動作
                              </span>
                            </div>
                            <p className="text-base font-extrabold text-[#191F28] dark:text-[#F3F4F6] truncate">
                              {day.title}
                            </p>
                            <p className="text-xs font-medium text-[#6B7684] dark:text-[#9CA3AF] truncate">
                              {previewNames || '尚無動作'}
                            </p>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => onEditDay(plan, day)}
                              className="inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-full text-xs font-bold bg-[#F4F6F8] dark:bg-[#181A20] text-[#333D4B] dark:text-[#E5E7EB] transition-transform duration-150 active:scale-[0.97] cursor-pointer"
                            >
                              <SlidersHorizontal className="w-3.5 h-3.5" />
                              編輯
                            </button>
                            <button
                              type="button"
                              disabled={day.exercises.length === 0}
                              onClick={() => onStartDayWorkout(plan, day)}
                              className="inline-flex items-center justify-center gap-1.5 py-2.5 px-5 rounded-full text-xs font-bold bg-[#0066FF] dark:bg-[#1677FF] hover:bg-[#0052CC] text-white disabled:opacity-40 transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer"
                            >
                              <Play className="w-3.5 h-3.5 fill-current" />
                              開始
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
