import { Dumbbell, Flame, Home, Layers, ScanLine, Zap } from 'lucide-react';
import {
  ENVIRONMENT_LABELS,
  GOAL_PRESCRIPTIONS,
  type PlannerConfig,
  type SplitDayFocus,
  type SplitFamily,
  type TrainingEnvironment,
  type TrainingGoal,
} from './types';

interface PlannerWizardProps {
  config: PlannerConfig;
  onChange: (next: PlannerConfig) => void;
  onGenerate: () => void;
  onOpenScanner?: () => void;
  isGenerating?: boolean;
}

const GOALS: { id: TrainingGoal; icon: typeof Flame }[] = [
  { id: 'hypertrophy', icon: Dumbbell },
  { id: 'strength', icon: Zap },
  { id: 'fat_loss', icon: Flame },
];

const ENVIRONMENTS: {
  id: TrainingEnvironment;
  desc: string;
  icon: typeof Dumbbell;
}[] = [
  { id: 'full_gym', desc: '槓鈴 / 啞鈴 / 滑輪機', icon: Dumbbell },
  { id: 'dumbbell_only', desc: '啞鈴 + 徒手組合', icon: Layers },
  { id: 'bodyweight', desc: '零器材 / 單槓輔助', icon: Home },
];

const SPLIT_FAMILIES: {
  id: SplitFamily;
  label: string;
  defaultFocus: SplitDayFocus;
  subOptions?: { id: SplitDayFocus; label: string }[];
}[] = [
  {
    id: 'ppl',
    label: '推拉腿 PPL',
    defaultFocus: 'ppl_push',
    subOptions: [
      { id: 'ppl_push', label: '推日 (胸/肩/三頭)' },
      { id: 'ppl_pull', label: '拉日 (背/二頭)' },
      { id: 'ppl_legs', label: '腿日 (深蹲/臀腿)' },
    ],
  },
  {
    id: 'upper_lower',
    label: '上下肢分化',
    defaultFocus: 'upper',
    subOptions: [
      { id: 'upper', label: '上肢訓練日' },
      { id: 'lower', label: '下肢訓練日' },
    ],
  },
  {
    id: 'full_body',
    label: '全身訓練',
    defaultFocus: 'full_body',
  },
];

