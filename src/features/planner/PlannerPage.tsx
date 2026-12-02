import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  Dumbbell,
  Plus,
  RotateCcw,
  Save,
} from 'lucide-react';
import { MuscleRecoveryHeatmap } from '../../components/MuscleRecoveryHeatmap';
import { EXERCISES } from '../../data/exercises';
import {
  getAllExercises,
  getAllWorkoutLogs,
  getDB,
  getLatestCompletedSetsByExercise,
  saveWorkoutLog,
  seedExercisesIfEmpty,
} from '../../db/indexedDb';
import type {
  Exercise,
  MovementArchetype,
  WorkoutLog,
  WorkoutSet,
} from '../../types/fitness';
import {
  computeBrokenPRs,
  computeMuscleRecovery,
  computeStrengthRank,
  generateWarmupSetsForWeight,
  getSavedBodyweightKg,
} from '../../utils/trainingStats';
import { ExercisePickerModal } from './ExercisePickerModal';
import { PlannerWizard } from './PlannerWizard';
import { PlateCalculatorModal } from './PlateCalculatorModal';
import { RestTimerFloating } from './RestTimerFloating';
import {
  WorkoutSummaryModal,
  type WorkoutSummaryData,
} from './WorkoutSummaryModal';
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
} from './workoutGenerator';

