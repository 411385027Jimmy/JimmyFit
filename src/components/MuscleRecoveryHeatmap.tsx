import { useState } from 'react';
import {
  MUSCLE_REGION_META,
  type MuscleRecoveryInfo,
  type MuscleRegionId,
} from '../utils/trainingStats';

interface MuscleRecoveryHeatmapProps {
  recoveryMap: Record<MuscleRegionId, MuscleRecoveryInfo>;
  onSelectMuscleFilter?: (
    filterKey: '胸' | '背' | '腿' | '肩' | '手' | '核心',
    muscleLabel: string,
  ) => void;
  compact?: boolean;
}

function getRegionColors(status: MuscleRecoveryInfo['status']) {
  switch (status) {
    case 'FATIGUED':
      return {
        fill: 'rgba(249, 115, 22, 0.72)',
        stroke: '#fb923c',
        text: 'text-orange-400',
        badge: 'bg-orange-500/15 text-orange-300 border-orange-500/30',
        statusText: '恢復中',
      };
    case 'RECOVERING':
      return {
        fill: 'rgba(245, 158, 11, 0.68)',
        stroke: '#fbbf24',
        text: 'text-amber-300',
        badge: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
        statusText: '接近恢復',
      };
    case 'READY':
    default:
      return {
        fill: 'rgba(16, 185, 129, 0.55)',
        stroke: '#34d399',
        text: 'text-emerald-400',
        badge: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
        statusText: '已恢復',
      };
  }
}

