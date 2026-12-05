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
      <div className="px-5 py-4 border-b border-[#E5E8EB] flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Scale className="w-4 h-4 text-[#0066FF]" />
          <h3 className="text-base font-bold text-[#191F28]">
            {initialRecord ? '編輯身體數據' : '新增身體數據'}
          </h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="關閉輸入抽屜"
          className="p-1.5 rounded-lg text-[#6B7684] hover:text-[#191F28] hover:bg-[#F4F6F8] transition-transform duration-150 active:scale-[0.97] cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto">
        <label className="space-y-1.5 block">
          <span className="text-xs font-semibold text-[#4E5968] flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-[#0066FF]" />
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
            className="w-full px-3.5 py-2.5 rounded-lg bg-[#F4F6F8] border border-transparent focus:border-[#0066FF] focus:bg-white text-sm font-mono tabular-nums font-bold text-[#191F28] focus:outline-none"
          />
          {willOverwrite && (
            <p className="text-[11px] font-medium text-amber-700">
              此日期已有紀錄，儲存後將自動覆蓋更新該日數值。
            </p>
          )}
        </label>

        <label className="space-y-1.5 block">
          <span className="text-xs font-semibold text-[#4E5968] block">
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
            className="w-full px-3.5 py-2.5 rounded-lg bg-[#F4F6F8] border border-transparent focus:border-[#0066FF] focus:bg-white text-lg font-mono tabular-nums font-bold text-[#191F28] placeholder-[#B0B8C1] focus:outline-none"
          />
        </label>

        <div className="grid grid-cols-2 gap-3">
          <label className="space-y-1.5 block">
            <span className="text-xs font-medium text-[#6B7684] block">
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
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#F4F6F8] border border-transparent focus:border-[#0066FF] focus:bg-white text-base font-mono tabular-nums font-bold text-[#191F28] placeholder-[#B0B8C1] focus:outline-none"
            />
          </label>

          <label className="space-y-1.5 block">
            <span className="text-xs font-medium text-[#6B7684] block">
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
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#F4F6F8] border border-transparent focus:border-[#0066FF] focus:bg-white text-base font-mono tabular-nums font-bold text-[#191F28] placeholder-[#B0B8C1] focus:outline-none"
            />
          </label>
        </div>

        {error && (
          <div className="px-3 py-2 rounded-lg bg-red-50 border border-red-200 text-xs font-semibold text-red-700 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="pt-2 flex items-center gap-2">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-2.5 rounded-xl text-xs font-semibold bg-[#F4F6F8] text-[#4E5968] hover:bg-[#EDF1F7] transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer"
          >
            取消
          </button>
          <button
            type="submit"
            className="flex-1 py-2.5 rounded-xl text-sm font-bold bg-[#0066FF] hover:bg-[#0052CC] text-white transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer"
          >
            儲存紀錄
          </button>
        </div>
      </form>
    </BottomSheetFrame>
  );
}
