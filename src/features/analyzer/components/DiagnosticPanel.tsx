import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Loader2,
  Play,
  Save,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import type { BiomechanicalMetric, RepSummary } from '../../../types/fitness';
import type { AiFormReview } from '../aiFormCoachService';

export interface DiagnosticPanelProps {
  metrics: BiomechanicalMetric[];
  reps?: RepSummary[];
  selectedRep?: number | 'ALL';
  onSelectRep?: (rep: number | 'ALL') => void;
  fps: number;
  currentFrame: number;
  isAnalyzing: boolean;
  isAiAnalyzing?: boolean;
  aiReview?: AiFormReview | null;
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
        badgeClass: 'bg-[#00C853]/15 text-[#00A846] dark:text-[#00C853]',
        valueClass: 'text-[#00A846] dark:text-[#00C853]',
        dotClass: 'bg-[#00C853]',
      };
    case 'WARNING':
      return {
        label: '可微調',
        badgeClass: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
        valueClass: 'text-amber-600 dark:text-amber-300',
        dotClass: 'bg-amber-500',
      };
    case 'ERROR':
    default:
      return {
        label: '需注意',
        badgeClass: 'bg-red-500/15 text-red-700 dark:text-red-300',
        valueClass: 'text-red-600 dark:text-red-300',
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
  isAiAnalyzing = false,
  aiReview = null,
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
    <div className="rounded-[24px] bg-[#F4F6F8] dark:bg-[#181A20] p-5 sm:p-6 flex flex-col gap-4 overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-lg font-extrabold text-[#191F28] dark:text-[#F3F4F6] truncate">
            動作檢測報告
          </h3>
          {metrics.length > 0 && (
            <p className="text-xs text-[#6B7684] dark:text-[#9CA3AF] mt-0.5 font-mono tabular-nums font-bold">
              {reps.length > 0 && selectedRep === 'ALL'
                ? `${reps.length} 下 · `
                : selectedRep !== 'ALL'
                  ? `第 ${selectedRep} 下 · `
                  : ''}
              {optimalCount} 項標準
              {adjustCount > 0 ? ` · ${adjustCount} 項可優化` : ''}
            </p>
          )}
        </div>

        <button
          type="button"
          disabled={metrics.length === 0 || isAnalyzing || isSaving || !hasVideo}
          onClick={onSaveReport}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold bg-white dark:bg-[#22252E] hover:bg-[#EDF1F7] dark:hover:bg-[#2A2E39] text-[#191F28] dark:text-[#F3F4F6] disabled:opacity-40 transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer shrink-0"
        >
          <Save className="w-3.5 h-3.5" />
          {isSaving ? '儲存中...' : '儲存報告'}
        </button>
      </div>

      {/* Rep Selector Bar */}
      {reps.length > 0 && onSelectRep && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => onSelectRep('ALL')}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold shrink-0 transition-[transform,background-color,color] duration-150 active:scale-[0.97] cursor-pointer font-mono tabular-nums ${
              selectedRep === 'ALL'
                ? 'bg-[#191F28] dark:bg-[#1677FF] text-white'
                : 'text-[#4E5968] dark:text-[#9CA3AF] bg-white dark:bg-[#22252E]'
            }`}
          >
            全部 ({reps.length})
          </button>
          {reps.map((rep) => (
            <button
              key={rep.repNumber}
              type="button"
              onClick={() => onSelectRep(rep.repNumber)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold shrink-0 transition-[transform,background-color,color] duration-150 active:scale-[0.97] cursor-pointer font-mono tabular-nums ${
                selectedRep === rep.repNumber
                  ? 'bg-[#191F28] dark:bg-[#1677FF] text-white'
                  : 'text-[#4E5968] dark:text-[#9CA3AF] bg-white dark:bg-[#22252E]'
              }`}
            >
              第 {rep.repNumber} 下
            </button>
          ))}
        </div>
      )}

      {/* Saved Confirmation */}
      {savedReportInfo && (
        <div className="px-4 py-3 rounded-[20px] bg-[#00C853]/15 flex flex-wrap items-center justify-between gap-2 text-xs text-[#00A846] dark:text-[#00C853] font-bold">
          <span>
            已儲存（
            <span className="font-mono tabular-nums">
              {savedReportInfo.screenshotCount}
            </span>{' '}
            張截圖）
          </span>
          {onViewHistory && (
            <button
              type="button"
              onClick={onViewHistory}
              className="px-3.5 py-1 rounded-full bg-[#00C853] text-white font-bold transition-transform active:scale-95 cursor-pointer"
            >
              查看紀錄
            </button>
          )}
        </div>
      )}

      {/* Coaching Cards */}
      <div className="space-y-4 flex-1 overflow-y-auto max-h-[680px]">
        {isAiAnalyzing && (
          <div className="p-4 rounded-[20px] bg-white dark:bg-[#22252E] flex items-center gap-3">
            <Loader2 className="w-4 h-4 text-[#0066FF] dark:text-[#4096FF] animate-spin shrink-0" />
            <div className="min-w-0">
              <p className="text-xs font-extrabold text-[#191F28] dark:text-[#F3F4F6]">
                個人 AI 模型深度解析中
              </p>
              <p className="text-[11px] font-medium text-[#6B7684] dark:text-[#9CA3AF]">
                正在結合關鍵影格與關節數據生成教練建議...
              </p>
            </div>
          </div>
        )}

        {aiReview && (
          <div className="p-4 rounded-[20px] bg-white dark:bg-[#22252E] space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#0066FF]/10 dark:bg-[#1677FF]/15 text-[#0066FF] dark:text-[#4096FF] text-xs font-bold">
                <Sparkles className="w-3.5 h-3.5" />
                AI 教練深度評估
              </div>
              <div className="flex items-baseline gap-1 font-mono tabular-nums">
                <span className="text-lg font-extrabold text-[#0066FF] dark:text-[#4096FF]">
                  {aiReview.overallScore}
                </span>
                <span className="text-[11px] font-bold text-[#6B7684] dark:text-[#9CA3AF]">
                  / 100
                </span>
              </div>
            </div>

            <p className="text-xs font-semibold text-[#191F28] dark:text-[#F3F4F6] leading-relaxed">
              {aiReview.summary}
            </p>

            {aiReview.strengths.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-[11px] font-extrabold text-[#00A846] dark:text-[#00C853] flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  動作亮點
                </p>
                <ul className="space-y-1">
                  {aiReview.strengths.map((item, idx) => (
                    <li
                      key={idx}
                      className="text-xs font-medium text-[#333D4B] dark:text-[#E5E7EB] leading-relaxed pl-5"
                    >
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {aiReview.corrections.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-[11px] font-extrabold text-amber-600 dark:text-amber-300 flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  優先修正建議
                </p>
                <ul className="space-y-1">
                  {aiReview.corrections.map((item, idx) => (
                    <li
                      key={idx}
                      className="text-xs font-medium text-[#333D4B] dark:text-[#E5E7EB] leading-relaxed pl-5"
                    >
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="px-3.5 py-2.5 rounded-[14px] bg-[#F4F6F8] dark:bg-[#181A20] flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 text-[#0066FF] dark:text-[#4096FF] shrink-0 mt-0.5" />
              <p className="text-[11px] font-semibold text-[#4E5968] dark:text-[#9CA3AF] leading-relaxed">
                {aiReview.safetyCue}
              </p>
            </div>
          </div>
        )}

        {metrics.length === 0 && !aiReview && !isAiAnalyzing ? (
          <div className="py-12 px-5 text-center space-y-2 rounded-[20px] bg-white dark:bg-[#22252E]">
            <p className="text-sm font-extrabold text-[#191F28] dark:text-[#F3F4F6]">
              尚未產生檢測報告
            </p>
            <p className="text-xs font-medium text-[#6B7684] dark:text-[#9CA3AF] leading-relaxed max-w-xs mx-auto">
              上傳或錄製影片後，點擊「開始分析」。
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
                ? '動作表現穩定，繼續保持目前的發力控制。'
                : '角度略微偏離理想範圍，建議放慢速度確認軌跡。');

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
                className="p-4 sm:p-5 rounded-[20px] bg-white dark:bg-[#22252E] space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-sm font-extrabold text-[#191F28] dark:text-[#F3F4F6] leading-snug">
                    {title}
                  </h4>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold shrink-0 ${statusCfg.badgeClass}`}
                  >
                    {statusCfg.label}
                  </span>
                </div>

                <p className="text-sm text-[#4E5968] dark:text-[#D1D5DB] leading-relaxed">
                  {tip}
                </p>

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
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold transition-[transform,background-color,color] duration-150 active:scale-[0.97] cursor-pointer font-mono tabular-nums ${
                            isActive
                              ? 'bg-[#0066FF] dark:bg-[#1677FF] text-white'
                              : 'bg-[#F4F6F8] dark:bg-[#181A20] text-[#333D4B] dark:text-[#E5E7EB]'
                          }`}
                        >
                          <Play className="w-3 h-3 fill-current" />
                          <span>
                            {index === 0 ? `跳轉 · ${timeLabel}` : timeLabel}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => toggleDetail(metric.id)}
                    className="w-full flex items-center justify-between text-xs font-bold text-[#6B7684] dark:text-[#9CA3AF] hover:text-[#191F28] dark:hover:text-[#F3F4F6] transition-colors cursor-pointer"
                  >
                    <span>詳細角度數據</span>
                    {isDetailOpen ? (
                      <ChevronUp className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" />
                    )}
                  </button>

                  {isDetailOpen && (
                    <div className="mt-3 p-3.5 rounded-[16px] bg-[#F4F6F8] dark:bg-[#181A20] space-y-2.5">
                      <div className="flex items-baseline justify-between text-xs">
                        <span className="font-bold text-[#6B7684] dark:text-[#9CA3AF]">
                          實測角度
                        </span>
                        <span
                          className={`font-mono tabular-nums font-extrabold text-sm ${statusCfg.valueClass}`}
                        >
                          {metric.value.toFixed(1)}
                          {metric.unit}
                          <span className="text-xs font-semibold text-[#6B7684] dark:text-[#9CA3AF] ml-2">
                            建議 {metric.idealRange[0]}–{metric.idealRange[1]}
                            {metric.unit}
                          </span>
                        </span>
                      </div>

                      <div className="relative h-1.5 rounded-full bg-white dark:bg-white/10 overflow-hidden">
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
