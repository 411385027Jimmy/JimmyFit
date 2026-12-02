import { Dumbbell, Flame, Home, Layers, Sparkles, Zap } from 'lucide-react';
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
  isGenerating = false,
}: PlannerWizardProps) {
  const activeSplitFamily = SPLIT_FAMILIES.find(
    (s) => s.id === config.splitFamily,
  );

  return (
    <section className="p-5 rounded-2xl bg-[#0c1220] border border-slate-800/90 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h3 className="text-base font-bold text-white flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-emerald-400" />
            智慧課表設定精靈
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            選擇訓練目標、器材環境與分化模式，自動編排最佳組數與休息時間
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* 1. Training Goal */}
        <div className="space-y-2">
          <label className="text-xs font-mono uppercase tracking-wider text-slate-400 block">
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
                  className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-2.5 ${
                    active
                      ? 'bg-emerald-500/15 border-emerald-500/50 text-white shadow-[0_0_16px_rgba(16,185,129,0.15)]'
                      : 'bg-slate-900/70 border-slate-800 text-slate-300 hover:border-slate-700'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      active ? 'text-emerald-400' : 'text-slate-400'
                    }`}
                  />
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-semibold truncate">
                      {info.label}
                    </div>
                    <div className="text-[11px] text-slate-400 hidden sm:block truncate">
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
          <label className="text-xs font-mono uppercase tracking-wider text-slate-400 block">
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
                  className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-2.5 ${
                    active
                      ? 'bg-cyan-500/15 border-cyan-500/50 text-white shadow-[0_0_16px_rgba(34,211,238,0.15)]'
                      : 'bg-slate-900/70 border-slate-800 text-slate-300 hover:border-slate-700'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      active ? 'text-cyan-400' : 'text-slate-400'
                    }`}
                  />
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-semibold truncate">
                      {ENVIRONMENT_LABELS[id]}
                    </div>
                    <div className="text-[11px] text-slate-400 hidden sm:block truncate">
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
          <label className="text-xs font-mono uppercase tracking-wider text-slate-400 block">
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
                  className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                    active
                      ? 'bg-emerald-500/15 border-emerald-500/50 text-white'
                      : 'bg-slate-900/70 border-slate-800 text-slate-300 hover:border-slate-700'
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
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                        : 'bg-slate-900 text-slate-400 border border-slate-800 hover:text-slate-200'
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
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl font-bold text-sm bg-gradient-to-r from-emerald-400 to-cyan-400 text-slate-950 hover:opacity-95 transition-opacity shadow-[0_0_24px_rgba(16,185,129,0.28)] disabled:opacity-50 cursor-pointer"
        >
          <Sparkles className="w-4 h-4" />
          生成今日課表
        </button>
      </div>
    </section>
  );
}
