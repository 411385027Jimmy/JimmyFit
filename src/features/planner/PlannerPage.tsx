import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  CheckCircle2,
  Clock,
  Dumbbell,
  Play,
  ScanLine,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import { MuscleRecoveryHeatmap } from '../../components/MuscleRecoveryHeatmap';
import { ShibaMascot } from '../../components/ShibaMascot';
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
import { PAGE_TRANSITION } from '../../lib/motion';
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
import { EquipmentScannerModal } from '../scanner/EquipmentScannerModal';
import {
  resolveExerciseFromScan,
  type CompressedImagePayload,
  type EquipmentRecognitionResult,
} from '../scanner/equipmentVisionService';
import { AiPlanGeneratorSheet } from './AiPlanGeneratorSheet';
import { ExercisePickerModal } from './ExercisePickerModal';
import { FocusWorkoutView } from './FocusWorkoutView';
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
  SPLIT_FOCUS_LABELS,
  toWorkoutLog,
  type ActiveWorkoutSession,
  type PlannerConfig,
} from './types';
import {
  createPlannedExerciseItem,
  generateWorkoutSession,
  getTodayIsoDate,
} from './workoutGenerator';

interface PlannerPageProps {
  userProfile?: UserProfile | null;
  planRefreshKey?: number;
  onAnalyzeExercise?: (
    exerciseId: string,
    archetype?: MovementArchetype,
  ) => void;
  onRestartOnboarding?: () => void;
}

