import {
  AlertTriangle,
  CheckCircle2,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import { BottomSheetFrame } from '../../components/BottomSheet';
import type {
  CompressedImagePayload,
  EquipmentRecognitionResult,
} from './equipmentVisionService';

export interface EquipmentResultSheetProps {
  result: EquipmentRecognitionResult;
  capturedImage: CompressedImagePayload;
  onAddToTodayWorkout: () => void;
  onRescan: () => void;
  onClose: () => void;
}

export function EquipmentResultSheet({
  result,
  capturedImage,
  onAddToTodayWorkout,
  onRescan,
  onClose,
}: EquipmentResultSheetProps) {
  return (
    <BottomSheetFrame
      onClose={onClose}
      ariaLabel={`器材辨識結果：${result.equipmentNameZh}`}
      maxWidthClass="sm:max-w-xl"
    >
      {/* Header */}
      <div className="px-5 py-4 border-b border-[#E5E8EB] dark:border-white/[0.08] flex items-start justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <img
            src={capturedImage.dataUrl}
            alt={result.equipmentNameZh}
            className="w-14 h-14 rounded-lg object-cover bg-[#F4F6F8] dark:bg-[#22252E] border border-[#E5E8EB] dark:border-white/10 shrink-0"
          />
          <div className="min-w-0 space-y-0.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-[#EFF6FF] dark:bg-[#1677FF]/20 text-[#0066FF] dark:text-[#4096FF]">
                <Sparkles className="w-3 h-3" />
                {result.source === 'gemini' ? 'Gemini AI 辨識' : '模擬體驗結果'}
              </span>
              <span className="text-[10px] font-mono tabular-nums text-[#8B95A1]">
                {capturedImage.width}×{capturedImage.height} ·{' '}
                {capturedImage.sizeKb}KB
              </span>
            </div>
            <h3 className="text-base sm:text-lg font-bold text-[#191F28] dark:text-[#F3F4F6] truncate">
              {result.equipmentNameZh}
            </h3>
            <p className="text-xs text-[#6B7684] dark:text-[#9CA3AF] truncate">
              {result.equipmentNameEn}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="關閉辨識結果"
          className="p-1.5 rounded-lg text-[#6B7684] dark:text-[#9CA3AF] hover:text-[#191F28] dark:hover:text-[#F3F4F6] hover:bg-[#F4F6F8] dark:hover:bg-white/[0.06] transition-transform duration-150 active:scale-[0.97] cursor-pointer shrink-0"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Scrollable Content */}
      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-5 space-y-4 bg-white dark:bg-[#181A20]">
        {/* Primary & Synergist Muscles */}
        <div className="space-y-2">
          <p className="text-xs font-semibold text-[#6B7684] dark:text-[#9CA3AF]">
            主練與協同肌群
          </p>
          <div className="flex flex-wrap gap-1.5">
            {result.primaryMuscles.map((muscle, idx) => (
              <span
                key={`${muscle}-${idx}`}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold ${
                  idx === 0
                    ? 'bg-[#0066FF] dark:bg-[#1677FF] text-white'
                    : 'bg-[#EFF6FF] dark:bg-[#1677FF]/20 text-[#0066FF] dark:text-[#4096FF]'
                }`}
              >
                {muscle}
              </span>
            ))}
          </div>
        </div>

        {/* Pre-use Setup Tips */}
        <div className="p-4 rounded-xl bg-[#F4F6F8] dark:bg-[#22252E] space-y-2.5">
          <div className="flex items-center gap-1.5 text-xs font-bold text-[#191F28] dark:text-[#F3F4F6]">
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#0066FF] dark:text-[#4096FF]" />
            上機前調整要點
          </div>
          <ul className="space-y-1.5 text-xs sm:text-sm text-[#333D4B] dark:text-[#D1D5DB]">
            {result.setupTips.map((tip, idx) => (
              <li key={idx} className="flex items-start gap-2 leading-relaxed">
                <CheckCircle2 className="w-4 h-4 text-[#0066FF] dark:text-[#4096FF] shrink-0 mt-0.5" />
                <span>{tip}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* 3 Standard Execution & Breathing Steps */}
        <div className="p-4 rounded-xl bg-[#F4F6F8] dark:bg-[#22252E] space-y-2.5">
          <p className="text-xs font-bold text-[#191F28] dark:text-[#F3F4F6]">
            標準操作與呼吸控制（3 步驟）
          </p>
          <ol className="space-y-2 text-xs sm:text-sm text-[#333D4B] dark:text-[#D1D5DB]">
            {result.executionSteps.map((step, idx) => (
              <li key={idx} className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-md bg-white dark:bg-[#181A20] text-[#0066FF] dark:text-[#4096FF] font-mono tabular-nums text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                  {idx + 1}
                </span>
                <span className="leading-relaxed">{step}</span>
              </li>
            ))}
          </ol>
        </div>

        {/* 2 Common Mistakes & Compensation Warnings */}
        <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-500/12 border border-amber-200 dark:border-amber-500/30 space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-amber-800 dark:text-amber-300">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
            常見錯誤與代償提醒
          </div>
          <ul className="space-y-1.5 text-xs sm:text-sm text-amber-900 dark:text-amber-200">
            {result.commonMistakes.map((mistake, idx) => (
              <li key={idx} className="flex items-start gap-2 leading-relaxed">
                <span className="font-mono tabular-nums font-bold text-amber-700 dark:text-amber-300 shrink-0">
                  {idx + 1}.
                </span>
                <span>{mistake}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Bottom Sticky CTA */}
      <div className="px-5 py-4 border-t border-[#E5E8EB] dark:border-white/[0.08] bg-white dark:bg-[#181A20] flex items-center gap-2.5 shrink-0">
        <button
          type="button"
          onClick={onRescan}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-3 rounded-xl text-xs font-semibold bg-[#F4F6F8] dark:bg-[#22252E] hover:bg-[#EDF1F7] dark:hover:bg-[#2A2E39] text-[#333D4B] dark:text-[#E5E7EB] transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer shrink-0"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          重新掃描
        </button>

        <button
          type="button"
          onClick={onAddToTodayWorkout}
          className="flex-1 inline-flex items-center justify-center gap-1.5 px-5 py-3 rounded-xl text-sm font-bold bg-[#0066FF] dark:bg-[#1677FF] hover:bg-[#0052CC] text-white transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          加入今日訓練
        </button>
      </div>
    </BottomSheetFrame>
  );
}
