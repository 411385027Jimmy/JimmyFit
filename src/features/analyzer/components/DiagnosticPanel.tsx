import {
  AlertTriangle,
  CheckCircle2,
  Crosshair,
  Info,
  Save,
  ScanLine,
  ShieldAlert,
} from 'lucide-react';
import type { BiomechanicalMetric } from '../../../types/fitness';

export interface DiagnosticPanelProps {
  metrics: BiomechanicalMetric[];
  currentFrame: number;
  isAnalyzing: boolean;
  isSaving: boolean;
  savedReportInfo: { id: string; screenshotCount: number; savedAt: number } | null;
  hasVideo: boolean;
  onJumpToFrame: (frame: number) => void;
  onSaveReport: () => void;
  onViewHistory?: () => void;
}

function getStatusBadge(status: BiomechanicalMetric['status']) {
  switch (status) {
    case 'OPTIMAL':
      return {
        label: '標準',
        icon: CheckCircle2,
        badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
        valueClass: 'text-emerald-400',
        dotClass: 'bg-emerald-400 shadow-[0_0_8px_#34d399]',
      };
    case 'WARNING':
      return {
        label: '警示',
        icon: AlertTriangle,
        badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
        valueClass: 'text-amber-400',
        dotClass: 'bg-amber-400 shadow-[0_0_8px_#fbbf24]',
      };
    case 'ERROR':
    default:
      return {
        label: '異常',
        icon: ShieldAlert,
        badgeClass: 'bg-orange-500/15 text-orange-300 border-orange-500/35',
        valueClass: 'text-orange-400',
        dotClass: 'bg-orange-500 shadow-[0_0_8px_#f97316]',
      };
  }
}

function getConfidenceStyle(confidence: BiomechanicalMetric['confidence']) {
  switch (confidence) {
    case 'HIGH':
      return { label: '可信度 高', cls: 'text-cyan-300 bg-cyan-500/10 border-cyan-500/25' };
    case 'MEDIUM':
      return { label: '可信度 中', cls: 'text-slate-300 bg-slate-800 border-slate-700' };
    case 'LOW':
    default:
      return { label: '可信度 低', cls: 'text-amber-300 bg-amber-500/10 border-amber-500/25' };
  }
}

