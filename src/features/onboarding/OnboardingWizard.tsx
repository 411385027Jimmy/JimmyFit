import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Award,
  Check,
  Clock,
  Dumbbell,
  Flame,
  Home,
  Layers,
  Scale,
  Sparkles,
  TrendingUp,
  Zap,
} from 'lucide-react';
import type { ExperienceLevel, UserProfile } from '../../types/fitness';
import { formatDurationLabel } from '../planner/planGenerator';
import type { TrainingEnvironment, TrainingGoal } from '../planner/types';

export interface OnboardingWizardProps {
  onComplete: (profile: UserProfile) => Promise<void> | void;
  onSkip: () => void;
}

const TOTAL_STEPS = 5;
const MIN_DURATION = 20;
const MAX_DURATION = 150;
const DURATION_TICKS = [30, 60, 90, 120, 150] as const;
const DAYS_OPTIONS = [2, 3, 4, 5, 6] as const;

const GOAL_OPTIONS: {
  id: TrainingGoal;
  title: string;
  desc: string;
  tag: string;
  icon: typeof Dumbbell;
}[] = [
  {
    id: 'hypertrophy',
    title: '肌肥大增肌',
    desc: '提升肌肉量與線條飽和度，均衡安排複合與孤立動作',
    tag: '8–12 下 · 中高容量',
    icon: Dumbbell,
  },
  {
    id: 'strength',
    title: '最大肌力',
    desc: '突破三大項與核心複合動作重量，重視神經募集與充足組休',
    tag: '3–6 下 · 大重量',
    icon: Zap,
  },
  {
    id: 'fat_loss',
    title: '減脂體態重組',
    desc: '維持肌肉量同時拉高訓練密度，縮短組間休息提升代謝消耗',
    tag: '12–15 下 · 高密度',
    icon: Flame,
  },
];

const EXPERIENCE_OPTIONS: {
  id: ExperienceLevel;
  title: string;
  desc: string;
  icon: typeof TrendingUp;
}[] = [
  {
    id: 'beginner',
    title: '新手入門',
    desc: '接觸重訓未滿 6 個月，重點建立動作模式與基礎肌耐力',
    icon: TrendingUp,
  },
  {
    id: 'intermediate',
    title: '中階訓練者',
    desc: '已有 6 個月以上規律訓練，具備穩定姿勢並追求漸進超負荷',
    icon: Award,
  },
  {
    id: 'advanced',
    title: '進階強化',
    desc: '訓練經驗超過 2 年，需要較高週容量與細分肌群刺激',
    icon: Zap,
  },
];

const ENVIRONMENT_OPTIONS: {
  id: TrainingEnvironment;
  title: string;
  desc: string;
  icon: typeof Dumbbell;
}[] = [
  {
    id: 'full_gym',
    title: '完整商業健身房',
    desc: '槓鈴、啞鈴、滑輪機與固定式器械皆可使用',
    icon: Dumbbell,
  },
  {
    id: 'dumbbell_only',
    title: '啞鈴居家訓練',
    desc: '以可調式啞鈴與徒手動作為主，無需大型器材',
    icon: Layers,
  },
  {
    id: 'bodyweight',
    title: '零器材徒手訓練',
    desc: '隨時隨地開練，以自身體重與單槓動作為核心',
    icon: Home,
  },
];

const ANALYSIS_STEPS = [
  '評估訓練目標、經驗等級與恢復週期',
  '篩選適配器材並編排每週分化課表',
  '同步初始體態數據與力量基準線',
];

