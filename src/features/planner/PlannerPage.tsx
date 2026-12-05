import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  Bot,
  CheckCircle2,
  Dumbbell,
  Plus,
  RotateCcw,
  Save,
  ScanLine,
  X,
} from 'lucide-react';
import { MuscleRecoveryHeatmap } from '../../components/MuscleRecoveryHeatmap';
import { PAGE_TRANSITION } from '../../lib/motion';
import { EXERCISES } from '../../data/exercises';
import {
  deleteWorkoutPlan,
  getAllExercises,
  getAllWorkoutLogs,
  getAllWorkoutPlans,
  getDB,
  getLatestCompletedSetsByExercise,
  saveWorkoutLog,
  saveWorkoutPlan,
  seedExercisesIfEmpty,
} from '../../db/indexedDb';
import type {
  Exercise,
  MovementArchetype,
  UserProfile,
  WorkoutLog,
  WorkoutPlan,
  WorkoutPlanDay,
  WorkoutSet,
} from '../../types/fitness';
import {
  computeBrokenPRs,
  computeMuscleRecovery,
  computeStrengthRank,
  generateWarmupSetsForWeight,
  getSavedBodyweightKg,
} from '../../utils/trainingStats';
import { getActivePlanId, saveActivePlanId } from '../../utils/userProfile';
import { AiPlanGeneratorSheet } from './AiPlanGeneratorSheet';
import { ExercisePickerModal } from './ExercisePickerModal';
import { MyPlansSection } from './MyPlansSection';
import { PlanDayEditorSheet } from './PlanDayEditorSheet';
import { PlannerWizard } from './PlannerWizard';
import { PlateCalculatorModal } from './PlateCalculatorModal';
import { RestTimerFloating } from './RestTimerFloating';
import {
  WorkoutSummaryModal,
  type WorkoutSummaryData,
} from './WorkoutSummaryModal';
import {
  createSessionFromPlanDay,
  generateWeeklyWorkoutPlan,
  type AiPlanGeneratorInput,
} from './planGenerator';
import {
  ENVIRONMENT_LABELS,
  GOAL_PRESCRIPTIONS,
  SPLIT_FOCUS_LABELS,
  toWorkoutLog,
  type ActiveWorkoutSession,
  type PlannerConfig,
} from './types';
import { WorkoutExerciseCard } from './WorkoutExerciseCard';
import {
  createPlannedExerciseItem,
  generateWorkoutSession,
  getTodayIsoDate,
} from './workoutGenerator';
import { EquipmentScannerModal } from '../scanner/EquipmentScannerModal';
import {
  resolveExerciseFromScan,
  type CompressedImagePayload,
  type EquipmentRecognitionResult,
} from '../scanner/equipmentVisionService';

interface PlannerPageProps {
  userProfile?: UserProfile | null;
  planRefreshKey?: number;
  onAnalyzeExercise?: (
    exerciseId: string,
    archetype?: MovementArchetype,
  ) => void;
  onRestartOnboarding?: () => void;
}

function formatTodayHeader(): string {
  const now = new Date();
  const weekdays = ['週日', '週一', '週二', '週三', '週四', '週五', '週六'];
  return `${now.getMonth() + 1}月 ${now.getDate()}日(${weekdays[now.getDay()]})`;
}

const ACTIVE_SESSION_STORAGE_KEY = 'ironflow-active-session-v1';

const DEFAULT_CONFIG: PlannerConfig = {
  goal: 'hypertrophy',
  environment: 'full_gym',
  splitFamily: 'ppl',
  splitFocus: 'ppl_push',
};

interface RestTimerState {
  remainingSeconds: number;
  totalSeconds: number;
  exerciseName: string;
}

type PickerState =
  | { open: false }
  | {
      open: true;
      mode: 'add';
      initialMuscle?: '胸' | '背' | '腿' | '肩' | '手' | '核心';
    }
  | { open: true; mode: 'replace'; targetIndex: number };

function playTimerDoneBeep() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.35);
  } catch {
    // Ignore audio errors when autoplay is blocked
  }
}

