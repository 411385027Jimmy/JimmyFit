import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Award,
  Bot,
  CalendarDays,
  Check,
  Clock,
  Dumbbell,
  Flame,
  Home,
  Layers,
  Scale,
  Sparkles,
  TrendingUp,
  User,
  Zap,
} from 'lucide-react';
import { TactileRippleOption } from '../../components/TactileRippleOption';
import { ThemeToggle } from '../../components/ThemeToggle';
import { EXERCISES } from '../../data/exercises';
import type {
  ExperienceLevel,
  Gender,
  UserProfile,
  WorkoutPlan,
} from '../../types/fitness';
import {
  computePhysiologyTargets,
  type PhysiologyTargets,
} from '../../utils/physiology';
import {
  formatDurationLabel,
  generateWeeklyWorkoutPlan,
} from '../planner/planGenerator';
import type { TrainingEnvironment, TrainingGoal } from '../planner/types';

export interface OnboardingWizardProps {
  onComplete: (
    profile: UserProfile,
    preGeneratedPlan?: WorkoutPlan,
  ) => Promise<void> | void;
  onSkip: () => void;
  onGoogleSignIn?: () => void;
}

const TOTAL_STEPS = 7;
const MIN_DURATION = 20;
const MAX_DURATION = 150;
const DURATION_TICKS = [30, 60, 90, 120, 150] as const;
const DAYS_OPTIONS = [2, 3, 4, 5, 6] as const;
const AUTO_ADVANCE_DELAY_MS = 340;
const CALC_DURATION_MS = 2500;

type WizardPhase = 'questions' | 'calculating' | 'preview';

const GENDER_OPTIONS: {
  id: Gender;
  title: string;
  subtitle: string;
  physiologyHint: string;
}[] = [
  {
    id: 'male',
    title: '男性',
    subtitle: '以男性基礎代謝與上下肢肌群分佈進行評估',
    physiologyHint: '標準推拉腿 / 上下肢容量配置',
  },
  {
    id: 'female',
    title: '女性',
    subtitle: '依女性生理代謝與恢復特性優化訓練結構',
    physiologyHint: '強化臀腿複合動作與下肢雕塑佔比',
  },
];

interface BodyFatPreset {
  id: string;
  value: number;
  label: string;
  rangeText: string;
  descMale: string;
  descFemale: string;
  level: 1 | 2 | 3 | 4;
}

const BODY_FAT_PRESETS: BodyFatPreset[] = [
  {
    id: 'bf-12',
    value: 12,
    label: '12%',
    rangeText: '精實線條型',
    descMale: '腹肌與肩臂線條清晰可見',
    descFemale: '運動員級精實線條（約 16–19%）',
    level: 1,
  },
  {
    id: 'bf-18',
    value: 18,
    label: '18%',
    rangeText: '健康標準型',
    descMale: '身形勻稱，微見核心輪廓',
    descFemale: '體態緊實勻稱（約 20–24%）',
    level: 2,
  },
  {
    id: 'bf-25',
    value: 25,
    label: '25%',
    rangeText: '微肉儲備型',
    descMale: '腰腹略有脂肪覆蓋，適合同步減脂增肌',
    descFemale: '腰臀柔和曲線，適合提升代謝密度',
    level: 3,
  },
  {
    id: 'bf-32',
    value: 32,
    label: '30%+',
    rangeText: '減脂啟動型',
    descMale: '優先安排大肌群複合與高耗能循環',
    descFemale: '優先安排下肢大肌群與漸進式代謝訓練',
    level: 4,
  },
];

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
    desc: '維持肌肉量同時拉高訓練密度，提高複合動作與代謝消耗',
    tag: '12–15 下 · 高代謝',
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
    desc: '接觸重訓未滿 6 個月，自動配置漸進容量上限與充裕組休',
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
  '演算性別、年齡與身體組成的基礎代謝 (BMR / TDEE)',
  '校正每日蛋白質需求與安全恢復週容量上限',
  '配對可用器材與肌群分化，生成個人化每週課表',
];

function useRollingNumber(
  target: number,
  active: boolean,
  durationMs = 2100,
): number {
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    if (!active) return;
    let rafId = 0;
    const start = performance.now();

    const tick = (now: number) => {
      const elapsed = now - start;
      const progress = Math.min(1, elapsed / durationMs);
      // Cubic ease-out
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(target * eased));
      if (progress < 1) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [target, active, durationMs]);

  return active ? display : target;
}