export function PlannerWizard({
  config,
  onChange,
  onGenerate,
  onOpenScanner,
  isGenerating = false,
}: PlannerWizardProps) {
  const activeSplitFamily = SPLIT_FAMILIES.find(
    (s) => s.id === config.splitFamily,
  );

  return (
    <section className="p-5 rounded-xl bg-[#F4F6F8] dark:bg-[#181A20] space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-[#191F28] dark:text-[#F3F4F6]">
            自由訓練 / 快速排課
          </h3>
          <p className="text-xs text-[#6B7684] dark:text-[#9CA3AF] mt-0.5">
            選擇訓練目標、器材環境與分化模式，或掃描現場器材直接開練
          </p>
        </div>

        {onOpenScanner && (
          <button
            type="button"
            onClick={onOpenScanner}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-[#EFF6FF] dark:bg-[#1677FF]/20 hover:bg-blue-100 dark:hover:bg-[#1677FF]/30 text-[#0066FF] dark:text-[#4096FF] border border-[#BFDBFE] dark:border-[#1677FF]/40 transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer shrink-0"
          >
            <ScanLine className="w-3.5 h-3.5" />
            掃描器材
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* 1. Training Goal */}
        <div className="space-y-2">
          <label className="text-xs font-semibold tracking-wide text-[#4E5968] dark:text-[#9CA3AF] block">
            1. 訓練目標
          </label>
          <div className="grid grid-cols-3 lg:grid-cols-1 gap-2">
            {GOALS.map(({ id, icon: Icon }) => {
              const info = GOAL_PRESCRIPTIONS[id];
              const active = config.goal === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onChange({ ...config, goal: id })}
                  className={`p-3 rounded-lg border text-left transition-[transform,background-color,border-color,color] duration-150 active:scale-[0.97] cursor-pointer flex items-center gap-2.5 ${
                    active
                      ? 'bg-[#EFF6FF] dark:bg-[#1677FF]/20 border-[#0066FF] dark:border-[#1677FF] text-[#191F28] dark:text-[#F3F4F6]'
                      : 'bg-white dark:bg-[#22252E] border-transparent text-[#4E5968] dark:text-[#9CA3AF] hover:border-[#D1D6DB] dark:hover:border-white/15'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      active
                        ? 'text-[#0066FF] dark:text-[#4096FF]'
                        : 'text-[#6B7684] dark:text-[#8B95A1]'
                    }`}
                  />
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-semibold truncate">
                      {info.label}
                    </div>
                    <div className="text-[11px] text-[#6B7684] dark:text-[#9CA3AF] hidden sm:block truncate">
                      {info.subtitle}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* 2. Training Environment */}
        <div className="space-y-2">
          <label className="text-xs font-semibold tracking-wide text-[#4E5968] dark:text-[#9CA3AF] block">
            2. 訓練環境
          </label>
          <div className="grid grid-cols-3 lg:grid-cols-1 gap-2">
            {ENVIRONMENTS.map(({ id, desc, icon: Icon }) => {
              const active = config.environment === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onChange({ ...config, environment: id })}
                  className={`p-3 rounded-lg border text-left transition-[transform,background-color,border-color,color] duration-150 active:scale-[0.97] cursor-pointer flex items-center gap-2.5 ${
                    active
                      ? 'bg-[#EFF6FF] dark:bg-[#1677FF]/20 border-[#0066FF] dark:border-[#1677FF] text-[#191F28] dark:text-[#F3F4F6]'
                      : 'bg-white dark:bg-[#22252E] border-transparent text-[#4E5968] dark:text-[#9CA3AF] hover:border-[#D1D6DB] dark:hover:border-white/15'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      active
                        ? 'text-[#0066FF] dark:text-[#4096FF]'
                        : 'text-[#6B7684] dark:text-[#8B95A1]'
                    }`}
                  />
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-semibold truncate">
                      {ENVIRONMENT_LABELS[id]}
                    </div>
                    <div className="text-[11px] text-[#6B7684] dark:text-[#9CA3AF] hidden sm:block truncate">
                      {desc}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* 3. Split Way */}
        <div className="space-y-2">
          <label className="text-xs font-semibold tracking-wide text-[#4E5968] dark:text-[#9CA3AF] block">
            3. 分化方式
          </label>
          <div className="grid grid-cols-3 lg:grid-cols-1 gap-2">
            {SPLIT_FAMILIES.map((split) => {
              const active = config.splitFamily === split.id;
              return (
                <button
                  key={split.id}
                  type="button"
                  onClick={() =>
                    onChange({
                      ...config,
                      splitFamily: split.id,
                      splitFocus: split.defaultFocus,
                    })
                  }
                  className={`p-3 rounded-lg border text-left transition-[transform,background-color,border-color,color] duration-150 active:scale-[0.97] cursor-pointer ${
                    active
                      ? 'bg-[#EFF6FF] dark:bg-[#1677FF]/20 border-[#0066FF] dark:border-[#1677FF] text-[#191F28] dark:text-[#F3F4F6]'
                      : 'bg-white dark:bg-[#22252E] border-transparent text-[#4E5968] dark:text-[#9CA3AF] hover:border-[#D1D6DB] dark:hover:border-white/15'
                  }`}
                >
                  <div className="text-xs sm:text-sm font-semibold">
                    {split.label}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Sub-focus selector if PPL or Upper/Lower */}
          {activeSplitFamily?.subOptions && (
            <div className="pt-1 flex flex-wrap gap-1.5">
              {activeSplitFamily.subOptions.map((sub) => {
                const active = config.splitFocus === sub.id;
                return (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() =>
                      onChange({ ...config, splitFocus: sub.id })
                    }
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-[transform,background-color,color,border-color] duration-150 active:scale-[0.97] cursor-pointer border ${
                      active
                        ? 'bg-[#191F28] dark:bg-[#1677FF] text-white border-[#191F28] dark:border-[#1677FF]'
                        : 'bg-white dark:bg-[#22252E] text-[#4E5968] dark:text-[#9CA3AF] border-transparent hover:text-[#191F28] dark:hover:text-[#F3F4F6]'
                    }`}
                  >
                    {sub.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Generate CTA */}
      <div className="pt-1 flex justify-end">
        <button
          type="button"
          onClick={onGenerate}
          disabled={isGenerating}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl font-semibold text-sm bg-[#0066FF] dark:bg-[#1677FF] hover:bg-[#0052CC] text-white transition-[transform,background-color] duration-150 active:scale-[0.97] disabled:opacity-50 cursor-pointer"
        >
          生成今日課表
        </button>
      </div>
    </section>
  );
}
