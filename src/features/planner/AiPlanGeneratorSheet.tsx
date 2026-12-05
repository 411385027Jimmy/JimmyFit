import { useState } from 'react';
import { Sparkles, X } from 'lucide-react';
import { BottomSheetFrame } from '../../components/BottomSheet';
import type {
  ExperienceLevel,
  MuscleFocusTag,
  UserProfile,
} from '../../types/fitness';
import {
  EXPERIENCE_LABELS,
  MUSCLE_FOCUS_TAGS,
  formatDurationLabel,
  type AiPlanGeneratorInput,
} from './planGenerator';
import {
  ENVIRONMENT_LABELS,
  GOAL_PRESCRIPTIONS,
  type TrainingEnvironment,
  type TrainingGoal,
} from './types';

export interface AiPlanGeneratorSheetProps {
  userProfile: UserProfile | null;
  onGenerate: (input: AiPlanGeneratorInput) => void;
  onClose: () => void;
}

const GOALS: TrainingGoal[] = ['hypertrophy', 'strength', 'fat_loss'];
const EXPERIENCES: ExperienceLevel[] = ['beginner', 'intermediate', 'advanced'];
const ENVIRONMENTS: TrainingEnvironment[] = [
  'full_gym',
  'dumbbell_only',
  'bodyweight',
];
const DAYS_OPTIONS = [2, 3, 4, 5, 6] as const;
const DURATION_TICKS = [30, 60, 90, 120, 150] as const;

