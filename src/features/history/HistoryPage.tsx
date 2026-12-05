import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  Award,
  ChevronDown,
  ChevronUp,
  Dumbbell,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import { BottomSheetFrame } from '../../components/BottomSheet';
import type { NavTab } from '../../components/Layout';
import { MuscleRecoveryHeatmap } from '../../components/MuscleRecoveryHeatmap';
import { EXPAND_TRANSITION, NAV_SPRING, PAGE_TRANSITION } from '../../lib/motion';
import { EXERCISES } from '../../data/exercises';
import {
  deleteAnalysisReport,
  deleteWorkoutLog,
  getAllAnalysisReports,
  getAllExercises,
  getAllWorkoutLogs,
} from '../../db/indexedDb';
import type {
  BiomechanicalMetric,
  Exercise,
  FormAnalysisReport,
  KeyframeScreenshot,
  MovementArchetype,
  WorkoutLog,
} from '../../types/fitness';
import { ARCHETYPE_LABELS } from '../../utils/biomechanics';
import {
  computeMuscleRecovery,
  computeStrengthRank,
  getSavedBodyweightKg,
  saveBodyweightKg,
} from '../../utils/trainingStats';

export interface HistoryPageProps {
  onAnalyzeExercise?: (
    exerciseId: string,
    archetype?: MovementArchetype,
  ) => void;
  onNavigateTab?: (tab: NavTab) => void;
}

type HistoryTab = 'reports' | 'workouts';

export function computeReportScore(metrics: BiomechanicalMetric[]): number {
  if (metrics.length === 0) return 0;
  let total = 0;
  for (const m of metrics) {
    if (m.status === 'OPTIMAL') {
      total += 100;
    } else if (m.status === 'WARNING') {
      total += 70;
    } else {
      total += 40;
    }
  }
  return Math.round(total / metrics.length);
}

function getScoreStyle(score: number) {
  if (score >= 85) {
    return {
      text: 'text-emerald-700 dark:text-[#00C853]',
      bg: 'bg-emerald-50 dark:bg-[#00C853]/15 border-emerald-200 dark:border-[#00C853]/30',
      label: '優良',
    };
  }
  if (score >= 65) {
    return {
      text: 'text-amber-700 dark:text-amber-300',
      bg: 'bg-amber-50 dark:bg-amber-500/15 border-amber-200 dark:border-amber-500/30',
      label: '可微調',
    };
  }
  return {
    text: 'text-red-700 dark:text-red-300',
    bg: 'bg-red-50 dark:bg-red-500/15 border-red-200 dark:border-red-500/30',
    label: '需注意',
  };
}

function getMetricBadge(status: BiomechanicalMetric['status']) {
  switch (status) {
    case 'OPTIMAL':
      return {
        label: '標準',
        cls: 'bg-emerald-50 dark:bg-[#00C853]/15 text-emerald-700 dark:text-[#00C853] border-emerald-200 dark:border-[#00C853]/30',
      };
    case 'WARNING':
      return {
        label: '可微調',
        cls: 'bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-500/30',
      };
    case 'ERROR':
    default:
      return {
        label: '需注意',
        cls: 'bg-red-50 dark:bg-red-500/15 text-red-700 dark:text-red-300 border-red-200 dark:border-red-500/30',
      };
  }
}

