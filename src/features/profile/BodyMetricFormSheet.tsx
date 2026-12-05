import { useState } from 'react';
import { AlertCircle, Calendar, Scale, X } from 'lucide-react';
import { BottomSheetFrame } from '../../components/BottomSheet';
import type { BodyMetricRecord } from '../../types/fitness';
import { getTodayIsoDate } from '../planner/workoutGenerator';

export interface BodyMetricFormSheetProps {
  initialRecord?: BodyMetricRecord | null;
  existingDates: string[];
  onSave: (record: BodyMetricRecord) => void;
  onClose: () => void;
}

export function BodyMetricFormSheet({
  initialRecord,
  existingDates,
  onSave,
  onClose,
}: BodyMetricFormSheetProps) {
  const [date, setDate] = useState<string>(
    initialRecord?.date ?? getTodayIsoDate(),
  );
  const [weightKg, setWeightKg] = useState<string>(
    initialRecord ? String(initialRecord.weightKg) : '',
  );
  const [skeletalMuscleKg, setSkeletalMuscleKg] = useState<string>(
    initialRecord?.skeletalMuscleKg !== undefined
      ? String(initialRecord.skeletalMuscleKg)
      : '',
  );
  const [bodyFatPct, setBodyFatPct] = useState<string>(
    initialRecord?.bodyFatPct !== undefined
      ? String(initialRecord.bodyFatPct)
      : '',
  );
  const [error, setError] = useState<string | null>(null);

  const willOverwrite =
    existingDates.includes(date) && initialRecord?.date !== date;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const w = Number(weightKg);
    if (!date) {
      setError('請選擇記錄日期');
      return;
    }
    if (!weightKg.trim() || !Number.isFinite(w) || w < 25 || w > 250) {
      setError('請輸入有效的體重（25–250 kg）');
      return;
    }

    const m = skeletalMuscleKg.trim() ? Number(skeletalMuscleKg) : undefined;
    if (m !== undefined && (!Number.isFinite(m) || m < 10 || m > 90)) {
      setError('骨骼肌量請輸入 10–90 kg 之間的數值');
      return;
    }

    const bf = bodyFatPct.trim() ? Number(bodyFatPct) : undefined;
    if (bf !== undefined && (!Number.isFinite(bf) || bf < 3 || bf > 60)) {
      setError('體脂率請輸入 3–60% 之間的數值');
      return;
    }

    onSave({
      date,
      weightKg: Math.round(w * 10) / 10,
      skeletalMuscleKg: m !== undefined ? Math.round(m * 10) / 10 : undefined,
      bodyFatPct: bf !== undefined ? Math.round(bf * 10) / 10 : undefined,
      updatedAt: Date.now(),
    });
  };

  return (
    <BottomSheetFrame
      onClose={onClose}
      ariaLabel={initialRecord ? '編輯體態紀錄' : '新增體態紀錄'}
      maxWidthClass="sm:max-w-md"
    >
      {/* Header */}
      <div className="px-5 py-4 border-b border-[#E5E8EB] dark:border-white/[0.08] flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Scale className="w-4 h-4 text-[#0066FF] dark:text-[#4096FF]" />
          <h3 className="text-base font-bold text-[#191F28] dark:text-[#F3F4F6]">
            {initialRecord ? '編輯身體數據' : '新增身體數據'}
          </h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="關閉輸入抽屜"
          className="p-1.5 rounded-lg text-[#6B7684] dark:text-[#9CA3AF] hover:text-[#191F28] dark:hover:text-[#F3F4F6] hover:bg-[#F4F6F8] dark:hover:bg-white/[0.06] transition-transform duration-150 active:scale-[0.97] cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto">
        <label className="space-y-1.5 block">
          <span className="text-xs font-semibold text-[#4E5968] dark:text-[#9CA3AF] flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-[#0066FF] dark:text-[#4096FF]" />
            量測日期 *
          </span>
          <input
            type="date"
            required
            value={date}
            onChange={(e) => {
              setDate(e.target.value);
              setError(null);
            }}
            className="w-full px-3.5 py-2.5 rounded-lg bg-[#F4F6F8] dark:bg-[#22252E] border border-transparent focus:border-[#0066FF] dark:focus:border-[#1677FF] focus:bg-white dark:focus:bg-[#22252E] text-sm font-mono tabular-nums font-bold text-[#191F28] dark:text-[#F3F4F6] focus:outline-none"
          />
          {willOverwrite && (
            <p className="text-[11px] font-medium text-amber-700 dark:text-amber-300">
              此日期已有紀錄，儲存後將自動覆蓋更新該日數值。
            </p>
          )}
        </label>

        <label className="space-y-1.5 block">
          <span className="text-xs font-semibold text-[#4E5968] dark:text-[#9CA3AF] block">
            體重 (kg) *
          </span>
          <input
            type="number"
            required
            min={25}
            max={250}
            step={0.1}
            placeholder="例如 70.5"
            value={weightKg}
            onChange={(e) => {
              setWeightKg(e.target.value);
              setError(null);
            }}
            className="w-full px-3.5 py-2.5 rounded-lg bg-[#F4F6F8] dark:bg-[#22252E] border border-transparent focus:border-[#0066FF] dark:focus:border-[#1677FF] focus:bg-white dark:focus:bg-[#22252E] text-lg font-mono tabular-nums font-bold text-[#191F28] dark:text-[#F3F4F6] placeholder-[#B0B8C1] dark:placeholder-[#6B7280] focus:outline-none"
          />
        </label>

        <div className="grid grid-cols-2 gap-3">
          <label className="space-y-1.5 block">
            <span className="text-xs font-medium text-[#6B7684] dark:text-[#9CA3AF] block">
              骨骼肌量 (kg · 選填)
            </span>
            <input
              type="number"
              min={10}
              max={90}
              step={0.1}
              placeholder="例如 33.8"
              value={skeletalMuscleKg}
              onChange={(e) => {
                setSkeletalMuscleKg(e.target.value);
                setError(null);
              }}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#F4F6F8] dark:bg-[#22252E] border border-transparent focus:border-[#0066FF] dark:focus:border-[#1677FF] focus:bg-white dark:focus:bg-[#22252E] text-base font-mono tabular-nums font-bold text-[#191F28] dark:text-[#F3F4F6] placeholder-[#B0B8C1] dark:placeholder-[#6B7280] focus:outline-none"
            />
          </label>

          <label className="space-y-1.5 block">
            <span className="text-xs font-medium text-[#6B7684] dark:text-[#9CA3AF] block">
              體脂率 (% · 選填)
            </span>
            <input
              type="number"
              min={3}
              max={60}
              step={0.1}
              placeholder="例如 17.5"
              value={bodyFatPct}
              onChange={(e) => {
                setBodyFatPct(e.target.value);
                setError(null);
              }}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#F4F6F8] dark:bg-[#22252E] border border-transparent focus:border-[#0066FF] dark:focus:border-[#1677FF] focus:bg-white dark:focus:bg-[#22252E] text-base font-mono tabular-nums font-bold text-[#191F28] dark:text-[#F3F4F6] placeholder-[#B0B8C1] dark:placeholder-[#6B7280] focus:outline-none"
            />
          </label>
        </div>

        {error && (
          <div className="px-3 py-2 rounded-lg bg-red-50 dark:bg-red-500/15 border border-red-200 dark:border-red-500/30 text-xs font-semibold text-red-700 dark:text-red-300 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="pt-2 flex items-center gap-2">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-2.5 rounded-xl text-xs font-semibold bg-[#F4F6F8] dark:bg-[#22252E] text-[#4E5968] dark:text-[#D1D5DB] hover:bg-[#EDF1F7] dark:hover:bg-[#2A2E39] transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer"
          >
            取消
          </button>
          <button
            type="submit"
            className="flex-1 py-2.5 rounded-xl text-sm font-bold bg-[#0066FF] dark:bg-[#1677FF] hover:bg-[#0052CC] text-white transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer"
          >
            儲存紀錄
          </button>
        </div>
      </form>
    </BottomSheetFrame>
  );
}