export function PlannerPage({
  userProfile = null,
  planRefreshKey = 0,
  onAnalyzeExercise,
  onRestartOnboarding,
}: PlannerPageProps) {
  const [exercises, setExercises] = useState<Exercise[]>(EXERCISES);
  const [config, setConfig] = useState<PlannerConfig>(() => ({
    goal: userProfile?.goal ?? DEFAULT_CONFIG.goal,
    environment: userProfile?.environment ?? DEFAULT_CONFIG.environment,
    splitFamily: DEFAULT_CONFIG.splitFamily,
    splitFocus: DEFAULT_CONFIG.splitFocus,
  }));
  const [session, setSession] = useState<ActiveWorkoutSession | null>(() => {
    try {
      const raw = localStorage.getItem(ACTIVE_SESSION_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as ActiveWorkoutSession) : null;
    } catch {
      return null;
    }
  });
  const [expandedExerciseIds, setExpandedExerciseIds] = useState<string[]>(() =>
    session?.items[0] ? [session.items[0].exercise.id] : [],
  );
  const [restTimer, setRestTimer] = useState<RestTimerState | null>(null);
  const [pickerState, setPickerState] = useState<PickerState>({ open: false });
  const [showWizard, setShowWizard] = useState<boolean>(false);
  const [plans, setPlans] = useState<WorkoutPlan[]>([]);
  const [activePlanId, setActivePlanId] = useState<string | null>(() =>
    getActivePlanId(),
  );
  const [aiGeneratorOpen, setAiGeneratorOpen] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [editingDayTarget, setEditingDayTarget] = useState<{
    planId: string;
    dayId: string;
  } | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [previousSetsMap, setPreviousSetsMap] = useState<
    Record<string, WorkoutSet[]>
  >({});
  const [workoutLogs, setWorkoutLogs] = useState<WorkoutLog[]>([]);
  const [showRecoveryMap, setShowRecoveryMap] = useState(false);
  const [plateCalcTarget, setPlateCalcTarget] = useState<{
    exerciseIndex: number;
    exerciseName: string;
    initialWeightKg: number;
  } | null>(null);
  const [summaryModalData, setSummaryModalData] =
    useState<WorkoutSummaryData | null>(null);

  // 載入歷史訓練日誌（供上次紀錄對照、雙重漸進提示與 72 小時肌群恢復熱圖使用）
  const refreshTrainingHistory = useCallback(async (excludeId?: string) => {
    try {
      const [map, logs] = await Promise.all([
        getLatestCompletedSetsByExercise(excludeId),
        getAllWorkoutLogs(),
      ]);
      setPreviousSetsMap(map);
      setWorkoutLogs(logs);
    } catch {
      // Ignore IndexedDB read errors
    }
  }, []);

  useEffect(() => {
    void refreshTrainingHistory(session?.id);
  }, [refreshTrainingHistory, session?.id]);

  // 載入「我的課表」多套週課表清單
  useEffect(() => {
    let mounted = true;
    async function loadPlans() {
      try {
        const savedPlans = await getAllWorkoutPlans();
        if (!mounted) return;
        setPlans(savedPlans);
        const storedActiveId = getActivePlanId();
        if (
          storedActiveId &&
          savedPlans.some((p) => p.id === storedActiveId)
        ) {
          setActivePlanId(storedActiveId);
        } else if (savedPlans[0]) {
          setActivePlanId(savedPlans[0].id);
          saveActivePlanId(savedPlans[0].id);
        } else {
          setActivePlanId(null);
        }

        // 若進行中的訓練來自已被刪除的週課表，自動清理殘留畫面
        setSession((prev) => {
          if (!prev) return prev;
          if (
            prev.sourcePlanId &&
            !savedPlans.some((p) => p.id === prev.sourcePlanId)
          ) {
            return null;
          }
          if (savedPlans.length === 0 && prev.title.includes(' · Day ')) {
            return null;
          }
          return prev;
        });
      } catch {
        // Ignore IndexedDB read errors
      }
    }
    void loadPlans();
    return () => {
      mounted = false;
    };
  }, [planRefreshKey]);

  const exerciseMap = useMemo(() => {
    const m = new Map<string, Exercise>();
    for (const ex of EXERCISES) m.set(ex.id, ex);
    for (const ex of exercises) m.set(ex.id, ex);
    return m;
  }, [exercises]);

  const recoveryMap = useMemo(
    () => computeMuscleRecovery(workoutLogs, exerciseMap),
    [workoutLogs, exerciseMap],
  );

  // Sync expanded exercise database into IndexedDB
  useEffect(() => {
    let active = true;
    async function syncExercises() {
      await seedExercisesIfEmpty(EXERCISES);
      const db = await getDB();
      const existing = await getAllExercises();
      const existingMap = new Map(existing.map((ex) => [ex.id, ex]));

      const missingOrOutdated = EXERCISES.filter((ex) => {
        const current = existingMap.get(ex.id);
        return (
          !current ||
          current.gifUrl !== ex.gifUrl ||
          current.demoImages?.[0] !== ex.demoImages?.[0]
        );
      });

      if (missingOrOutdated.length > 0) {
        const tx = db.transaction('exercises', 'readwrite');
        await Promise.all([
          ...missingOrOutdated.map((ex) => tx.store.put(ex)),
          tx.done,
        ]);
      }

      const latest = await getAllExercises();
      if (active && latest.length > 0) {
        setExercises(latest);
        const latestMap = new Map(latest.map((ex) => [ex.id, ex]));
        setSession((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            items: prev.items.map((item) => {
              const fresh = latestMap.get(item.exercise.id);
              return fresh ? { ...item, exercise: fresh } : item;
            }),
          };
        });
      }
    }
    void syncExercises();
    return () => {
      active = false;
    };
  }, []);

  // Persist active session draft locally
  useEffect(() => {
    try {
      if (session) {
        localStorage.setItem(ACTIVE_SESSION_STORAGE_KEY, JSON.stringify(session));
      } else {
        localStorage.removeItem(ACTIVE_SESSION_STORAGE_KEY);
      }
    } catch {
      // Ignore storage quota errors
    }
  }, [session]);

  const showToast = useCallback((message: string) => {
    setStatusNotice(message);
    window.setTimeout(() => {
      setStatusNotice((prev) => (prev === message ? null : prev));
    }, 4000);
  }, []);

  const handleSelectPlan = (planId: string) => {
    setActivePlanId(planId);
    saveActivePlanId(planId);
  };

  const handleRenamePlan = async (planId: string, nextName: string) => {
    const target = plans.find((p) => p.id === planId);
    if (!target) return;
    const updated: WorkoutPlan = {
      ...target,
      name: nextName,
      updatedAt: Date.now(),
    };
    setPlans((prev) => prev.map((p) => (p.id === planId ? updated : p)));
    setSession((prev) => {
      if (!prev) return prev;
      const matchesPlan =
        prev.sourcePlanId === planId ||
        prev.title.startsWith(`${target.name} · `);
      if (!matchesPlan) return prev;
      const suffix = prev.title.includes(' · ')
        ? prev.title.slice(prev.title.indexOf(' · '))
        : '';
      return { ...prev, title: `${nextName}${suffix}`, sourcePlanId: planId };
    });
    await saveWorkoutPlan(updated).catch(() => {});
    showToast(`課表已重新命名為「${nextName}」`);
  };

  const handleDuplicatePlan = async (planId: string) => {
    const target = plans.find((p) => p.id === planId);
    if (!target) return;
    const now = Date.now();
    const copy: WorkoutPlan = {
      ...target,
      id: `plan-${now.toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      name: `${target.name} (複本)`,
      days: target.days.map((d, idx) => ({
        ...d,
        id: `day-${now.toString(36)}-${idx}`,
        exercises: d.exercises.map((e, eIdx) => ({
          ...e,
          id: `pde-${now.toString(36)}-${idx}-${eIdx}`,
        })),
      })),
      createdAt: now,
      updatedAt: now,
    };
    setPlans((prev) => [copy, ...prev]);
    setActivePlanId(copy.id);
    saveActivePlanId(copy.id);
    await saveWorkoutPlan(copy).catch(() => {});
    showToast(`已複製課表「${copy.name}」`);
  };

  const handleDeletePlan = async (planId: string) => {
    const target = plans.find((p) => p.id === planId);
    const remaining = plans.filter((p) => p.id !== planId);
    setPlans(remaining);
    if (activePlanId === planId) {
      const nextId = remaining[0]?.id ?? null;
      setActivePlanId(nextId);
      saveActivePlanId(nextId);
    }
    if (editingDayTarget?.planId === planId) {
      setEditingDayTarget(null);
    }
    // 若下方正在執行的課表正是來自這套被刪除的課表，一併清除畫面上的進行中課表
    setSession((prev) => {
      if (!prev) return prev;
      const isFromDeletedPlan =
        prev.sourcePlanId === planId ||
        (target ? prev.title.startsWith(`${target.name} ·`) : false);
      if (isFromDeletedPlan) {
        setRestTimer(null);
        return null;
      }
      return prev;
    });
    await deleteWorkoutPlan(planId).catch(() => {});
    showToast('已刪除課表（歷史訓練紀錄不受影響）');
  };

  const handleAiGenerateNewPlan = async (input: AiPlanGeneratorInput) => {
    const newPlan = generateWeeklyWorkoutPlan(exercises, input);
    setPlans((prev) => [newPlan, ...prev]);
    setActivePlanId(newPlan.id);
    saveActivePlanId(newPlan.id);
    setAiGeneratorOpen(false);
    await saveWorkoutPlan(newPlan).catch(() => {});
    showToast(`已生成新課表「${newPlan.name}」（共 ${newPlan.days.length} 天）`);
  };

  const handleUpdatePlanDay = async (
    planId: string,
    updatedDay: WorkoutPlanDay,
  ) => {
    const target = plans.find((p) => p.id === planId);
    if (!target) return;
    const updatedPlan: WorkoutPlan = {
      ...target,
      days: target.days.map((d) => (d.id === updatedDay.id ? updatedDay : d)),
      updatedAt: Date.now(),
    };
    setPlans((prev) => prev.map((p) => (p.id === planId ? updatedPlan : p)));
    await saveWorkoutPlan(updatedPlan).catch(() => {});
  };

  const handleStartPlanDayWorkout = async (
    plan: WorkoutPlan,
    day: WorkoutPlanDay,
  ) => {
    const newSession = createSessionFromPlanDay(plan, day, exerciseMap);
    setSession(newSession);
    setShowWizard(false);
    setRestTimer(null);
    if (newSession.items[0]) {
      setExpandedExerciseIds([newSession.items[0].exercise.id]);
    }
    try {
      await saveWorkoutLog(toWorkoutLog(newSession));
    } catch {
      // Ignore draft save errors
    }
    showToast(`已載入「Day ${day.dayNumber} ${day.title}」，開始訓練！`);
  };

  const handleAddRecognizedEquipment = async (
    result: EquipmentRecognitionResult,
    capturedImage: CompressedImagePayload,
  ) => {
    const { exercise, isCustomCreated } = resolveExerciseFromScan(
      result,
      exercises,
      capturedImage.dataUrl,
    );

    if (isCustomCreated) {
      setExercises((prev) =>
        prev.some((ex) => ex.id === exercise.id) ? prev : [...prev, exercise],
      );
      try {
        const db = await getDB();
        await db.put('exercises', exercise);
      } catch {
        // Ignore IndexedDB errors
      }
    }

    const activeGoal = session?.config.goal ?? userProfile?.goal ?? config.goal;
    const newItem = createPlannedExerciseItem(exercise, activeGoal);

    setSession((prev) => {
      if (prev) {
        return {
          ...prev,
          items: [...prev.items, newItem],
          completedAt: undefined,
        };
      }
      return {
        id: `workout-${Date.now().toString(36)}`,
        date: getTodayIsoDate(),
        createdAt: Date.now(),
        title: '自由訓練 · 今日課表',
        config: {
          goal: activeGoal,
          environment: userProfile?.environment ?? config.environment,
          splitFamily: 'full_body',
          splitFocus: 'full_body',
        },
        items: [newItem],
      };
    });

    setExpandedExerciseIds((prev) =>
      prev.includes(exercise.id) ? prev : [...prev, exercise.id],
    );
    showToast(
      `已將「${result.equipmentNameZh}」加入今日訓練，可立即調整組數與重量！`,
    );
  };

  const editingPlan = editingDayTarget
    ? plans.find((p) => p.id === editingDayTarget.planId) ?? null
    : null;
  const editingDay =
    editingPlan && editingDayTarget
      ? editingPlan.days.find((d) => d.id === editingDayTarget.dayId) ?? null
      : null;

  const handleGenerateWorkout = async () => {
    const newSession = generateWorkoutSession(exercises, config);
    setSession(newSession);
    setShowWizard(false);
    setRestTimer(null);
    if (newSession.items[0]) {
      setExpandedExerciseIds([newSession.items[0].exercise.id]);
    }
    try {
      await saveWorkoutLog(toWorkoutLog(newSession));
      showToast(
        `已生成「${SPLIT_FOCUS_LABELS[config.splitFocus]}」課表（${newSession.items.length} 個動作）`,
      );
    } catch {
      showToast('今日課表已生成');
    }
  };

  const handleToggleExpand = (exerciseId: string) => {
    setExpandedExerciseIds((prev) =>
      prev.includes(exerciseId)
        ? prev.filter((id) => id !== exerciseId)
        : [...prev, exerciseId],
    );
  };

  const handleAnalyzePose = (exerciseId: string) => {
    const matched =
      exercises.find((ex) => ex.id === exerciseId) ??
      session?.items.find((item) => item.exercise.id === exerciseId)?.exercise;
    const targetArchetype = matched?.archetype;
    const targetUrl = `/analyzer?exerciseId=${encodeURIComponent(exerciseId)}`;
    window.history.pushState(
      { exerciseId, archetype: targetArchetype },
      '',
      targetUrl,
    );
    if (onAnalyzeExercise) {
      onAnalyzeExercise(exerciseId, targetArchetype);
    } else {
      window.dispatchEvent(
        new CustomEvent('ironflow:navigate-analyzer', {
          detail: { exerciseId, archetype: targetArchetype },
        }),
      );
      showToast(
        `已準備導向 ${targetUrl}（請點擊導覽列「AI 動作分析」或待路由對接）`,
      );
    }
  };

  const handleUpdateSet = (
    exerciseIndex: number,
    setId: string,
    patch: Partial<WorkoutSet>,
  ) => {
    setSession((prev) => {
      if (!prev) return prev;
      const nextItems = prev.items.map((item, idx) => {
        if (idx !== exerciseIndex) return item;
        return {
          ...item,
          sets: item.sets.map((s) => (s.id === setId ? { ...s, ...patch } : s)),
        };
      });
      return { ...prev, items: nextItems, completedAt: undefined };
    });
  };

  const handleToggleSetComplete = (exerciseIndex: number, setId: string) => {
    if (!session) return;
    const targetItem = session.items[exerciseIndex];
    const targetSet = targetItem?.sets.find((s) => s.id === setId);
    if (!targetItem || !targetSet) return;

    const nextCompleted = !targetSet.completed;
    handleUpdateSet(exerciseIndex, setId, { completed: nextCompleted });

    if (nextCompleted) {
      setRestTimer({
        remainingSeconds: targetItem.restSeconds,
        totalSeconds: targetItem.restSeconds,
        exerciseName: targetItem.exercise.name,
      });
    }
  };

  const handleAddSet = (exerciseIndex: number) => {
    setSession((prev) => {
      if (!prev) return prev;
      const nextItems = prev.items.map((item, idx) => {
        if (idx !== exerciseIndex) return item;
        const lastSet = item.sets[item.sets.length - 1];
        const nextSet: WorkoutSet = {
          id: `set-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
          setNumber: item.sets.length + 1,
          weightKg: lastSet?.weightKg ?? 0,
          reps: lastSet?.reps ?? 10,
          completed: false,
        };
        return { ...item, sets: [...item.sets, nextSet] };
      });
      return { ...prev, items: nextItems, completedAt: undefined };
    });
  };

  const handleDeleteSet = (exerciseIndex: number, setId: string) => {
    setSession((prev) => {
      if (!prev) return prev;
      const nextItems = prev.items.map((item, idx) => {
        if (idx !== exerciseIndex || item.sets.length <= 1) return item;
        const filtered = item.sets
          .filter((s) => s.id !== setId)
          .map((s, i) => ({ ...s, setNumber: i + 1 }));
        return { ...item, sets: filtered };
      });
      return { ...prev, items: nextItems, completedAt: undefined };
    });
  };

  const handleRemoveExercise = (exerciseIndex: number) => {
    setSession((prev) => {
      if (!prev) return prev;
      const nextItems = prev.items.filter((_, idx) => idx !== exerciseIndex);
      return { ...prev, items: nextItems, completedAt: undefined };
    });
  };

  const handleSelectPickerExercise = (exercise: Exercise) => {
    if (!session || !pickerState.open) return;
    const newItem = createPlannedExerciseItem(exercise, session.config.goal);

    if (pickerState.mode === 'add') {
      setSession((prev) =>
        prev
          ? {
              ...prev,
              items: [...prev.items, newItem],
              completedAt: undefined,
            }
          : prev,
      );
      setExpandedExerciseIds((prev) => [...prev, exercise.id]);
      showToast(`已新增「${exercise.name}」至今日課表`);
    } else {
      const targetIndex = pickerState.targetIndex;
      setSession((prev) => {
        if (!prev) return prev;
        const nextItems = prev.items.map((item, idx) => {
          if (idx !== targetIndex) return item;
          // 智慧替換時保留原定組數（sets 數量）
          const preservedCount = Math.max(1, item.sets.length);
          const defaultSet = newItem.sets[0];
          const preservedSets: WorkoutSet[] = Array.from(
            { length: preservedCount },
            (_, sIdx) => ({
              id: `set-${Date.now().toString(36)}-${sIdx}-${Math.random().toString(36).slice(2, 5)}`,
              setNumber: sIdx + 1,
              weightKg: defaultSet?.weightKg ?? item.sets[sIdx]?.weightKg ?? 0,
              reps: defaultSet?.reps ?? item.sets[sIdx]?.reps ?? 10,
              completed: false,
            }),
          );
          return {
            ...newItem,
            sets: preservedSets,
          };
        });
        return { ...prev, items: nextItems, completedAt: undefined };
      });
      setExpandedExerciseIds((prev) => [...prev, exercise.id]);
      showToast(`已替換為「${exercise.name}」並保留原定組數`);
    }
    setPickerState({ open: false });
  };

  const handleGenerateWarmupSets = (exerciseIndex: number) => {
    if (!session) return;
    const targetItem = session.items[exerciseIndex];
    if (!targetItem) return;

    const firstWorkingSet = targetItem.sets.find((s) => !s.isWarmup);
    const workingWeight = firstWorkingSet?.weightKg ?? 40;
    const warmups = generateWarmupSetsForWeight(workingWeight);

    setSession((prev) => {
      if (!prev) return prev;
      const nextItems = prev.items.map((item, idx) => {
        if (idx !== exerciseIndex) return item;
        const keptWorking = item.sets.filter((s) => !s.isWarmup);
        const merged = [...warmups, ...keptWorking].map((s, i) => ({
          ...s,
          setNumber: i + 1,
        }));
        return { ...item, sets: merged };
      });
      return { ...prev, items: nextItems, completedAt: undefined };
    });
    showToast(`已為「${targetItem.exercise.name.split(' (')[0]}」生成 ${warmups.length} 組漸進熱身組`);
  };

  const handleApplyPlateWeight = (exerciseIndex: number, weightKg: number) => {
    setSession((prev) => {
      if (!prev) return prev;
      const nextItems = prev.items.map((item, idx) => {
        if (idx !== exerciseIndex) return item;
        return {
          ...item,
          sets: item.sets.map((s) =>
            !s.isWarmup && !s.completed ? { ...s, weightKg } : s,
          ),
        };
      });
      return { ...prev, items: nextItems, completedAt: undefined };
    });
  };

  const handleFinishWorkout = async () => {
    if (!session) return;
    setIsSaving(true);
    try {
      const finalSession: ActiveWorkoutSession = {
        ...session,
        completedAt: Date.now(),
      };
      const savedLog = toWorkoutLog(finalSession);
      await saveWorkoutLog(savedLog);
      setSession(finalSession);
      setRestTimer(null);

      // 重新讀取所有紀錄以計算 PR 與最新力量牌位
      const allLogs = await getAllWorkoutLogs();
      setWorkoutLogs(allLogs);

      const brokenPRs = computeBrokenPRs(savedLog, allLogs, exerciseMap);
      const strengthRank = computeStrengthRank(
        allLogs,
        exerciseMap,
        getSavedBodyweightKg(),
      );

      let workingVolume = 0;
      let workingCompleted = 0;
      for (const ex of savedLog.exercises) {
        for (const s of ex.sets) {
          if (s.completed && !s.isWarmup) {
            workingCompleted += 1;
            workingVolume += s.weightKg * s.reps;
          }
        }
      }

      setSummaryModalData({
        title: savedLog.title,
        date: savedLog.date,
        totalVolumeKg: workingVolume,
        completedSets: workingCompleted,
        totalExercises: savedLog.exercises.length,
        brokenPRs,
        strengthRank,
      });
      showToast('訓練紀錄已儲存！');
    } finally {
      setIsSaving(false);
    }
  };

  const handleTimerTick = useCallback(() => {
    setRestTimer((prev) => {
      if (!prev) return null;
      if (prev.remainingSeconds <= 1) {
        playTimerDoneBeep();
        return null;
      }
      return { ...prev, remainingSeconds: prev.remainingSeconds - 1 };
    });
  }, []);

  const handleTimerAdjust = useCallback((deltaSeconds: number) => {
    setRestTimer((prev) => {
      if (!prev) return null;
      const nextRemaining = Math.max(0, prev.remainingSeconds + deltaSeconds);
      if (nextRemaining === 0) return null;
      return {
        ...prev,
        remainingSeconds: nextRemaining,
        totalSeconds: Math.max(prev.totalSeconds, nextRemaining),
      };
    });
  }, []);

  // Compute live workout progress stats
  const stats = useMemo(() => {
    if (!session) {
      return { totalSets: 0, completedSets: 0, totalVolumeKg: 0 };
    }
    let totalSets = 0;
    let completedSets = 0;
    let totalVolumeKg = 0;

    for (const item of session.items) {
      for (const s of item.sets) {
        if (s.isWarmup) continue;
        totalSets += 1;
        if (s.completed) {
          completedSets += 1;
          totalVolumeKg += s.weightKg * s.reps;
        }
      }
    }
    return { totalSets, completedSets, totalVolumeKg };
  }, [session]);

  return (
    <div className="space-y-5 pb-20">
      {/* Skipped Onboarding Recovery Banner */}
      {userProfile?.skipped && onRestartOnboarding && (
        <div className="p-4 rounded-xl bg-[#EFF6FF] dark:bg-[#1677FF]/15 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#0066FF] dark:bg-[#1677FF] text-white flex items-center justify-center shrink-0">
              <Bot className="w-4 h-4" />
            </div>
            <div className="space-y-0.5">
              <p className="text-sm font-bold text-[#191F28] dark:text-[#F3F4F6]">
                尚未完成 AI 教練個人生理評估
              </p>
              <p className="text-xs text-[#4E5968] dark:text-[#B0B8C1]">
                花 1 分鐘補填性別、年齡與體脂區間，立即算出每日蛋白質、TDEE 與專屬分化課表
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onRestartOnboarding}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold bg-[#0066FF] dark:bg-[#1677FF] hover:bg-[#0052CC] text-white transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer shrink-0 self-start sm:self-center"
          >
            開始對話評估
          </button>
        </div>
      )}

      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 p-5 rounded-xl bg-[#F4F6F8] dark:bg-[#181A20]">
        <div className="space-y-1">
          <p className="text-xs font-mono tabular-nums font-bold text-[#0066FF] dark:text-[#4096FF]">
            {formatTodayHeader()}
          </p>
          <h2 className="text-xl font-bold text-[#191F28] dark:text-[#F3F4F6] tracking-tight">
            今日課表
          </h2>
          <p className="text-sm text-[#6B7684] dark:text-[#9CA3AF]">
            管理多套週課表、自由編輯單日動作，或隨時呼叫 AI 客製化排課
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setScannerOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-[#0066FF] dark:bg-[#1677FF] hover:bg-[#0052CC] text-white transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer"
          >
            <ScanLine className="w-3.5 h-3.5" />
            掃描器材
          </button>
          <button
            type="button"
            onClick={() => setShowRecoveryMap((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-[transform,background-color,color,border-color] duration-150 active:scale-[0.97] cursor-pointer border ${
              showRecoveryMap
                ? 'bg-[#EFF6FF] dark:bg-[#1677FF]/20 text-[#0066FF] dark:text-[#4096FF] border-[#BFDBFE] dark:border-[#1677FF]/40'
                : 'bg-white dark:bg-[#22252E] hover:bg-[#EDF1F7] dark:hover:bg-[#2A2E39] text-[#333D4B] dark:text-[#E5E7EB] border-transparent'
            }`}
          >
            <Activity className="w-3.5 h-3.5 text-[#00C853]" />
            {showRecoveryMap ? '收合肌群熱圖' : '肌群恢復熱圖'}
          </button>
          <span className="text-xs font-medium text-[#4E5968] dark:text-[#9CA3AF] bg-white dark:bg-[#22252E] px-3 py-2 rounded-lg">
            動作庫{' '}
            <span className="font-mono tabular-nums font-bold text-[#191F28] dark:text-[#F3F4F6]">
              {exercises.length}
            </span>{' '}
            項
          </span>
          <button
            type="button"
            onClick={() => setShowWizard((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-white dark:bg-[#22252E] hover:bg-[#EDF1F7] dark:hover:bg-[#2A2E39] text-[#333D4B] dark:text-[#E5E7EB] transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            {showWizard ? '收合快速排課' : '快速排課'}
          </button>
        </div>
      </div>

      {/* Collapsible Muscle Recovery Heatmap */}
      <AnimatePresence initial={false}>
        {showRecoveryMap && (
          <motion.div
            key="recovery-map"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={PAGE_TRANSITION}
          >
            <MuscleRecoveryHeatmap
              recoveryMap={recoveryMap}
              compact
              onSelectMuscleFilter={(filterKey) => {
                if (!session) {
                  setShowWizard(true);
                  showToast('請先生成今日課表，再從熱圖加入指定部位動作');
                  return;
                }
                setPickerState({
                  open: true,
                  mode: 'add',
                  initialMuscle: filterKey,
                });
              }}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Status Toast */}
      <AnimatePresence>
        {statusNotice && (
          <motion.div
            key="status-toast"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={PAGE_TRANSITION}
            className="px-4 py-3 rounded-xl bg-emerald-50 dark:bg-[#00C853]/12 border border-emerald-200 dark:border-[#00C853]/30 text-emerald-800 dark:text-emerald-200 text-xs sm:text-sm font-medium flex items-center gap-2"
          >
            <CheckCircle2 className="w-4 h-4 text-[#00C853] shrink-0" />
            <span>{statusNotice}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Setup Wizard (Quick Single-Day / Free Workout) */}
      <AnimatePresence initial={false}>
        {showWizard && (
          <motion.div
            key="planner-wizard"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={PAGE_TRANSITION}
          >
            <PlannerWizard
              config={config}
              onChange={setConfig}
              onGenerate={() => void handleGenerateWorkout()}
              onOpenScanner={() => setScannerOpen(true)}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* My Weekly Plans Hub & AI Plan Generator Entry */}
      <MyPlansSection
        plans={plans}
        activePlanId={activePlanId}
        exerciseMap={exerciseMap}
        onSelectPlan={handleSelectPlan}
        onRenamePlan={(planId, nextName) =>
          void handleRenamePlan(planId, nextName)
        }
        onDuplicatePlan={(planId) => void handleDuplicatePlan(planId)}
        onDeletePlan={(planId) => void handleDeletePlan(planId)}
        onOpenAiGenerator={() => setAiGeneratorOpen(true)}
        onOpenQuickFreeWorkout={() => setShowWizard((v) => !v)}
        onEditDay={(plan, day) =>
          setEditingDayTarget({ planId: plan.id, dayId: day.id })
        }
        onStartDayWorkout={(plan, day) =>
          void handleStartPlanDayWorkout(plan, day)
        }
      />

      {/* Active Workout Player */}
      {session ? (
        <section className="space-y-4">
          {/* Workout Summary Bar (Asymmetric Progress + Inline Telemetry) */}
          <div className="p-4 sm:p-5 rounded-xl bg-[#F4F6F8] dark:bg-[#181A20] space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-base sm:text-lg font-bold text-[#191F28] dark:text-[#F3F4F6]">
                    {session.title}
                  </h3>
                  {session.completedAt && (
                    <span className="px-2 py-0.5 rounded-md text-xs font-semibold bg-emerald-50 dark:bg-[#00C853]/15 text-emerald-700 dark:text-[#00C853] border border-emerald-200 dark:border-[#00C853]/30">
                      已完成
                    </span>
                  )}
                </div>
                <p className="text-xs text-[#6B7684] dark:text-[#9CA3AF]">
                  <span className="font-mono tabular-nums">{session.date}</span>{' '}
                  · {GOAL_PRESCRIPTIONS[session.config.goal].label} ·{' '}
                  {ENVIRONMENT_LABELS[session.config.environment]}
                </p>
              </div>

              <div className="flex items-center gap-2 self-start sm:self-center">
                <div className="flex items-center divide-x divide-[#E5E8EB] dark:divide-white/10 bg-white dark:bg-[#22252E] rounded-lg px-1 py-2">
                  <div className="px-3">
                    <div className="text-[11px] text-[#6B7684] dark:text-[#9CA3AF]">
                      累積容量
                    </div>
                    <div className="text-sm font-mono tabular-nums font-bold text-[#191F28] dark:text-[#F3F4F6]">
                      {stats.totalVolumeKg.toLocaleString()}{' '}
                      <span className="text-xs font-normal text-[#6B7684] dark:text-[#9CA3AF]">
                        kg
                      </span>
                    </div>
                  </div>
                  <div className="px-3">
                    <div className="text-[11px] text-[#6B7684] dark:text-[#9CA3AF]">
                      動作數量
                    </div>
                    <div className="text-sm font-mono tabular-nums font-bold text-[#191F28] dark:text-[#F3F4F6]">
                      {session.items.length}{' '}
                      <span className="text-xs font-normal text-[#6B7684] dark:text-[#9CA3AF]">
                        項
                      </span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setScannerOpen(true)}
                  title="AI 鏡頭掃描健身器材"
                  aria-label="AI 鏡頭掃描健身器材"
                  className="p-2 rounded-lg bg-[#EFF6FF] dark:bg-[#1677FF]/20 hover:bg-blue-100 dark:hover:bg-[#1677FF]/30 text-[#0066FF] dark:text-[#4096FF] border border-[#BFDBFE] dark:border-[#1677FF]/40 transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer"
                >
                  <ScanLine className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSession(null);
                    setRestTimer(null);
                  }}
                  title="關閉目前訓練畫面"
                  aria-label="關閉目前訓練畫面"
                  className="p-2 rounded-lg bg-white dark:bg-[#22252E] hover:bg-red-50 dark:hover:bg-red-500/15 text-[#6B7684] dark:text-[#9CA3AF] hover:text-red-600 dark:hover:text-red-400 transition-[transform,background-color,color] duration-150 active:scale-[0.97] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Primary Set Progress Bar */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-[#4E5968] dark:text-[#9CA3AF]">
                  今日組數進度
                </span>
                <span className="font-mono tabular-nums font-bold text-[#0066FF] dark:text-[#4096FF]">
                  {stats.completedSets} / {stats.totalSets} 組
                </span>
              </div>
              <div className="h-2 rounded-full bg-[#E5E8EB] dark:bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-[#0066FF] dark:bg-[#1677FF] rounded-full transition-all duration-300"
                  style={{
                    width: `${stats.totalSets > 0 ? Math.round((stats.completedSets / stats.totalSets) * 100) : 0}%`,
                  }}
                />
              </div>
            </div>
          </div>

          {/* Exercise Cards */}
          {session.items.length === 0 ? (
            <div className="p-8 rounded-xl bg-[#F4F6F8] dark:bg-[#181A20] border border-dashed border-[#D1D6DB] dark:border-white/15 text-center space-y-3">
              <Dumbbell className="w-7 h-7 text-[#8B95A1] mx-auto" />
              <p className="text-sm text-[#6B7684] dark:text-[#9CA3AF]">
                目前課表沒有動作，請點擊下方按鈕新增或重新排課。
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {session.items.map((item, idx) => (
                <WorkoutExerciseCard
                  key={`${item.exercise.id}-${idx}`}
                  item={item}
                  index={idx}
                  isExpanded={expandedExerciseIds.includes(item.exercise.id)}
                  previousSets={previousSetsMap[item.exercise.id]}
                  onToggleExpand={() => handleToggleExpand(item.exercise.id)}
                  onAnalyzePose={handleAnalyzePose}
                  onReplaceExercise={() =>
                    setPickerState({
                      open: true,
                      mode: 'replace',
                      targetIndex: idx,
                    })
                  }
                  onRemoveExercise={() => handleRemoveExercise(idx)}
                  onUpdateSet={(setId, patch) =>
                    handleUpdateSet(idx, setId, patch)
                  }
                  onToggleSetComplete={(setId) =>
                    handleToggleSetComplete(idx, setId)
                  }
                  onAddSet={() => handleAddSet(idx)}
                  onDeleteSet={(setId) => handleDeleteSet(idx, setId)}
                  onOpenPlateCalculator={() => {
                    const firstWork = item.sets.find((s) => !s.isWarmup);
                    setPlateCalcTarget({
                      exerciseIndex: idx,
                      exerciseName: item.exercise.name,
                      initialWeightKg: firstWork?.weightKg ?? 60,
                    });
                  }}
                  onGenerateWarmupSets={() => handleGenerateWarmupSets(idx)}
                />
              ))}
            </div>
          )}

          {/* Bottom Controls: Gymwork Dual CTA (Dark Charcoal + Electric Blue) */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2">
            <button
              type="button"
              onClick={() => setPickerState({ open: true, mode: 'add' })}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold bg-[#333D4B] hover:bg-[#191F28] text-white transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              新增動作
            </button>

            <button
              type="button"
              disabled={isSaving || session.items.length === 0}
              onClick={() => void handleFinishWorkout()}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold bg-[#0066FF] hover:bg-[#0052CC] text-white disabled:opacity-50 transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer"
            >
              <Save className="w-4 h-4" />
              {isSaving ? '儲存中...' : '完成訓練並儲存'}
            </button>
          </div>
        </section>
      ) : (
        !showWizard &&
        plans.length === 0 && (
          <div className="p-8 rounded-xl bg-[#F4F6F8] dark:bg-[#181A20] border border-dashed border-[#D1D6DB] dark:border-white/15 text-center space-y-3">
            <p className="text-sm text-[#4E5968] dark:text-[#9CA3AF]">
              尚未建立今日課表，點擊下方按鈕開始排課。
            </p>
            <button
              type="button"
              onClick={() => setShowWizard(true)}
              className="px-5 py-2.5 rounded-xl text-sm font-semibold bg-[#0066FF] dark:bg-[#1677FF] hover:bg-[#0052CC] text-white transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer"
            >
              設定今日課表
            </button>
          </div>
        )
      )}

      {/* Floating Rest Timer */}
      <AnimatePresence>
        {restTimer && (
          <RestTimerFloating
            key="rest-timer-floating"
            remainingSeconds={restTimer.remainingSeconds}
            totalSeconds={restTimer.totalSeconds}
            exerciseName={restTimer.exerciseName}
            onAdjust={handleTimerAdjust}
            onSkip={() => setRestTimer(null)}
            onTick={handleTimerTick}
          />
        )}
      </AnimatePresence>

      {/* Add / Replace Exercise Bottom Sheet */}
      <AnimatePresence>
        {pickerState.open && session && (
          <ExercisePickerModal
            key="exercise-picker-sheet"
            mode={pickerState.mode}
            exercises={exercises}
            excludedIds={session.items.map((i) => i.exercise.id)}
            currentExercise={
              pickerState.mode === 'replace'
                ? session.items[pickerState.targetIndex]?.exercise
                : undefined
            }
            initialMuscleFilter={
              pickerState.mode === 'add' ? pickerState.initialMuscle : undefined
            }
            onSelect={handleSelectPickerExercise}
            onClose={() => setPickerState({ open: false })}
          />
        )}
      </AnimatePresence>

      {/* Barbell Plate Calculator Bottom Sheet */}
      <AnimatePresence>
        {plateCalcTarget && (
          <PlateCalculatorModal
            key="plate-calc-sheet"
            initialWeightKg={plateCalcTarget.initialWeightKg}
            exerciseName={plateCalcTarget.exerciseName}
            onApplyWeight={(kg) =>
              handleApplyPlateWeight(plateCalcTarget.exerciseIndex, kg)
            }
            onClose={() => setPlateCalcTarget(null)}
          />
        )}
      </AnimatePresence>

      {/* Workout Completion Summary Share Card Bottom Sheet */}
      <AnimatePresence>
        {summaryModalData && (
          <WorkoutSummaryModal
            key="workout-summary-sheet"
            summary={summaryModalData}
            onClose={() => setSummaryModalData(null)}
          />
        )}
      </AnimatePresence>

      {/* AI Plan Generator Bottom Sheet */}
      <AnimatePresence>
        {aiGeneratorOpen && (
          <AiPlanGeneratorSheet
            key="ai-plan-generator-sheet"
            userProfile={userProfile}
            onGenerate={(input) => void handleAiGenerateNewPlan(input)}
            onClose={() => setAiGeneratorOpen(false)}
          />
        )}
      </AnimatePresence>

      {/* Single-Day Plan Editor Bottom Sheet */}
      <AnimatePresence>
        {editingPlan && editingDay && (
          <PlanDayEditorSheet
            key="plan-day-editor-sheet"
            plan={editingPlan}
            day={editingDay}
            allExercises={exercises}
            exerciseMap={exerciseMap}
            onUpdateDay={(updatedDay) =>
              void handleUpdatePlanDay(editingPlan.id, updatedDay)
            }
            onStartDayWorkout={(day) =>
              void handleStartPlanDayWorkout(editingPlan, day)
            }
            onClose={() => setEditingDayTarget(null)}
          />
        )}
      </AnimatePresence>

      {/* AI Equipment Camera Scanner Fullscreen Modal */}
      <AnimatePresence>
        {scannerOpen && (
          <EquipmentScannerModal
            key="equipment-scanner-modal"
            onAddRecognizedEquipment={(result, capturedImage) =>
              void handleAddRecognizedEquipment(result, capturedImage)
            }
            onClose={() => setScannerOpen(false)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