function formatCompactDate(): string {
  const now = new Date();
  return `${now.getMonth() + 1}月${now.getDate()}日`;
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
  const [isWorkoutActive, setIsWorkoutActive] = useState<boolean>(false);
  const [selectedHeroDayId, setSelectedHeroDayId] = useState<string | null>(
    null,
  );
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

  // Load weekly plans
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

  // Sync exercises into IndexedDB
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
    }, 3500);
  }, []);

  const activePlan = useMemo(
    () => plans.find((p) => p.id === activePlanId) ?? plans[0] ?? null,
    [plans, activePlanId],
  );

  const heroDay: WorkoutPlanDay | null = useMemo(() => {
    if (!activePlan || activePlan.days.length === 0) return null;
    if (selectedHeroDayId) {
      const matched = activePlan.days.find((d) => d.id === selectedHeroDayId);
      if (matched) return matched;
    }
    return activePlan.days[0];
  }, [activePlan, selectedHeroDayId]);

  const handleSelectPlan = (planId: string) => {
    setActivePlanId(planId);
    saveActivePlanId(planId);
    setSelectedHeroDayId(null);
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
    showToast(`已更名為「${nextName}」`);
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
      setSelectedHeroDayId(null);
    }
    if (editingDayTarget?.planId === planId) {
      setEditingDayTarget(null);
    }
    setSession((prev) => {
      if (!prev) return prev;
      const isFromDeletedPlan =
        prev.sourcePlanId === planId ||
        (target ? prev.title.startsWith(`${target.name} ·`) : false);
      if (isFromDeletedPlan) {
        setRestTimer(null);
        setIsWorkoutActive(false);
        return null;
      }
      return prev;
    });
    await deleteWorkoutPlan(planId).catch(() => {});
    showToast('已刪除課表');
  };

  const handleAiGenerateNewPlan = async (input: AiPlanGeneratorInput) => {
    const newPlan = generateWeeklyWorkoutPlan(exercises, input);
    setPlans((prev) => [newPlan, ...prev]);
    setActivePlanId(newPlan.id);
    saveActivePlanId(newPlan.id);
    setSelectedHeroDayId(newPlan.days[0]?.id ?? null);
    setAiGeneratorOpen(false);
    await saveWorkoutPlan(newPlan).catch(() => {});
    showToast(`已生成「${newPlan.name}」`);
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
    setIsWorkoutActive(true);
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
  };

  const handleHeroStartWorkout = async () => {
    if (session && !session.completedAt && session.items.length > 0) {
      setIsWorkoutActive(true);
      return;
    }
    if (activePlan && heroDay && heroDay.exercises.length > 0) {
      await handleStartPlanDayWorkout(activePlan, heroDay);
      return;
    }
    await handleGenerateWorkout();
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
        title: '自由訓練',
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
    setIsWorkoutActive(true);
    showToast(`已加入「${result.equipmentNameZh}」至今日訓練`);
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
    setIsWorkoutActive(true);
    setShowWizard(false);
    setRestTimer(null);
    if (newSession.items[0]) {
      setExpandedExerciseIds([newSession.items[0].exercise.id]);
    }
    try {
      await saveWorkoutLog(toWorkoutLog(newSession));
      showToast(`已開始「${SPLIT_FOCUS_LABELS[config.splitFocus]}」`);
    } catch {
      showToast('今日課表已就緒');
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
      showToast(`已新增「${exercise.name.split(' (')[0]}」`);
    } else {
      const targetIndex = pickerState.targetIndex;
      setSession((prev) => {
        if (!prev) return prev;
        const nextItems = prev.items.map((item, idx) => {
          if (idx !== targetIndex) return item;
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
          return { ...newItem, sets: preservedSets };
        });
        return { ...prev, items: nextItems, completedAt: undefined };
      });
      setExpandedExerciseIds((prev) => [...prev, exercise.id]);
      showToast(`已替換為「${exercise.name.split(' (')[0]}」`);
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
    showToast(`已加入 ${warmups.length} 組熱身組`);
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
      setIsWorkoutActive(false);
      setRestTimer(null);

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

  const hasOngoingSession = Boolean(
    session && !session.completedAt && session.items.length > 0,
  );

  // Hero card display data (single visual focus)
  const heroGoalLabel = hasOngoingSession
    ? session!.title.split(' · ').pop() || '今日訓練'
    : heroDay?.title || SPLIT_FOCUS_LABELS[config.splitFocus];

  const heroTitle = hasOngoingSession
    ? session!.title
    : heroDay
      ? `Day ${heroDay.dayNumber} · ${heroDay.title}`
      : '專屬今日訓練';

  const heroDurationMin =
    activePlan?.sessionDurationMin ?? userProfile?.sessionDurationMin ?? 60;

  const heroExerciseCount = hasOngoingSession
    ? session!.items.length
    : heroDay
      ? heroDay.exercises.length
      : 6;

  const heroLeadExercise = useMemo(() => {
    if (hasOngoingSession && session?.items[0]) {
      return session.items[0].exercise;
    }
    if (heroDay?.exercises[0]) {
      return exerciseMap.get(heroDay.exercises[0].exerciseId) ?? null;
    }
    return null;
  }, [hasOngoingSession, session, heroDay, exerciseMap]);

  const heroPreviewList = useMemo(() => {
    if (hasOngoingSession && session) {
      return session.items.map((item) => ({
        id: item.exercise.id,
        exercise: item.exercise,
        setsCount: item.sets.filter((s) => !s.isWarmup).length,
        repsLabel: item.targetRepsRange,
      }));
    }
    if (heroDay) {
      return heroDay.exercises
        .map((entry) => {
          const ex = exerciseMap.get(entry.exerciseId);
          if (!ex) return null;
          return {
            id: entry.id,
            exercise: ex,
            setsCount: entry.targetSets,
            repsLabel: entry.targetRepsRange,
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null);
    }
    return [];
  }, [hasOngoingSession, session, heroDay, exerciseMap]);

  return (
    <div className="space-y-6 pb-8">
      {/* Toast Feedback Pill */}
      <AnimatePresence>
        {statusNotice && (
          <motion.div
            key="status-toast"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={PAGE_TRANSITION}
            className="px-4 py-3 rounded-full bg-[#00C853]/15 text-[#00A846] dark:text-[#00C853] text-xs sm:text-sm font-bold flex items-center gap-2"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{statusNotice}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ACTIVE FOCUS WORKOUT MODE */}
      {isWorkoutActive && session ? (
        <FocusWorkoutView
          session={session}
          stats={stats}
          previousSetsMap={previousSetsMap}
          expandedExerciseIds={expandedExerciseIds}
          isSaving={isSaving}
          onExitFocusView={() => setIsWorkoutActive(false)}
          onCloseSession={() => {
            setSession(null);
            setIsWorkoutActive(false);
            setRestTimer(null);
          }}
          onOpenScanner={() => setScannerOpen(true)}
          onToggleExpand={handleToggleExpand}
          onAnalyzePose={handleAnalyzePose}
          onAddExercise={() => setPickerState({ open: true, mode: 'add' })}
          onReplaceExercise={(idx) =>
            setPickerState({ open: true, mode: 'replace', targetIndex: idx })
          }
          onRemoveExercise={handleRemoveExercise}
          onUpdateSet={handleUpdateSet}
          onToggleSetComplete={handleToggleSetComplete}
          onAddSet={handleAddSet}
          onDeleteSet={handleDeleteSet}
          onOpenPlateCalculator={(idx) => {
            const item = session.items[idx];
            if (!item) return;
            const firstWork = item.sets.find((s) => !s.isWarmup);
            setPlateCalcTarget({
              exerciseIndex: idx,
              exerciseName: item.exercise.name,
              initialWeightKg: firstWork?.weightKg ?? 60,
            });
          }}
          onGenerateWarmupSets={handleGenerateWarmupSets}
          onFinishWorkout={() => void handleFinishWorkout()}
        />
      ) : (
        /* HOME FIRST-VIEWPORT: 3 CORE BLOCKS ONLY */
        <>
          {/* BLOCK 1: Minimal Top Bar (Date · Today's Goal + Single Circular Scan Button) */}
          <header className="flex items-center justify-between gap-3 pt-1">
            <div className="min-w-0">
              <h2 className="text-xl sm:text-2xl font-extrabold text-[#191F28] dark:text-[#F3F4F6] tracking-tight truncate">
                <span className="font-mono tabular-nums">
                  {formatCompactDate()}
                </span>
                <span className="mx-2 text-[#8B95A1]">·</span>
                <span>{heroGoalLabel}</span>
              </h2>
            </div>

            <button
              type="button"
              onClick={() => setScannerOpen(true)}
              title="掃描健身器材"
              aria-label="掃描器材"
              className="w-11 h-11 rounded-full bg-[#F4F6F8] dark:bg-[#181A20] hover:bg-[#EDF1F7] dark:hover:bg-[#22252E] text-[#191F28] dark:text-[#F3F4F6] flex items-center justify-center transition-[transform,background-color] duration-150 active:scale-[0.95] cursor-pointer shrink-0"
            >
              <ScanLine className="w-5 h-5" />
            </button>
          </header>

          {/* BLOCK 2: Single Hero Today's Workout Card (Rounded 28px, Zero Borders) */}
          <section className="p-6 rounded-[28px] bg-[#F4F6F8] dark:bg-[#181A20] space-y-6">
            {/* Optional Day Switcher Pills when active weekly plan has multiple days */}
            {!hasOngoingSession && activePlan && activePlan.days.length > 1 && (
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                  {activePlan.days.map((d) => {
                    const selected = heroDay?.id === d.id;
                    return (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => setSelectedHeroDayId(d.id)}
                        className={`px-3.5 py-1.5 rounded-full text-xs font-mono tabular-nums font-bold whitespace-nowrap transition-[transform,background-color,color] duration-150 active:scale-[0.97] cursor-pointer shrink-0 ${
                          selected
                            ? 'bg-[#191F28] dark:bg-[#1677FF] text-white'
                            : 'bg-white dark:bg-[#22252E] text-[#6B7684] dark:text-[#9CA3AF]'
                        }`}
                      >
                        Day {d.dayNumber}
                      </button>
                    );
                  })}
                </div>
                {heroDay && (
                  <button
                    type="button"
                    onClick={() =>
                      setEditingDayTarget({
                        planId: activePlan.id,
                        dayId: heroDay.id,
                      })
                    }
                    aria-label="編輯今日課表動作"
                    className="w-9 h-9 rounded-full bg-white dark:bg-[#22252E] text-[#4E5968] dark:text-[#9CA3AF] hover:text-[#0066FF] flex items-center justify-center transition-transform active:scale-95 cursor-pointer shrink-0"
                  >
                    <SlidersHorizontal className="w-4 h-4" />
                  </button>
                )}
              </div>
            )}

            {/* Center Content: Title + Stats on Left, Circular Workout Illustration on Right */}
            <div className="flex items-end justify-between gap-4">
              <div className="min-w-0 flex-1 space-y-3">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-white dark:bg-[#22252E] text-[#0066FF] dark:text-[#4096FF]">
                  {hasOngoingSession ? '進行中課表' : activePlan?.name ?? '今日推薦'}
                </div>

                <h3 className="text-2xl sm:text-[28px] font-extrabold text-[#191F28] dark:text-[#F3F4F6] tracking-tight leading-tight">
                  {heroTitle}
                </h3>

                <div className="flex flex-wrap items-center gap-4 text-sm font-bold text-[#4E5968] dark:text-[#9CA3AF]">
                  <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                    <Clock className="w-4 h-4 text-[#0066FF] dark:text-[#4096FF]" />
                    {heroDurationMin} 分鐘
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                    <Dumbbell className="w-4 h-4 text-[#00C853]" />
                    {heroExerciseCount} 個動作
                  </span>
                </div>

                {hasOngoingSession && stats.completedSets > 0 && (
                  <p className="text-xs font-mono tabular-nums font-bold text-[#00C853]">
                    已完成 {stats.completedSets} / {stats.totalSets} 組
                  </p>
                )}
              </div>

              {/* Clean Circular Workout Illustration Thumbnail */}
              <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-white dark:bg-[#22252E] shadow-[0_8px_24px_rgba(0,0,0,0.06)] dark:shadow-[0_8px_24px_rgba(0,0,0,0.3)] flex items-center justify-center overflow-hidden shrink-0">
                {heroLeadExercise?.demoImages?.[0] ? (
                  <img
                    src={heroLeadExercise.demoImages[0]}
                    alt={heroLeadExercise.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <Dumbbell className="w-9 h-9 text-[#0066FF] dark:text-[#4096FF]" />
                )}
              </div>
            </div>

            {/* Full-Width Electric Blue Capsule Primary CTA */}
            <button
              type="button"
              onClick={() => void handleHeroStartWorkout()}
              className="w-full py-4 px-6 rounded-full text-base font-extrabold bg-[#0066FF] dark:bg-[#1677FF] hover:bg-[#0052CC] text-white inline-flex items-center justify-center gap-2 shadow-[0_8px_24px_rgba(0,102,255,0.28)] transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer"
            >
              <Play className="w-5 h-5 fill-current" />
              <span>{hasOngoingSession ? '繼續今日訓練' : '開始今日訓練'}</span>
            </button>
          </section>

          {/* BLOCK 3: Secondary Action Capsule Row */}
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setShowWizard((v) => !v)}
              className="py-3.5 px-4 rounded-full text-sm font-bold bg-[#333D4B] dark:bg-[#22252E] hover:bg-[#191F28] dark:hover:bg-[#2A2E39] text-white transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer"
            >
              自由訓練
            </button>
            <button
              type="button"
              onClick={() => setAiGeneratorOpen(true)}
              className="inline-flex items-center justify-center gap-1.5 py-3.5 px-4 rounded-full text-sm font-bold bg-[#EFF6FF] dark:bg-[#1677FF]/20 hover:bg-blue-100 dark:hover:bg-[#1677FF]/30 text-[#0066FF] dark:text-[#4096FF] transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer"
            >
              <Sparkles className="w-4 h-4 shrink-0" />
              <span className="truncate">AI 調整／生成課表</span>
            </button>
          </div>

          {/* BELOW THE FOLD: Collapsible Free Workout Setup Wizard */}
          <AnimatePresence initial={false}>
            {showWizard && (
              <motion.div
                key="planner-wizard"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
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

          {/* BELOW THE FOLD: Skipped Onboarding Gentle Banner */}
          {userProfile?.skipped && onRestartOnboarding && (
            <div className="p-5 rounded-[24px] bg-[#EFF6FF] dark:bg-[#1677FF]/15 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <ShibaMascot
                  className="w-10 h-10 rounded-full shrink-0"
                  alt="柴犬 AI 教練"
                />
                <p className="text-sm font-bold text-[#191F28] dark:text-[#F3F4F6] truncate">
                  完成個人生理評估，解鎖精準熱量與分化
                </p>
              </div>
              <button
                type="button"
                onClick={onRestartOnboarding}
                className="px-4 py-2 rounded-full text-xs font-bold bg-[#0066FF] dark:bg-[#1677FF] text-white shrink-0 transition-transform active:scale-95 cursor-pointer"
              >
                開始評估
              </button>
            </div>
          )}

          {/* BELOW THE FOLD: Today's Exercise Preview List (Spacious Vertical Rhythm, Zero Nested Boxes) */}
          {heroPreviewList.length > 0 && (
            <section className="space-y-4 pt-2">
              <div className="flex items-center justify-between px-1">
                <h3 className="text-lg font-extrabold text-[#191F28] dark:text-[#F3F4F6] tracking-tight">
                  今日動作清單
                </h3>
                {activePlan && heroDay && !hasOngoingSession && (
                  <button
                    type="button"
                    onClick={() =>
                      setEditingDayTarget({
                        planId: activePlan.id,
                        dayId: heroDay.id,
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold bg-[#F4F6F8] dark:bg-[#181A20] text-[#4E5968] dark:text-[#9CA3AF] hover:text-[#0066FF] transition-transform active:scale-95 cursor-pointer"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                    編輯順序與組數
                  </button>
                )}
              </div>

              <div className="p-5 sm:p-6 rounded-[24px] bg-[#F4F6F8] dark:bg-[#181A20] space-y-5">
                {heroPreviewList.map((entry, idx) => (
                  <div
                    key={`${entry.id}-${idx}`}
                    className="flex items-center justify-between gap-3.5"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      {entry.exercise.demoImages?.[0] ? (
                        <img
                          src={entry.exercise.demoImages[0]}
                          alt={entry.exercise.name}
                          loading="lazy"
                          className="w-12 h-12 rounded-full object-cover bg-white dark:bg-[#22252E] shrink-0"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-full bg-white dark:bg-[#22252E] text-[#0066FF] dark:text-[#4096FF] flex items-center justify-center font-mono tabular-nums text-sm font-extrabold shrink-0">
                          {idx + 1}
                        </div>
                      )}

                      <div className="min-w-0 space-y-0.5">
                        <p className="text-sm sm:text-base font-bold text-[#191F28] dark:text-[#F3F4F6] truncate">
                          {entry.exercise.name.split(' (')[0]}
                        </p>
                        <p className="text-xs font-semibold text-[#6B7684] dark:text-[#9CA3AF]">
                          {entry.exercise.muscleGroup}
                        </p>
                      </div>
                    </div>

                    <span className="text-xs sm:text-sm font-mono tabular-nums font-extrabold text-[#191F28] dark:text-[#F3F4F6] shrink-0">
                      {entry.setsCount} × {entry.repsLabel}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* BELOW THE FOLD: My Weekly Plans Management */}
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
            onEditDay={(plan, day) =>
              setEditingDayTarget({ planId: plan.id, dayId: day.id })
            }
            onStartDayWorkout={(plan, day) =>
              void handleStartPlanDayWorkout(plan, day)
            }
          />

          {/* BELOW THE FOLD: Optional Muscle Recovery Preview Toggle */}
          <div className="space-y-4">
            <button
              type="button"
              onClick={() => setShowRecoveryMap((v) => !v)}
              className="w-full py-3.5 px-5 rounded-full text-xs font-bold bg-[#F4F6F8] dark:bg-[#181A20] text-[#4E5968] dark:text-[#9CA3AF] hover:text-[#191F28] dark:hover:text-[#F3F4F6] inline-flex items-center justify-center gap-2 transition-[transform,background-color] duration-150 active:scale-[0.98] cursor-pointer"
            >
              <Activity className="w-4 h-4 text-[#00C853]" />
              {showRecoveryMap ? '收合肌群恢復狀態' : '查看 72 小時肌群恢復狀態'}
            </button>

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
                        showToast('請先開始訓練，再從熱圖加入指定部位動作');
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
          </div>
        </>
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
