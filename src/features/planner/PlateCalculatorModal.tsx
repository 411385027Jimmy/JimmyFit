import { useMemo, useState } from 'react';
import { Calculator, X } from 'lucide-react';
import { BottomSheetFrame } from '../../components/BottomSheet';

interface PlateCalculatorModalProps {
  initialWeightKg: number;
  exerciseName: string;
  onApplyWeight?: (weightKg: number) => void;
  onClose: () => void;
}

const BAR_WEIGHT_KG = 20;

const PLATE_SPECS = [
  { kg: 20, color: '#3b82f6', textColor: '#ffffff', heightPx: 96, widthPx: 24 },
  { kg: 15, color: '#eab308', textColor: '#09090b', heightPx: 86, widthPx: 22 },
  { kg: 10, color: '#10b981', textColor: '#09090b', heightPx: 76, widthPx: 20 },
  { kg: 5, color: '#e4e4e7', textColor: '#09090b', heightPx: 64, widthPx: 18 },
  { kg: 2.5, color: '#ef4444', textColor: '#ffffff', heightPx: 54, widthPx: 16 },
  { kg: 1.25, color: '#94a3b8', textColor: '#09090b', heightPx: 44, widthPx: 14 },
] as const;

export function PlateCalculatorModal({
  initialWeightKg,
  exerciseName,
  onApplyWeight,
  onClose,
}: PlateCalculatorModalProps) {
  const [targetWeight, setTargetWeight] = useState<number>(
    Math.max(BAR_WEIGHT_KG, initialWeightKg || 60),
  );

  const calculation = useMemo(() => {
    const clamped = Math.max(BAR_WEIGHT_KG, targetWeight);
    let remainingPerSide = (clamped - BAR_WEIGHT_KG) / 2;
    const perSideCounts: Array<{
      spec: (typeof PLATE_SPECS)[number];
      count: number;
    }> = [];
    const visualPlates: Array<(typeof PLATE_SPECS)[number]> = [];

    for (const spec of PLATE_SPECS) {
      const count = Math.floor((remainingPerSide + 1e-6) / spec.kg);
      if (count > 0) {
        perSideCounts.push({ spec, count });
        for (let i = 0; i < count; i += 1) {
          visualPlates.push(spec);
        }
        remainingPerSide -= count * spec.kg;
      }
    }

    const loadedPerSide = visualPlates.reduce((sum, p) => sum + p.kg, 0);
    const actualTotal = BAR_WEIGHT_KG + loadedPerSide * 2;
    const remainderTotal = Math.round((clamped - actualTotal) * 100) / 100;

    return {
      perSideCounts,
      visualPlates,
      loadedPerSide,
      actualTotal,
      remainderTotal,
    };
  }, [targetWeight]);

  const adjustWeight = (delta: number) => {
    setTargetWeight((prev) => Math.max(BAR_WEIGHT_KG, prev + delta));
  };

  return (
    <BottomSheetFrame
      onClose={onClose}
      ariaLabel="槓片配重計算機"
      maxWidthClass="sm:max-w-lg"
    >
      {/* Header */}
      <div className="px-6 pt-5 pb-3 flex items-center justify-between">
        <div className="min-w-0 pr-2">
          <h3 className="text-lg font-extrabold text-[#191F28] dark:text-[#F3F4F6] flex items-center gap-2">
            <Calculator className="w-5 h-5 text-[#0066FF] dark:text-[#4096FF]" />
            槓片配重計算機
          </h3>
          <p className="text-xs font-semibold text-[#6B7684] dark:text-[#9CA3AF] truncate mt-0.5">
            {exerciseName} · 奧槓{' '}
            <span className="font-mono tabular-nums font-bold">{BAR_WEIGHT_KG}kg</span>
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="關閉槓片計算機"
          className="w-9 h-9 rounded-full bg-[#F4F6F8] dark:bg-[#22252E] text-[#6B7684] dark:text-[#9CA3AF] flex items-center justify-center transition-transform active:scale-95 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-6 pt-2 space-y-5 overflow-y-auto">
        {/* Target Weight Input */}
        <div className="space-y-3">
          <label className="text-xs font-bold text-[#4E5968] dark:text-[#9CA3AF] block">
            目標總重量 (含 20kg 空槓)
          </label>
          <div className="flex items-center gap-2.5">
            <input
              type="number"
              min={20}
              step={2.5}
              value={targetWeight}
              onChange={(e) =>
                setTargetWeight(Math.max(20, Number(e.target.value) || 20))
              }
              className="flex-1 px-4 py-3 rounded-[20px] bg-[#F4F6F8] dark:bg-[#22252E] text-2xl font-mono tabular-nums font-extrabold text-[#191F28] dark:text-[#F3F4F6] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
            />
            <span className="text-sm font-mono tabular-nums font-bold text-[#6B7684] dark:text-[#9CA3AF]">
              kg
            </span>
          </div>

          <div className="flex flex-wrap gap-2">
            {[-10, -5, -2.5, +2.5, +5, +10].map((delta) => (
              <button
                key={delta}
                type="button"
                onClick={() => adjustWeight(delta)}
                className="px-3.5 py-1.5 rounded-full text-xs font-mono tabular-nums font-bold bg-[#F4F6F8] dark:bg-[#22252E] text-[#333D4B] dark:text-[#E5E7EB] transition-transform active:scale-95 cursor-pointer"
              >
                {delta > 0 ? `+${delta}` : delta}kg
              </button>
            ))}
          </div>
        </div>

        {/* Visual Barbell Sleeve Preview */}
        <div className="p-5 rounded-[22px] bg-[#F4F6F8] dark:bg-[#22252E] space-y-3.5">
          <div className="flex items-center justify-between text-xs text-[#6B7684] dark:text-[#9CA3AF]">
            <span className="font-bold">單邊掛片</span>
            <span className="font-mono tabular-nums font-extrabold text-[#0066FF] dark:text-[#4096FF]">
              單邊 {calculation.loadedPerSide}kg · 總重 {calculation.actualTotal}kg
            </span>
          </div>

          <div className="h-28 flex items-center justify-center overflow-x-auto px-2">
            <div className="flex items-center">
              <div className="w-10 h-3 bg-slate-400 rounded-l-full" />
              <div className="w-3 h-7 bg-slate-500 rounded-sm mr-0.5" />
              {calculation.visualPlates.length === 0 ? (
                <div className="px-3 py-1.5 text-xs text-[#6B7684] dark:text-[#9CA3AF] font-mono tabular-nums font-bold">
                  空槓 20kg
                </div>
              ) : (
                <div className="flex items-center gap-1">
                  {calculation.visualPlates.map((plate, i) => (
                    <div
                      key={`${plate.kg}-${i}`}
                      style={{
                        backgroundColor: plate.color,
                        color: plate.textColor,
                        height: `${plate.heightPx}px`,
                        width: `${plate.widthPx}px`,
                      }}
                      className="rounded-md flex items-center justify-center text-[10px] font-mono tabular-nums font-bold shrink-0"
                      title={`${plate.kg}kg`}
                    >
                      <span className="-rotate-90 whitespace-nowrap">
                        {plate.kg}
                      </span>
                    </div>
                  ))}
                </div>
              )}
              <div className="w-10 h-4 bg-slate-300 dark:bg-slate-600 rounded-r-full ml-0.5" />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {calculation.perSideCounts.length === 0 ? (
              <span className="text-xs font-semibold text-[#6B7684] dark:text-[#9CA3AF]">
                標準空槓 20kg
              </span>
            ) : (
              calculation.perSideCounts.map(({ spec, count }) => (
                <span
                  key={spec.kg}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-mono tabular-nums font-bold bg-white dark:bg-[#181A20] text-[#191F28] dark:text-[#F3F4F6]"
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: spec.color }}
                  />
                  {spec.kg}kg × {count}
                </span>
              ))
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-3 rounded-full text-xs font-bold bg-[#F4F6F8] dark:bg-[#22252E] text-[#4E5968] dark:text-[#D1D5DB] transition-transform active:scale-95 cursor-pointer"
          >
            關閉
          </button>
          {onApplyWeight && (
            <button
              type="button"
              onClick={() => {
                onApplyWeight(calculation.actualTotal);
                onClose();
              }}
              className="flex-1 px-5 py-3 rounded-full text-sm font-extrabold bg-[#0066FF] dark:bg-[#1677FF] hover:bg-[#0052CC] text-white font-mono tabular-nums transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer"
            >
              套用 {calculation.actualTotal}kg
            </button>
          )}
        </div>
      </div>
    </BottomSheetFrame>
  );
}
