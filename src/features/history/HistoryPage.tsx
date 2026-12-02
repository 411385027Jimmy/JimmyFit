import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Award,
  BarChart3,
  Calendar,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Dumbbell,
  FileCheck2,
  RefreshCw,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import type { NavTab } from '../../components/Layout';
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
      bg: 'bg-emerald-500/15 border-emerald-500/35',
      label: '優良',
    };
  }
  if (score >= 65) {
    return {
      text: 'text-amber-400',
      bg: 'bg-amber-500/15 border-amber-500/35',
      label: '可優化',
    };
  }
  return {
    text: 'text-orange-400',
    bg: 'bg-orange-500/15 border-orange-500/35',
    label: '需修正',
  };
}

function getMetricBadge(status: BiomechanicalMetric['status']) {
  switch (status) {
    case 'OPTIMAL':
      return {
        label: '標準',
        icon: CheckCircle2,
        cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
      };
    case 'WARNING':
      return {
        label: '警示',
        icon: AlertTriangle,
        cls: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
      };
    case 'ERROR':
    default:
      return {
        label: '異常',
        icon: ShieldAlert,
        cls: 'bg-orange-500/15 text-orange-300 border-orange-500/30',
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

function computeWorkoutStats(log: WorkoutLog) {
  let totalSets = 0;
  let completedSets = 0;
  let totalVolumeKg = 0;

  for (const ex of log.exercises) {
    for (const s of ex.sets) {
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
    exerciseName: string;
  } | null>(null);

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
      <div className="p-5 rounded-2xl bg-[#0c1220] border border-slate-800/80 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full text-[11px] font-mono bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
            <BarChart3 className="w-3.5 h-3.5" />
            INDEXEDDB TELEMETRY ARCHIVE
          </div>
          <h2 className="text-xl font-bold text-white tracking-tight">
            歷史紀錄與 AI 動作分析報表
          </h2>
          <p className="text-xs sm:text-sm text-slate-400">
            檢視本地 IndexedDB 儲存的生物力學姿勢分析報告、關鍵證據影格截圖與歷史訓練日誌。
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadHistoryData()}
          disabled={isLoading}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-700/80 transition-colors cursor-pointer shrink-0 self-start sm:self-center"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`}
          />
          重新整理
        </button>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-5 rounded-2xl bg-[#0c1220] border border-slate-800/80 flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center text-cyan-400 shrink-0">
            <FileCheck2 className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] font-mono uppercase text-slate-400">
              AI 分析報告
            </p>
            <p className="text-xl font-bold text-white font-mono">
              {reports.length}{' '}
              <span className="text-xs font-sans font-normal text-slate-400">
                份報告
              </span>
            </p>
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-[#0c1220] border border-slate-800/80 flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 shrink-0">
            <Award className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] font-mono uppercase text-slate-400">
              平均動作評分
            </p>
            <p className="text-xl font-bold text-emerald-400 font-mono">
              {averageScore !== null ? `${averageScore} 分` : '--'}
            </p>
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-[#0c1220] border border-slate-800/80 flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400 shrink-0">
            <Clock className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] font-mono uppercase text-slate-400">
              訓練日誌 / 累積容量
            </p>
            <p className="text-xl font-bold text-white font-mono">
              {workoutLogs.length}{' '}
              <span className="text-xs font-sans font-normal text-slate-400">
                筆 · {totalVolumeAllLogs.toLocaleString()} kg
              </span>
            </p>
          </div>
        </div>
      </div>

      {/* Sub-tab Switcher */}
      <div className="flex items-center gap-2 border-b border-slate-800/80 pb-3">
        <button
          type="button"
          onClick={() => setActiveSubTab('reports')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all cursor-pointer ${
            activeSubTab === 'reports'
              ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/35'
              : 'text-slate-400 hover:text-slate-200 bg-slate-900/50 border border-transparent'
          }`}
        >
          <Activity className="w-4 h-4" />
          AI 分析報告 ({reports.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab('workouts')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all cursor-pointer ${
            activeSubTab === 'workouts'
              ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/35'
              : 'text-slate-400 hover:text-slate-200 bg-slate-900/50 border border-transparent'
          }`}
        >
          <Dumbbell className="w-4 h-4" />
          訓練日誌 ({workoutLogs.length})
        </button>
      </div>

      {/* Content Area */}
      {isLoading ? (
        <div className="p-10 rounded-2xl bg-[#0c1220] border border-slate-800/80 text-center text-sm text-slate-400">
          正在從 IndexedDB 載入歷史資料...
        </div>
      ) : activeSubTab === 'reports' ? (
        reports.length === 0 ? (
          <div className="p-10 rounded-2xl bg-[#0c1220] border border-dashed border-slate-800 text-center space-y-3">
            <FileCheck2 className="w-8 h-8 text-slate-500 mx-auto" />
            <h3 className="text-base font-semibold text-slate-200">
              尚無 AI 動作分析報告
            </h3>
            <p className="text-xs sm:text-sm text-slate-400 max-w-md mx-auto">
              前往「AI 動作分析」上傳重訓影片並點擊「儲存分析報告」，系統會自動保存指標評分與關鍵證據影格截圖。
            </p>
            {onNavigateTab && (
              <button
                type="button"
                onClick={() => onNavigateTab('analyzer')}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300 border border-cyan-500/40 cursor-pointer"
              >
                <Activity className="w-4 h-4" />
                前往 AI 動作分析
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
              const warningCount = report.metrics.filter(
                (m) => m.status === 'WARNING',
              ).length;
              const errorCount = report.metrics.filter(
                (m) => m.status === 'ERROR',
              ).length;
              const isExpanded = expandedReportIds.includes(report.id);

              return (
                <article
                  key={report.id}
                  className="rounded-2xl bg-[#0c1220] border border-slate-800/90 overflow-hidden"
                >
                  {/* Report Summary Header */}
                  <div className="p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <button
                      type="button"
                      onClick={() => toggleReportExpand(report.id)}
                      className="flex items-start sm:items-center gap-4 text-left flex-1 min-w-0 cursor-pointer"
                    >
                      {/* Score Circle */}
                      <div
                        className={`w-14 h-14 rounded-2xl border flex flex-col items-center justify-center shrink-0 ${scoreStyle.bg}`}
                      >
                        <span
                          className={`text-lg font-bold font-mono leading-none ${scoreStyle.text}`}
                        >
                          {score}
                        </span>
                        <span className="text-[10px] text-slate-300 mt-0.5">
                          {scoreStyle.label}
                        </span>
                      </div>

                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-base font-bold text-white truncate">
                            {exerciseName}
                          </h3>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-cyan-500/10 text-cyan-300 border border-cyan-500/25">
                            {ARCHETYPE_LABELS[report.archetype]}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400">
                          <span className="inline-flex items-center gap-1 font-mono">
                            <Calendar className="w-3.5 h-3.5" />
                            {formatDateTime(report.createdAt)}
                          </span>
                          <span className="font-mono text-emerald-400">
                            {optimalCount} 標準
                          </span>
                          {warningCount > 0 && (
                            <span className="font-mono text-amber-400">
                              {warningCount} 警示
                            </span>
                          )}
                          {errorCount > 0 && (
                            <span className="font-mono text-orange-400">
                              {errorCount} 異常
                            </span>
                          )}
                          <span className="inline-flex items-center gap-1 font-mono text-slate-300">
                            <Camera className="w-3.5 h-3.5 text-cyan-400" />
                            {report.keyframeScreenshots.length} 張證據截圖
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
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300 border border-cyan-500/35 cursor-pointer"
                        >
                          <Activity className="w-3.5 h-3.5" />
                          重新分析
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void handleDeleteReport(report.id)}
                        title="刪除報告"
                        aria-label={`刪除 ${exerciseName} 分析報告`}
                        className="p-2 rounded-xl bg-slate-900 hover:bg-rose-500/15 text-slate-400 hover:text-rose-400 border border-slate-800 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleReportExpand(report.id)}
                        aria-label={isExpanded ? '收合報告詳情' : '展開報告詳情'}
                        className="p-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-400 border border-slate-800 cursor-pointer"
                      >
                        {isExpanded ? (
                          <ChevronUp className="w-4 h-4" />
                        ) : (
                          <ChevronDown className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Expanded Details: Metrics & Keyframe Screenshots */}
                  {isExpanded && (
                    <div className="px-4 sm:px-5 pb-5 pt-3 border-t border-slate-800/80 space-y-5 bg-[#090e1a]">
                      {/* Metrics Grid */}
                      <div className="space-y-2.5">
                        <h4 className="text-xs font-mono uppercase tracking-wider text-slate-400">
                          生物力學指標摘要（{report.totalFrames} 影格 ·{' '}
                          {report.fps} FPS）
                        </h4>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          {report.metrics.map((metric) => {
                            const badge = getMetricBadge(metric.status);
                            const BadgeIcon = badge.icon;
                            return (
                              <div
                                key={metric.id}
                                className="p-3.5 rounded-xl bg-[#11192c]/90 border border-slate-800/90 space-y-2"
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <div className="space-y-1">
                                    <p className="text-sm font-semibold text-slate-100">
                                      {metric.name}
                                    </p>
                                    <span
                                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium border ${badge.cls}`}
                                    >
                                      <BadgeIcon className="w-3 h-3" />
                                      {badge.label}
                                    </span>
                                  </div>
                                  <div className="text-right font-mono">
                                    <p className="text-base font-bold text-white">
                                      {metric.value.toFixed(1)}
                                      {metric.unit}
                                    </p>
                                    <p className="text-[11px] text-slate-400">
                                      理想 {metric.idealRange[0]}–
                                      {metric.idealRange[1]}
                                      {metric.unit}
                                    </p>
                                  </div>
                                </div>
                                <p className="text-[11px] text-slate-400 font-mono bg-slate-950/60 px-2.5 py-1.5 rounded-lg border border-slate-800/70">
                                  {metric.formulaDesc}
                                </p>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {/* Keyframe Evidence Screenshots */}
                      <div className="space-y-2.5">
                        <h4 className="text-xs font-mono uppercase tracking-wider text-slate-400">
                          關鍵證據影格截圖 ({report.keyframeScreenshots.length})
                        </h4>
                        {report.keyframeScreenshots.length === 0 ? (
                          <p className="text-xs text-slate-500">
                            此報告未包含影格截圖。
                          </p>
                        ) : (
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                            {report.keyframeScreenshots.map((shot, idx) => (
                              <button
                                key={`${report.id}-shot-${shot.frame}-${idx}`}
                                type="button"
                                onClick={() =>
                                  setPreviewShot({ shot, exerciseName })
                                }
                                className="group relative rounded-xl overflow-hidden border border-slate-700/80 hover:border-cyan-400 bg-slate-950 aspect-video cursor-pointer transition-all"
                              >
                                <img
                                  src={shot.dataUrl}
                                  alt={`${exerciseName} 證據影格 #${shot.frame}`}
                                  className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                                />
                                <span className="absolute bottom-1.5 left-1.5 px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold bg-slate-950/85 text-cyan-300 border border-cyan-500/30">
                                  Frame #{shot.frame}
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
        <div className="p-10 rounded-2xl bg-[#0c1220] border border-dashed border-slate-800 text-center space-y-3">
          <Dumbbell className="w-8 h-8 text-slate-500 mx-auto" />
          <h3 className="text-base font-semibold text-slate-200">
            尚無歷史訓練日誌
          </h3>
          <p className="text-xs sm:text-sm text-slate-400 max-w-md mx-auto">
            前往「今日課表」生成並完成訓練後，訓練紀錄將自動同步至 IndexedDB。
          </p>
          {onNavigateTab && (
            <button
              type="button"
              onClick={() => onNavigateTab('planner')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/40 cursor-pointer"
            >
              <Dumbbell className="w-4 h-4" />
              前往生成今日課表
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
                className="rounded-2xl bg-[#0c1220] border border-slate-800/90 overflow-hidden"
              >
                <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => toggleLogExpand(log.id)}
                    className="flex items-start sm:items-center gap-3.5 text-left flex-1 min-w-0 cursor-pointer"
                  >
                    <div className="w-11 h-11 rounded-xl bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-center text-emerald-400 shrink-0">
                      <Dumbbell className="w-5 h-5" />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <h3 className="text-base font-bold text-white truncate">
                        {log.title}
                      </h3>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400">
                        <span className="font-mono text-slate-300">
                          {log.date}
                        </span>
                        <span>{log.exercises.length} 個動作</span>
                        <span className="font-mono text-emerald-400">
                          {stats.completedSets}/{stats.totalSets} 組完成
                        </span>
                        <span className="font-mono text-cyan-300">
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
                      className="p-2 rounded-xl bg-slate-900 hover:bg-rose-500/15 text-slate-400 hover:text-rose-400 border border-slate-800 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleLogExpand(log.id)}
                      aria-label={isExpanded ? '收合日誌詳情' : '展開日誌詳情'}
                      className="p-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-400 border border-slate-800 cursor-pointer"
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
                  <div className="px-4 sm:px-5 pb-5 pt-3 border-t border-slate-800/80 space-y-3 bg-[#090e1a]">
                    {log.exercises.map((exLog, idx) => {
                      const exInfo = exerciseMap.get(exLog.exerciseId);
                      const exName = exInfo?.name ?? exLog.exerciseId;
                      return (
                        <div
                          key={`${log.id}-${exLog.exerciseId}-${idx}`}
                          className="p-3.5 rounded-xl bg-[#11192c]/90 border border-slate-800/80 space-y-2.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div>
                              <h4 className="text-sm font-semibold text-white">
                                {idx + 1}. {exName}
                              </h4>
                              {exInfo && (
                                <p className="text-[11px] text-slate-400">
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
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300 border border-cyan-500/35 cursor-pointer"
                              >
                                <Activity className="w-3 h-3" />
                                AI 檢測姿勢
                              </button>
                            )}
                          </div>

                          <div className="flex flex-wrap gap-2">
                            {exLog.sets.map((s) => (
                              <span
                                key={s.id}
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-mono border ${
                                  s.completed
                                    ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
                                    : 'bg-slate-900 text-slate-500 border-slate-800'
                                }`}
                              >
                                <span>#{s.setNumber}</span>
                                <span>
                                  {s.weightKg}kg × {s.reps}
                                </span>
                                {s.rpe !== undefined && (
                                  <span className="text-[10px] text-cyan-300">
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
          className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setPreviewShot(null)}
        >
          <div
            className="max-w-4xl w-full rounded-2xl bg-[#0c1220] border border-slate-700 overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <Camera className="w-4 h-4 text-cyan-400" />
                <span>{previewShot.exerciseName}</span>
                <span className="px-2 py-0.5 rounded-md text-xs font-mono bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
                  Frame #{previewShot.shot.frame}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setPreviewShot(null)}
                aria-label="關閉預覽"
                className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-3 bg-black flex items-center justify-center">
              <img
                src={previewShot.shot.dataUrl}
                alt={`${previewShot.exerciseName} Frame #${previewShot.shot.frame}`}
                className="max-h-[75vh] w-auto object-contain rounded-lg"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
