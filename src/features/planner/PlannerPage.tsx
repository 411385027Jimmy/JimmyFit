import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CalendarCheck,
  CheckCircle2,
  Dumbbell,
  Layers,
  Plus,
  RotateCcw,
  Save,
  Sparkles,
} from 'lucide-react';
import { EXERCISES } from '../../data/exercises';
import {
  getAllExercises,
  getDB,
  saveWorkoutLog,
  seedExercisesIfEmpty,
} from '../../db/indexedDb';
import type {
  Exercise,
  MovementArchetype,
  WorkoutSet,
} from '../../types/fitness';
import { ExercisePickerModal } from './ExercisePickerModal';
import { PlannerWizard } from './PlannerWizard';
import { RestTimerFloating } from './RestTimerFloating';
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
  | { open: true; mode: 'add' }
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
        return !current || current.gifUrl !== ex.gifUrl;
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
        `已生成「${SPLIT_FOCUS_LABELS[config.splitFocus]}」課表（${newSession.items.length} 個動作）並存入 IndexedDB`,
      );
    } catch {
      showToast('課表已生成（IndexedDB 寫入略過）');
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
        const nextItems = prev.items.map((item, idx) =>
          idx === targetIndex ? newItem : item,
        );
        return { ...prev, items: nextItems, completedAt: undefined };
      });
      setExpandedExerciseIds((prev) => [...prev, exercise.id]);
      showToast(`已替換為「${exercise.name}」`);
    }
    setPickerState({ open: false });
  };

  const handleFinishWorkout = async () => {
    if (!session) return;
    setIsSaving(true);
    try {
      const finalSession: ActiveWorkoutSession = {
        ...session,
        completedAt: Date.now(),
      };
      await saveWorkoutLog(toWorkoutLog(finalSession));
      setSession(finalSession);
      setRestTimer(null);
      showToast('訓練紀錄已完整寫入 IndexedDB！');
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
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 p-5 rounded-2xl bg-[#0c1220] border border-slate-800/80">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full text-xs font-mono bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
            <CalendarCheck className="w-3.5 h-3.5" />
            PLANFIT SMART ENGINE
          </div>
          <h2 className="text-xl font-bold text-white">今日課表與訓練執行</h2>
          <p className="text-sm text-slate-400">
            智慧編排個人化重訓課表，即時紀錄重量次數、組間倒數並連動 AI 姿勢分析。
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="flex items-center gap-2 text-xs font-mono text-cyan-400 bg-cyan-500/10 border border-cyan-500/20 px-3 py-2 rounded-xl">
            <Layers className="w-4 h-4" />
            <span>動作庫：{exercises.length} 項</span>
          </div>
          {session && (
            <button
              type="button"
              onClick={() => setShowWizard((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-700 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5 text-emerald-400" />
              {showWizard ? '收合精靈' : '重新設定課表'}
            </button>
          )}
        </div>
      </div>

      {/* Status Toast */}
      {statusNotice && (
        <div className="px-4 py-3 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-200 text-xs sm:text-sm flex items-center gap-2">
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
          {/* Workout Telemetry Summary Bar */}
          <div className="p-4 rounded-2xl bg-[#0c1220] border border-slate-800/90 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base sm:text-lg font-bold text-white">
                  {session.title}
                </h3>
                {session.completedAt && (
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-mono bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                    已完成並存檔
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400 font-mono">
                {session.date} · {GOAL_PRESCRIPTIONS[session.config.goal].label} ·{' '}
                {ENVIRONMENT_LABELS[session.config.environment]}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-3 sm:gap-4">
              <div className="px-3 py-2 rounded-xl bg-slate-900/90 border border-slate-800 text-center">
                <div className="text-[10px] font-mono uppercase text-slate-400">
                  組數進度
                </div>
                <div className="text-sm sm:text-base font-mono font-bold text-emerald-400">
                  {stats.completedSets}/{stats.totalSets}
                </div>
              </div>
              <div className="px-3 py-2 rounded-xl bg-slate-900/90 border border-slate-800 text-center">
                <div className="text-[10px] font-mono uppercase text-slate-400">
                  累積容量
                </div>
                <div className="text-sm sm:text-base font-mono font-bold text-cyan-400">
                  {stats.totalVolumeKg.toLocaleString()} kg
                </div>
              </div>
              <div className="px-3 py-2 rounded-xl bg-slate-900/90 border border-slate-800 text-center">
                <div className="text-[10px] font-mono uppercase text-slate-400">
                  動作數量
                </div>
                <div className="text-sm sm:text-base font-mono font-bold text-white">
                  {session.items.length}
                </div>
              </div>
            </div>
          </div>

          {/* Exercise Cards */}
          {session.items.length === 0 ? (
            <div className="p-8 rounded-2xl bg-[#0c1220] border border-dashed border-slate-700 text-center space-y-3">
              <Dumbbell className="w-8 h-8 text-slate-500 mx-auto" />
              <p className="text-sm text-slate-400">
                目前課表沒有動作，請點擊下方按鈕手動新增或重新生成課表。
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
                />
              ))}
            </div>
          )}

          {/* Bottom Controls: Add Exercise & Finish Workout */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2">
            <button
              type="button"
              onClick={() => setPickerState({ open: true, mode: 'add' })}
              className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-sm font-semibold bg-slate-900 hover:bg-slate-800 text-cyan-300 border border-slate-700 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              手動新增動作
            </button>

            <button
              type="button"
              disabled={isSaving || session.items.length === 0}
              onClick={() => void handleFinishWorkout()}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl text-sm font-bold bg-gradient-to-r from-emerald-400 to-cyan-400 text-slate-950 hover:opacity-95 shadow-[0_0_24px_rgba(16,185,129,0.28)] disabled:opacity-50 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              {isSaving ? '儲存中...' : '完成訓練並寫入紀錄'}
            </button>
          </div>
        </section>
      ) : (
        !showWizard && (
          <div className="p-8 rounded-2xl bg-[#0c1220] border border-dashed border-slate-700 text-center space-y-3">
            <Sparkles className="w-8 h-8 text-emerald-400 mx-auto" />
            <p className="text-sm text-slate-300">
              尚未建立今日課表，請開啟課表設定精靈快速生成。
            </p>
            <button
              type="button"
              onClick={() => setShowWizard(true)}
              className="px-4 py-2 rounded-xl text-sm font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 cursor-pointer"
            >
              開啟課表精靈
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
          onSelect={handleSelectPickerExercise}
          onClose={() => setPickerState({ open: false })}
        />
      )}
    </div>
  );
}
