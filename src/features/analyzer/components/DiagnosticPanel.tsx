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
        badgeClass:
          'bg-emerald-50 dark:bg-[#00C853]/15 text-emerald-700 dark:text-[#00C853] border-emerald-200 dark:border-[#00C853]/30',
        valueClass: 'text-emerald-700 dark:text-[#00C853]',
        dotClass: 'bg-[#00C853]',
      };
    case 'WARNING':
      return {
        label: '可微調',
        badgeClass:
          'bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-500/30',
        valueClass: 'text-amber-700 dark:text-amber-300',
        dotClass: 'bg-amber-500',
      };
    case 'ERROR':
    default:
      return {
        label: '需注意',
        badgeClass:
          'bg-red-50 dark:bg-red-500/15 text-red-700 dark:text-red-300 border-red-200 dark:border-red-500/30',
        valueClass: 'text-red-700 dark:text-red-300',
        dotClass: 'bg-red-500',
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
    <div className="rounded-xl bg-white dark:bg-[#181A20] border border-[#E5E8EB] dark:border-white/[0.08] flex flex-col overflow-hidden">
      {/* Header */}
      <div className="px-4 py-3.5 border-b border-[#E5E8EB] dark:border-white/[0.08] flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-base font-bold text-[#191F28] dark:text-[#F3F4F6] truncate">
            動作檢測報告
          </h3>
          {metrics.length > 0 && (
            <p className="text-xs text-[#6B7684] dark:text-[#9CA3AF] mt-0.5 font-mono tabular-nums">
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
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#F4F6F8] dark:bg-[#22252E] hover:bg-[#EDF1F7] dark:hover:bg-[#2A2E39] text-[#191F28] dark:text-[#F3F4F6] disabled:opacity-40 transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer shrink-0"
        >
          <Save className="w-3.5 h-3.5" />
          {isSaving ? '儲存中...' : '儲存報告'}
        </button>
      </div>

      {/* Rep Selector Bar (Valid Reps Only, SETUP excluded) */}
      {reps.length > 0 && onSelectRep && (
        <div className="px-4 py-2.5 border-b border-[#E5E8EB] dark:border-white/[0.08] bg-[#F4F6F8] dark:bg-[#13151B] flex items-center gap-1.5 overflow-x-auto">
          <button
            type="button"
            onClick={() => onSelectRep('ALL')}
            className={`px-2.5 py-1 rounded-lg text-xs font-semibold shrink-0 transition-[transform,background-color,color] duration-150 active:scale-[0.97] cursor-pointer font-mono tabular-nums ${
              selectedRep === 'ALL'
                ? 'bg-[#191F28] dark:bg-[#1677FF] text-white'
                : 'text-[#4E5968] dark:text-[#9CA3AF] hover:text-[#191F28] dark:hover:text-[#F3F4F6] bg-white dark:bg-[#22252E]'
            }`}
          >
            全部 ({reps.length} 下)
          </button>
          {reps.map((rep) => (
            <button
              key={rep.repNumber}
              type="button"
              onClick={() => onSelectRep(rep.repNumber)}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold shrink-0 transition-[transform,background-color,color] duration-150 active:scale-[0.97] cursor-pointer font-mono tabular-nums ${
                selectedRep === rep.repNumber
                  ? 'bg-[#191F28] dark:bg-[#1677FF] text-white'
                  : 'text-[#4E5968] dark:text-[#9CA3AF] hover:text-[#191F28] dark:hover:text-[#F3F4F6] bg-white dark:bg-[#22252E]'
              }`}
            >
              第 {rep.repNumber} 下
            </button>
          ))}
        </div>
      )}

      {/* Saved Confirmation */}
      {savedReportInfo && (
        <div className="mx-4 mt-3 px-3 py-2.5 rounded-lg bg-emerald-50 dark:bg-[#00C853]/12 border border-emerald-200 dark:border-[#00C853]/30 flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-800 dark:text-emerald-200 font-medium">
          <span>
            報告已儲存（含{' '}
            <span className="font-mono tabular-nums font-bold">
              {savedReportInfo.screenshotCount}
            </span>{' '}
            張關鍵畫面）
          </span>
          {onViewHistory && (
            <button
              type="button"
              onClick={onViewHistory}
              className="px-2.5 py-1 rounded-md bg-[#00C853] hover:bg-emerald-600 text-white font-semibold transition-colors cursor-pointer"
            >
              查看歷史紀錄
            </button>
          )}
        </div>
      )}

      {/* Coaching Cards */}
      <div className="p-4 space-y-3 flex-1 overflow-y-auto max-h-[680px]">
        {metrics.length === 0 ? (
          <div className="py-12 px-4 text-center space-y-2 border border-dashed border-[#D1D6DB] dark:border-white/15 rounded-xl bg-[#F4F6F8] dark:bg-[#13151B]">
            <p className="text-sm font-bold text-[#191F28] dark:text-[#F3F4F6]">
              尚未產生檢測報告
            </p>
            <p className="text-xs text-[#6B7684] dark:text-[#9CA3AF] leading-relaxed max-w-xs mx-auto">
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
                className="p-4 rounded-xl bg-[#F4F6F8] dark:bg-[#22252E] space-y-3"
              >
                {/* Row 1: Plain Title + Plain Status */}
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-sm font-bold text-[#191F28] dark:text-[#F3F4F6] leading-snug">
                    {title}
                  </h4>
                  <span
                    className={`px-2 py-0.5 rounded-md text-xs font-semibold border shrink-0 ${statusCfg.badgeClass}`}
                  >
                    {statusCfg.label}
                  </span>
                </div>

                {/* Row 2: Coaching Tip */}
                <p className="text-sm text-[#4E5968] dark:text-[#D1D5DB] leading-relaxed">
                  {tip}
                </p>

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
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-[transform,background-color,color,border-color] duration-150 active:scale-[0.97] cursor-pointer font-mono tabular-nums ${
                            isActive
                              ? 'bg-[#EFF6FF] dark:bg-[#1677FF]/20 text-[#0066FF] dark:text-[#4096FF] border-[#BFDBFE] dark:border-[#1677FF]/40'
                              : 'bg-white dark:bg-[#181A20] text-[#333D4B] dark:text-[#E5E7EB] border-[#E5E8EB] dark:border-white/10 hover:border-[#CBD5E1] hover:text-[#191F28]'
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
                <div className="pt-2 border-t border-[#E5E8EB] dark:border-white/[0.08]">
                  <button
                    type="button"
                    onClick={() => toggleDetail(metric.id)}
                    className="w-full flex items-center justify-between text-xs font-medium text-[#6B7684] dark:text-[#9CA3AF] hover:text-[#191F28] dark:hover:text-[#F3F4F6] transition-colors cursor-pointer"
                  >
                    <span>查看詳細角度數據</span>
                    {isDetailOpen ? (
                      <ChevronUp className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" />
                    )}
                  </button>

                  {isDetailOpen && (
                    <div className="mt-3 pt-2.5 border-t border-[#E5E8EB] dark:border-white/[0.08] space-y-2.5">
                      <div className="flex items-baseline justify-between text-xs">
                        <span className="text-[#6B7684] dark:text-[#9CA3AF]">
                          實測角度
                        </span>
                        <span
                          className={`font-mono tabular-nums font-bold text-sm ${statusCfg.valueClass}`}
                        >
                          {metric.value.toFixed(1)}
                          {metric.unit}
                          <span className="text-xs font-normal text-[#6B7684] dark:text-[#9CA3AF] ml-2">
                            建議 {metric.idealRange[0]}–{metric.idealRange[1]}
                            {metric.unit}
                          </span>
                        </span>
                      </div>

                      <div className="relative h-1.5 rounded-full bg-[#E5E8EB] dark:bg-white/10 overflow-hidden">
                        <div
                          className="absolute inset-y-0 bg-[#00C853]/40"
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

                      <div className="text-[11px] text-[#6B7684] dark:text-[#9CA3AF] space-y-1">
                        <p>{getConfidenceLabel(metric.confidence)}</p>
                        <p className="font-mono text-[#8B95A1]">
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
