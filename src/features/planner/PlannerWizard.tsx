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
  icon: typeof Dumbbell;
}[] = [
  { id: 'full_gym', icon: Dumbbell },
  { id: 'dumbbell_only', icon: Layers },
  { id: 'bodyweight', icon: Home },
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
      { id: 'ppl_push', label: '推日' },
      { id: 'ppl_pull', label: '拉日' },
      { id: 'ppl_legs', label: '腿日' },
    ],
  },
  {
    id: 'upper_lower',
    label: '上下肢',
    defaultFocus: 'upper',
    subOptions: [
      { id: 'upper', label: '上肢日' },
      { id: 'lower', label: '下肢日' },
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
    <section className="p-5 sm:p-6 rounded-[24px] bg-[#F4F6F8] dark:bg-[#181A20] space-y-5">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-lg font-extrabold text-[#191F28] dark:text-[#F3F4F6] tracking-tight">
          自由訓練設定
        </h3>

        {onOpenScanner && (
          <button
            type="button"
            onClick={onOpenScanner}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold bg-[#EFF6FF] dark:bg-[#1677FF]/20 text-[#0066FF] dark:text-[#4096FF] transition-transform duration-150 active:scale-[0.97] cursor-pointer shrink-0"
          >
            <ScanLine className="w-3.5 h-3.5" />
            掃描器材
          </button>
        )}
      </div>

      <div className="space-y-4">
        {/* 1. Training Goal */}
        <div className="space-y-2">
          <label className="text-xs font-bold text-[#6B7684] dark:text-[#9CA3AF] block">
            訓練目標
          </label>
          <div className="grid grid-cols-3 gap-2">
            {GOALS.map(({ id, icon: Icon }) => {
              const info = GOAL_PRESCRIPTIONS[id];
              const active = config.goal === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onChange({ ...config, goal: id })}
                  className={`py-2.5 px-3 rounded-full text-xs font-bold transition-[transform,background-color,color] duration-150 active:scale-[0.97] cursor-pointer inline-flex items-center justify-center gap-1.5 ${
                    active
                      ? 'bg-[#0066FF] dark:bg-[#1677FF] text-white'
                      : 'bg-white dark:bg-[#22252E] text-[#4E5968] dark:text-[#9CA3AF]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{info.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 2. Training Environment */}
        <div className="space-y-2">
          <label className="text-xs font-bold text-[#6B7684] dark:text-[#9CA3AF] block">
            器材環境
          </label>
          <div className="grid grid-cols-3 gap-2">
            {ENVIRONMENTS.map(({ id, icon: Icon }) => {
              const active = config.environment === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onChange({ ...config, environment: id })}
                  className={`py-2.5 px-3 rounded-full text-xs font-bold transition-[transform,background-color,color] duration-150 active:scale-[0.97] cursor-pointer inline-flex items-center justify-center gap-1.5 ${
                    active
                      ? 'bg-[#0066FF] dark:bg-[#1677FF] text-white'
                      : 'bg-white dark:bg-[#22252E] text-[#4E5968] dark:text-[#9CA3AF]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{ENVIRONMENT_LABELS[id]}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 3. Split Way */}
        <div className="space-y-2">
          <label className="text-xs font-bold text-[#6B7684] dark:text-[#9CA3AF] block">
            分化部位
          </label>
          <div className="grid grid-cols-3 gap-2">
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
                  className={`py-2.5 px-3 rounded-full text-xs font-bold transition-[transform,background-color,color] duration-150 active:scale-[0.97] cursor-pointer ${
                    active
                      ? 'bg-[#191F28] dark:bg-[#1677FF] text-white'
                      : 'bg-white dark:bg-[#22252E] text-[#4E5968] dark:text-[#9CA3AF]'
                  }`}
                >
                  {split.label}
                </button>
              );
            })}
          </div>

          {activeSplitFamily?.subOptions && (
            <div className="pt-1 flex flex-wrap gap-2">
              {activeSplitFamily.subOptions.map((sub) => {
                const active = config.splitFocus === sub.id;
                return (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() =>
                      onChange({ ...config, splitFocus: sub.id })
                    }
                    className={`px-4 py-1.5 rounded-full text-xs font-bold transition-[transform,background-color,color] duration-150 active:scale-[0.97] cursor-pointer ${
                      active
                        ? 'bg-[#0066FF] dark:bg-[#1677FF] text-white'
                        : 'bg-white dark:bg-[#22252E] text-[#4E5968] dark:text-[#9CA3AF]'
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
      <button
        type="button"
        onClick={onGenerate}
        disabled={isGenerating}
        className="w-full py-3.5 px-6 rounded-full font-extrabold text-sm bg-[#0066FF] dark:bg-[#1677FF] hover:bg-[#0052CC] text-white transition-[transform,background-color] duration-150 active:scale-[0.97] disabled:opacity-50 cursor-pointer"
      >
        開始自由訓練
      </button>
    </section>
  );
}
