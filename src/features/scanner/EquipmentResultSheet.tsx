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
      <div className="px-6 pt-5 pb-3 flex items-start justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3.5 min-w-0">
          <img
            src={capturedImage.dataUrl}
            alt={result.equipmentNameZh}
            className="w-14 h-14 rounded-full object-cover bg-[#F4F6F8] dark:bg-[#22252E] shrink-0"
          />
          <div className="min-w-0 space-y-0.5">
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#EFF6FF] dark:bg-[#1677FF]/20 text-[#0066FF] dark:text-[#4096FF]">
              <Sparkles className="w-3 h-3" />
              {result.source === 'gemini' ? 'Gemini AI' : '模擬體驗'}
            </span>
            <h3 className="text-lg font-extrabold text-[#191F28] dark:text-[#F3F4F6] truncate">
              {result.equipmentNameZh}
            </h3>
            <p className="text-xs font-medium text-[#6B7684] dark:text-[#9CA3AF] truncate">
              {result.equipmentNameEn}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="關閉辨識結果"
          className="w-9 h-9 rounded-full bg-[#F4F6F8] dark:bg-[#22252E] text-[#6B7684] dark:text-[#9CA3AF] flex items-center justify-center transition-transform active:scale-95 cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Scrollable Content */}
      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-6 pt-2 space-y-4 bg-white dark:bg-[#181A20]">
        <div className="flex flex-wrap gap-2">
          {result.primaryMuscles.map((muscle, idx) => (
            <span
              key={`${muscle}-${idx}`}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold ${
                idx === 0
                  ? 'bg-[#0066FF] dark:bg-[#1677FF] text-white'
                  : 'bg-[#EFF6FF] dark:bg-[#1677FF]/20 text-[#0066FF] dark:text-[#4096FF]'
              }`}
            >
              {muscle}
            </span>
          ))}
        </div>

        <div className="p-5 rounded-[22px] bg-[#F4F6F8] dark:bg-[#22252E] space-y-2.5">
          <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#191F28] dark:text-[#F3F4F6]">
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#0066FF] dark:text-[#4096FF]" />
            上機前調整
          </div>
          <ul className="space-y-2 text-xs sm:text-sm text-[#333D4B] dark:text-[#D1D5DB]">
            {result.setupTips.map((tip, idx) => (
              <li key={idx} className="flex items-start gap-2 leading-relaxed">
                <CheckCircle2 className="w-4 h-4 text-[#0066FF] dark:text-[#4096FF] shrink-0 mt-0.5" />
                <span>{tip}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="p-5 rounded-[22px] bg-[#F4F6F8] dark:bg-[#22252E] space-y-2.5">
          <p className="text-xs font-extrabold text-[#191F28] dark:text-[#F3F4F6]">
            標準操作步驟
          </p>
          <ol className="space-y-2 text-xs sm:text-sm text-[#333D4B] dark:text-[#D1D5DB]">
            {result.executionSteps.map((step, idx) => (
              <li key={idx} className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full bg-white dark:bg-[#181A20] text-[#0066FF] dark:text-[#4096FF] font-mono tabular-nums text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                  {idx + 1}
                </span>
                <span className="leading-relaxed">{step}</span>
              </li>
            ))}
          </ol>
        </div>

        <div className="p-5 rounded-[22px] bg-amber-500/12 space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-extrabold text-amber-700 dark:text-amber-300">
            <AlertTriangle className="w-3.5 h-3.5" />
            常見代償提醒
          </div>
          <ul className="space-y-1.5 text-xs sm:text-sm text-amber-900 dark:text-amber-200">
            {result.commonMistakes.map((mistake, idx) => (
              <li key={idx} className="flex items-start gap-2 leading-relaxed">
                <span className="font-mono tabular-nums font-bold shrink-0">
                  {idx + 1}.
                </span>
                <span>{mistake}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Bottom Sticky CTA */}
      <div className="px-6 py-4 bg-white dark:bg-[#181A20] flex items-center gap-2.5 shrink-0">
        <button
          type="button"
          onClick={onRescan}
          className="inline-flex items-center justify-center gap-1.5 px-5 py-3.5 rounded-full text-xs font-bold bg-[#F4F6F8] dark:bg-[#22252E] text-[#333D4B] dark:text-[#E5E7EB] transition-transform active:scale-95 cursor-pointer shrink-0"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          重拍
        </button>

        <button
          type="button"
          onClick={onAddToTodayWorkout}
          className="flex-1 inline-flex items-center justify-center gap-1.5 px-5 py-3.5 rounded-full text-sm font-extrabold bg-[#0066FF] dark:bg-[#1677FF] hover:bg-[#0052CC] text-white transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          加入今日訓練
        </button>
      </div>
    </BottomSheetFrame>
  );
}
