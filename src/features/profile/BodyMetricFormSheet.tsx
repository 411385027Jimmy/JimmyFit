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
      {/* Header (Zero Border) */}
      <div className="px-6 pt-5 pb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Scale className="w-5 h-5 text-[#0066FF] dark:text-[#4096FF]" />
          <h3 className="text-lg font-extrabold text-[#191F28] dark:text-[#F3F4F6]">
            {initialRecord ? '編輯身體數據' : '新增身體數據'}
          </h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="關閉輸入抽屜"
          className="w-9 h-9 rounded-full bg-[#F4F6F8] dark:bg-[#22252E] text-[#6B7684] dark:text-[#9CA3AF] hover:text-[#191F28] dark:hover:text-[#F3F4F6] flex items-center justify-center transition-transform duration-150 active:scale-[0.95] cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit} className="p-6 pt-2 space-y-4 overflow-y-auto">
        <label className="space-y-1.5 block">
          <span className="text-xs font-bold text-[#4E5968] dark:text-[#9CA3AF] flex items-center gap-1.5">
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
            className="w-full px-4 py-3 rounded-[18px] bg-[#F4F6F8] dark:bg-[#22252E] text-sm font-mono tabular-nums font-bold text-[#191F28] dark:text-[#F3F4F6] focus:outline-none focus:ring-2 focus:ring-[#0066FF] dark:focus:ring-[#1677FF]"
          />
          {willOverwrite && (
            <p className="text-[11px] font-semibold text-amber-600 dark:text-amber-300">
              此日期已有紀錄，儲存後將覆蓋更新。
            </p>
          )}
        </label>

        <label className="space-y-1.5 block">
          <span className="text-xs font-bold text-[#4E5968] dark:text-[#9CA3AF] block">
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
            className="w-full px-4 py-3 rounded-[18px] bg-[#F4F6F8] dark:bg-[#22252E] text-lg font-mono tabular-nums font-bold text-[#191F28] dark:text-[#F3F4F6] placeholder-[#B0B8C1] dark:placeholder-[#6B7280] focus:outline-none focus:ring-2 focus:ring-[#0066FF] dark:focus:ring-[#1677FF]"
          />
        </label>

        <div className="grid grid-cols-2 gap-3">
          <label className="space-y-1.5 block">
            <span className="text-xs font-bold text-[#6B7684] dark:text-[#9CA3AF] block">
              骨骼肌量 (kg)
            </span>
            <input
              type="number"
              min={10}
              max={90}
              step={0.1}
              placeholder="33.8"
              value={skeletalMuscleKg}
              onChange={(e) => {
                setSkeletalMuscleKg(e.target.value);
                setError(null);
              }}
              className="w-full px-4 py-3 rounded-[18px] bg-[#F4F6F8] dark:bg-[#22252E] text-base font-mono tabular-nums font-bold text-[#191F28] dark:text-[#F3F4F6] placeholder-[#B0B8C1] dark:placeholder-[#6B7280] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
            />
          </label>

          <label className="space-y-1.5 block">
            <span className="text-xs font-bold text-[#6B7684] dark:text-[#9CA3AF] block">
              體脂率 (%)
            </span>
            <input
              type="number"
              min={3}
              max={60}
              step={0.1}
              placeholder="17.5"
              value={bodyFatPct}
              onChange={(e) => {
                setBodyFatPct(e.target.value);
                setError(null);
              }}
              className="w-full px-4 py-3 rounded-[18px] bg-[#F4F6F8] dark:bg-[#22252E] text-base font-mono tabular-nums font-bold text-[#191F28] dark:text-[#F3F4F6] placeholder-[#B0B8C1] dark:placeholder-[#6B7280] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
            />
          </label>
        </div>

        {error && (
          <div className="px-4 py-3 rounded-[18px] bg-red-500/12 text-xs font-bold text-red-600 dark:text-red-300 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="pt-2 flex items-center gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-3 rounded-full text-xs font-bold bg-[#F4F6F8] dark:bg-[#22252E] text-[#4E5968] dark:text-[#D1D5DB] hover:bg-[#EDF1F7] dark:hover:bg-[#2A2E39] transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer"
          >
            取消
          </button>
          <button
            type="submit"
            className="flex-1 py-3 rounded-full text-sm font-bold bg-[#0066FF] dark:bg-[#1677FF] hover:bg-[#0052CC] text-white transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer"
          >
            儲存紀錄
          </button>
        </div>
      </form>
    </BottomSheetFrame>
  );
}