function BodyFatGraphic({
  level,
  active,
}: {
  level: 1 | 2 | 3 | 4;
  active: boolean;
}) {
  // Minimalist geometric body-composition silhouette & muscle-definition bars
  const waistWidth = level === 1 ? 16 : level === 2 ? 20 : level === 3 ? 25 : 30;
  const shoulderWidth = level === 1 ? 30 : level === 2 ? 30 : level === 3 ? 31 : 33;
  const cx = 24;
  const leftShoulder = cx - shoulderWidth / 2;
  const rightShoulder = cx + shoulderWidth / 2;
  const leftWaist = cx - waistWidth / 2;
  const rightWaist = cx + waistWidth / 2;

  return (
    <svg
      viewBox="0 0 48 48"
      className="w-11 h-11 shrink-0"
      aria-hidden="true"
    >
      <circle
        cx={cx}
        cy={9}
        r={5}
        className={
          active
            ? 'fill-[#0066FF] dark:fill-[#1677FF]'
            : 'fill-[#8B95A1] dark:fill-[#6B7280]'
        }
      />
      <path
        d={`M ${leftShoulder} 18 Q ${cx} 15 ${rightShoulder} 18 L ${rightWaist} 39 Q ${cx} 42 ${leftWaist} 39 Z`}
        className={
          active
            ? 'fill-[#0066FF]/20 dark:fill-[#1677FF]/30 stroke-[#0066FF] dark:stroke-[#1677FF]'
            : 'fill-[#E5E8EB] dark:fill-[#2A2E39] stroke-[#8B95A1] dark:stroke-[#6B7280]'
        }
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      {/* Definition lines for leaner presets */}
      {level <= 2 && (
        <path
          d={`M ${cx - 4} 24 H ${cx + 4} M ${cx - 3.5} 29 H ${cx + 3.5}${
            level === 1 ? ` M ${cx - 3} 34 H ${cx + 3}` : ''
          }`}
          className={
            active
              ? 'stroke-[#0066FF] dark:stroke-[#60A5FA]'
              : 'stroke-[#6B7684] dark:stroke-[#9CA3AF]'
          }
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}

const TITLE_START_DELAY = 0.14;
const TITLE_CHAR_INTERVAL = 0.058;

function getSubtitleDelay(title: string): number {
  const len = Array.from(title).length;
  return TITLE_START_DELAY + Math.min(len * TITLE_CHAR_INTERVAL, 1.05) + 0.14;
}

function getOptionsBaseDelay(title: string): number {
  return getSubtitleDelay(title) + 0.18;
}

function CoachQuestionHeader({
  eyebrow,
  title,
  subtitle,
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
}) {
  const titleChars = Array.from(title);
  const typingDuration = Math.min(
    titleChars.length * TITLE_CHAR_INTERVAL,
    1.05,
  );
  const subtitleDelay = getSubtitleDelay(title);

  return (
    <div className="space-y-3.5">
      {/* 1. Narrator / AI Coach Avatar pops in with playful spring */}
      <motion.div
        initial={{ opacity: 0, scale: 0.55, y: 8, rotate: -10 }}
        animate={{ opacity: 1, scale: 1, y: 0, rotate: 0 }}
        transition={{
          type: 'spring',
          stiffness: 420,
          damping: 20,
          mass: 0.75,
        }}
        className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-[#EFF6FF] dark:bg-[#1677FF]/15"
      >
        <div className="w-7 h-7 rounded-lg bg-[#0066FF] dark:bg-[#1677FF] text-white flex items-center justify-center shrink-0">
          <Bot className="w-4 h-4" />
        </div>
        <span className="text-xs font-bold text-[#0066FF] dark:text-[#60A5FA] tracking-wide">
          {eyebrow}
        </span>
        <span className="w-1.5 h-1.5 rounded-full bg-[#00C853] animate-pulse" />
      </motion.div>

      {/* 2. Visual-novel / Text-game narrator per-character subtitle pop-in */}
      <div className="space-y-2.5">
        <h1
          aria-label={title}
          className="text-2xl sm:text-[28px] font-extrabold text-[#191F28] dark:text-[#F3F4F6] tracking-tight leading-snug"
        >
          {titleChars.map((ch, idx) => (
            <motion.span
              key={`${idx}-${ch}`}
              aria-hidden="true"
              initial={{ opacity: 0, y: 16, scale: 0.72 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{
                type: 'spring',
                stiffness: 420,
                damping: 20,
                mass: 0.65,
                delay: TITLE_START_DELAY + idx * TITLE_CHAR_INTERVAL,
              }}
              className="inline-block whitespace-pre"
            >
              {ch}
            </motion.span>
          ))}
          <motion.span
            aria-hidden="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: [0, 1, 0, 1, 0, 1, 0] }}
            transition={{
              delay: TITLE_START_DELAY,
              duration: typingDuration + 0.65,
              times: [0, 0.12, 0.3, 0.5, 0.7, 0.88, 1],
            }}
            className="inline-block w-[3px] h-[0.92em] ml-1 align-middle rounded-full bg-[#0066FF] dark:bg-[#1677FF]"
          />
        </h1>

        {/* 3. Narrator dialogue subtitle pops up cleanly after title finishes */}
        <motion.div
          initial={{ opacity: 0, y: 14, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{
            type: 'spring',
            stiffness: 340,
            damping: 24,
            delay: subtitleDelay,
          }}
          className="pl-3 border-l-[3px] border-[#0066FF] dark:border-[#1677FF] py-0.5"
        >
          <p className="text-sm text-[#4E5968] dark:text-[#B0B8C1] leading-relaxed font-medium">
            {subtitle}
          </p>
        </motion.div>
      </div>
    </div>
  );
}

export function OnboardingWizard({
  onComplete,
  onSkip,
  onGoogleSignIn,
}: OnboardingWizardProps) {
  const [phase, setPhase] = useState<WizardPhase>('questions');
  const [step, setStep] = useState(1);
  const [direction, setDirection] = useState(1);
  const [validationError, setValidationError] = useState<string | null>(null);

  // Physiological & training answers
  const [gender, setGender] = useState<Gender | null>(null);
  const [age, setAge] = useState<string>('');
  const [heightCm, setHeightCm] = useState<string>('');
  const [weightKg, setWeightKg] = useState<string>('');
  const [skeletalMuscleKg, setSkeletalMuscleKg] = useState<string>('');
  const [bodyFatPresetId, setBodyFatPresetId] = useState<string | null>(null);
  const [bodyFatPct, setBodyFatPct] = useState<string>('');
  const [goal, setGoal] = useState<TrainingGoal | null>(null);
  const [experienceLevel, setExperienceLevel] =
    useState<ExperienceLevel | null>(null);
  const [daysPerWeek, setDaysPerWeek] = useState<number | null>(null);
  const [sessionDurationMin, setSessionDurationMin] = useState<number>(60);
  const [environment, setEnvironment] = useState<TrainingEnvironment | null>(
    null,
  );

  // Calculation & generated preview state
  const [calcStage, setCalcStage] = useState(0);
  const [computedProfile, setComputedProfile] = useState<UserProfile | null>(
    null,
  );
  const [generatedPlan, setGeneratedPlan] = useState<WorkoutPlan | null>(null);
  const [physiologyTargets, setPhysiologyTargets] =
    useState<PhysiologyTargets | null>(null);
  const [isFinalizing, setIsFinalizing] = useState(false);

  const pendingAdvanceRef = useRef<number | null>(null);

  const exerciseMap = useMemo(
    () => new Map(EXERCISES.map((ex) => [ex.id, ex])),
    [],
  );

  const clearPendingAdvance = () => {
    if (pendingAdvanceRef.current !== null) {
      window.clearTimeout(pendingAdvanceRef.current);
      pendingAdvanceRef.current = null;
    }
  };

  useEffect(() => {
    return () => clearPendingAdvance();
  }, []);

  // 2.5-second calculation timer -> unfolds preview
  useEffect(() => {
    if (phase !== 'calculating') return;
    const t1 = window.setTimeout(() => setCalcStage(1), 750);
    const t2 = window.setTimeout(() => setCalcStage(2), 1550);
    const t3 = window.setTimeout(() => {
      setPhase('preview');
    }, CALC_DURATION_MS);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [phase]);

  const rollingProteinMin = useRollingNumber(
    physiologyTargets?.proteinMinG ?? 0,
    phase === 'calculating',
    2100,
  );
  const rollingProteinMax = useRollingNumber(
    physiologyTargets?.proteinMaxG ?? 0,
    phase === 'calculating',
    2150,
  );
  const rollingKcalMin = useRollingNumber(
    physiologyTargets?.targetKcalMin ?? 0,
    phase === 'calculating',
    2200,
  );
  const rollingKcalMax = useRollingNumber(
    physiologyTargets?.targetKcalMax ?? 0,
    phase === 'calculating',
    2250,
  );
  const rollingWeeklySets = useRollingNumber(
    physiologyTargets?.weeklyTotalSets ?? 0,
    phase === 'calculating',
    2000,
  );

  const buildAndLaunchCalculation = (
    overrideEnv?: TrainingEnvironment,
  ) => {
    const finalEnv = overrideEnv ?? environment ?? 'full_gym';
    const parsedAge = Number(age);
    const parsedHeight = Number(heightCm);
    const parsedWeight = Number(weightKg);
    const parsedMuscle = skeletalMuscleKg.trim()
      ? Number(skeletalMuscleKg)
      : undefined;
    const parsedFat = bodyFatPct.trim() ? Number(bodyFatPct) : undefined;
    const now = Date.now();

    const profile: UserProfile = {
      gender: gender ?? 'male',
      age:
        Number.isFinite(parsedAge) && parsedAge >= 14 && parsedAge <= 90
          ? Math.round(parsedAge)
          : 28,
      goal: goal ?? 'hypertrophy',
      experienceLevel: experienceLevel ?? 'intermediate',
      daysPerWeek: daysPerWeek ?? 4,
      sessionDurationMin,
      environment: finalEnv,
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

    const plan = generateWeeklyWorkoutPlan(EXERCISES, {
      goal: profile.goal,
      experienceLevel: profile.experienceLevel,
      daysPerWeek: profile.daysPerWeek,
      sessionDurationMin: profile.sessionDurationMin,
      environment: profile.environment,
      gender: profile.gender,
      age: profile.age,
      bodyFatPct: profile.bodyFatPct,
    });

    const targets = computePhysiologyTargets(profile, plan);

    setComputedProfile(profile);
    setGeneratedPlan(plan);
    setPhysiologyTargets(targets);
    setCalcStage(0);
    setPhase('calculating');
  };

  const scheduleAutoAdvance = (nextStepOrFinish: number | 'finish', overrideEnv?: TrainingEnvironment) => {
    clearPendingAdvance();
    pendingAdvanceRef.current = window.setTimeout(() => {
      pendingAdvanceRef.current = null;
      setValidationError(null);
      if (nextStepOrFinish === 'finish') {
        buildAndLaunchCalculation(overrideEnv);
      } else {
        setDirection(1);
        setStep(nextStepOrFinish);
      }
    }, AUTO_ADVANCE_DELAY_MS);
  };

  const validateCurrentStep = (): string | null => {
    switch (step) {
      case 1:
        return gender ? null : '請先選擇生理性別以精準計算代謝參數';
      case 2: {
        const a = Number(age);
        const h = Number(heightCm);
        const w = Number(weightKg);
        if (!age.trim() || !Number.isFinite(a) || a < 14 || a > 90) {
          return '請輸入有效的年齡（14–90 歲）';
        }
        if (!heightCm.trim() || !Number.isFinite(h) || h < 100 || h > 250) {
          return '請輸入有效的身高（100–250 cm）';
        }
        if (!weightKg.trim() || !Number.isFinite(w) || w < 25 || w > 250) {
          return '請輸入有效的當前體重（25–250 kg）';
        }
        return null;
      }
      case 3: {
        if (bodyFatPct.trim()) {
          const bf = Number(bodyFatPct);
          if (!Number.isFinite(bf) || bf < 4 || bf > 60) {
            return '體脂率請輸入 4–60 之間的數值，或留空略過';
          }
        }
        return null;
      }
      case 4:
        return goal ? null : '請先選擇一項核心訓練目標';
      case 5:
        return experienceLevel ? null : '請先選擇你的訓練經驗等級';
      case 6:
        return daysPerWeek ? null : '請先選擇每週預計訓練天數';
      case 7:
        return environment ? null : '請先選擇你的訓練器材環境';
      default:
        return null;
    }
  };

  const isCurrentStepValid = validateCurrentStep() === null;

  const goNext = () => {
    clearPendingAdvance();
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

    buildAndLaunchCalculation();
  };

  const goBack = () => {
    clearPendingAdvance();
    if (step > 1) {
      setValidationError(null);
      setDirection(-1);
      setStep((s) => s - 1);
    }
  };

  const handleConfirmPlan = async () => {
    if (!computedProfile || !generatedPlan || isFinalizing) return;
    setIsFinalizing(true);
    await Promise.resolve(onComplete(computedProfile, generatedPlan));
  };

  // =========================================================================
  // PHASE 2: 2.5s Dynamic Physiological Calculation Dashboard
  // =========================================================================
  if (phase === 'calculating' && physiologyTargets) {
    return (
      <div className="fixed inset-0 z-50 bg-white dark:bg-[#0D0E12] flex flex-col items-center justify-center p-5 sm:p-6">
        <div className="w-full max-w-lg space-y-6">
          {/* Header */}
          <div className="text-center space-y-2">
            <motion.div
              initial={{ scale: 0.85, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 400, damping: 24 }}
              className="w-12 h-12 mx-auto rounded-xl bg-[#0066FF] dark:bg-[#1677FF] text-white flex items-center justify-center"
            >
              <Sparkles className="w-6 h-6" />
            </motion.div>
            <h2 className="text-xl sm:text-2xl font-bold text-[#191F28] dark:text-[#F3F4F6] tracking-tight">
              專屬課表運算中
            </h2>
            <p className="text-sm text-[#6B7684] dark:text-[#9CA3AF]">
              依據你的生理參數即時推算營養基準與週訓練容量
            </p>
          </div>

          {/* Rolling Telemetry Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-4 rounded-xl bg-[#F4F6F8] dark:bg-[#181A20] space-y-1">
              <span className="text-[11px] font-semibold text-[#6B7684] dark:text-[#9CA3AF]">
                每日建議蛋白質
              </span>
              <div className="text-xl font-bold font-mono tabular-nums text-[#0066FF] dark:text-[#4096FF]">
                {rollingProteinMin}–{rollingProteinMax}
                <span className="text-xs font-semibold ml-1 text-[#4E5968] dark:text-[#9CA3AF]">
                  g
                </span>
              </div>
              <span className="text-[11px] text-[#8B95A1] dark:text-[#6B7280] block">
                保護肌肉合成
              </span>
            </div>

            <div className="p-4 rounded-xl bg-[#F4F6F8] dark:bg-[#181A20] space-y-1">
              <span className="text-[11px] font-semibold text-[#6B7684] dark:text-[#9CA3AF]">
                建議熱量區間 (TDEE)
              </span>
              <div className="text-xl font-bold font-mono tabular-nums text-[#191F28] dark:text-[#F3F4F6]">
                {rollingKcalMin}–{rollingKcalMax}
                <span className="text-xs font-semibold ml-1 text-[#4E5968] dark:text-[#9CA3AF]">
                  kcal
                </span>
              </div>
              <span className="text-[11px] font-mono tabular-nums text-[#8B95A1] dark:text-[#6B7280] block">
                BMR {physiologyTargets.bmrKcal} kcal
              </span>
            </div>

            <div className="p-4 rounded-xl bg-[#F4F6F8] dark:bg-[#181A20] space-y-1">
              <span className="text-[11px] font-semibold text-[#6B7684] dark:text-[#9CA3AF]">
                每週有效總組數
              </span>
              <div className="text-xl font-bold font-mono tabular-nums text-[#00C853]">
                {rollingWeeklySets}
                <span className="text-xs font-semibold ml-1 text-[#4E5968] dark:text-[#9CA3AF]">
                  組 / 週
                </span>
              </div>
              <span className="text-[11px] font-mono tabular-nums text-[#8B95A1] dark:text-[#6B7280] block">
                {generatedPlan?.days.length ?? 4} 天分化
              </span>
            </div>
          </div>

          {/* Single Electric Blue Shimmering Progress Bar */}
          <div className="space-y-2">
            <div className="h-2 rounded-full bg-[#E5E8EB] dark:bg-[#22252E] overflow-hidden">
              <motion.div
                initial={{ width: '4%' }}
                animate={{ width: '100%' }}
                transition={{
                  duration: CALC_DURATION_MS / 1000,
                  ease: [0.22, 1, 0.36, 1],
                }}
                className="h-full rounded-full animate-shimmer-bar"
              />
            </div>
            <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-[#6B7684] dark:text-[#9CA3AF]">
              <span>IRONFLOW PHYSIOLOGY ENGINE</span>
              <span>
                {calcStage === 0 ? '35%' : calcStage === 1 ? '72%' : '98%'}
              </span>
            </div>
          </div>

          {/* Calculation Steps Checklist */}
          <div className="space-y-2.5 bg-[#F4F6F8] dark:bg-[#181A20] p-4 rounded-xl">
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
                        ? 'bg-[#00C853] text-white'
                        : active
                          ? 'bg-[#0066FF] dark:bg-[#1677FF] text-white'
                          : 'bg-[#E5E8EB] dark:bg-[#22252E] text-[#8B95A1]'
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
                        ? 'font-semibold text-[#191F28] dark:text-[#F3F4F6]'
                        : 'text-[#8B95A1] dark:text-[#6B7280]'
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

  // =========================================================================
  // PHASE 3: Generated Weekly Plan Preview (Unfolds right after 2.5s calc)
  // =========================================================================
  if (phase === 'preview' && generatedPlan && physiologyTargets) {
    return (
      <div className="fixed inset-0 z-50 bg-white dark:bg-[#0D0E12] flex flex-col">
        <header className="px-4 sm:px-6 pt-4 pb-3 border-b border-[#E5E8EB] dark:border-white/[0.08] shrink-0">
          <div className="max-w-2xl mx-auto flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setPhase('questions')}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 -ml-2 rounded-lg text-xs font-semibold text-[#4E5968] dark:text-[#9CA3AF] hover:text-[#191F28] dark:hover:text-[#F3F4F6] hover:bg-[#F4F6F8] dark:hover:bg-[#181A20] transition-transform duration-150 active:scale-[0.97] cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              微調評估
            </button>
            <ThemeToggle compact layoutGroupId="onboarding-preview-theme" />
          </div>
        </header>

        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="max-w-2xl mx-auto space-y-5"
          >
            {/* Title */}
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#00C853]/12 text-[#00A846] dark:text-[#00C853] text-xs font-bold">
                <Check className="w-3.5 h-3.5" />
                專屬課表與生理基準已生成
              </div>
              <h1 className="text-2xl font-bold text-[#191F28] dark:text-[#F3F4F6] tracking-tight">
                {generatedPlan.name}
              </h1>
              <p className="text-xs text-[#6B7684] dark:text-[#9CA3AF]">
                已同步準備寫入你的首筆體態紀錄，進入首頁後可隨時編輯任一動作與組數。
              </p>
            </div>

            {/* Key Physiology Summary Strip */}
            <div className="grid grid-cols-3 gap-2.5">
              <div className="p-3.5 rounded-xl bg-[#F4F6F8] dark:bg-[#181A20]">
                <span className="text-[11px] font-medium text-[#6B7684] dark:text-[#9CA3AF] block">
                  每日蛋白質
                </span>
                <span className="text-base sm:text-lg font-bold font-mono tabular-nums text-[#0066FF] dark:text-[#4096FF]">
                  {physiologyTargets.proteinMinG}–{physiologyTargets.proteinMaxG}g
                </span>
              </div>
              <div className="p-3.5 rounded-xl bg-[#F4F6F8] dark:bg-[#181A20]">
                <span className="text-[11px] font-medium text-[#6B7684] dark:text-[#9CA3AF] block">
                  建議熱量
                </span>
                <span className="text-base sm:text-lg font-bold font-mono tabular-nums text-[#191F28] dark:text-[#F3F4F6]">
                  {physiologyTargets.targetKcalMin}–{physiologyTargets.targetKcalMax}
                </span>
              </div>
              <div className="p-3.5 rounded-xl bg-[#F4F6F8] dark:bg-[#181A20]">
                <span className="text-[11px] font-medium text-[#6B7684] dark:text-[#9CA3AF] block">
                  週總組數
                </span>
                <span className="text-base sm:text-lg font-bold font-mono tabular-nums text-[#00C853]">
                  {physiologyTargets.weeklyTotalSets} 組
                </span>
              </div>
            </div>

            {/* Physiological Tailoring Notes */}
            {physiologyTargets.tailoringHighlights.length > 0 && (
              <div className="p-4 rounded-xl bg-[#EFF6FF] dark:bg-[#1677FF]/12 space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#0066FF] dark:text-[#60A5FA]">
                  <Sparkles className="w-3.5 h-3.5" />
                  生理參數連動調整說明
                </div>
                <ul className="space-y-1.5">
                  {physiologyTargets.tailoringHighlights.map((note) => (
                    <li
                      key={note}
                      className="text-xs text-[#333D4B] dark:text-[#D1D5DB] flex items-start gap-2 leading-relaxed"
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-[#0066FF] dark:bg-[#4096FF] mt-1.5 shrink-0" />
                      <span>{note}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Generated Weekly Days Preview */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#4E5968] dark:text-[#9CA3AF] flex items-center gap-1.5">
                  <CalendarDays className="w-3.5 h-3.5 text-[#0066FF] dark:text-[#4096FF]" />
                  每週 {generatedPlan.days.length} 天課表預覽
                </span>
                <span className="text-[11px] font-mono tabular-nums text-[#6B7684] dark:text-[#9CA3AF]">
                  單次約 {generatedPlan.sessionDurationMin} 分鐘
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {generatedPlan.days.map((day, idx) => (
                  <motion.div
                    key={day.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: 0.22,
                      delay: 0.05 * idx,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    className="p-4 rounded-xl bg-[#F4F6F8] dark:bg-[#181A20] space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <span className="text-[11px] font-mono tabular-nums font-bold text-[#0066FF] dark:text-[#4096FF]">
                          DAY {day.dayNumber}
                        </span>
                        <h3 className="text-sm font-bold text-[#191F28] dark:text-[#F3F4F6]">
                          {day.title}
                        </h3>
                      </div>
                      <span className="text-[11px] font-mono tabular-nums font-semibold px-2 py-0.5 rounded-md bg-white dark:bg-[#22252E] text-[#4E5968] dark:text-[#9CA3AF]">
                        {day.exercises.length} 動作
                      </span>
                    </div>

                    <div className="space-y-1.5 pt-1 border-t border-[#E5E8EB] dark:border-white/[0.06]">
                      {day.exercises.map((entry) => {
                        const exName =
                          exerciseMap
                            .get(entry.exerciseId)
                            ?.name.split(' (')[0] ?? entry.exerciseId;
                        return (
                          <div
                            key={entry.id}
                            className="flex items-center justify-between gap-2 text-xs"
                          >
                            <span className="text-[#333D4B] dark:text-[#D1D5DB] truncate">
                              {exName}
                            </span>
                            <span className="font-mono tabular-nums text-[11px] text-[#6B7684] dark:text-[#9CA3AF] shrink-0">
                              {entry.targetSets}×{entry.targetRepsRange} · 休{' '}
                              {entry.restSeconds}s
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </motion.div>
                ))}
              </div>
            </div>
          </motion.div>
        </div>

        {/* Sticky Confirm CTA */}
        <footer className="px-4 sm:px-6 py-4 border-t border-[#E5E8EB] dark:border-white/[0.08] bg-white dark:bg-[#0D0E12] shrink-0">
          <div className="max-w-2xl mx-auto">
            <button
              type="button"
              disabled={isFinalizing}
              onClick={() => void handleConfirmPlan()}
              className="w-full inline-flex items-center justify-center gap-2 py-3.5 px-6 rounded-xl text-sm font-bold bg-[#0066FF] dark:bg-[#1677FF] hover:bg-[#0052CC] text-white disabled:opacity-60 transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              {isFinalizing ? '正在建立你的專屬訓練空間...' : '開始使用我的專屬課表'}
            </button>
          </div>
        </footer>
      </div>
    );
  }

  // =========================================================================
  // PHASE 1: Conversational Multi-Step Onboarding Wizard
  // =========================================================================
  const progressPct = (step / TOTAL_STEPS) * 100;
  const isSingleChoiceStep =
    step === 1 || step === 4 || step === 5 || step === 7;

  return (
    <div className="fixed inset-0 z-50 bg-white dark:bg-[#0D0E12] flex flex-col">
      {/* Top Bar */}
      <header className="px-4 sm:px-6 pt-4 pb-3 max-w-xl w-full mx-auto space-y-3 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {step > 1 ? (
              <button
                type="button"
                onClick={goBack}
                aria-label="上一步"
                className="p-2 -ml-2 rounded-lg text-[#4E5968] dark:text-[#9CA3AF] hover:text-[#191F28] dark:hover:text-[#F3F4F6] hover:bg-[#F4F6F8] dark:hover:bg-[#181A20] transition-transform duration-150 active:scale-[0.97] cursor-pointer"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
            ) : (
              <div className="w-8 h-8 rounded-lg bg-[#0066FF] dark:bg-[#1677FF] flex items-center justify-center">
                <Dumbbell className="w-4 h-4 text-white" />
              </div>
            )}
            <span className="text-xs font-mono tabular-nums font-bold text-[#6B7684] dark:text-[#9CA3AF]">
              STEP {step} / {TOTAL_STEPS}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <ThemeToggle compact layoutGroupId="onboarding-theme-toggle" />
            <button
              type="button"
              onClick={onSkip}
              className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-[#6B7684] dark:text-[#9CA3AF] hover:text-[#191F28] dark:hover:text-[#F3F4F6] hover:bg-[#F4F6F8] dark:hover:bg-[#181A20] transition-transform duration-150 active:scale-[0.97] cursor-pointer"
            >
              先略過
            </button>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="h-1.5 rounded-full bg-[#E5E8EB] dark:bg-[#22252E] overflow-hidden">
          <motion.div
            className="h-full bg-[#0066FF] dark:bg-[#1677FF] rounded-full"
            initial={false}
            animate={{ width: `${progressPct}%` }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
          />
        </div>
      </header>

      {/* Main Conversational Step Content */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4">
        <div className="max-w-xl mx-auto">
          <motion.div
            key={step}
            initial={{ x: direction >= 0 ? 28 : -28, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="space-y-6"
          >
            {/* STEP 1: Gender */}
            {step === 1 && (
              <>
                <CoachQuestionHeader
                  eyebrow="IronFlow AI 個人評估"
                  title="嗨！先認識一下你的生理性別"
                  subtitle="這將幫助我們精準計算你的基礎代謝率 (BMR)、蛋白質建議量與上下肢肌群配比。"
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {GENDER_OPTIONS.map((opt, idx) => {
                    const active = gender === opt.id;
                    return (
                      <TactileRippleOption
                        key={opt.id}
                        selected={active}
                        staggerIndex={idx}
                        staggerBaseDelay={getOptionsBaseDelay('嗨！先認識一下你的生理性別')}
                        onSelect={() => {
                          setGender(opt.id);
                          setValidationError(null);
                          scheduleAutoAdvance(2);
                        }}
                        className="p-5"
                      >
                        <div className="space-y-3">
                          <div className="flex items-center justify-between">
                            <div
                              className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                                active
                                  ? 'bg-[#0066FF] dark:bg-[#1677FF] text-white'
                                  : 'bg-white dark:bg-[#22252E] text-[#4E5968] dark:text-[#9CA3AF]'
                              }`}
                            >
                              <User className="w-5 h-5" />
                            </div>
                            {active && (
                              <span className="w-6 h-6 rounded-full bg-[#0066FF] dark:bg-[#1677FF] text-white flex items-center justify-center">
                                <Check className="w-3.5 h-3.5" />
                              </span>
                            )}
                          </div>
                          <div className="space-y-1">
                            <p className="text-lg font-bold text-[#191F28] dark:text-[#F3F4F6]">
                              {opt.title}
                            </p>
                            <p className="text-xs text-[#4E5968] dark:text-[#9CA3AF] leading-relaxed">
                              {opt.subtitle}
                            </p>
                          </div>
                          <div className="pt-1">
                            <span className="inline-block text-[11px] font-semibold px-2 py-0.5 rounded-md bg-white dark:bg-[#22252E] text-[#0066FF] dark:text-[#4096FF]">
                              {opt.physiologyHint}
                            </span>
                          </div>
                        </div>
                      </TactileRippleOption>
                    );
                  })}
                </div>

                {onGoogleSignIn && (
                  <div className="pt-2 text-center">
                    <button
                      type="button"
                      onClick={onGoogleSignIn}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-[#F4F6F8] dark:bg-[#181A20] hover:bg-[#EDF1F7] dark:hover:bg-[#1F222A] text-[#4E5968] dark:text-[#D1D5DB] transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer"
                    >
                      已有帳號？使用 Google 登入還原雲端資料
                    </button>
                  </div>
                )}
              </>
            )}

            {/* STEP 2: Age, Height, Weight */}
            {step === 2 && (
              <>
                <CoachQuestionHeader
                  eyebrow="基礎生理數據"
                  title="你的年齡、身高與當前體重？"
                  subtitle="40 歲以上會自動啟動關節保護與恢復組休強化；體重將同步建立你的第一筆體態紀錄。"
                />

                <motion.div
                  initial={{ opacity: 0, y: 16, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{
                    type: 'spring',
                    stiffness: 380,
                    damping: 25,
                    delay: getOptionsBaseDelay('你的年齡、身高與當前體重？'),
                  }}
                  className="p-4 sm:p-5 rounded-xl bg-[#F4F6F8] dark:bg-[#181A20] space-y-4"
                >
                  <div className="grid grid-cols-3 gap-3">
                    <label className="space-y-1.5">
                      <span className="text-xs font-semibold text-[#4E5968] dark:text-[#9CA3AF] block">
                        年齡 (歲) *
                      </span>
                      <input
                        type="number"
                        required
                        min={14}
                        max={90}
                        step={1}
                        placeholder="28"
                        value={age}
                        onChange={(e) => {
                          setAge(e.target.value);
                          setValidationError(null);
                        }}
                        className="w-full px-3 py-2.5 rounded-lg bg-white dark:bg-[#22252E] border border-[#D1D6DB] dark:border-white/[0.1] text-base font-mono tabular-nums font-bold text-[#191F28] dark:text-[#F3F4F6] placeholder-[#B0B8C1] dark:placeholder-[#6B7280] focus:outline-none focus:border-[#0066FF] dark:focus:border-[#1677FF]"
                      />
                    </label>

                    <label className="space-y-1.5">
                      <span className="text-xs font-semibold text-[#4E5968] dark:text-[#9CA3AF] block">
                        身高 (cm) *
                      </span>
                      <input
                        type="number"
                        required
                        min={100}
                        max={250}
                        step={0.5}
                        placeholder="173"
                        value={heightCm}
                        onChange={(e) => {
                          setHeightCm(e.target.value);
                          setValidationError(null);
                        }}
                        className="w-full px-3 py-2.5 rounded-lg bg-white dark:bg-[#22252E] border border-[#D1D6DB] dark:border-white/[0.1] text-base font-mono tabular-nums font-bold text-[#191F28] dark:text-[#F3F4F6] placeholder-[#B0B8C1] dark:placeholder-[#6B7280] focus:outline-none focus:border-[#0066FF] dark:focus:border-[#1677FF]"
                      />
                    </label>

                    <label className="space-y-1.5">
                      <span className="text-xs font-semibold text-[#4E5968] dark:text-[#9CA3AF] block">
                        體重 (kg) *
                      </span>
                      <input
                        type="number"
                        required
                        min={25}
                        max={250}
                        step={0.1}
                        placeholder="70"
                        value={weightKg}
                        onChange={(e) => {
                          setWeightKg(e.target.value);
                          setValidationError(null);
                        }}
                        className="w-full px-3 py-2.5 rounded-lg bg-white dark:bg-[#22252E] border border-[#D1D6DB] dark:border-white/[0.1] text-base font-mono tabular-nums font-bold text-[#191F28] dark:text-[#F3F4F6] placeholder-[#B0B8C1] dark:placeholder-[#6B7280] focus:outline-none focus:border-[#0066FF] dark:focus:border-[#1677FF]"
                      />
                    </label>
                  </div>

                  <div className="pt-3 border-t border-[#E5E8EB] dark:border-white/[0.08]">
                    <label className="space-y-1.5 block">
                      <span className="text-xs font-medium text-[#6B7684] dark:text-[#9CA3AF] flex items-center gap-1.5">
                        <Scale className="w-3.5 h-3.5 text-[#0066FF] dark:text-[#4096FF]" />
                        骨骼肌量 (kg · 選填，若有 InBody 數據可填寫)
                      </span>
                      <input
                        type="number"
                        min={10}
                        max={90}
                        step={0.1}
                        placeholder="例如 33.5（可留空）"
                        value={skeletalMuscleKg}
                        onChange={(e) => setSkeletalMuscleKg(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-lg bg-white dark:bg-[#22252E] border border-[#D1D6DB] dark:border-white/[0.1] text-sm font-mono tabular-nums font-semibold text-[#191F28] dark:text-[#F3F4F6] placeholder-[#B0B8C1] dark:placeholder-[#6B7280] focus:outline-none focus:border-[#0066FF] dark:focus:border-[#1677FF]"
                      />
                    </label>
                  </div>
                </motion.div>
              </>
            )}

            {/* STEP 3: Body Fat % (4 Visual Range Cards + Optional Exact Input) */}
            {step === 3 && (
              <>
                <CoachQuestionHeader
                  eyebrow="體脂區間估算（選填）"
                  title="目前體態最接近哪個體脂區間？"
                  subtitle="點選任一區間卡片即自動進入下一題；也可在下方輸入精確體脂率或直接略過。"
                />

                <div className="grid grid-cols-2 gap-3">
                  {BODY_FAT_PRESETS.map((preset, idx) => {
                    const active = bodyFatPresetId === preset.id;
                    const desc =
                      gender === 'female' ? preset.descFemale : preset.descMale;
                    return (
                      <TactileRippleOption
                        key={preset.id}
                        selected={active}
                        staggerIndex={idx}
                        staggerBaseDelay={getOptionsBaseDelay('目前體態最接近哪個體脂區間？')}
                        onSelect={() => {
                          setBodyFatPresetId(preset.id);
                          setBodyFatPct(String(preset.value));
                          setValidationError(null);
                          scheduleAutoAdvance(4);
                        }}
                        className="p-3.5 sm:p-4"
                      >
                        <div className="space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <BodyFatGraphic
                              level={preset.level}
                              active={active}
                            />
                            <div className="text-right">
                              <div className="text-lg font-bold font-mono tabular-nums text-[#191F28] dark:text-[#F3F4F6]">
                                {preset.label}
                              </div>
                              <div className="text-[11px] font-semibold text-[#0066FF] dark:text-[#4096FF]">
                                {preset.rangeText}
                              </div>
                            </div>
                          </div>
                          <p className="text-[11px] text-[#4E5968] dark:text-[#9CA3AF] leading-relaxed">
                            {desc}
                          </p>
                        </div>
                      </TactileRippleOption>
                    );
                  })}
                </div>

                {/* Optional Exact Input */}
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.25,
                    delay: getOptionsBaseDelay('目前體態最接近哪個體脂區間？') + 0.34,
                  }}
                  className="p-3.5 rounded-xl bg-[#F4F6F8] dark:bg-[#181A20] flex flex-col sm:flex-row sm:items-center gap-3"
                >
                  <label className="flex-1 flex items-center justify-between gap-3">
                    <span className="text-xs font-semibold text-[#4E5968] dark:text-[#9CA3AF] shrink-0">
                      或輸入精確體脂率 (%)
                    </span>
                    <input
                      type="number"
                      min={4}
                      max={60}
                      step={0.1}
                      placeholder="例如 19.5"
                      value={bodyFatPct}
                      onChange={(e) => {
                        setBodyFatPct(e.target.value);
                        setBodyFatPresetId(null);
                        setValidationError(null);
                      }}
                      className="w-28 px-3 py-2 rounded-lg bg-white dark:bg-[#22252E] border border-[#D1D6DB] dark:border-white/[0.1] text-sm font-mono tabular-nums font-bold text-[#191F28] dark:text-[#F3F4F6] placeholder-[#B0B8C1] dark:placeholder-[#6B7280] focus:outline-none focus:border-[#0066FF] dark:focus:border-[#1677FF] text-right"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      clearPendingAdvance();
                      setBodyFatPresetId(null);
                      setBodyFatPct('');
                      setValidationError(null);
                      setDirection(1);
                      setStep(4);
                    }}
                    className="px-3 py-2 rounded-lg text-xs font-semibold text-[#6B7684] dark:text-[#9CA3AF] hover:text-[#191F28] dark:hover:text-[#F3F4F6] bg-white dark:bg-[#22252E] transition-transform duration-150 active:scale-[0.97] cursor-pointer shrink-0"
                  >
                    暫不填寫，跳過
                  </button>
                </motion.div>
              </>
            )}

            {/* STEP 4: Core Goal */}
            {step === 4 && (
              <>
                <CoachQuestionHeader
                  eyebrow="核心訓練目標"
                  title="接下來 8 週你最想達成什麼？"
                  subtitle="系統會連動你的目標、性別與體脂參數，配置最佳複合動作比重與代謝密度。"
                />

                <div className="space-y-3">
                  {GOAL_OPTIONS.map((opt, idx) => {
                    const Icon = opt.icon;
                    const active = goal === opt.id;
                    return (
                      <TactileRippleOption
                        key={opt.id}
                        selected={active}
                        staggerIndex={idx}
                        staggerBaseDelay={getOptionsBaseDelay('接下來 8 週你最想達成什麼？')}
                        onSelect={() => {
                          setGoal(opt.id);
                          setValidationError(null);
                          scheduleAutoAdvance(5);
                        }}
                        className="p-4"
                      >
                        <div className="flex items-start gap-3.5">
                          <div
                            className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
                              active
                                ? 'bg-[#0066FF] dark:bg-[#1677FF] text-white'
                                : 'bg-white dark:bg-[#22252E] text-[#4E5968] dark:text-[#9CA3AF]'
                            }`}
                          >
                            <Icon className="w-5 h-5" />
                          </div>
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-base font-bold text-[#191F28] dark:text-[#F3F4F6]">
                                {opt.title}
                              </span>
                              <span className="text-[11px] font-mono tabular-nums font-semibold px-2 py-0.5 rounded-md bg-white dark:bg-[#22252E] text-[#0066FF] dark:text-[#4096FF]">
                                {opt.tag}
                              </span>
                            </div>
                            <p className="text-xs text-[#4E5968] dark:text-[#9CA3AF] leading-relaxed">
                              {opt.desc}
                            </p>
                          </div>
                        </div>
                      </TactileRippleOption>
                    );
                  })}
                </div>
              </>
            )}

            {/* STEP 5: Experience Level */}
            {step === 5 && (
              <>
                <CoachQuestionHeader
                  eyebrow="訓練資歷評估"
                  title="你的重訓經驗等級？"
                  subtitle="我們會依你的動作熟練度調整單日容量上限與組間恢復秒數。"
                />

                <div className="space-y-3">
                  {EXPERIENCE_OPTIONS.map((opt, idx) => {
                    const Icon = opt.icon;
                    const active = experienceLevel === opt.id;
                    return (
                      <TactileRippleOption
                        key={opt.id}
                        selected={active}
                        staggerIndex={idx}
                        staggerBaseDelay={getOptionsBaseDelay('你的重訓經驗等級？')}
                        onSelect={() => {
                          setExperienceLevel(opt.id);
                          setValidationError(null);
                          scheduleAutoAdvance(6);
                        }}
                        className="p-4"
                      >
                        <div className="flex items-start gap-3.5">
                          <div
                            className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
                              active
                                ? 'bg-[#0066FF] dark:bg-[#1677FF] text-white'
                                : 'bg-white dark:bg-[#22252E] text-[#4E5968] dark:text-[#9CA3AF]'
                            }`}
                          >
                            <Icon className="w-5 h-5" />
                          </div>
                          <div className="space-y-1">
                            <p className="text-base font-bold text-[#191F28] dark:text-[#F3F4F6]">
                              {opt.title}
                            </p>
                            <p className="text-xs text-[#4E5968] dark:text-[#9CA3AF] leading-relaxed">
                              {opt.desc}
                            </p>
                          </div>
                        </div>
                      </TactileRippleOption>
                    );
                  })}
                </div>
              </>
            )}

            {/* STEP 6: Weekly Days + Duration Slider */}
            {step === 6 && (
              <>
                <CoachQuestionHeader
                  eyebrow="每週訓練節奏"
                  title="每週預計練幾天？每次多長？"
                  subtitle="拖動拉條可設定 20 分鐘至 2.5 小時，系統會自動計算最適合的分化與動作數。"
                />

                <div className="space-y-5">
                  <div className="space-y-2.5">
                    <span className="text-xs font-semibold text-[#4E5968] dark:text-[#9CA3AF] block">
                      每週訓練天數 *
                    </span>
                    <div className="grid grid-cols-5 gap-2">
                      {DAYS_OPTIONS.map((d, idx) => {
                        const active = daysPerWeek === d;
                        return (
                          <TactileRippleOption
                            key={d}
                            selected={active}
                            staggerIndex={idx}
                            staggerBaseDelay={getOptionsBaseDelay('每週預計練幾天？每次多長？')}
                            onSelect={() => {
                              setDaysPerWeek(d);
                              setValidationError(null);
                            }}
                            className="py-3.5 text-center"
                          >
                            <div
                              className={`text-xl font-bold font-mono tabular-nums ${
                                active
                                  ? 'text-[#0066FF] dark:text-[#4096FF]'
                                  : 'text-[#191F28] dark:text-[#F3F4F6]'
                              }`}
                            >
                              {d}
                            </div>
                            <div className="text-[11px] font-medium text-[#6B7684] dark:text-[#9CA3AF] mt-0.5">
                              天/週
                            </div>
                          </TactileRippleOption>
                        );
                      })}
                    </div>

                    {daysPerWeek && (
                      <motion.p
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="text-xs text-[#0066FF] dark:text-[#60A5FA] font-medium bg-[#EFF6FF] dark:bg-[#1677FF]/15 px-3 py-2 rounded-lg"
                      >
                        推薦分化：
                        {daysPerWeek === 2
                          ? '每週 2 天全身綜合強化'
                          : daysPerWeek === 3
                            ? gender === 'female' || goal === 'fat_loss'
                              ? '每週 3 天臀腿雙循環 + 上肢複合'
                              : '每週 3 天推拉腿 (PPL) 分化'
                            : daysPerWeek === 4
                              ? '每週 4 天上下肢 (Upper / Lower) 循環'
                              : daysPerWeek === 5
                                ? '每週 5 天上下肢 + 專項混合強化'
                                : '每週 6 天雙循環推拉腿 (PPL × 2)'}
                      </motion.p>
                    )}
                  </div>

                  {/* Duration Slider (20 - 150 min) */}
                  <motion.div
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: 0.25,
                      delay: getOptionsBaseDelay('每週預計練幾天？每次多長？') + 0.4,
                    }}
                    className="p-4 rounded-xl bg-[#F4F6F8] dark:bg-[#181A20] space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="onboarding-duration-slider"
                        className="text-xs font-semibold text-[#4E5968] dark:text-[#9CA3AF] flex items-center gap-1.5"
                      >
                        <Clock className="w-3.5 h-3.5 text-[#0066FF] dark:text-[#4096FF]" />
                        單次訓練時長
                      </label>
                      <span className="text-base font-bold font-mono tabular-nums text-[#0066FF] dark:text-[#4096FF]">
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
                      className="w-full h-2 bg-[#D1D6DB] dark:bg-white/15 rounded-lg appearance-none cursor-pointer accent-[#0066FF] dark:accent-[#1677FF]"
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
                                ? 'bg-[#0066FF] dark:bg-[#1677FF] text-white'
                                : 'bg-white dark:bg-[#22252E] text-[#6B7684] dark:text-[#9CA3AF] hover:text-[#191F28] dark:hover:text-[#F3F4F6]'
                            }`}
                          >
                            {tick === 120 ? '2h' : `${tick}分`}
                          </button>
                        );
                      })}
                    </div>
                  </motion.div>
                </div>
              </>
            )}

            {/* STEP 7: Equipment Environment */}
            {step === 7 && (
              <>
                <CoachQuestionHeader
                  eyebrow="最後一步 · 器材環境"
                  title="你平時在哪裡訓練？"
                  subtitle="點選後將立即啟動 2.5 秒生理演算，為你生成可執行的專屬每週課表。"
                />

                <div className="space-y-3">
                  {ENVIRONMENT_OPTIONS.map((opt, idx) => {
                    const Icon = opt.icon;
                    const active = environment === opt.id;
                    return (
                      <TactileRippleOption
                        key={opt.id}
                        selected={active}
                        staggerIndex={idx}
                        staggerBaseDelay={getOptionsBaseDelay('你平時在哪裡訓練？')}
                        onSelect={() => {
                          setEnvironment(opt.id);
                          setValidationError(null);
                          scheduleAutoAdvance('finish', opt.id);
                        }}
                        className="p-4"
                      >
                        <div className="flex items-start gap-3.5">
                          <div
                            className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
                              active
                                ? 'bg-[#0066FF] dark:bg-[#1677FF] text-white'
                                : 'bg-white dark:bg-[#22252E] text-[#4E5968] dark:text-[#9CA3AF]'
                            }`}
                          >
                            <Icon className="w-5 h-5" />
                          </div>
                          <div className="space-y-1">
                            <p className="text-base font-bold text-[#191F28] dark:text-[#F3F4F6]">
                              {opt.title}
                            </p>
                            <p className="text-xs text-[#4E5968] dark:text-[#9CA3AF] leading-relaxed">
                              {opt.desc}
                            </p>
                          </div>
                        </div>
                      </TactileRippleOption>
                    );
                  })}
                </div>
              </>
            )}

            {/* Inline Validation Warning */}
            {validationError && (
              <div className="px-3.5 py-2.5 rounded-lg bg-red-50 dark:bg-red-500/15 border border-red-200 dark:border-red-500/30 text-xs font-semibold text-red-700 dark:text-red-300 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{validationError}</span>
              </div>
            )}
          </motion.div>
        </div>
      </div>

      {/* Bottom Sticky CTA */}
      <footer className="px-4 sm:px-6 py-4 border-t border-[#E5E8EB] dark:border-white/[0.08] bg-white dark:bg-[#0D0E12] shrink-0">
        <div className="max-w-xl mx-auto">
          <button
            type="button"
            onClick={goNext}
            aria-disabled={!isCurrentStepValid}
            className={`w-full inline-flex items-center justify-center gap-2 py-3.5 px-6 rounded-xl text-sm font-bold transition-[transform,background-color,opacity] duration-150 active:scale-[0.97] cursor-pointer ${
              isCurrentStepValid
                ? 'bg-[#0066FF] dark:bg-[#1677FF] hover:bg-[#0052CC] text-white'
                : 'bg-[#E5E8EB] dark:bg-[#22252E] text-[#8B95A1] dark:text-[#6B7280]'
            }`}
          >
            {step === TOTAL_STEPS ? (
              <>
                <Sparkles className="w-4 h-4" />
                開始演算我的專屬課表
              </>
            ) : isSingleChoiceStep && !isCurrentStepValid ? (
              <>點選上方任一選項繼續</>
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