interface PlannerPageProps {
  onAnalyzeExercise?: (
    exerciseId: string,
    archetype?: MovementArchetype,
  ) => void;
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

export function PlannerPage({ onAnalyzeExercise }: PlannerPageProps) {
  const [exercises, setExercises] = useState<Exercise[]>(EXERCISES);
  const [config, setConfig] = useState<PlannerConfig>(DEFAULT_CONFIG);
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
  const [showWizard, setShowWizard] = useState<boolean>(() => !session);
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
    <div className="space-y-6 pb-20">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 p-5 rounded-2xl bg-[#161920] border border-white/10">
        <div className="space-y-1">
          <h2 className="text-xl font-bold text-white tracking-tight">
            今日課表
          </h2>
          <p className="text-sm text-zinc-400">
            依據目標與器材編排個人化訓練，紀錄組數重量與組間休息
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowRecoveryMap((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
              showRecoveryMap
                ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                : 'bg-[#0F1115] hover:bg-white/[0.06] text-zinc-200 border-white/10'
            }`}
          >
            <Activity className="w-3.5 h-3.5 text-emerald-400" />
            {showRecoveryMap ? '收合肌群熱圖' : '肌群恢復熱圖'}
          </button>
          <span className="text-xs text-zinc-400 bg-[#0F1115] border border-white/10 px-3 py-2 rounded-xl">
            動作庫 {exercises.length} 項
          </span>
          {session && (
            <button
              type="button"
              onClick={() => setShowWizard((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium bg-[#0F1115] hover:bg-white/[0.06] text-zinc-200 border border-white/10 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {showWizard ? '收合設定' : '重新排課'}
            </button>
          )}
        </div>
      </div>

      {/* Collapsible Muscle Recovery Heatmap */}
      {showRecoveryMap && (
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
      )}

      {/* Status Toast */}
      {statusNotice && (
        <div className="px-4 py-3 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-300 text-xs sm:text-sm flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{statusNotice}</span>
        </div>
      )}

      {/* Setup Wizard */}
      {showWizard && (
        <PlannerWizard
          config={config}
          onChange={setConfig}
          onGenerate={() => void handleGenerateWorkout()}
        />
      )}

      {/* Active Workout Player */}
      {session ? (
        <section className="space-y-4">
          {/* Workout Summary Bar */}
          <div className="p-4 rounded-2xl bg-[#161920] border border-white/10 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base sm:text-lg font-bold text-white">
                  {session.title}
                </h3>
                {session.completedAt && (
                  <span className="px-2 py-0.5 rounded-full text-xs bg-emerald-500/15 text-emerald-400 border border-emerald-500/25">
                    已完成
                  </span>
                )}
              </div>
              <p className="text-xs text-zinc-400">
                {session.date} · {GOAL_PRESCRIPTIONS[session.config.goal].label} ·{' '}
                {ENVIRONMENT_LABELS[session.config.environment]}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-3 sm:gap-4">
              <div className="px-3 py-2 rounded-xl bg-[#0F1115] border border-white/10 text-center">
                <div className="text-[11px] text-zinc-400">組數進度</div>
                <div className="text-sm sm:text-base font-mono font-bold text-emerald-400">
                  {stats.completedSets}/{stats.totalSets}
                </div>
              </div>
              <div className="px-3 py-2 rounded-xl bg-[#0F1115] border border-white/10 text-center">
                <div className="text-[11px] text-zinc-400">累積容量</div>
                <div className="text-sm sm:text-base font-mono font-bold text-white">
                  {stats.totalVolumeKg.toLocaleString()} kg
                </div>
              </div>
              <div className="px-3 py-2 rounded-xl bg-[#0F1115] border border-white/10 text-center">
                <div className="text-[11px] text-zinc-400">動作數量</div>
                <div className="text-sm sm:text-base font-mono font-bold text-white">
                  {session.items.length}
                </div>
              </div>
            </div>
          </div>

          {/* Exercise Cards */}
          {session.items.length === 0 ? (
            <div className="p-8 rounded-2xl bg-[#161920] border border-dashed border-white/10 text-center space-y-3">
              <Dumbbell className="w-7 h-7 text-zinc-500 mx-auto" />
              <p className="text-sm text-zinc-400">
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

          {/* Bottom Controls: Add Exercise & Finish Workout */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2">
            <button
              type="button"
              onClick={() => setPickerState({ open: true, mode: 'add' })}
              className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-sm font-medium bg-[#161920] hover:bg-white/[0.06] text-zinc-200 border border-white/10 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              新增動作
            </button>

            <button
              type="button"
              disabled={isSaving || session.items.length === 0}
              onClick={() => void handleFinishWorkout()}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold bg-emerald-500 hover:bg-emerald-400 text-zinc-950 disabled:opacity-50 transition-colors cursor-pointer"
            >
              <Save className="w-4 h-4" />
              {isSaving ? '儲存中...' : '完成訓練並儲存'}
            </button>
          </div>
        </section>
      ) : (
        !showWizard && (
          <div className="p-8 rounded-2xl bg-[#161920] border border-dashed border-white/10 text-center space-y-3">
            <p className="text-sm text-zinc-300">
              尚未建立今日課表，點擊下方按鈕開始排課。
            </p>
            <button
              type="button"
              onClick={() => setShowWizard(true)}
              className="px-4 py-2 rounded-xl text-sm font-semibold bg-emerald-500 hover:bg-emerald-400 text-zinc-950 cursor-pointer"
            >
              設定今日課表
            </button>
          </div>
        )
      )}

      {/* Floating Rest Timer */}
      {restTimer && (
        <RestTimerFloating
          remainingSeconds={restTimer.remainingSeconds}
          totalSeconds={restTimer.totalSeconds}
          exerciseName={restTimer.exerciseName}
          onAdjust={handleTimerAdjust}
          onSkip={() => setRestTimer(null)}
          onTick={handleTimerTick}
        />
      )}

      {/* Add / Replace Exercise Modal */}
      {pickerState.open && session && (
        <ExercisePickerModal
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

      {/* Barbell Plate Calculator Modal */}
      {plateCalcTarget && (
        <PlateCalculatorModal
          initialWeightKg={plateCalcTarget.initialWeightKg}
          exerciseName={plateCalcTarget.exerciseName}
          onApplyWeight={(kg) =>
            handleApplyPlateWeight(plateCalcTarget.exerciseIndex, kg)
          }
          onClose={() => setPlateCalcTarget(null)}
        />
      )}

      {/* Workout Completion Summary Share Card Modal */}
      {summaryModalData && (
        <WorkoutSummaryModal
          summary={summaryModalData}
          onClose={() => setSummaryModalData(null)}
        />
      )}
    </div>
  );
}