export function OnboardingWizard({
  onComplete,
  onSkip,
}: OnboardingWizardProps) {
  const [step, setStep] = useState(1);
  const [direction, setDirection] = useState(1);
  const [validationError, setValidationError] = useState<string | null>(null);

  const [goal, setGoal] = useState<TrainingGoal | null>(null);
  const [experienceLevel, setExperienceLevel] =
    useState<ExperienceLevel | null>(null);
  const [daysPerWeek, setDaysPerWeek] = useState<number | null>(null);
  const [sessionDurationMin, setSessionDurationMin] = useState<number>(60);
  const [environment, setEnvironment] = useState<TrainingEnvironment | null>(
    null,
  );
  const [heightCm, setHeightCm] = useState<string>('');
  const [weightKg, setWeightKg] = useState<string>('');
  const [skeletalMuscleKg, setSkeletalMuscleKg] = useState<string>('');
  const [bodyFatPct, setBodyFatPct] = useState<string>('');

  const [isCalculating, setIsCalculating] = useState(false);
  const [calcStage, setCalcStage] = useState(0);
  const submittedProfileRef = useRef<UserProfile | null>(null);

  useEffect(() => {
    if (!isCalculating) return;
    const t1 = window.setTimeout(() => setCalcStage(1), 600);
    const t2 = window.setTimeout(() => setCalcStage(2), 1250);
    const t3 = window.setTimeout(() => {
      const profile = submittedProfileRef.current;
      if (profile) {
        void Promise.resolve(onComplete(profile));
      }
    }, 2000);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [isCalculating, onComplete]);

  const validateCurrentStep = (): string | null => {
    switch (step) {
      case 1:
        return goal ? null : '請先選擇一項核心訓練目標';
      case 2:
        return experienceLevel ? null : '請先選擇你的訓練經驗等級';
      case 3:
        return daysPerWeek ? null : '請先選擇每週預計訓練天數';
      case 4:
        return environment ? null : '請先選擇你的訓練器材環境';
      case 5: {
        const h = Number(heightCm);
        const w = Number(weightKg);
        if (!heightCm.trim() || !Number.isFinite(h) || h < 100 || h > 250) {
          return '請輸入有效的身高（100–250 cm）';
        }
        if (!weightKg.trim() || !Number.isFinite(w) || w < 25 || w > 250) {
          return '請輸入有效的當前體重（25–250 kg）';
        }
        return null;
      }
      default:
        return null;
    }
  };

  const isCurrentStepValid = validateCurrentStep() === null;

  const goNext = () => {
    const error = validateCurrentStep();
    if (error) {
      setValidationError(error);
      return;
    }
    setValidationError(null);

    if (step < TOTAL_STEPS) {
      setDirection(1);
      setStep((s) => s + 1);
      return;
    }

    const parsedHeight = Number(heightCm);
    const parsedWeight = Number(weightKg);
    const parsedMuscle = skeletalMuscleKg.trim()
      ? Number(skeletalMuscleKg)
      : undefined;
    const parsedFat = bodyFatPct.trim() ? Number(bodyFatPct) : undefined;
    const now = Date.now();

    submittedProfileRef.current = {
      goal: goal ?? 'hypertrophy',
      experienceLevel: experienceLevel ?? 'intermediate',
      daysPerWeek: daysPerWeek ?? 4,
      sessionDurationMin,
      environment: environment ?? 'full_gym',
      heightCm: parsedHeight,
      weightKg: parsedWeight,
      skeletalMuscleKg:
        parsedMuscle !== undefined &&
        Number.isFinite(parsedMuscle) &&
        parsedMuscle > 0
          ? parsedMuscle
          : undefined,
      bodyFatPct:
        parsedFat !== undefined && Number.isFinite(parsedFat) && parsedFat > 0
          ? parsedFat
          : undefined,
      createdAt: now,
      updatedAt: now,
    };

    setCalcStage(0);
    setIsCalculating(true);
  };

  const goBack = () => {
    if (step > 1) {
      setValidationError(null);
      setDirection(-1);
      setStep((s) => s - 1);
    }
  };

  if (isCalculating) {
    return (
      <div className="fixed inset-0 z-50 bg-white flex flex-col items-center justify-center p-6">
        <div className="w-full max-w-md space-y-8 text-center">
          <div className="relative w-16 h-16 mx-auto">
            <div className="absolute inset-0 rounded-full border-4 border-[#E5E8EB]" />
            <div className="absolute inset-0 rounded-full border-4 border-t-[#0066FF] animate-spin" />
            <div className="absolute inset-0 flex items-center justify-center text-[#0066FF]">
              <Sparkles className="w-6 h-6" />
            </div>
          </div>

          <div className="space-y-1.5">
            <h2 className="text-xl font-bold text-[#191F28] tracking-tight">
              正在為你量身打造每週課表
            </h2>
            <p className="text-sm text-[#6B7684]">
              依據你的目標、天數與器材自動配對動作與組數
            </p>
          </div>

          <div className="space-y-2.5 text-left bg-[#F4F6F8] p-4 rounded-xl">
            {ANALYSIS_STEPS.map((label, idx) => {
              const done = calcStage > idx;
              const active = calcStage === idx;
              return (
                <div
                  key={label}
                  className="flex items-center gap-3 text-sm transition-opacity duration-200"
                >
                  <div
                    className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                      done
                        ? 'bg-[#16A34A] text-white'
                        : active
                          ? 'bg-[#0066FF] text-white'
                          : 'bg-[#E5E8EB] text-[#8B95A1]'
                    }`}
                  >
                    {done ? (
                      <Check className="w-3.5 h-3.5" />
                    ) : (
                      <span className="text-[11px] font-mono tabular-nums font-bold">
                        {idx + 1}
                      </span>
                    )}
                  </div>
                  <span
                    className={
                      done || active
                        ? 'font-semibold text-[#191F28]'
                        : 'text-[#8B95A1]'
                    }
                  >
                    {label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  const progressPct = (step / TOTAL_STEPS) * 100;

  return (
    <div className="fixed inset-0 z-50 bg-white flex flex-col">
      {/* Top Bar */}
      <header className="px-4 sm:px-6 pt-4 pb-3 max-w-xl w-full mx-auto space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            {step > 1 ? (
              <button
                type="button"
                onClick={goBack}
                aria-label="上一步"
                className="p-2 -ml-2 rounded-lg text-[#4E5968] hover:text-[#191F28] hover:bg-[#F4F6F8] transition-transform duration-150 active:scale-[0.97] cursor-pointer"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
            ) : (
              <div className="w-8 h-8 rounded-lg bg-[#0066FF] flex items-center justify-center">
                <Dumbbell className="w-4 h-4 text-white" />
              </div>
            )}
            <span className="text-xs font-mono tabular-nums font-bold text-[#6B7684]">
              STEP {step} / {TOTAL_STEPS}
            </span>
          </div>

          <button
            type="button"
            onClick={onSkip}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold text-[#6B7684] hover:text-[#191F28] hover:bg-[#F4F6F8] transition-transform duration-150 active:scale-[0.97] cursor-pointer"
          >
            先略過
          </button>
        </div>

        {/* Progress Bar */}
        <div className="h-1.5 rounded-full bg-[#E5E8EB] overflow-hidden">
          <motion.div
            className="h-full bg-[#0066FF] rounded-full"
            initial={false}
            animate={{ width: `${progressPct}%` }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
          />
        </div>
      </header>

      {/* Main Step Content */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4">
        <div className="max-w-xl mx-auto overflow-hidden">
          <motion.div
            key={step}
            initial={{ x: direction >= 0 ? 32 : -32, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="space-y-6"
          >
            {step === 1 && (
              <>
                <div className="space-y-1.5">
                  <h1 className="text-2xl font-bold text-[#191F28] tracking-tight">
                    你的核心訓練目標是什麼？
                  </h1>
                  <p className="text-sm text-[#6B7684]">
                    請選擇一項目標，系統會自動配置最佳組數、次數與休息時間
                  </p>
                </div>

                <div className="space-y-3">
                  {GOAL_OPTIONS.map((opt) => {
                    const Icon = opt.icon;
                    const active = goal === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setGoal(opt.id);
                          setValidationError(null);
                        }}
                        className={`w-full p-4 rounded-xl text-left border-2 transition-[transform,background-color,border-color] duration-150 active:scale-[0.97] cursor-pointer flex items-start gap-3.5 ${
                          active
                            ? 'bg-[#EFF6FF] border-[#0066FF]'
                            : 'bg-[#F4F6F8] border-transparent hover:border-[#D1D6DB]'
                        }`}
                      >
                        <div
                          className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
                            active
                              ? 'bg-[#0066FF] text-white'
                              : 'bg-white text-[#4E5968]'
                          }`}
                        >
                          <Icon className="w-5 h-5" />
                        </div>
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-base font-bold text-[#191F28]">
                              {opt.title}
                            </span>
                            <span className="text-[11px] font-mono tabular-nums font-semibold px-2 py-0.5 rounded-md bg-white text-[#0066FF]">
                              {opt.tag}
                            </span>
                          </div>
                          <p className="text-xs text-[#4E5968] leading-relaxed">
                            {opt.desc}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </>
            )}

            {step === 2 && (
              <>
                <div className="space-y-1.5">
                  <h1 className="text-2xl font-bold text-[#191F28] tracking-tight">
                    你的重訓經驗等級？
                  </h1>
                  <p className="text-sm text-[#6B7684]">
                    這將決定單日動作數量與每週建議訓練總容量
                  </p>
                </div>

                <div className="space-y-3">
                  {EXPERIENCE_OPTIONS.map((opt) => {
                    const Icon = opt.icon;
                    const active = experienceLevel === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setExperienceLevel(opt.id);
                          setValidationError(null);
                        }}
                        className={`w-full p-4 rounded-xl text-left border-2 transition-[transform,background-color,border-color] duration-150 active:scale-[0.97] cursor-pointer flex items-start gap-3.5 ${
                          active
                            ? 'bg-[#EFF6FF] border-[#0066FF]'
                            : 'bg-[#F4F6F8] border-transparent hover:border-[#D1D6DB]'
                        }`}
                      >
                        <div
                          className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
                            active
                              ? 'bg-[#0066FF] text-white'
                              : 'bg-white text-[#4E5968]'
                          }`}
                        >
                          <Icon className="w-5 h-5" />
                        </div>
                        <div className="space-y-1">
                          <p className="text-base font-bold text-[#191F28]">
                            {opt.title}
                          </p>
                          <p className="text-xs text-[#4E5968] leading-relaxed">
                            {opt.desc}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </>
            )}

            {step === 3 && (
              <>
                <div className="space-y-1.5">
                  <h1 className="text-2xl font-bold text-[#191F28] tracking-tight">
                    每週預計訓練幾天與時長？
                  </h1>
                  <p className="text-sm text-[#6B7684]">
                    系統會依天數與訓練時長自動匹配分化模式與單日動作數
                  </p>
                </div>

                <div className="space-y-5">
                  <div className="space-y-2.5">
                    <label className="text-xs font-semibold text-[#4E5968] block">
                      每週訓練天數 *
                    </label>
                    <div className="grid grid-cols-5 gap-2">
                      {DAYS_OPTIONS.map((d) => {
                        const active = daysPerWeek === d;
                        return (
                          <button
                            key={d}
                            type="button"
                            onClick={() => {
                              setDaysPerWeek(d);
                              setValidationError(null);
                            }}
                            className={`py-3.5 rounded-xl border-2 text-center transition-[transform,background-color,border-color] duration-150 active:scale-[0.97] cursor-pointer ${
                              active
                                ? 'bg-[#EFF6FF] border-[#0066FF] text-[#0066FF]'
                                : 'bg-[#F4F6F8] border-transparent text-[#333D4B] hover:border-[#D1D6DB]'
                            }`}
                          >
                            <div className="text-xl font-bold font-mono tabular-nums">
                              {d}
                            </div>
                            <div className="text-[11px] font-medium mt-0.5">
                              天/週
                            </div>
                          </button>
                        );
                      })}
                    </div>
                    {daysPerWeek && (
                      <p className="text-xs text-[#0066FF] font-medium bg-[#EFF6FF] px-3 py-2 rounded-lg">
                        推薦分化：
                        {daysPerWeek === 2
                          ? '每週 2 天全身綜合訓練'
                          : daysPerWeek === 3
                            ? '每週 3 天推拉腿 (PPL) 分化'
                            : daysPerWeek === 4
                              ? '每週 4 天上下肢 (Upper / Lower) 循環'
                              : daysPerWeek === 5
                                ? '每週 5 天上下肢 + 推拉腿混合強化'
                                : '每週 6 天雙循環推拉腿 (PPL × 2)'}
                      </p>
                    )}
                  </div>

                  {/* Duration Slider (20 - 150 min) */}
                  <div className="p-4 rounded-xl bg-[#F4F6F8] space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="onboarding-duration-slider"
                        className="text-xs font-semibold text-[#4E5968] flex items-center gap-1.5"
                      >
                        <Clock className="w-3.5 h-3.5 text-[#0066FF]" />
                        單次訓練時長
                      </label>
                      <span className="text-base font-bold font-mono tabular-nums text-[#0066FF]">
                        {formatDurationLabel(sessionDurationMin)}
                      </span>
                    </div>

                    <input
                      id="onboarding-duration-slider"
                      type="range"
                      min={MIN_DURATION}
                      max={MAX_DURATION}
                      step={5}
                      value={sessionDurationMin}
                      onChange={(e) =>
                        setSessionDurationMin(Number(e.target.value))
                      }
                      className="w-full h-2 bg-[#D1D6DB] rounded-lg appearance-none cursor-pointer accent-[#0066FF]"
                    />

                    <div className="flex items-center justify-between gap-1 pt-0.5">
                      {DURATION_TICKS.map((tick) => {
                        const active = sessionDurationMin === tick;
                        return (
                          <button
                            key={tick}
                            type="button"
                            onClick={() => setSessionDurationMin(tick)}
                            className={`px-2 py-1 rounded-md text-[11px] font-mono tabular-nums font-semibold transition-colors cursor-pointer ${
                              active
                                ? 'bg-[#0066FF] text-white'
                                : 'bg-white text-[#6B7684] hover:text-[#191F28]'
                            }`}
                          >
                            {tick === 120 ? '2h' : `${tick}分`}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </>
            )}

            {step === 4 && (
              <>
                <div className="space-y-1.5">
                  <h1 className="text-2xl font-bold text-[#191F28] tracking-tight">
                    你平時在哪裡訓練？
                  </h1>
                  <p className="text-sm text-[#6B7684]">
                    只挑選你手邊現有器材能執行的動作，日後隨時可替換
                  </p>
                </div>

                <div className="space-y-3">
                  {ENVIRONMENT_OPTIONS.map((opt) => {
                    const Icon = opt.icon;
                    const active = environment === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setEnvironment(opt.id);
                          setValidationError(null);
                        }}
                        className={`w-full p-4 rounded-xl text-left border-2 transition-[transform,background-color,border-color] duration-150 active:scale-[0.97] cursor-pointer flex items-start gap-3.5 ${
                          active
                            ? 'bg-[#EFF6FF] border-[#0066FF]'
                            : 'bg-[#F4F6F8] border-transparent hover:border-[#D1D6DB]'
                        }`}
                      >
                        <div
                          className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
                            active
                              ? 'bg-[#0066FF] text-white'
                              : 'bg-white text-[#4E5968]'
                          }`}
                        >
                          <Icon className="w-5 h-5" />
                        </div>
                        <div className="space-y-1">
                          <p className="text-base font-bold text-[#191F28]">
                            {opt.title}
                          </p>
                          <p className="text-xs text-[#4E5968] leading-relaxed">
                            {opt.desc}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </>
            )}

            {step === 5 && (
              <>
                <div className="space-y-1.5">
                  <h1 className="text-2xl font-bold text-[#191F28] tracking-tight">
                    記錄你的初始身體數據
                  </h1>
                  <p className="text-sm text-[#6B7684]">
                    請填寫身高與當前體重（必填），將同步寫入第一筆體態紀錄
                  </p>
                </div>

                <div className="p-4 sm:p-5 rounded-xl bg-[#F4F6F8] space-y-4">
                  <div className="grid grid-cols-2 gap-3">
                    <label className="space-y-1.5">
                      <span className="text-xs font-semibold text-[#4E5968] flex items-center gap-1">
                        <Scale className="w-3.5 h-3.5 text-[#0066FF]" />
                        身高 (cm) *
                      </span>
                      <input
                        type="number"
                        required
                        min={100}
                        max={250}
                        step={0.5}
                        placeholder="例如 173"
                        value={heightCm}
                        onChange={(e) => {
                          setHeightCm(e.target.value);
                          setValidationError(null);
                        }}
                        className="w-full px-3.5 py-2.5 rounded-lg bg-white border border-[#D1D6DB] text-base font-mono tabular-nums font-bold text-[#191F28] placeholder-[#B0B8C1] focus:outline-none focus:border-[#0066FF]"
                      />
                    </label>

                    <label className="space-y-1.5">
                      <span className="text-xs font-semibold text-[#4E5968] block">
                        當前體重 (kg) *
                      </span>
                      <input
                        type="number"
                        required
                        min={25}
                        max={250}
                        step={0.1}
                        placeholder="例如 70"
                        value={weightKg}
                        onChange={(e) => {
                          setWeightKg(e.target.value);
                          setValidationError(null);
                        }}
                        className="w-full px-3.5 py-2.5 rounded-lg bg-white border border-[#D1D6DB] text-base font-mono tabular-nums font-bold text-[#191F28] placeholder-[#B0B8C1] focus:outline-none focus:border-[#0066FF]"
                      />
                    </label>
                  </div>

                  <div className="pt-2 border-t border-[#E5E8EB] grid grid-cols-2 gap-3">
                    <label className="space-y-1.5">
                      <span className="text-xs font-medium text-[#6B7684] block">
                        骨骼肌量 (kg · 選填)
                      </span>
                      <input
                        type="number"
                        min={10}
                        max={90}
                        step={0.1}
                        placeholder="例如 33.5"
                        value={skeletalMuscleKg}
                        onChange={(e) => setSkeletalMuscleKg(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-lg bg-white border border-[#D1D6DB] text-sm font-mono tabular-nums font-semibold text-[#191F28] placeholder-[#B0B8C1] focus:outline-none focus:border-[#0066FF]"
                      />
                    </label>

                    <label className="space-y-1.5">
                      <span className="text-xs font-medium text-[#6B7684] block">
                        體脂率 (% · 選填)
                      </span>
                      <input
                        type="number"
                        min={3}
                        max={60}
                        step={0.1}
                        placeholder="例如 18.0"
                        value={bodyFatPct}
                        onChange={(e) => setBodyFatPct(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-lg bg-white border border-[#D1D6DB] text-sm font-mono tabular-nums font-semibold text-[#191F28] placeholder-[#B0B8C1] focus:outline-none focus:border-[#0066FF]"
                      />
                    </label>
                  </div>
                </div>
              </>
            )}

            {/* Inline Validation Warning */}
            {validationError && (
              <div className="px-3.5 py-2.5 rounded-lg bg-red-50 border border-red-200 text-xs font-semibold text-red-700 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{validationError}</span>
              </div>
            )}
          </motion.div>
        </div>
      </div>

      {/* Bottom Sticky CTA */}
      <footer className="px-4 sm:px-6 py-4 border-t border-[#E5E8EB] bg-white">
        <div className="max-w-xl mx-auto">
          <button
            type="button"
            onClick={goNext}
            aria-disabled={!isCurrentStepValid}
            className={`w-full inline-flex items-center justify-center gap-2 py-3.5 px-6 rounded-xl text-sm font-bold transition-[transform,background-color,opacity] duration-150 active:scale-[0.97] cursor-pointer ${
              isCurrentStepValid
                ? 'bg-[#0066FF] hover:bg-[#0052CC] text-white'
                : 'bg-[#E5E8EB] text-[#8B95A1]'
            }`}
          >
            {step === TOTAL_STEPS ? (
              <>
                <Sparkles className="w-4 h-4" />
                完成評估，生成我的專屬課表
              </>
            ) : (
              <>
                下一步
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </div>
      </footer>
    </div>
  );
}