function formatDateTime(timestamp: number): string {
  return new Date(timestamp).toLocaleString('zh-TW', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatShotTime(frame: number, fps: number): string {
  const safeFps = fps > 0 ? fps : 30;
  const totalSeconds = Math.max(0, frame / safeFps);
  const mins = Math.floor(totalSeconds / 60);
  const secs = Math.floor(totalSeconds % 60);
  const tenths = Math.floor((totalSeconds % 1) * 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
}

function computeWorkoutStats(log: WorkoutLog) {
  let totalSets = 0;
  let completedSets = 0;
  let totalVolumeKg = 0;

  for (const ex of log.exercises) {
    for (const s of ex.sets) {
      if (s.isWarmup) continue;
      totalSets += 1;
      if (s.completed) {
        completedSets += 1;
        totalVolumeKg += (s.weightKg || 0) * (s.reps || 0);
      }
    }
  }

  return { totalSets, completedSets, totalVolumeKg };
}

export function HistoryPage({
  onAnalyzeExercise,
  onNavigateTab,
}: HistoryPageProps = {}) {
  const [activeSubTab, setActiveSubTab] = useState<HistoryTab>('reports');
  const [reports, setReports] = useState<FormAnalysisReport[]>([]);
  const [workoutLogs, setWorkoutLogs] = useState<WorkoutLog[]>([]);
  const [exerciseMap, setExerciseMap] = useState<Map<string, Exercise>>(() => {
    const map = new Map<string, Exercise>();
    for (const ex of EXERCISES) map.set(ex.id, ex);
    return map;
  });
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [expandedReportIds, setExpandedReportIds] = useState<string[]>([]);
  const [expandedLogIds, setExpandedLogIds] = useState<string[]>([]);
  const [previewShot, setPreviewShot] = useState<{
    shot: KeyframeScreenshot;
    fps: number;
    exerciseName: string;
  } | null>(null);
  const [bodyweightKg, setBodyweightKg] = useState<number>(() =>
    getSavedBodyweightKg(),
  );

  const recoveryMap = useMemo(
    () => computeMuscleRecovery(workoutLogs, exerciseMap),
    [workoutLogs, exerciseMap],
  );

  const strengthRank = useMemo(
    () => computeStrengthRank(workoutLogs, exerciseMap, bodyweightKg),
    [workoutLogs, exerciseMap, bodyweightKg],
  );

  const handleBodyweightChange = (kg: number) => {
    const safe = Math.max(30, Math.min(200, kg || 70));
    setBodyweightKg(safe);
    saveBodyweightKg(safe);
  };

  const loadHistoryData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [fetchedReports, fetchedLogs, fetchedExercises] = await Promise.all(
        [getAllAnalysisReports(), getAllWorkoutLogs(), getAllExercises()],
      );

      setReports(fetchedReports);
      setWorkoutLogs(fetchedLogs);

      if (fetchedExercises.length > 0) {
        const map = new Map<string, Exercise>();
        for (const ex of EXERCISES) map.set(ex.id, ex);
        for (const ex of fetchedExercises) map.set(ex.id, ex);
        setExerciseMap(map);
      }

      if (fetchedReports.length > 0) {
        setExpandedReportIds((prev) =>
          prev.length > 0 ? prev : [fetchedReports[0].id],
        );
      }
      if (fetchedLogs.length > 0) {
        setExpandedLogIds((prev) =>
          prev.length > 0 ? prev : [fetchedLogs[0].id],
        );
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadHistoryData();
  }, [loadHistoryData]);

  const averageScore = useMemo(() => {
    if (reports.length === 0) return null;
    const sum = reports.reduce(
      (acc, r) => acc + computeReportScore(r.metrics),
      0,
    );
    return Math.round(sum / reports.length);
  }, [reports]);

  const totalVolumeAllLogs = useMemo(() => {
    return workoutLogs.reduce(
      (acc, log) => acc + computeWorkoutStats(log).totalVolumeKg,
      0,
    );
  }, [workoutLogs]);

  const toggleReportExpand = (id: string) => {
    setExpandedReportIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const toggleLogExpand = (id: string) => {
    setExpandedLogIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleDeleteReport = async (id: string) => {
    await deleteAnalysisReport(id);
    setReports((prev) => prev.filter((r) => r.id !== id));
  };

  const handleDeleteLog = async (id: string) => {
    await deleteWorkoutLog(id);
    setWorkoutLogs((prev) => prev.filter((l) => l.id !== id));
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="p-5 rounded-xl bg-[#F4F6F8] dark:bg-[#181A20] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-xl font-bold text-[#191F28] dark:text-[#F3F4F6] tracking-tight">
            歷史紀錄
          </h2>
          <p className="text-sm text-[#6B7684] dark:text-[#9CA3AF]">
            回顧過往的動作檢測報告、關鍵畫面截圖與訓練日誌
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadHistoryData()}
          disabled={isLoading}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold bg-white dark:bg-[#22252E] hover:bg-[#EDF1F7] dark:hover:bg-[#2A2E39] text-[#333D4B] dark:text-[#E5E7EB] transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer shrink-0 self-start sm:self-center"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`}
          />
          重新整理
        </button>
      </div>

      {/* Asymmetric Performance Summary Bar */}
      <div className="p-5 rounded-xl bg-[#F4F6F8] dark:bg-[#181A20] flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="flex flex-wrap items-baseline gap-x-8 gap-y-3">
          <div>
            <p className="text-xs font-medium text-[#6B7684] dark:text-[#9CA3AF]">
              平均動作評分
            </p>
            <p className="text-3xl font-bold text-[#0066FF] dark:text-[#4096FF] mt-0.5 font-mono tabular-nums">
              {averageScore !== null ? averageScore : '--'}
              {averageScore !== null && (
                <span className="text-sm font-sans font-medium text-[#6B7684] dark:text-[#9CA3AF] ml-1">
                  分
                </span>
              )}
            </p>
          </div>
          <div className="pl-0 sm:pl-6 sm:border-l border-[#E5E8EB] dark:border-white/10">
            <p className="text-xs font-medium text-[#6B7684] dark:text-[#9CA3AF]">
              累積總訓練容量
            </p>
            <p className="text-2xl font-bold text-[#191F28] dark:text-[#F3F4F6] mt-0.5 font-mono tabular-nums">
              {totalVolumeAllLogs.toLocaleString()}
              <span className="text-xs font-sans font-medium text-[#6B7684] dark:text-[#9CA3AF] ml-1">
                kg
              </span>
            </p>
          </div>
        </div>

        <div className="flex items-center divide-x divide-[#E5E8EB] dark:divide-white/10 bg-white dark:bg-[#22252E] rounded-lg px-1 py-2.5 self-start lg:self-center">
          <div className="px-4">
            <p className="text-[11px] text-[#6B7684] dark:text-[#9CA3AF]">
              動作檢測報告
            </p>
            <p className="text-base font-bold text-[#191F28] dark:text-[#F3F4F6] font-mono tabular-nums">
              {reports.length}{' '}
              <span className="text-xs font-sans font-normal text-[#6B7684] dark:text-[#9CA3AF]">
                份
              </span>
            </p>
          </div>
          <div className="px-4">
            <p className="text-[11px] text-[#6B7684] dark:text-[#9CA3AF]">
              已完成日誌
            </p>
            <p className="text-base font-bold text-[#191F28] dark:text-[#F3F4F6] font-mono tabular-nums">
              {workoutLogs.length}{' '}
              <span className="text-xs font-sans font-normal text-[#6B7684] dark:text-[#9CA3AF]">
                次
              </span>
            </p>
          </div>
        </div>
      </div>

      {/* Strength Rank Card */}
      <div className="p-5 rounded-xl bg-[#F4F6F8] dark:bg-[#181A20] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className="w-11 h-11 rounded-lg bg-white dark:bg-[#22252E] flex items-center justify-center shrink-0"
              style={{ color: strengthRank.accentHex }}
            >
              <Award className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-medium text-[#6B7684] dark:text-[#9CA3AF]">
                綜合力量牌位 (Epley 1RM)
              </p>
              <div className="flex flex-wrap items-baseline gap-2">
                <span className="px-2 py-0.5 rounded-md text-xs font-bold bg-[#0066FF] dark:bg-[#1677FF] text-white">
                  {strengthRank.tierLabel}級
                </span>
                <span className="text-sm font-mono tabular-nums font-bold text-[#191F28] dark:text-[#F3F4F6]">
                  總和 {strengthRank.totalEstimated1RM}kg
                </span>
                <span className="text-xs font-mono tabular-nums text-[#6B7684] dark:text-[#9CA3AF]">
                  ({strengthRank.relativeScore.toFixed(2)}× 體重)
                </span>
              </div>
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-medium text-[#4E5968] dark:text-[#9CA3AF] bg-white dark:bg-[#22252E] px-3 py-1.5 rounded-lg self-start sm:self-center">
            <span>體重</span>
            <input
              type="number"
              min={30}
              max={200}
              step={1}
              value={bodyweightKg}
              onChange={(e) => handleBodyweightChange(Number(e.target.value))}
              className="w-14 bg-transparent text-right font-mono tabular-nums font-bold text-[#191F28] dark:text-[#F3F4F6] focus:outline-none"
            />
            <span className="font-mono">kg</span>
          </label>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs text-[#4E5968] dark:text-[#9CA3AF]">
            <span>
              {strengthRank.nextTierLabel
                ? `距離「${strengthRank.nextTierLabel}級」進度`
                : '已達最高力量牌位'}
            </span>
            <span className="font-mono tabular-nums font-bold text-[#0066FF] dark:text-[#4096FF]">
              {strengthRank.progressPercent}%
            </span>
          </div>
          <div className="h-2 rounded-full bg-[#E5E8EB] dark:bg-white/10 overflow-hidden">
            <div
              className="h-full bg-[#0066FF] dark:bg-[#1677FF] rounded-full transition-all duration-300"
              style={{ width: `${strengthRank.progressPercent}%` }}
            />
          </div>
        </div>

        {/* Divided Horizontal Metric Strip */}
        <div className="grid grid-cols-3 divide-x divide-[#E5E8EB] dark:divide-white/10 rounded-lg bg-white dark:bg-[#22252E] py-3">
          <div className="px-3 sm:px-4">
            <p className="text-[11px] text-[#6B7684] dark:text-[#9CA3AF]">
              推類最佳 1RM
            </p>
            <p className="text-base font-bold font-mono tabular-nums text-[#191F28] dark:text-[#F3F4F6] mt-0.5">
              {strengthRank.bestPush1RM > 0
                ? `${strengthRank.bestPush1RM} kg`
                : '--'}
            </p>
          </div>
          <div className="px-3 sm:px-4">
            <p className="text-[11px] text-[#6B7684] dark:text-[#9CA3AF]">
              拉類最佳 1RM
            </p>
            <p className="text-base font-bold font-mono tabular-nums text-[#191F28] dark:text-[#F3F4F6] mt-0.5">
              {strengthRank.bestPull1RM > 0
                ? `${strengthRank.bestPull1RM} kg`
                : '--'}
            </p>
          </div>
          <div className="px-3 sm:px-4">
            <p className="text-[11px] text-[#6B7684] dark:text-[#9CA3AF]">
              蹲類最佳 1RM
            </p>
            <p className="text-base font-bold font-mono tabular-nums text-[#191F28] dark:text-[#F3F4F6] mt-0.5">
              {strengthRank.bestSquat1RM > 0
                ? `${strengthRank.bestSquat1RM} kg`
                : '--'}
            </p>
          </div>
        </div>
      </div>

      {/* 72-Hour SVG Muscle Recovery Heatmap */}
      <MuscleRecoveryHeatmap recoveryMap={recoveryMap} />

      {/* Sub-tab Switcher with Shared Layout Spring Indicator */}
      <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#F4F6F8] dark:bg-[#181A20]">
        <button
          type="button"
          onClick={() => setActiveSubTab('reports')}
          className={`relative px-4 py-2 rounded-lg text-sm font-semibold transition-transform duration-150 active:scale-[0.97] cursor-pointer ${
            activeSubTab === 'reports'
              ? 'text-white'
              : 'text-[#4E5968] dark:text-[#9CA3AF] hover:text-[#191F28] dark:hover:text-[#F3F4F6]'
          }`}
        >
          {activeSubTab === 'reports' && (
            <motion.div
              layoutId="history-subtab-indicator"
              transition={NAV_SPRING}
              className="absolute inset-0 rounded-lg bg-[#191F28] dark:bg-[#1677FF]"
            />
          )}
          <span className="relative z-10">
            動作檢測報告 (
            <span className="font-mono tabular-nums">{reports.length}</span>)
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab('workouts')}
          className={`relative px-4 py-2 rounded-lg text-sm font-semibold transition-transform duration-150 active:scale-[0.97] cursor-pointer ${
            activeSubTab === 'workouts'
              ? 'text-white'
              : 'text-[#4E5968] dark:text-[#9CA3AF] hover:text-[#191F28] dark:hover:text-[#F3F4F6]'
          }`}
        >
          {activeSubTab === 'workouts' && (
            <motion.div
              layoutId="history-subtab-indicator"
              transition={NAV_SPRING}
              className="absolute inset-0 rounded-lg bg-[#191F28] dark:bg-[#1677FF]"
            />
          )}
          <span className="relative z-10">
            訓練日誌 (
            <span className="font-mono tabular-nums">{workoutLogs.length}</span>
            )
          </span>
        </button>
      </div>

      {/* Content Area with Smooth Sub-Tab Transition */}
      <motion.div
        key={isLoading ? 'loading' : activeSubTab}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={PAGE_TRANSITION}
      >
        {isLoading ? (
          <div className="p-10 rounded-xl bg-[#F4F6F8] dark:bg-[#181A20] text-center text-sm text-[#6B7684] dark:text-[#9CA3AF]">
            正在載入紀錄...
          </div>
        ) : activeSubTab === 'reports' ? (
          reports.length === 0 ? (
            <div className="p-10 rounded-xl bg-[#F4F6F8] dark:bg-[#181A20] border border-dashed border-[#D1D6DB] dark:border-white/15 text-center space-y-3">
              <h3 className="text-base font-bold text-[#191F28] dark:text-[#F3F4F6]">
                尚無動作檢測報告
              </h3>
              <p className="text-sm text-[#6B7684] dark:text-[#9CA3AF] max-w-md mx-auto">
                前往「動作分析」上傳訓練影片並儲存報告後，即可在此查看評分與關鍵畫面。
              </p>
              {onNavigateTab && (
                <button
                  type="button"
                  onClick={() => onNavigateTab('analyzer')}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold bg-[#0066FF] dark:bg-[#1677FF] hover:bg-[#0052CC] text-white transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer"
                >
                  <Activity className="w-4 h-4" />
                  前往動作分析
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {reports.map((report) => {
                const exercise = exerciseMap.get(report.exerciseId);
                const exerciseName = exercise?.name ?? report.exerciseId;
                const score = computeReportScore(report.metrics);
                const scoreStyle = getScoreStyle(score);
                const optimalCount = report.metrics.filter(
                  (m) => m.status === 'OPTIMAL',
                ).length;
                const adjustCount = report.metrics.length - optimalCount;
                const isExpanded = expandedReportIds.includes(report.id);

                return (
                  <article
                    key={report.id}
                    className="rounded-xl bg-[#F4F6F8] dark:bg-[#181A20] overflow-hidden"
                  >
                    {/* Report Summary Header */}
                    <div className="p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                      <button
                        type="button"
                        onClick={() => toggleReportExpand(report.id)}
                        className="flex items-start sm:items-center gap-4 text-left flex-1 min-w-0 transition-transform duration-150 active:scale-[0.98] cursor-pointer"
                      >
                        <div
                          className={`w-14 h-14 rounded-xl border flex flex-col items-center justify-center shrink-0 ${scoreStyle.bg}`}
                        >
                          <span
                            className={`text-lg font-bold font-mono tabular-nums leading-none ${scoreStyle.text}`}
                          >
                            {score}
                          </span>
                          <span className="text-[10px] font-semibold text-[#4E5968] dark:text-[#9CA3AF] mt-0.5">
                            {scoreStyle.label}
                          </span>
                        </div>

                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-base font-bold text-[#191F28] dark:text-[#F3F4F6] truncate">
                              {exerciseName}
                            </h3>
                            <span className="px-2 py-0.5 rounded-md text-xs font-medium bg-white dark:bg-[#22252E] text-[#4E5968] dark:text-[#9CA3AF]">
                              {ARCHETYPE_LABELS[report.archetype]}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#6B7684] dark:text-[#9CA3AF]">
                            <span className="font-mono tabular-nums">
                              {formatDateTime(report.createdAt)}
                            </span>
                            <span className="font-mono tabular-nums font-semibold text-emerald-700 dark:text-[#00C853]">
                              {optimalCount} 項標準
                            </span>
                            {adjustCount > 0 && (
                              <span className="font-mono tabular-nums font-semibold text-amber-700 dark:text-amber-300">
                                {adjustCount} 項可優化
                              </span>
                            )}
                            <span className="font-mono tabular-nums">
                              {report.keyframeScreenshots.length} 張關鍵畫面
                            </span>
                          </div>
                        </div>
                      </button>

                      <div className="flex items-center gap-1.5 shrink-0 self-end md:self-center">
                        {onAnalyzeExercise && (
                          <button
                            type="button"
                            onClick={() =>
                              onAnalyzeExercise(
                                report.exerciseId,
                                report.archetype,
                              )
                            }
                            className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#EFF6FF] dark:bg-[#1677FF]/20 hover:bg-blue-100 dark:hover:bg-[#1677FF]/30 text-[#0066FF] dark:text-[#4096FF] border border-[#BFDBFE] dark:border-[#1677FF]/40 transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer"
                          >
                            重新分析
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void handleDeleteReport(report.id)}
                          title="刪除報告"
                          aria-label={`刪除 ${exerciseName} 分析報告`}
                          className="p-2 rounded-lg bg-white dark:bg-[#22252E] hover:bg-red-50 dark:hover:bg-red-500/15 text-[#6B7684] dark:text-[#9CA3AF] hover:text-red-600 dark:hover:text-red-400 transition-[transform,background-color,color] duration-150 active:scale-[0.97] cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleReportExpand(report.id)}
                          aria-label={isExpanded ? '收合報告詳情' : '展開報告詳情'}
                          className="p-2 rounded-lg bg-white dark:bg-[#22252E] hover:bg-[#EDF1F7] dark:hover:bg-[#2A2E39] text-[#4E5968] dark:text-[#9CA3AF] transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer"
                        >
                          {isExpanded ? (
                            <ChevronUp className="w-4 h-4" />
                          ) : (
                            <ChevronDown className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Expanded Details */}
                    <AnimatePresence initial={false}>
                      {isExpanded && (
                        <motion.div
                          key="report-details"
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          transition={EXPAND_TRANSITION}
                          className="overflow-hidden border-t border-[#E5E8EB] dark:border-white/[0.08]"
                        >
                          <div className="px-4 sm:px-5 pb-5 pt-4 space-y-5 bg-white dark:bg-[#13151B]">
                            <div className="space-y-2.5">
                              <h4 className="text-xs font-semibold text-[#6B7684] dark:text-[#9CA3AF]">
                                教練檢測重點
                              </h4>
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                {report.metrics.map((metric) => {
                                  const badge = getMetricBadge(metric.status);
                                  return (
                                    <div
                                      key={metric.id}
                                      className="p-3.5 rounded-xl bg-[#F4F6F8] dark:bg-[#181A20] space-y-2"
                                    >
                                      <div className="flex items-center justify-between gap-2">
                                        <p className="text-sm font-bold text-[#191F28] dark:text-[#F3F4F6]">
                                          {metric.plainTitle ?? metric.name}
                                        </p>
                                        <span
                                          className={`px-2 py-0.5 rounded-md text-xs font-semibold border ${badge.cls}`}
                                        >
                                          {badge.label}
                                        </span>
                                      </div>
                                      {metric.coachingTip && (
                                        <p className="text-xs text-[#4E5968] dark:text-[#9CA3AF] leading-relaxed">
                                          {metric.coachingTip}
                                        </p>
                                      )}
                                      <p className="text-[11px] font-mono tabular-nums text-[#6B7684] dark:text-[#8B95A1]">
                                        實測 {metric.value.toFixed(1)}
                                        {metric.unit} · 建議 {metric.idealRange[0]}–
                                        {metric.idealRange[1]}
                                        {metric.unit}
                                      </p>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>

                            {/* Keyframe Evidence Screenshots */}
                            <div className="space-y-2.5">
                              <h4 className="text-xs font-semibold text-[#6B7684] dark:text-[#9CA3AF]">
                                關鍵畫面 (
                                <span className="font-mono tabular-nums">
                                  {report.keyframeScreenshots.length}
                                </span>
                                )
                              </h4>
                              {report.keyframeScreenshots.length === 0 ? (
                                <p className="text-xs text-[#8B95A1]">
                                  此報告未包含畫面截圖。
                                </p>
                              ) : (
                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                                  {report.keyframeScreenshots.map((shot, idx) => (
                                    <button
                                      key={`${report.id}-shot-${shot.frame}-${idx}`}
                                      type="button"
                                      onClick={() =>
                                        setPreviewShot({
                                          shot,
                                          fps: report.fps,
                                          exerciseName,
                                        })
                                      }
                                      className="group relative rounded-lg overflow-hidden border border-[#E5E8EB] dark:border-white/10 hover:border-[#0066FF] bg-[#191F28] aspect-video cursor-pointer transition-[transform,border-color] duration-150 active:scale-[0.97]"
                                    >
                                      <img
                                        src={shot.dataUrl}
                                        alt={`${exerciseName} 關鍵畫面`}
                                        className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                                      />
                                      <span className="absolute bottom-1.5 left-1.5 px-2 py-0.5 rounded-md text-[10px] font-mono tabular-nums bg-[#191F28]/80 text-white">
                                        {formatShotTime(shot.frame, report.fps)}
                                      </span>
                                    </button>
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </article>
                );
              })}
            </div>
          )
        ) : workoutLogs.length === 0 ? (
          <div className="p-10 rounded-xl bg-[#F4F6F8] dark:bg-[#181A20] border border-dashed border-[#D1D6DB] dark:border-white/15 text-center space-y-3">
            <h3 className="text-base font-bold text-[#191F28] dark:text-[#F3F4F6]">
              尚無訓練日誌
            </h3>
            <p className="text-sm text-[#6B7684] dark:text-[#9CA3AF] max-w-md mx-auto">
              前往「今日課表」生成並完成訓練後，您的紀錄將自動保存於此。
            </p>
            {onNavigateTab && (
              <button
                type="button"
                onClick={() => onNavigateTab('planner')}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold bg-[#0066FF] dark:bg-[#1677FF] hover:bg-[#0052CC] text-white transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer"
              >
                <Dumbbell className="w-4 h-4" />
                前往今日課表
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {workoutLogs.map((log) => {
              const stats = computeWorkoutStats(log);
              const isExpanded = expandedLogIds.includes(log.id);

              return (
                <article
                  key={log.id}
                  className="rounded-xl bg-[#F4F6F8] dark:bg-[#181A20] overflow-hidden"
                >
                  <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => toggleLogExpand(log.id)}
                      className="flex items-start sm:items-center gap-3.5 text-left flex-1 min-w-0 transition-transform duration-150 active:scale-[0.98] cursor-pointer"
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <h3 className="text-base font-bold text-[#191F28] dark:text-[#F3F4F6] truncate">
                          {log.title}
                        </h3>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#6B7684] dark:text-[#9CA3AF]">
                          <span className="font-mono tabular-nums font-medium text-[#4E5968] dark:text-[#D1D5DB]">
                            {log.date}
                          </span>
                          <span className="font-mono tabular-nums">
                            {log.exercises.length} 個動作
                          </span>
                          <span className="font-mono tabular-nums font-semibold text-[#0066FF] dark:text-[#4096FF]">
                            {stats.completedSets}/{stats.totalSets} 組完成
                          </span>
                          <span className="font-mono tabular-nums font-semibold text-[#191F28] dark:text-[#F3F4F6]">
                            總容量 {stats.totalVolumeKg.toLocaleString()} kg
                          </span>
                        </div>
                      </div>
                    </button>

                    <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                      <button
                        type="button"
                        onClick={() => void handleDeleteLog(log.id)}
                        title="刪除訓練日誌"
                        aria-label={`刪除 ${log.title}`}
                        className="p-2 rounded-lg bg-white dark:bg-[#22252E] hover:bg-red-50 dark:hover:bg-red-500/15 text-[#6B7684] dark:text-[#9CA3AF] hover:text-red-600 dark:hover:text-red-400 transition-[transform,background-color,color] duration-150 active:scale-[0.97] cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleLogExpand(log.id)}
                        aria-label={isExpanded ? '收合日誌詳情' : '展開日誌詳情'}
                        className="p-2 rounded-lg bg-white dark:bg-[#22252E] hover:bg-[#EDF1F7] dark:hover:bg-[#2A2E39] text-[#4E5968] dark:text-[#9CA3AF] transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer"
                      >
                        {isExpanded ? (
                          <ChevronUp className="w-4 h-4" />
                        ) : (
                          <ChevronDown className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <AnimatePresence initial={false}>
                    {isExpanded && (
                      <motion.div
                        key="log-details"
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={EXPAND_TRANSITION}
                        className="overflow-hidden border-t border-[#E5E8EB] dark:border-white/[0.08]"
                      >
                        <div className="px-4 sm:px-5 pb-5 pt-3 space-y-3 bg-white dark:bg-[#13151B]">
                          {log.exercises.map((exLog, idx) => {
                            const exInfo = exerciseMap.get(exLog.exerciseId);
                            const exName = exInfo?.name ?? exLog.exerciseId;
                            return (
                              <div
                                key={`${log.id}-${exLog.exerciseId}-${idx}`}
                                className="p-3.5 rounded-xl bg-[#F4F6F8] dark:bg-[#181A20] space-y-2.5"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <div>
                                    <h4 className="text-sm font-bold text-[#191F28] dark:text-[#F3F4F6]">
                                      {idx + 1}. {exName}
                                    </h4>
                                    {exInfo && (
                                      <p className="text-xs text-[#6B7684] dark:text-[#9CA3AF]">
                                        {exInfo.muscleGroup} · {exInfo.equipment}
                                      </p>
                                    )}
                                  </div>
                                  {onAnalyzeExercise && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onAnalyzeExercise(
                                          exLog.exerciseId,
                                          exInfo?.archetype,
                                        )
                                      }
                                      className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-[#EFF6FF] dark:bg-[#1677FF]/20 hover:bg-blue-100 dark:hover:bg-[#1677FF]/30 text-[#0066FF] dark:text-[#4096FF] border border-[#BFDBFE] dark:border-[#1677FF]/40 transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer"
                                    >
                                      動作分析
                                    </button>
                                  )}
                                </div>

                                <div className="flex flex-wrap gap-2">
                                  {exLog.sets.map((s) => (
                                    <span
                                      key={s.id}
                                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-mono tabular-nums font-medium border ${
                                        s.completed
                                          ? 'bg-emerald-50 dark:bg-[#00C853]/15 text-emerald-700 dark:text-[#00C853] border-emerald-200 dark:border-[#00C853]/30'
                                          : 'bg-white dark:bg-[#22252E] text-[#8B95A1] border-[#E5E8EB] dark:border-white/10'
                                      }`}
                                    >
                                      <span>第 {s.setNumber} 組</span>
                                      <span className="font-semibold">
                                        {s.weightKg}kg × {s.reps}
                                      </span>
                                      {s.rpe !== undefined && (
                                        <span className="text-[10px] text-[#6B7684] dark:text-[#9CA3AF]">
                                          RPE {s.rpe}
                                        </span>
                                      )}
                                    </span>
                                  ))}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </article>
              );
            })}
          </div>
        )}
      </motion.div>

      {/* Screenshot Lightbox Bottom Sheet */}
      <AnimatePresence>
        {previewShot && (
          <BottomSheetFrame
            key="screenshot-lightbox-sheet"
            onClose={() => setPreviewShot(null)}
            ariaLabel={`${previewShot.exerciseName} 關鍵畫面預覽`}
            maxWidthClass="sm:max-w-4xl"
          >
            <div className="px-4 py-3 border-b border-[#E5E8EB] dark:border-white/[0.08] flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-bold text-[#191F28] dark:text-[#F3F4F6]">
                <span>{previewShot.exerciseName}</span>
                <span className="px-2 py-0.5 rounded-md text-xs font-mono tabular-nums bg-[#F4F6F8] dark:bg-[#22252E] text-[#4E5968] dark:text-[#9CA3AF]">
                  {formatShotTime(previewShot.shot.frame, previewShot.fps)}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setPreviewShot(null)}
                aria-label="關閉預覽"
                className="p-1.5 rounded-lg bg-[#F4F6F8] dark:bg-[#22252E] hover:bg-[#EDF1F7] dark:hover:bg-[#2A2E39] text-[#4E5968] dark:text-[#9CA3AF] transition-transform duration-150 active:scale-[0.97] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-3 bg-[#0D0E12] flex items-center justify-center">
              <img
                src={previewShot.shot.dataUrl}
                alt={`${previewShot.exerciseName} 關鍵畫面`}
                className="max-h-[75vh] w-auto object-contain rounded-lg"
              />
            </div>
          </BottomSheetFrame>
        )}
      </AnimatePresence>
    </div>
  );
}
