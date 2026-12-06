import { useState } from 'react';
import { motion } from 'framer-motion';
import { NAV_SPRING } from '../lib/motion';
import {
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

const LEFT_MUSCLES: MuscleRegionId[] = [
  'shoulders',
  'chest',
  'biceps',
  'core',
  'quads',
];

const RIGHT_MUSCLES: MuscleRegionId[] = [
  'back',
  'triceps',
  'glutes',
  'hamstrings',
];

const BACK_ONLY_MUSCLES = new Set<MuscleRegionId>([
  'back',
  'triceps',
  'glutes',
  'hamstrings',
]);

function getRegionColors(status: MuscleRecoveryInfo['status']) {
  switch (status) {
    case 'FATIGUED':
      return {
        fill: '#F97316',
        text: 'text-orange-500 dark:text-orange-400',
        badge:
          'bg-orange-500/15 text-orange-600 dark:text-orange-300',
        statusText: '恢復中',
      };
    case 'RECOVERING':
      return {
        fill: '#F59E0B',
        text: 'text-amber-500 dark:text-amber-400',
        badge:
          'bg-amber-500/15 text-amber-700 dark:text-amber-300',
        statusText: '接近恢復',
      };
    case 'READY':
    default:
      return {
        fill: '#00C853',
        text: 'text-[#00C853]',
        badge: 'bg-[#00C853]/15 text-[#00A846] dark:text-[#00C853]',
        statusText: '已恢復',
      };
  }
}

export function MuscleRecoveryHeatmap({
  recoveryMap,
  onSelectMuscleFilter,
  compact = false,
}: MuscleRecoveryHeatmapProps) {
  const [viewSide, setViewSide] = useState<'front' | 'back'>('front');
  const [selectedId, setSelectedId] = useState<MuscleRegionId>('chest');

  const selected = recoveryMap[selectedId];
  const selectedColor = getRegionColors(selected.status);

  const handleSelectMuscle = (id: MuscleRegionId) => {
    setSelectedId(id);
    if (BACK_ONLY_MUSCLES.has(id)) {
      setViewSide('back');
    } else if (id !== 'shoulders') {
      setViewSide('front');
    }
  };

  const regionProps = (id: MuscleRegionId) => {
    const info = recoveryMap[id];
    const colors = getRegionColors(info.status);
    const isSelected = selectedId === id;
    return {
      fill: colors.fill,
      fillOpacity: isSelected ? 1 : 0.86,
      stroke: isSelected ? '#0066FF' : 'none',
      strokeWidth: isSelected ? 2.4 : 0,
      className: 'cursor-pointer transition-opacity duration-150 hover:opacity-100',
      onClick: () => setSelectedId(id),
    };
  };

  return (
    <div className="rounded-[24px] bg-[#F4F6F8] dark:bg-[#181A20] p-5 sm:p-6 space-y-5">
      {/* Header + Pill Front/Back Toggle */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h3 className="text-lg sm:text-xl font-extrabold text-[#191F28] dark:text-[#F3F4F6] tracking-tight">
          從已恢復的肌群開始訓練吧！
        </h3>

        <div className="inline-flex items-center p-1 rounded-full bg-white dark:bg-[#22252E] self-start sm:self-auto">
          {(
            [
              { id: 'front', label: '正面' },
              { id: 'back', label: '背面' },
            ] as const
          ).map((tab) => {
            const active = viewSide === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setViewSide(tab.id)}
                className={`relative px-5 py-1.5 rounded-full text-xs font-bold transition-transform duration-150 active:scale-[0.97] cursor-pointer ${
                  active
                    ? 'text-white'
                    : 'text-[#6B7684] dark:text-[#9CA3AF] hover:text-[#191F28] dark:hover:text-[#F3F4F6]'
                }`}
              >
                {active && (
                  <motion.div
                    layoutId="muscle-anatomy-side-pill"
                    transition={NAV_SPRING}
                    className="absolute inset-0 rounded-full bg-[#191F28] dark:bg-[#1677FF]"
                  />
                )}
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Planfit-style Centered Enlarged Anatomy + Floating Left/Right Labels (Zero Boxes) */}
      <div className="grid grid-cols-[minmax(74px,1fr)_minmax(150px,196px)_minmax(74px,1fr)] sm:grid-cols-[1fr_230px_1fr] items-center gap-1 sm:gap-4 py-2">
        {/* Left Floating Column */}
        <div className="flex flex-col justify-between gap-5 sm:gap-6 text-left">
          {LEFT_MUSCLES.map((id) => {
            const info = recoveryMap[id];
            const c = getRegionColors(info.status);
            const isSelected = selectedId === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleSelectMuscle(id)}
                className={`group text-left transition-transform duration-150 active:scale-[0.96] cursor-pointer ${
                  isSelected ? 'scale-[1.04] origin-left' : 'opacity-90 hover:opacity-100'
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <span
                    className={`text-xs sm:text-sm font-bold leading-tight ${
                      isSelected
                        ? 'text-[#0066FF] dark:text-[#4096FF]'
                        : 'text-[#333D4B] dark:text-[#D1D5DB]'
                    }`}
                  >
                    {info.label}
                  </span>
                </div>
                <div
                  className={`text-lg sm:text-xl font-extrabold font-mono tabular-nums leading-tight mt-0.5 ${c.text}`}
                >
                  {info.recoveryPercent}%
                </div>
              </button>
            );
          })}
        </div>

        {/* Center Enlarged Human Anatomy SVG */}
        <div className="flex items-center justify-center">
          {viewSide === 'front' ? (
            <svg
              viewBox="0 0 200 350"
              className={`w-full ${compact ? 'max-h-[300px]' : 'max-h-[360px]'}`}
              role="img"
              aria-label="正面人體肌群恢復圖"
            >
              {/* Soft Neutral Body Silhouette */}
              <g className="fill-[#DFE3E8] dark:fill-[#2A2E39]">
                {/* Head & Neck */}
                <ellipse cx="100" cy="28" rx="16" ry="19" />
                <rect x="91" y="45" width="18" height="14" rx="6" />
                {/* Torso */}
                <path d="M58,64 Q100,54 142,64 L132,168 Q100,178 68,168 Z" />
                {/* Left & Right Arms + Hands */}
                <path d="M56,68 L36,128 L22,168 Q18,176 26,180 Q32,182 36,174 L52,134 L64,96 Z" />
                <path d="M144,68 L164,128 L178,168 Q182,176 174,180 Q168,182 164,174 L148,134 L136,96 Z" />
                {/* Legs & Feet */}
                <path d="M68,168 L97,172 L91,262 L85,326 L68,334 Q60,336 62,328 L72,262 L64,210 Z" />
                <path d="M132,168 L103,172 L109,262 L115,326 L132,334 Q140,336 138,328 L128,262 L136,210 Z" />
              </g>

              {/* Shoulders (Deltoids) */}
              <g {...regionProps('shoulders')}>
                <path d="M62,62 Q47,64 46,82 Q52,92 64,84 Z" />
                <path d="M138,62 Q153,64 154,82 Q148,92 136,84 Z" />
                <title>肩部 {recoveryMap.shoulders.recoveryPercent}%</title>
              </g>

              {/* Chest (Pectorals) */}
              <g {...regionProps('chest')}>
                <path d="M66,64 Q83,59 98,68 L98,98 Q80,102 65,91 Z" />
                <path d="M134,64 Q117,59 102,68 L102,98 Q120,102 135,91 Z" />
                <title>胸肌 {recoveryMap.chest.recoveryPercent}%</title>
              </g>

              {/* Biceps */}
              <g {...regionProps('biceps')}>
                <path d="M47,86 Q57,86 58,108 Q54,124 44,122 Q39,106 47,86 Z" />
                <path d="M153,86 Q143,86 142,108 Q146,124 156,122 Q161,106 153,86 Z" />
                <title>二頭肌 {recoveryMap.biceps.recoveryPercent}%</title>
              </g>

              {/* Core (Abs) */}
              <g {...regionProps('core')}>
                <rect x="81" y="104" width="17" height="16" rx="5" />
                <rect x="102" y="104" width="17" height="16" rx="5" />
                <rect x="82" y="123" width="16" height="16" rx="5" />
                <rect x="102" y="123" width="16" height="16" rx="5" />
                <rect x="84" y="142" width="14" height="19" rx="5" />
                <rect x="102" y="142" width="14" height="19" rx="5" />
                <title>核心 {recoveryMap.core.recoveryPercent}%</title>
              </g>

              {/* Quads */}
              <g {...regionProps('quads')}>
                <path d="M69,174 Q84,172 95,180 L91,252 Q78,256 71,246 L67,208 Z" />
                <path d="M131,174 Q116,172 105,180 L109,252 Q122,256 129,246 L133,208 Z" />
                <title>股四頭肌 {recoveryMap.quads.recoveryPercent}%</title>
              </g>
            </svg>
          ) : (
            <svg
              viewBox="0 0 200 350"
              className={`w-full ${compact ? 'max-h-[300px]' : 'max-h-[360px]'}`}
              role="img"
              aria-label="背面人體肌群恢復圖"
            >
              {/* Soft Neutral Body Silhouette */}
              <g className="fill-[#DFE3E8] dark:fill-[#2A2E39]">
                <ellipse cx="100" cy="28" rx="16" ry="19" />
                <rect x="91" y="45" width="18" height="14" rx="6" />
                <path d="M58,64 Q100,54 142,64 L132,168 Q100,178 68,168 Z" />
                <path d="M56,68 L36,128 L22,168 Q18,176 26,180 Q32,182 36,174 L52,134 L64,96 Z" />
                <path d="M144,68 L164,128 L178,168 Q182,176 174,180 Q168,182 164,174 L148,134 L136,96 Z" />
                <path d="M68,168 L97,172 L91,262 L85,326 L68,334 Q60,336 62,328 L72,262 L64,210 Z" />
                <path d="M132,168 L103,172 L109,262 L115,326 L132,334 Q140,336 138,328 L128,262 L136,210 Z" />
              </g>

              {/* Rear Delts / Shoulders */}
              <g {...regionProps('shoulders')}>
                <path d="M62,62 Q47,64 46,82 Q52,92 64,84 Z" />
                <path d="M138,62 Q153,64 154,82 Q148,92 136,84 Z" />
                <title>肩部 {recoveryMap.shoulders.recoveryPercent}%</title>
              </g>

              {/* Back (Traps + Lats + Erectors) */}
              <g {...regionProps('back')}>
                <path d="M84,56 L100,52 L116,56 L124,78 L100,96 L76,78 Z" />
                <path d="M64,76 L98,98 L96,148 L72,144 L62,110 Z" />
                <path d="M136,76 L102,98 L104,148 L128,144 L138,110 Z" />
                <title>背部 {recoveryMap.back.recoveryPercent}%</title>
              </g>

              {/* Triceps */}
              <g {...regionProps('triceps')}>
                <path d="M46,86 Q57,86 58,110 Q53,126 43,122 Q39,104 46,86 Z" />
                <path d="M154,86 Q143,86 142,110 Q147,126 157,122 Q161,104 154,86 Z" />
                <title>三頭肌 {recoveryMap.triceps.recoveryPercent}%</title>
              </g>

              {/* Glutes */}
              <g {...regionProps('glutes')}>
                <path d="M68,154 Q84,150 98,158 L97,192 Q80,198 66,184 Z" />
                <path d="M132,154 Q116,150 102,158 L103,192 Q120,198 134,184 Z" />
                <title>臀部 {recoveryMap.glutes.recoveryPercent}%</title>
              </g>

              {/* Hamstrings */}
              <g {...regionProps('hamstrings')}>
                <path d="M69,196 Q84,200 95,196 L91,254 Q79,256 72,246 Z" />
                <path d="M131,196 Q116,200 105,196 L109,254 Q121,256 128,246 Z" />
                <title>腿後側 {recoveryMap.hamstrings.recoveryPercent}%</title>
              </g>
            </svg>
          )}
        </div>

        {/* Right Floating Column */}
        <div className="flex flex-col justify-between gap-6 sm:gap-7 text-right">
          {RIGHT_MUSCLES.map((id) => {
            const info = recoveryMap[id];
            const c = getRegionColors(info.status);
            const isSelected = selectedId === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleSelectMuscle(id)}
                className={`group text-right transition-transform duration-150 active:scale-[0.96] cursor-pointer ${
                  isSelected ? 'scale-[1.04] origin-right' : 'opacity-90 hover:opacity-100'
                }`}
              >
                <div
                  className={`text-xs sm:text-sm font-bold leading-tight ${
                    isSelected
                      ? 'text-[#0066FF] dark:text-[#4096FF]'
                      : 'text-[#333D4B] dark:text-[#D1D5DB]'
                  }`}
                >
                  {info.label}
                </div>
                <div
                  className={`text-lg sm:text-xl font-extrabold font-mono tabular-nums leading-tight mt-0.5 ${c.text}`}
                >
                  {info.recoveryPercent}%
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected Muscle Floating Detail Bar (Zero Borders) */}
      <div className="p-4 sm:p-5 rounded-[20px] bg-white dark:bg-[#22252E] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="text-base font-extrabold text-[#191F28] dark:text-[#F3F4F6]">
              {selected.label}
            </span>
            <span
              className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${selectedColor.badge}`}
            >
              {selectedColor.statusText}
            </span>
            <span
              className={`text-base font-extrabold font-mono tabular-nums ${selectedColor.text}`}
            >
              {selected.recoveryPercent}%
            </span>
          </div>
          <p className="text-xs font-medium text-[#6B7684] dark:text-[#9CA3AF]">
            {selected.hoursSinceTrained === null
              ? '72 小時內尚未訓練，適合安排主課表'
              : `距上次訓練約 ${selected.hoursSinceTrained} 小時`}
          </p>
        </div>

        {onSelectMuscleFilter && (
          <button
            type="button"
            onClick={() =>
              onSelectMuscleFilter(selected.filterKey, selected.label)
            }
            className="px-5 py-2.5 rounded-full text-xs font-bold bg-[#0066FF] dark:bg-[#1677FF] hover:bg-[#0052CC] text-white transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer shrink-0 self-start sm:self-center"
          >
            加入「{selected.label}」動作
          </button>
        )}
      </div>
    </div>
  );
}