export function MuscleRecoveryHeatmap({
  recoveryMap,
  onSelectMuscleFilter,
  compact = false,
}: MuscleRecoveryHeatmapProps) {
  const [selectedId, setSelectedId] = useState<MuscleRegionId>('chest');
  const selected = recoveryMap[selectedId];
  const selectedColor = getRegionColors(selected.status);

  const regionProps = (id: MuscleRegionId) => {
    const info = recoveryMap[id];
    const colors = getRegionColors(info.status);
    const isSelected = selectedId === id;
    return {
      fill: colors.fill,
      stroke: isSelected ? '#ffffff' : colors.stroke,
      strokeWidth: isSelected ? 2 : 1.1,
      className: 'cursor-pointer transition-opacity hover:opacity-90',
      onClick: () => setSelectedId(id),
    };
  };

  return (
    <div className="rounded-2xl bg-[#161920] border border-white/10 p-4 sm:p-5 space-y-4">
      {/* Header & Legend */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-bold text-white">肌群恢復狀態</h3>
          <p className="text-xs text-zinc-400 mt-0.5">
            依據過去 72 小時訓練紀錄自動估算，點擊任一部位查看或篩選動作
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-[11px] text-zinc-400">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-orange-500" />
            0–24h 疲勞
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
            24–48h 恢復中
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
            48h+ 已恢復
          </span>
        </div>
      </div>

      {/* Main Content: Front & Back Silhouettes + Selected Muscle Detail */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
        {/* Front & Back SVG Silhouettes */}
        <div className="lg:col-span-7 grid grid-cols-2 gap-3">
          {/* Front View */}
          <div className="rounded-xl bg-[#0F1115] border border-white/10 p-3 flex flex-col items-center">
            <span className="text-[11px] font-medium text-zinc-400 mb-1">
              正面視圖
            </span>
            <svg
              viewBox="0 0 180 310"
              className={`w-full ${compact ? 'max-h-52' : 'max-h-64'}`}
              role="img"
              aria-label="正面人體肌群恢復熱圖"
            >
              {/* Head & Neck Base */}
              <circle
                cx="90"
                cy="28"
                r="16"
                fill="#1e222d"
                stroke="rgba(255,255,255,0.16)"
                strokeWidth="1.2"
              />
              <rect
                x="82"
                y="43"
                width="16"
                height="11"
                rx="4"
                fill="#1e222d"
              />

              {/* Torso & Limbs Base Outline */}
              <path
                d="M52,60 L128,60 L122,148 L58,148 Z"
                fill="#181c26"
                stroke="rgba(255,255,255,0.1)"
              />
              {/* Forearms & Calves neutral */}
              <path
                d="M36,120 L48,120 L44,166 L34,166 Z M132,120 L144,120 L146,166 L136,166 Z"
                fill="#1b202b"
              />
              <path
                d="M64,232 L82,232 L78,292 L66,292 Z M98,232 L116,232 L114,292 L102,292 Z"
                fill="#1b202b"
              />

              {/* Shoulders (Deltoids) */}
              <g {...regionProps('shoulders')}>
                <ellipse cx="48" cy="68" rx="13" ry="11" />
                <ellipse cx="132" cy="68" rx="13" ry="11" />
                <title>肩部 {recoveryMap.shoulders.recoveryPercent}%</title>
              </g>

              {/* Chest (Pectorals) */}
              <g {...regionProps('chest')}>
                <path d="M60,58 Q75,54 88,62 L88,88 Q72,92 58,82 Z" />
                <path d="M120,58 Q105,54 92,62 L92,88 Q108,92 122,82 Z" />
                <title>胸肌 {recoveryMap.chest.recoveryPercent}%</title>
              </g>

              {/* Biceps */}
              <g {...regionProps('biceps')}>
                <rect x="36" y="81" width="14" height="36" rx="6" />
                <rect x="130" y="81" width="14" height="36" rx="6" />
                <title>二頭肌 {recoveryMap.biceps.recoveryPercent}%</title>
              </g>

              {/* Core (Abs) */}
              <g {...regionProps('core')}>
                <rect x="68" y="93" width="44" height="54" rx="10" />
                <title>核心 {recoveryMap.core.recoveryPercent}%</title>
              </g>

              {/* Quads */}
              <g {...regionProps('quads')}>
                <path d="M60,154 L87,154 L84,228 L64,228 Z" />
                <path d="M93,154 L120,154 L116,228 L96,228 Z" />
                <title>股四頭肌 {recoveryMap.quads.recoveryPercent}%</title>
              </g>
            </svg>
          </div>

          {/* Back View */}
          <div className="rounded-xl bg-[#0F1115] border border-white/10 p-3 flex flex-col items-center">
            <span className="text-[11px] font-medium text-zinc-400 mb-1">
              背面視圖
            </span>
            <svg
              viewBox="0 0 180 310"
              className={`w-full ${compact ? 'max-h-52' : 'max-h-64'}`}
              role="img"
              aria-label="背面人體肌群恢復熱圖"
            >
              {/* Head & Neck Base */}
              <circle
                cx="90"
                cy="28"
                r="16"
                fill="#1e222d"
                stroke="rgba(255,255,255,0.16)"
                strokeWidth="1.2"
              />
              <rect
                x="82"
                y="43"
                width="16"
                height="11"
                rx="4"
                fill="#1e222d"
              />

              {/* Forearms & Calves neutral */}
              <path
                d="M36,120 L48,120 L44,166 L34,166 Z M132,120 L144,120 L146,166 L136,166 Z"
                fill="#1b202b"
              />
              <path
                d="M64,232 L82,232 L78,292 L66,292 Z M98,232 L116,232 L114,292 L102,292 Z"
                fill="#1b202b"
              />

              {/* Shoulders (Rear Delts) */}
              <g {...regionProps('shoulders')}>
                <ellipse cx="48" cy="68" rx="13" ry="11" />
                <ellipse cx="132" cy="68" rx="13" ry="11" />
                <title>肩部 {recoveryMap.shoulders.recoveryPercent}%</title>
              </g>

              {/* Back (Traps + Lats + Erectors) */}
              <g {...regionProps('back')}>
                <path d="M60,56 L120,56 L124,108 L112,140 L68,140 L56,108 Z" />
                <title>背部 {recoveryMap.back.recoveryPercent}%</title>
              </g>

              {/* Triceps */}
              <g {...regionProps('triceps')}>
                <rect x="36" y="81" width="14" height="36" rx="6" />
                <rect x="130" y="81" width="14" height="36" rx="6" />
                <title>三頭肌 {recoveryMap.triceps.recoveryPercent}%</title>
              </g>

              {/* Glutes */}
              <g {...regionProps('glutes')}>
                <path d="M62,144 L89,144 L88,176 Q73,182 60,172 Z" />
                <path d="M91,144 L118,144 L120,172 Q107,182 92,176 Z" />
                <title>臀部 {recoveryMap.glutes.recoveryPercent}%</title>
              </g>

              {/* Hamstrings */}
              <g {...regionProps('hamstrings')}>
                <path d="M63,180 L87,180 L84,228 L65,228 Z" />
                <path d="M93,180 L117,180 L115,228 L96,228 Z" />
                <title>腿後側 {recoveryMap.hamstrings.recoveryPercent}%</title>
              </g>
            </svg>
          </div>
        </div>

        {/* Selected Muscle Status & Quick Pill Grid */}
        <div className="lg:col-span-5 space-y-3">
          <div className="p-4 rounded-xl bg-[#0F1115] border border-white/10 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-base font-bold text-white">
                {selected.label}
              </h4>
              <span
                className={`px-2.5 py-0.5 rounded-full text-xs font-medium border ${selectedColor.badge}`}
              >
                {selectedColor.statusText}
              </span>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-baseline justify-between text-xs">
                <span className="text-zinc-400">預估恢復度</span>
                <span className={`text-lg font-bold font-mono ${selectedColor.text}`}>
                  {selected.recoveryPercent}%
                </span>
              </div>
              <div className="h-2 rounded-full bg-zinc-800 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${selected.recoveryPercent}%`,
                    backgroundColor: selectedColor.stroke,
                  }}
                />
              </div>
              <p className="text-xs text-zinc-400 pt-1">
                {selected.hoursSinceTrained === null
                  ? '過去 72 小時內尚未訓練，狀態充沛，適合安排訓練。'
                  : `距上次訓練約 ${selected.hoursSinceTrained} 小時前。`}
              </p>
            </div>

            {onSelectMuscleFilter && (
              <button
                type="button"
                onClick={() =>
                  onSelectMuscleFilter(selected.filterKey, selected.label)
                }
                className="w-full py-2 px-3 rounded-xl text-xs font-semibold bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 border border-emerald-500/30 transition-colors cursor-pointer"
              >
                挑選「{selected.label}」動作加入課表
              </button>
            )}
          </div>

          {/* All 9 Muscles Quick Selector */}
          <div className="grid grid-cols-3 gap-1.5">
            {(Object.keys(MUSCLE_REGION_META) as MuscleRegionId[]).map((id) => {
              const info = recoveryMap[id];
              const c = getRegionColors(info.status);
              const isSelected = selectedId === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setSelectedId(id)}
                  className={`px-2 py-1.5 rounded-lg text-left border transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-white/[0.08] border-white/30'
                      : 'bg-[#0F1115] border-white/10 hover:bg-white/[0.04]'
                  }`}
                >
                  <div className="text-[11px] font-medium text-zinc-200 truncate">
                    {info.label}
                  </div>
                  <div className={`text-[11px] font-mono font-bold ${c.text}`}>
                    {info.recoveryPercent}%
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