export function DiagnosticPanel({
  metrics,
  currentFrame,
  isAnalyzing,
  isSaving,
  savedReportInfo,
  hasVideo,
  onJumpToFrame,
  onSaveReport,
  onViewHistory,
}: DiagnosticPanelProps) {
  const optimalCount = metrics.filter((m) => m.status === 'OPTIMAL').length;
  const issueCount = metrics.length - optimalCount;

  return (
    <div className="rounded-2xl bg-[#0c1220] border border-slate-800/80 flex flex-col overflow-hidden">
      {/* Header */}
      <div className="px-4 py-3.5 border-b border-slate-800/80 bg-[#0a0f1d] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <ScanLine className="w-4 h-4 text-cyan-400 shrink-0" />
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-white truncate">
              生物力學診斷指標
            </h3>
            {metrics.length > 0 && (
              <p className="text-[11px] font-mono text-slate-400">
                {optimalCount} 標準 · {issueCount} 需注意
              </p>
            )}
          </div>
        </div>

        <button
          type="button"
          disabled={metrics.length === 0 || isAnalyzing || isSaving || !hasVideo}
          onClick={onSaveReport}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/35 hover:bg-emerald-500/25 disabled:opacity-40 transition-colors cursor-pointer shrink-0"
        >
          <Save className="w-3.5 h-3.5" />
          {isSaving ? '擷取儲存中...' : '儲存分析報告'}
        </button>
      </div>

      {/* Saved Confirmation Toast */}
      {savedReportInfo && (
        <div className="mx-4 mt-3 px-3 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-300">
          <span className="flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
            已寫入 IndexedDB（含 {savedReportInfo.screenshotCount} 張證據影格截圖）
          </span>
          <div className="flex items-center gap-2 ml-auto">
            {onViewHistory && (
              <button
                type="button"
                onClick={onViewHistory}
                className="px-2 py-0.5 rounded-md bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-[11px] font-semibold text-emerald-200 transition-colors cursor-pointer"
              >
                前往歷史紀錄檢視
              </button>
            )}
            <span className="font-mono text-[10px] text-emerald-400/80">
              {new Date(savedReportInfo.savedAt).toLocaleTimeString()}
            </span>
          </div>
        </div>
      )}

      {/* Metrics List */}
      <div className="p-4 space-y-3.5 flex-1 overflow-y-auto max-h-[640px]">
        {metrics.length === 0 ? (
          <div className="py-12 px-4 text-center space-y-2.5 border border-dashed border-slate-800 rounded-xl bg-slate-900/30">
            <Info className="w-6 h-6 mx-auto text-slate-500" />
            <p className="text-sm font-medium text-slate-300">
              尚未產生診斷指標
            </p>
            <p className="text-xs text-slate-500 leading-relaxed">
              上傳重訓影片後點擊上方「開始 AI 逐格分析」，系統將依據選定動作原型計算關節角度、理想範圍與證據影格。
            </p>
          </div>
        ) : (
          metrics.map((metric) => {
            const statusCfg = getStatusBadge(metric.status);
            const StatusIcon = statusCfg.icon;
            const confCfg = getConfidenceStyle(metric.confidence);

            // 計算視覺範圍條刻度（0 ~ 180°）
            const scaleMax = Math.max(180, metric.idealRange[1] + 20, metric.value + 10);
            const idealLeftPct = Math.max(0, (metric.idealRange[0] / scaleMax) * 100);
            const idealWidthPct = Math.max(
              4,
              ((metric.idealRange[1] - metric.idealRange[0]) / scaleMax) * 100,
            );
            const valuePct = Math.max(
              1,
              Math.min(99, (metric.value / scaleMax) * 100),
            );

            return (
              <div
                key={metric.id}
                className="p-3.5 rounded-xl bg-[#11192c]/90 border border-slate-800/90 space-y-3 hover:border-slate-700 transition-colors"
              >
                {/* Metric Title & Badges */}
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-1 min-w-0">
                    <h4 className="text-sm font-semibold text-slate-100 leading-snug">
                      {metric.name}
                    </h4>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium border ${statusCfg.badgeClass}`}
                      >
                        <StatusIcon className="w-3 h-3" />
                        {statusCfg.label}
                      </span>
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-mono border ${confCfg.cls}`}
                      >
                        {confCfg.label}
                      </span>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div
                      className={`text-xl font-bold font-mono leading-none ${statusCfg.valueClass}`}
                    >
                      {metric.value.toFixed(1)}
                      <span className="text-sm ml-0.5">{metric.unit}</span>
                    </div>
                    <div className="text-[11px] font-mono text-slate-400 mt-1">
                      理想 {metric.idealRange[0]}–{metric.idealRange[1]}
                      {metric.unit}
                    </div>
                  </div>
                </div>

                {/* Ideal Range Visual Gauge */}
                <div className="space-y-1">
                  <div className="relative h-2 rounded-full bg-slate-900 border border-slate-800 overflow-hidden">
                    {/* Ideal green band */}
                    <div
                      className="absolute inset-y-0 bg-emerald-500/35 border-x border-emerald-400/50"
                      style={{
                        left: `${idealLeftPct}%`,
                        width: `${idealWidthPct}%`,
                      }}
                    />
                    {/* Measured value marker */}
                    <div
                      className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-2.5 h-2.5 rounded-full ${statusCfg.dotClass}`}
                      style={{ left: `${valuePct}%` }}
                    />
                  </div>
                </div>

                {/* Formula Explanation */}
                <p className="text-[11px] text-slate-400 font-mono leading-relaxed bg-slate-950/60 px-2.5 py-1.5 rounded-lg border border-slate-800/70">
                  {metric.formulaDesc}
                </p>

                {/* Evidence Frame Jump Buttons */}
                {metric.evidenceFrames.length > 0 && (
                  <div className="space-y-1.5 pt-0.5">
                    <div className="flex items-center gap-1 text-[11px] text-slate-400">
                      <Crosshair className="w-3 h-3 text-cyan-400" />
                      <span>證據影格跳轉</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {metric.evidenceFrames.map((frame) => {
                        const isActive = Math.abs(currentFrame - frame) <= 1;
                        return (
                          <button
                            key={frame}
                            type="button"
                            onClick={() => onJumpToFrame(frame)}
                            className={`px-2 py-1 rounded-md text-xs font-mono border transition-all cursor-pointer ${
                              isActive
                                ? 'bg-cyan-500/25 text-cyan-200 border-cyan-400 shadow-[0_0_10px_rgba(34,211,238,0.25)]'
                                : 'bg-slate-900/90 text-slate-300 border-slate-700/80 hover:border-cyan-500/50 hover:text-cyan-300'
                            }`}
                          >
                            #{frame}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
