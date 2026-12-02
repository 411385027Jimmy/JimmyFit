import { useCallback, useEffect, useMemo, useState } from 'react';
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
import type { NavTab } from '../../components/Layout';
import { MuscleRecoveryHeatmap } from '../../components/MuscleRecoveryHeatmap';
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
      text: 'text-emerald-400',
      bg: 'bg-emerald-500/15 border-emerald-500/30',
      label: '優良',
    };
  }
  if (score >= 65) {
    return {
      text: 'text-amber-300',
      bg: 'bg-amber-500/15 border-amber-500/30',
      label: '可微調',
    };
  }
  return {
    text: 'text-rose-300',
    bg: 'bg-rose-500/15 border-rose-500/30',
    label: '需注意',
  };
}

function getMetricBadge(status: BiomechanicalMetric['status']) {
  switch (status) {
    case 'OPTIMAL':
      return {
        label: '標準',
        cls: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/25',
      };
    case 'WARNING':
      return {
        label: '可微調',
        cls: 'bg-amber-500/15 text-amber-300 border-amber-500/25',
      };
    case 'ERROR':
    default:
      return {
        label: '需注意',
        cls: 'bg-rose-500/15 text-rose-300 border-rose-500/25',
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
    <div className="space-y-6">
      {/* Header */}
      <div className="p-5 rounded-2xl bg-[#161920] border border-white/10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-xl font-bold text-white tracking-tight">
            歷史紀錄
          </h2>
          <p className="text-sm text-zinc-400">
            回顧過往的動作檢測報告、關鍵畫面截圖與訓練日誌
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadHistoryData()}
          disabled={isLoading}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium bg-[#0F1115] hover:bg-white/[0.06] text-zinc-200 border border-white/10 transition-colors cursor-pointer shrink-0 self-start sm:self-center"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`}
          />
          重新整理
        </button>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-5 rounded-2xl bg-[#161920] border border-white/10">
          <p className="text-xs text-zinc-400">動作檢測報告</p>
          <p className="text-2xl font-bold text-white mt-1 font-mono">
            {reports.length}
            <span className="text-xs font-sans font-normal text-zinc-400 ml-1.5">
              份
            </span>
          </p>
        </div>

        <div className="p-5 rounded-2xl bg-[#161920] border border-white/10">
          <p className="text-xs text-zinc-400">平均動作評分</p>
          <p className="text-2xl font-bold text-emerald-400 mt-1 font-mono">
            {averageScore !== null ? `${averageScore} 分` : '--'}
          </p>
        </div>

        <div className="p-5 rounded-2xl bg-[#161920] border border-white/10">
          <p className="text-xs text-zinc-400">訓練日誌 / 累積容量</p>
          <p className="text-2xl font-bold text-white mt-1 font-mono">
            {workoutLogs.length}
            <span className="text-xs font-sans font-normal text-zinc-400 ml-1.5">
              次 · {totalVolumeAllLogs.toLocaleString()} kg
            </span>
          </p>
        </div>
      </div>

      {/* Strength Rank Card */}
      <div className="p-5 rounded-2xl bg-[#161920] border border-white/10 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className="w-11 h-11 rounded-xl bg-[#0F1115] border border-white/10 flex items-center justify-center shrink-0"
              style={{ color: strengthRank.accentHex }}
            >
              <Award className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs text-zinc-400">綜合力量牌位 (Epley 1RM)</p>
              <div className="flex items-baseline gap-2">
                <span
                  className="text-xl font-bold"
                  style={{ color: strengthRank.accentHex }}
                >
                  {strengthRank.tierLabel}級
                </span>
                <span className="text-xs font-mono text-zinc-400">
                  總和 {strengthRank.totalEstimated1RM}kg（
                  {strengthRank.relativeScore.toFixed(2)}× 體重）
                </span>
              </div>
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-zinc-400 bg-[#0F1115] border border-white/10 px-3 py-1.5 rounded-xl self-start sm:self-center">
            <span>體重</span>
            <input
              type="number"
              min={30}
              max={200}
              step={1}
              value={bodyweightKg}
              onChange={(e) => handleBodyweightChange(Number(e.target.value))}
              className="w-14 bg-transparent text-right font-mono font-semibold text-white focus:outline-none"
            />
            <span>kg</span>
          </label>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>
              {strengthRank.nextTierLabel
                ? `距離「${strengthRank.nextTierLabel}級」進度`
                : '已達最高力量牌位'}
            </span>
            <span className="font-mono text-emerald-400">
              {strengthRank.progressPercent}%
            </span>
          </div>
          <div className="h-2 rounded-full bg-zinc-800 overflow-hidden">
            <div
              className="h-full bg-emerald-500 rounded-full transition-all duration-300"
              style={{ width: `${strengthRank.progressPercent}%` }}
            />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div className="p-3 rounded-xl bg-[#0F1115] border border-white/10">
            <p className="text-[11px] text-zinc-400">推類最佳 1RM</p>
            <p className="text-base font-bold font-mono text-white mt-0.5">
              {strengthRank.bestPush1RM > 0 ? `${strengthRank.bestPush1RM} kg` : '--'}
            </p>
          </div>
          <div className="p-3 rounded-xl bg-[#0F1115] border border-white/10">
            <p className="text-[11px] text-zinc-400">拉類最佳 1RM</p>
            <p className="text-base font-bold font-mono text-white mt-0.5">
              {strengthRank.bestPull1RM > 0 ? `${strengthRank.bestPull1RM} kg` : '--'}
            </p>
          </div>
          <div className="p-3 rounded-xl bg-[#0F1115] border border-white/10">
            <p className="text-[11px] text-zinc-400">蹲類最佳 1RM</p>
            <p className="text-base font-bold font-mono text-white mt-0.5">
              {strengthRank.bestSquat1RM > 0 ? `${strengthRank.bestSquat1RM} kg` : '--'}
            </p>
          </div>
        </div>
      </div>

      {/* 72-Hour SVG Muscle Recovery Heatmap */}
      <MuscleRecoveryHeatmap recoveryMap={recoveryMap} />

      {/* Sub-tab Switcher */}
      <div className="flex items-center gap-2 border-b border-white/10 pb-3">
        <button
          type="button"
          onClick={() => setActiveSubTab('reports')}
          className={`px-4 py-2 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
            activeSubTab === 'reports'
              ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
              : 'text-zinc-400 hover:text-zinc-200 bg-[#161920] border border-white/10'
          }`}
        >
          動作檢測報告 ({reports.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab('workouts')}
          className={`px-4 py-2 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
            activeSubTab === 'workouts'
              ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
              : 'text-zinc-400 hover:text-zinc-200 bg-[#161920] border border-white/10'
          }`}
        >
          訓練日誌 ({workoutLogs.length})
        </button>
      </div>

      {/* Content Area */}
      {isLoading ? (
        <div className="p-10 rounded-2xl bg-[#161920] border border-white/10 text-center text-sm text-zinc-400">
          正在載入紀錄...
        </div>
      ) : activeSubTab === 'reports' ? (
        reports.length === 0 ? (
          <div className="p-10 rounded-2xl bg-[#161920] border border-dashed border-white/10 text-center space-y-3">
            <h3 className="text-base font-semibold text-white">
              尚無動作檢測報告
            </h3>
            <p className="text-sm text-zinc-400 max-w-md mx-auto">
              前往「動作分析」上傳訓練影片並儲存報告後，即可在此查看評分與關鍵畫面。
            </p>
            {onNavigateTab && (
              <button
                type="button"
                onClick={() => onNavigateTab('analyzer')}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-emerald-500 hover:bg-emerald-400 text-zinc-950 cursor-pointer"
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
                  className="rounded-2xl bg-[#161920] border border-white/10 overflow-hidden"
                >
                  {/* Report Summary Header */}
                  <div className="p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <button
                      type="button"
                      onClick={() => toggleReportExpand(report.id)}
                      className="flex items-start sm:items-center gap-4 text-left flex-1 min-w-0 cursor-pointer"
                    >
                      <div
                        className={`w-14 h-14 rounded-2xl border flex flex-col items-center justify-center shrink-0 ${scoreStyle.bg}`}
                      >
                        <span
                          className={`text-lg font-bold font-mono leading-none ${scoreStyle.text}`}
                        >
                          {score}
                        </span>
                        <span className="text-[10px] text-zinc-300 mt-0.5">
                          {scoreStyle.label}
                        </span>
                      </div>

                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-base font-bold text-white truncate">
                            {exerciseName}
                          </h3>
                          <span className="px-2 py-0.5 rounded-full text-xs bg-white/[0.06] text-zinc-300 border border-white/10">
                            {ARCHETYPE_LABELS[report.archetype]}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-400">
                          <span>{formatDateTime(report.createdAt)}</span>
                          <span className="text-emerald-400">
                            {optimalCount} 項標準
                          </span>
                          {adjustCount > 0 && (
                            <span className="text-amber-300">
                              {adjustCount} 項可優化
                            </span>
                          )}
                          <span>
                            {report.keyframeScreenshots.length} 張關鍵畫面
                          </span>
                        </div>
                      </div>
                    </button>

                    <div className="flex items-center gap-2 shrink-0 self-end md:self-center">
                      {onAnalyzeExercise && (
                        <button
                          type="button"
                          onClick={() =>
                            onAnalyzeExercise(
                              report.exerciseId,
                              report.archetype,
                            )
                          }
                          className="px-3 py-1.5 rounded-xl text-xs font-medium bg-white/[0.06] hover:bg-white/[0.1] text-zinc-100 border border-white/10 cursor-pointer"
                        >
                          重新分析
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void handleDeleteReport(report.id)}
                        title="刪除報告"
                        aria-label={`刪除 ${exerciseName} 分析報告`}
                        className="p-2 rounded-xl bg-[#0F1115] hover:bg-rose-500/15 text-zinc-400 hover:text-rose-400 border border-white/10 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleReportExpand(report.id)}
                        aria-label={isExpanded ? '收合報告詳情' : '展開報告詳情'}
                        className="p-2 rounded-xl bg-[#0F1115] hover:bg-white/[0.06] text-zinc-400 border border-white/10 cursor-pointer"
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
                  {isExpanded && (
                    <div className="px-4 sm:px-5 pb-5 pt-4 border-t border-white/10 space-y-5 bg-[#0F1115]">
                      <div className="space-y-2.5">
                        <h4 className="text-xs font-medium text-zinc-400">
                          教練檢測重點
                        </h4>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          {report.metrics.map((metric) => {
                            const badge = getMetricBadge(metric.status);
                            return (
                              <div
                                key={metric.id}
                                className="p-3.5 rounded-xl bg-[#161920] border border-white/10 space-y-2"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <p className="text-sm font-semibold text-white">
                                    {metric.plainTitle ?? metric.name}
                                  </p>
                                  <span
                                    className={`px-2 py-0.5 rounded-full text-xs font-medium border ${badge.cls}`}
                                  >
                                    {badge.label}
                                  </span>
                                </div>
                                {metric.coachingTip && (
                                  <p className="text-xs text-zinc-300 leading-relaxed">
                                    {metric.coachingTip}
                                  </p>
                                )}
                                <p className="text-[11px] font-mono text-zinc-500">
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
                        <h4 className="text-xs font-medium text-zinc-400">
                          關鍵畫面 ({report.keyframeScreenshots.length})
                        </h4>
                        {report.keyframeScreenshots.length === 0 ? (
                          <p className="text-xs text-zinc-500">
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
                                className="group relative rounded-xl overflow-hidden border border-white/10 hover:border-emerald-500/50 bg-black aspect-video cursor-pointer transition-colors"
                              >
                                <img
                                  src={shot.dataUrl}
                                  alt={`${exerciseName} 關鍵畫面`}
                                  className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                                />
                                <span className="absolute bottom-1.5 left-1.5 px-2 py-0.5 rounded-md text-[10px] font-mono bg-black/60 backdrop-blur-sm text-zinc-100 border border-white/10">
                                  {formatShotTime(shot.frame, report.fps)}
                                </span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )
      ) : workoutLogs.length === 0 ? (
        <div className="p-10 rounded-2xl bg-[#161920] border border-dashed border-white/10 text-center space-y-3">
          <h3 className="text-base font-semibold text-white">尚無訓練日誌</h3>
          <p className="text-sm text-zinc-400 max-w-md mx-auto">
            前往「今日課表」生成並完成訓練後，您的紀錄將自動保存於此。
          </p>
          {onNavigateTab && (
            <button
              type="button"
              onClick={() => onNavigateTab('planner')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-emerald-500 hover:bg-emerald-400 text-zinc-950 cursor-pointer"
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
                className="rounded-2xl bg-[#161920] border border-white/10 overflow-hidden"
              >
                <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => toggleLogExpand(log.id)}
                    className="flex items-start sm:items-center gap-3.5 text-left flex-1 min-w-0 cursor-pointer"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <h3 className="text-base font-bold text-white truncate">
                        {log.title}
                      </h3>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-400">
                        <span className="font-mono text-zinc-300">
                          {log.date}
                        </span>
                        <span>{log.exercises.length} 個動作</span>
                        <span className="font-mono text-emerald-400">
                          {stats.completedSets}/{stats.totalSets} 組完成
                        </span>
                        <span className="font-mono text-zinc-300">
                          總容量 {stats.totalVolumeKg.toLocaleString()} kg
                        </span>
                      </div>
                    </div>
                  </button>

                  <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                    <button
                      type="button"
                      onClick={() => void handleDeleteLog(log.id)}
                      title="刪除訓練日誌"
                      aria-label={`刪除 ${log.title}`}
                      className="p-2 rounded-xl bg-[#0F1115] hover:bg-rose-500/15 text-zinc-400 hover:text-rose-400 border border-white/10 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleLogExpand(log.id)}
                      aria-label={isExpanded ? '收合日誌詳情' : '展開日誌詳情'}
                      className="p-2 rounded-xl bg-[#0F1115] hover:bg-white/[0.06] text-zinc-400 border border-white/10 cursor-pointer"
                    >
                      {isExpanded ? (
                        <ChevronUp className="w-4 h-4" />
                      ) : (
                        <ChevronDown className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                {isExpanded && (
                  <div className="px-4 sm:px-5 pb-5 pt-3 border-t border-white/10 space-y-3 bg-[#0F1115]">
                    {log.exercises.map((exLog, idx) => {
                      const exInfo = exerciseMap.get(exLog.exerciseId);
                      const exName = exInfo?.name ?? exLog.exerciseId;
                      return (
                        <div
                          key={`${log.id}-${exLog.exerciseId}-${idx}`}
                          className="p-3.5 rounded-xl bg-[#161920] border border-white/10 space-y-2.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div>
                              <h4 className="text-sm font-semibold text-white">
                                {idx + 1}. {exName}
                              </h4>
                              {exInfo && (
                                <p className="text-xs text-zinc-400">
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
                                className="px-2.5 py-1 rounded-lg text-xs font-medium bg-white/[0.06] hover:bg-white/[0.1] text-zinc-200 border border-white/10 cursor-pointer"
                              >
                                動作分析
                              </button>
                            )}
                          </div>

                          <div className="flex flex-wrap gap-2">
                            {exLog.sets.map((s) => (
                              <span
                                key={s.id}
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-mono border ${
                                  s.completed
                                    ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/25'
                                    : 'bg-[#0F1115] text-zinc-500 border-white/10'
                                }`}
                              >
                                <span>第 {s.setNumber} 組</span>
                                <span>
                                  {s.weightKg}kg × {s.reps}
                                </span>
                                {s.rpe !== undefined && (
                                  <span className="text-[10px] text-zinc-400">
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
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Screenshot Lightbox Modal */}
      {previewShot && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setPreviewShot(null)}
        >
          <div
            className="max-w-4xl w-full rounded-2xl bg-[#161920] border border-white/10 overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <span>{previewShot.exerciseName}</span>
                <span className="px-2 py-0.5 rounded-md text-xs font-mono bg-white/[0.06] text-zinc-300 border border-white/10">
                  {formatShotTime(previewShot.shot.frame, previewShot.fps)}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setPreviewShot(null)}
                aria-label="關閉預覽"
                className="p-1.5 rounded-lg bg-[#0F1115] hover:bg-white/[0.08] text-zinc-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-3 bg-black flex items-center justify-center">
              <img
                src={previewShot.shot.dataUrl}
                alt={`${previewShot.exerciseName} 關鍵畫面`}
                className="max-h-[75vh] w-auto object-contain rounded-lg"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