export function AiPlanGeneratorSheet({
  userProfile,
  onGenerate,
  onClose,
}: AiPlanGeneratorSheetProps) {
  const [customName, setCustomName] = useState('');
  const [goal, setGoal] = useState<TrainingGoal>(
    userProfile?.goal ?? 'hypertrophy',
  );
  const [experienceLevel, setExperienceLevel] = useState<ExperienceLevel>(
    userProfile?.experienceLevel ?? 'intermediate',
  );
  const [daysPerWeek, setDaysPerWeek] = useState<number>(
    userProfile?.daysPerWeek ?? 4,
  );
  const [sessionDurationMin, setSessionDurationMin] = useState<number>(
    userProfile?.sessionDurationMin ?? 60,
  );
  const [environment, setEnvironment] = useState<TrainingEnvironment>(
    userProfile?.environment ?? 'full_gym',
  );
  const [focusMuscles, setFocusMuscles] = useState<MuscleFocusTag[]>([]);
  const [avoidMuscles, setAvoidMuscles] = useState<MuscleFocusTag[]>([]);

  const toggleFocus = (tag: MuscleFocusTag) => {
    setAvoidMuscles((prev) => prev.filter((t) => t !== tag));
    setFocusMuscles((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag],
    );
  };

  const toggleAvoid = (tag: MuscleFocusTag) => {
    setFocusMuscles((prev) => prev.filter((t) => t !== tag));
    setAvoidMuscles((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag],
    );
  };

  const handleSubmit = () => {
    onGenerate({
      customName: customName.trim() || undefined,
      goal,
      experienceLevel,
      daysPerWeek,
      sessionDurationMin,
      environment,
      gender: userProfile?.gender,
      age: userProfile?.age,
      bodyFatPct: userProfile?.bodyFatPct,
      focusMuscles,
      avoidMuscles,
    });
  };

  return (
    <BottomSheetFrame
      onClose={onClose}
      ariaLabel="AI 客製化課表生成器"
      maxWidthClass="sm:max-w-xl"
    >
      {/* Header */}
      <div className="px-5 py-4 border-b border-[#E5E8EB] dark:border-white/[0.08] flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-[#EFF6FF] dark:bg-[#1677FF]/20 flex items-center justify-center text-[#0066FF] dark:text-[#4096FF]">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-base font-bold text-[#191F28] dark:text-[#F3F4F6]">
              建立 AI 客製化課表
            </h3>
            <p className="text-xs text-[#6B7684] dark:text-[#9CA3AF]">
              將新增為獨立課表，不會覆蓋既有課表或歷史訓練紀錄
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="關閉 AI 課表生成視窗"
          className="p-1.5 rounded-lg text-[#6B7684] dark:text-[#9CA3AF] hover:text-[#191F28] dark:hover:text-[#F3F4F6] hover:bg-[#F4F6F8] dark:hover:bg-white/[0.06] transition-transform duration-150 active:scale-[0.97] cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto p-5 space-y-5">
        {/* Optional Plan Name */}
        <label className="space-y-1.5 block">
          <span className="text-xs font-semibold text-[#4E5968] dark:text-[#9CA3AF]">
            課表名稱（選填，留空將自動命名）
          </span>
          <input
            type="text"
            value={customName}
            onChange={(e) => setCustomName(e.target.value)}
            placeholder="例如：下半身強化 4 天課表"
            className="w-full px-3.5 py-2.5 rounded-lg bg-[#F4F6F8] dark:bg-[#22252E] border border-transparent focus:border-[#0066FF] dark:focus:border-[#1677FF] focus:bg-white dark:focus:bg-[#22252E] text-sm text-[#191F28] dark:text-[#F3F4F6] placeholder-[#8B95A1] focus:outline-none"
          />
        </label>

        {/* Goal */}
        <div className="space-y-2">
          <span className="text-xs font-semibold text-[#4E5968] dark:text-[#9CA3AF] block">
            訓練目標
          </span>
          <div className="grid grid-cols-3 gap-2">
            {GOALS.map((g) => {
              const active = goal === g;
              return (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGoal(g)}
                  className={`py-2.5 px-3 rounded-lg text-xs font-semibold border transition-[transform,background-color,border-color,color] duration-150 active:scale-[0.97] cursor-pointer ${
                    active
                      ? 'bg-[#EFF6FF] dark:bg-[#1677FF]/20 border-[#0066FF] dark:border-[#1677FF] text-[#0066FF] dark:text-[#4096FF]'
                      : 'bg-[#F4F6F8] dark:bg-[#22252E] border-transparent text-[#4E5968] dark:text-[#9CA3AF] hover:text-[#191F28] dark:hover:text-[#F3F4F6]'
                  }`}
                >
                  {GOAL_PRESCRIPTIONS[g].label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Days & Duration */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <span className="text-xs font-semibold text-[#4E5968] dark:text-[#9CA3AF] block">
              每週天數
            </span>
            <div className="grid grid-cols-5 gap-1.5">
              {DAYS_OPTIONS.map((d) => {
                const active = daysPerWeek === d;
                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setDaysPerWeek(d)}
                    className={`py-2 rounded-lg text-xs font-mono tabular-nums font-bold border transition-[transform,background-color,border-color,color] duration-150 active:scale-[0.97] cursor-pointer ${
                      active
                        ? 'bg-[#191F28] dark:bg-[#1677FF] text-white border-[#191F28] dark:border-[#1677FF]'
                        : 'bg-[#F4F6F8] dark:bg-[#22252E] text-[#4E5968] dark:text-[#9CA3AF] border-transparent hover:text-[#191F28] dark:hover:text-[#F3F4F6]'
                    }`}
                  >
                    {d}天
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="ai-plan-duration-slider"
                className="text-xs font-semibold text-[#4E5968] dark:text-[#9CA3AF]"
              >
                單次時長
              </label>
              <span className="text-xs font-mono tabular-nums font-bold text-[#0066FF] dark:text-[#4096FF]">
                {formatDurationLabel(sessionDurationMin)}
              </span>
            </div>
            <div className="p-2.5 rounded-lg bg-[#F4F6F8] dark:bg-[#22252E] space-y-2">
              <input
                id="ai-plan-duration-slider"
                type="range"
                min={20}
                max={150}
                step={5}
                value={sessionDurationMin}
                onChange={(e) => setSessionDurationMin(Number(e.target.value))}
                className="w-full h-1.5 bg-[#D1D6DB] dark:bg-white/15 rounded-lg appearance-none cursor-pointer accent-[#0066FF] dark:accent-[#1677FF]"
              />
              <div className="flex items-center justify-between gap-1">
                {DURATION_TICKS.map((tick) => (
                  <button
                    key={tick}
                    type="button"
                    onClick={() => setSessionDurationMin(tick)}
                    className={`px-1.5 py-0.5 rounded text-[10px] font-mono tabular-nums font-semibold cursor-pointer ${
                      sessionDurationMin === tick
                        ? 'bg-[#0066FF] dark:bg-[#1677FF] text-white'
                        : 'text-[#6B7684] dark:text-[#9CA3AF] hover:text-[#191F28] dark:hover:text-[#F3F4F6]'
                    }`}
                  >
                    {tick === 120 ? '2h' : `${tick}分`}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Environment & Experience */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <span className="text-xs font-semibold text-[#4E5968] dark:text-[#9CA3AF] block">
              器材環境
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              {ENVIRONMENTS.map((env) => {
                const active = environment === env;
                return (
                  <button
                    key={env}
                    type="button"
                    onClick={() => setEnvironment(env)}
                    className={`py-2 px-2 rounded-lg text-[11px] font-semibold border transition-[transform,background-color,border-color,color] duration-150 active:scale-[0.97] cursor-pointer ${
                      active
                        ? 'bg-[#EFF6FF] dark:bg-[#1677FF]/20 border-[#0066FF] dark:border-[#1677FF] text-[#0066FF] dark:text-[#4096FF]'
                        : 'bg-[#F4F6F8] dark:bg-[#22252E] border-transparent text-[#4E5968] dark:text-[#9CA3AF]'
                    }`}
                  >
                    {ENVIRONMENT_LABELS[env]}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <span className="text-xs font-semibold text-[#4E5968] dark:text-[#9CA3AF] block">
              經驗強度
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              {EXPERIENCES.map((exp) => {
                const active = experienceLevel === exp;
                return (
                  <button
                    key={exp}
                    type="button"
                    onClick={() => setExperienceLevel(exp)}
                    className={`py-2 px-2 rounded-lg text-[11px] font-semibold border transition-[transform,background-color,border-color,color] duration-150 active:scale-[0.97] cursor-pointer ${
                      active
                        ? 'bg-[#EFF6FF] dark:bg-[#1677FF]/20 border-[#0066FF] dark:border-[#1677FF] text-[#0066FF] dark:text-[#4096FF]'
                        : 'bg-[#F4F6F8] dark:bg-[#22252E] border-transparent text-[#4E5968] dark:text-[#9CA3AF]'
                    }`}
                  >
                    {EXPERIENCE_LABELS[exp]}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Focus Muscles */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#4E5968] dark:text-[#9CA3AF]">
              想優先加強的肌群（可多選）
            </span>
            {focusMuscles.length > 0 && (
              <span className="text-[11px] font-mono tabular-nums text-[#0066FF] dark:text-[#4096FF] font-semibold">
                已選 {focusMuscles.length} 項
              </span>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {MUSCLE_FOCUS_TAGS.map((tag) => {
              const active = focusMuscles.includes(tag);
              return (
                <button
                  key={`focus-${tag}`}
                  type="button"
                  onClick={() => toggleFocus(tag)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-[transform,background-color,border-color,color] duration-150 active:scale-[0.97] cursor-pointer ${
                    active
                      ? 'bg-[#0066FF] dark:bg-[#1677FF] text-white border-[#0066FF] dark:border-[#1677FF]'
                      : 'bg-[#F4F6F8] dark:bg-[#22252E] text-[#4E5968] dark:text-[#9CA3AF] border-transparent hover:text-[#191F28] dark:hover:text-[#F3F4F6]'
                  }`}
                >
                  + {tag}
                </button>
              );
            })}
          </div>
        </div>

        {/* Avoid Muscles */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#4E5968] dark:text-[#9CA3AF]">
              暫時想避開的部位（例如傷勢恢復期）
            </span>
            {avoidMuscles.length > 0 && (
              <span className="text-[11px] font-mono tabular-nums text-red-600 dark:text-red-400 font-semibold">
                避開 {avoidMuscles.length} 項
              </span>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {MUSCLE_FOCUS_TAGS.map((tag) => {
              const active = avoidMuscles.includes(tag);
              return (
                <button
                  key={`avoid-${tag}`}
                  type="button"
                  onClick={() => toggleAvoid(tag)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-[transform,background-color,border-color,color] duration-150 active:scale-[0.97] cursor-pointer ${
                    active
                      ? 'bg-red-50 dark:bg-red-500/15 text-red-700 dark:text-red-300 border-red-200 dark:border-red-500/30'
                      : 'bg-[#F4F6F8] dark:bg-[#22252E] text-[#4E5968] dark:text-[#9CA3AF] border-transparent hover:text-[#191F28] dark:hover:text-[#F3F4F6]'
                  }`}
                >
                  避開 {tag}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Footer CTA */}
      <div className="px-5 py-4 border-t border-[#E5E8EB] dark:border-white/[0.08] bg-white dark:bg-[#181A20] flex items-center justify-end gap-2 shrink-0">
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2.5 rounded-xl text-xs font-semibold bg-[#F4F6F8] dark:bg-[#22252E] text-[#4E5968] dark:text-[#D1D5DB] hover:bg-[#EDF1F7] dark:hover:bg-[#2A2E39] transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer"
        >
          取消
        </button>
        <button
          type="button"
          onClick={handleSubmit}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold bg-[#0066FF] dark:bg-[#1677FF] hover:bg-[#0052CC] text-white transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer"
        >
          <Sparkles className="w-4 h-4" />
          生成並加入我的課表
        </button>
      </div>
    </BottomSheetFrame>
  );
}
