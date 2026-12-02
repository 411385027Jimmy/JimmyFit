import { useState } from 'react';
import { ChevronDown, ChevronUp, Play, Save } from 'lucide-react';
import type { BiomechanicalMetric, RepSummary } from '../../../types/fitness';

export interface DiagnosticPanelProps {
  metrics: BiomechanicalMetric[];
  reps?: RepSummary[];
  selectedRep?: number | 'ALL';
  onSelectRep?: (rep: number | 'ALL') => void;
  fps: number;
  currentFrame: number;
  isAnalyzing: boolean;
  isSaving: boolean;
  savedReportInfo: { id: string; screenshotCount: number; savedAt: number } | null;
  hasVideo: boolean;
  onJumpToFrame: (frame: number) => void;
  onSaveReport: () => void;
  onViewHistory?: () => void;
}

function formatFrameTimestamp(frame: number, fps: number): string {
  const safeFps = fps > 0 ? fps : 30;
  const totalSeconds = Math.max(0, frame / safeFps);
  const mins = Math.floor(totalSeconds / 60);
  const secs = Math.floor(totalSeconds % 60);
  const tenths = Math.floor((totalSeconds % 1) * 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
}

function getPlainStatusStyle(status: BiomechanicalMetric['status']) {
  switch (status) {
    case 'OPTIMAL':
      return {
        label: '標準',
        badgeClass: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/25',
        valueClass: 'text-emerald-400',
        dotClass: 'bg-emerald-400',
      };
    case 'WARNING':
      return {
        label: '可微調',
        badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-500/25',
        valueClass: 'text-amber-300',
        dotClass: 'bg-amber-400',
      };
    case 'ERROR':
    default:
      return {
        label: '需注意',
        badgeClass: 'bg-rose-500/15 text-rose-300 border-rose-500/25',
        valueClass: 'text-rose-300',
        dotClass: 'bg-rose-400',
      };
  }
}

function getConfidenceLabel(confidence: BiomechanicalMetric['confidence']) {
  switch (confidence) {
    case 'HIGH':
      return '畫面清晰度：高';
    case 'MEDIUM':
      return '畫面清晰度：中';
    case 'LOW':
    default:
      return '畫面清晰度：低（部分關節受遮擋）';
  }
}

export function DiagnosticPanel({
  metrics,
  reps = [],
  selectedRep = 'ALL',
  onSelectRep,
  fps,
  currentFrame,
  isAnalyzing,
  isSaving,
  savedReportInfo,
  hasVideo,
  onJumpToFrame,
  onSaveReport,
  onViewHistory,
}: DiagnosticPanelProps) {
  const [expandedDetailIds, setExpandedDetailIds] = useState<string[]>([]);

  const optimalCount = metrics.filter((m) => m.status === 'OPTIMAL').length;
  const adjustCount = metrics.length - optimalCount;

  const toggleDetail = (id: string) => {
    setExpandedDetailIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  return (
    <div className="rounded-2xl bg-[#161920] border border-white/10 flex flex-col overflow-hidden">
      {/* Header */}
      <div className="px-4 py-3.5 border-b border-white/10 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-base font-semibold text-white truncate">
            動作檢測報告
          </h3>
          {metrics.length > 0 && (
            <p className="text-xs text-zinc-400 mt-0.5">
              {reps.length > 0 && selectedRep === 'ALL'
                ? `共 ${reps.length} 下有效動作 · `
                : selectedRep !== 'ALL'
                  ? `第 ${selectedRep} 下 · `
                  : ''}
              {optimalCount} 項標準
              {adjustCount > 0 ? ` · ${adjustCount} 項可優化` : ' · 表現優秀'}
            </p>
          )}
        </div>

        <button
          type="button"
          disabled={metrics.length === 0 || isAnalyzing || isSaving || !hasVideo}
          onClick={onSaveReport}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-white/[0.06] hover:bg-white/[0.1] text-zinc-100 border border-white/10 disabled:opacity-40 transition-colors cursor-pointer shrink-0"
        >
          <Save className="w-3.5 h-3.5" />
          {isSaving ? '儲存中...' : '儲存報告'}
        </button>
      </div>

      {/* Rep Selector Bar (Valid Reps Only, SETUP excluded) */}
      {reps.length > 0 && onSelectRep && (
        <div className="px-4 py-2.5 border-b border-white/10 bg-[#0F1115]/60 flex items-center gap-1.5 overflow-x-auto">
          <button
            type="button"
            onClick={() => onSelectRep('ALL')}
            className={`px-2.5 py-1 rounded-lg text-xs font-medium shrink-0 transition-colors cursor-pointer ${
              selectedRep === 'ALL'
                ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
            }`}
          >
            全部 ({reps.length} 下)
          </button>
          {reps.map((rep) => (
            <button
              key={rep.repNumber}
              type="button"
              onClick={() => onSelectRep(rep.repNumber)}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium shrink-0 transition-colors cursor-pointer ${
                selectedRep === rep.repNumber
                  ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                  : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
              }`}
            >
              第 {rep.repNumber} 下
            </button>
          ))}
        </div>
      )}

      {/* Saved Confirmation */}
      {savedReportInfo && (
        <div className="mx-4 mt-3 px-3 py-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-300">
          <span>
            報告已儲存（含 {savedReportInfo.screenshotCount} 張關鍵畫面）
          </span>
          {onViewHistory && (
            <button
              type="button"
              onClick={onViewHistory}
              className="px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 font-medium transition-colors cursor-pointer"
            >
              查看歷史紀錄
            </button>
          )}
        </div>
      )}

      {/* Coaching Cards */}
      <div className="p-4 space-y-3 flex-1 overflow-y-auto max-h-[680px]">
        {metrics.length === 0 ? (
          <div className="py-12 px-4 text-center space-y-2 border border-dashed border-white/10 rounded-xl bg-[#0F1115]/60">
            <p className="text-sm font-medium text-zinc-200">
              尚未產生檢測報告
            </p>
            <p className="text-xs text-zinc-400 leading-relaxed max-w-xs mx-auto">
              上傳或錄製訓練影片後，點擊上方「開始分析」，系統會為您整理各關節姿勢的教練建議。
            </p>
          </div>
        ) : (
          metrics.map((metric) => {
            const statusCfg = getPlainStatusStyle(metric.status);
            const isDetailOpen = expandedDetailIds.includes(metric.id);
            const title = metric.plainTitle ?? metric.name;
            const tip =
              metric.coachingTip ??
              (metric.status === 'OPTIMAL'
                ? '此項動作表現穩定，請繼續保持目前的發力控制。'
                : '此項角度略微偏離理想範圍，建議放慢速度並確認動作軌跡。');

            const scaleMax = Math.max(
              180,
              metric.idealRange[1] + 20,
              metric.value + 10,
            );
            const idealLeftPct = Math.max(
              0,
              (metric.idealRange[0] / scaleMax) * 100,
            );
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
                className="p-4 rounded-xl bg-[#0F1115] border border-white/10 space-y-3"
              >
                {/* Row 1: Plain Title + Plain Status */}
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-sm font-semibold text-white leading-snug">
                    {title}
                  </h4>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-xs font-medium border shrink-0 ${statusCfg.badgeClass}`}
                  >
                    {statusCfg.label}
                  </span>
                </div>

                {/* Row 2: Coaching Tip */}
                <p className="text-sm text-zinc-300 leading-relaxed">{tip}</p>

                {/* Row 3: Jump to Moment Button(s) */}
                {metric.evidenceFrames.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    {metric.evidenceFrames.map((frame, index) => {
                      const isActive = Math.abs(currentFrame - frame) <= 1;
                      const timeLabel = formatFrameTimestamp(frame, fps);
                      return (
                        <button
                          key={frame}
                          type="button"
                          onClick={() => onJumpToFrame(frame)}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                            isActive
                              ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                              : 'bg-[#161920] text-zinc-200 border-white/10 hover:border-white/25 hover:text-white'
                          }`}
                        >
                          <Play className="w-3 h-3 fill-current" />
                          <span>
                            {index === 0
                              ? `跳轉至此畫面 · ${timeLabel}`
                              : timeLabel}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Row 4: Progressive Disclosure for Advanced Angle Data */}
                <div className="pt-2 border-t border-white/[0.06]">
                  <button
                    type="button"
                    onClick={() => toggleDetail(metric.id)}
                    className="w-full flex items-center justify-between text-xs text-zinc-500 hover:text-zinc-300 transition-colors cursor-pointer"
                  >
                    <span>查看詳細角度數據</span>
                    {isDetailOpen ? (
                      <ChevronUp className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" />
                    )}
                  </button>

                  {isDetailOpen && (
                    <div className="mt-3 pt-2.5 border-t border-white/[0.06] space-y-2.5">
                      <div className="flex items-baseline justify-between text-xs">
                        <span className="text-zinc-400">實測角度</span>
                        <span
                          className={`font-mono font-semibold text-sm ${statusCfg.valueClass}`}
                        >
                          {metric.value.toFixed(1)}
                          {metric.unit}
                          <span className="text-xs font-normal text-zinc-500 ml-2">
                            建議 {metric.idealRange[0]}–{metric.idealRange[1]}
                            {metric.unit}
                          </span>
                        </span>
                      </div>

                      <div className="relative h-1.5 rounded-full bg-zinc-800 overflow-hidden">
                        <div
                          className="absolute inset-y-0 bg-emerald-500/40"
                          style={{
                            left: `${idealLeftPct}%`,
                            width: `${idealWidthPct}%`,
                          }}
                        />
                        <div
                          className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-2.5 h-2.5 rounded-full ${statusCfg.dotClass}`}
                          style={{ left: `${valuePct}%` }}
                        />
                      </div>

                      <div className="text-[11px] text-zinc-500 space-y-1">
                        <p>{getConfidenceLabel(metric.confidence)}</p>
                        <p className="font-mono text-zinc-500">
                          {metric.formulaDesc}
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
