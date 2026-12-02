import { useMemo, useState } from 'react';
import { Calculator, X } from 'lucide-react';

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
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="槓片配重計算機"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl bg-[#161920] border border-white/10 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
          <div className="min-w-0 pr-2">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Calculator className="w-4 h-4 text-emerald-400" />
              槓片配重計算機
            </h3>
            <p className="text-xs text-zinc-400 truncate mt-0.5">
              {exerciseName} · 標準奧林匹克槓鈴 {BAR_WEIGHT_KG}kg
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="關閉槓片計算機"
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.06] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {/* Target Weight Input */}
          <div className="space-y-2.5">
            <label className="text-xs text-zinc-400 block">
              目標總重量 (含 20kg 空槓)
            </label>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={20}
                step={2.5}
                value={targetWeight}
                onChange={(e) =>
                  setTargetWeight(Math.max(20, Number(e.target.value) || 20))
                }
                className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#0F1115] border border-white/10 text-xl font-mono font-bold text-white focus:outline-none focus:border-emerald-500"
              />
              <span className="text-sm font-mono text-zinc-400">kg</span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {[-10, -5, -2.5, +2.5, +5, +10].map((delta) => (
                <button
                  key={delta}
                  type="button"
                  onClick={() => adjustWeight(delta)}
                  className="px-2.5 py-1 rounded-lg text-xs font-mono bg-[#0F1115] hover:bg-white/[0.08] text-zinc-200 border border-white/10 cursor-pointer"
                >
                  {delta > 0 ? `+${delta}` : delta}kg
                </button>
              ))}
            </div>
          </div>

          {/* Visual Barbell Sleeve Preview (One Side) */}
          <div className="p-4 rounded-xl bg-[#0F1115] border border-white/10 space-y-3">
            <div className="flex items-center justify-between text-xs text-zinc-400">
              <span>單邊掛片示意</span>
              <span className="font-mono text-emerald-400">
                單邊 {calculation.loadedPerSide}kg（總重 {calculation.actualTotal}kg）
              </span>
            </div>

            <div className="h-28 flex items-center justify-center overflow-x-auto px-2">
              <div className="flex items-center">
                {/* Bar shaft */}
                <div className="w-10 h-3 bg-zinc-500 rounded-l" />
                {/* Collar */}
                <div className="w-3 h-7 bg-zinc-400 rounded-sm mr-0.5" />
                {/* Plates */}
                {calculation.visualPlates.length === 0 ? (
                  <div className="px-3 py-1.5 text-xs text-zinc-500 font-mono">
                    空槓 20kg（免掛片）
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
                        className="rounded-sm flex items-center justify-center text-[10px] font-mono font-bold shadow-sm shrink-0"
                        title={`${plate.kg}kg`}
                      >
                        <span className="-rotate-90 whitespace-nowrap">
                          {plate.kg}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
                {/* Sleeve end */}
                <div className="w-10 h-4 bg-zinc-600 rounded-r ml-0.5" />
              </div>
            </div>

            {/* Text Breakdown */}
            <div className="pt-2 border-t border-white/10 flex flex-wrap items-center gap-2">
              {calculation.perSideCounts.length === 0 ? (
                <span className="text-xs text-zinc-400">
                  單邊不需額外掛片（標準空槓 20kg）
                </span>
              ) : (
                calculation.perSideCounts.map(({ spec, count }) => (
                  <span
                    key={spec.kg}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-mono bg-[#161920] border border-white/10 text-zinc-100"
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full"
                      style={{ backgroundColor: spec.color }}
                    />
                    {spec.kg}kg × {count} 片
                  </span>
                ))
              )}
            </div>

            {calculation.remainderTotal > 0 && (
              <p className="text-[11px] text-amber-300">
                註：最小槓片為單邊 1.25kg（雙邊 2.5kg），已自動對齊至最接近的{' '}
                {calculation.actualTotal}kg。
              </p>
            )}
          </div>

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-medium bg-[#0F1115] text-zinc-300 border border-white/10 hover:bg-white/[0.06] cursor-pointer"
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
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-emerald-500 hover:bg-emerald-400 text-zinc-950 cursor-pointer"
              >
                套用 {calculation.actualTotal}kg 至本動作
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
