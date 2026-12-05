import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { TrendingDown, TrendingUp, Sparkles } from 'lucide-react';
import { NAV_SPRING } from '../../lib/motion';
import type { BodyMetricRecord, UserProfile } from '../../types/fitness';

export type MetricChartKey = 'weightKg' | 'skeletalMuscleKg' | 'bodyFatPct';

export interface BodyMetricsChartProps {
  records: BodyMetricRecord[];
  activeMetric: MetricChartKey;
  onChangeMetric: (metric: MetricChartKey) => void;
  userProfile: UserProfile | null;
}

interface ChartPoint {
  date: string;
  value: number;
  x: number;
  y: number;
}

const METRIC_META: Record<
  MetricChartKey,
  { label: string; unit: string; shortLabel: string }
> = {
  weightKg: { label: '體重', shortLabel: '體重', unit: 'kg' },
  skeletalMuscleKg: { label: '骨骼肌量', shortLabel: '骨骼肌', unit: 'kg' },
  bodyFatPct: { label: '體脂率', shortLabel: '體脂率', unit: '%' },
};

const METRIC_ORDER: MetricChartKey[] = [
  'weightKg',
  'skeletalMuscleKg',
  'bodyFatPct',
];

function formatShortDate(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${Number(parts[1])}/${Number(parts[2])}`;
}

/**
 * Convert points to a smooth Catmull-Rom -> Cubic Bezier SVG path
 */
function buildSmoothPath(points: ChartPoint[]): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  if (points.length === 2) {
    const [p0, p1] = points;
    const midX = (p0.x + p1.x) / 2;
    return `M ${p0.x} ${p0.y} C ${midX} ${p0.y}, ${midX} ${p1.y}, ${p1.x} ${p1.y}`;
  }

  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];

    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;

    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

function computeProgressFeedback(
  records: BodyMetricRecord[],
  goal: UserProfile['goal'] | undefined,
): { text: string; tone: 'positive' | 'neutral' | 'attention' } {
  const sorted = [...records].sort((a, b) => a.date.localeCompare(b.date));
  if (sorted.length === 0) {
    return {
      text: '點擊下方「+ 新增紀錄」寫入第一筆身體數據，系統將自動為你繪製變化趨勢。',
      tone: 'neutral',
    };
  }
  if (sorted.length === 1) {
    return {
      text: '已建立基準數據！建議每週固定同一時段量測 1–2 次，累積 2 筆以上即可解鎖趨勢判讀。',
      tone: 'neutral',
    };
  }

  // Compare latest record with the previous record (or up to 5 entries ago for broader trend)
  const latest = sorted[sorted.length - 1];
  const baseline = sorted[Math.max(0, sorted.length - 5)];

  const weightDiff = Math.round((latest.weightKg - baseline.weightKg) * 10) / 10;

  const musclePoints = sorted.filter(
    (r) => typeof r.skeletalMuscleKg === 'number',
  );
  const muscleDiff =
    musclePoints.length >= 2
      ? Math.round(
          ((musclePoints[musclePoints.length - 1].skeletalMuscleKg ?? 0) -
            (musclePoints[Math.max(0, musclePoints.length - 5)]
              .skeletalMuscleKg ?? 0)) *
            10,
        ) / 10
      : null;

  const fatPoints = sorted.filter((r) => typeof r.bodyFatPct === 'number');
  const fatDiff =
    fatPoints.length >= 2
      ? Math.round(
          ((fatPoints[fatPoints.length - 1].bodyFatPct ?? 0) -
            (fatPoints[Math.max(0, fatPoints.length - 5)].bodyFatPct ?? 0)) *
            10,
        ) / 10
      : null;

  if (goal === 'fat_loss') {
    if (fatDiff !== null && fatDiff <= -0.3) {
      return {
        text: `近期體脂率下降 ${Math.abs(fatDiff).toFixed(1)}%，${
          muscleDiff !== null && muscleDiff >= -0.2
            ? '且骨骼肌量維持良好，減脂體態重組成效非常理想！'
            : '減脂方向正確，記得維持足夠蛋白質攝取保護肌肉量。'
        }`,
        tone: 'positive',
      };
    }
    if (weightDiff <= -0.3) {
      return {
        text: `近期體重穩定下降 ${Math.abs(weightDiff).toFixed(1)} kg，減脂節奏良好，繼續保持目前的熱量赤字與訓練頻率！`,
        tone: 'positive',
      };
    }
    if (weightDiff >= 0.8) {
      return {
        text: `近期體重微幅上升 +${weightDiff.toFixed(1)} kg，若目標為減脂可檢視本週碳水與總熱量攝取，或增加有氧步數。`,
        tone: 'attention',
      };
    }
    return {
      text: '近期體重維持平穩，減脂期間可持續搭配高密度訓練並觀察 1–2 週平均變化。',
      tone: 'neutral',
    };
  }

  if (goal === 'strength') {
    if (muscleDiff !== null && muscleDiff >= 0.2) {
      return {
        text: `骨骼肌量上升 +${muscleDiff.toFixed(1)} kg，肌力儲備同步成長，適合逐步推進三大項目標重量！`,
        tone: 'positive',
      };
    }
    if (weightDiff >= -0.4 && weightDiff <= 1.5) {
      return {
        text: '體重維持在理想力量支撐區間，營養恢復充足，有助於持續突破大重量 PR。',
        tone: 'positive',
      };
    }
    if (weightDiff < -1.0) {
      return {
        text: `近期體重下降 ${Math.abs(weightDiff).toFixed(1)} kg，追求最大肌力期間建議補充足量碳水與睡眠避免力竭。`,
        tone: 'attention',
      };
    }
    return {
      text: '體態數據穩定累積中，持續追蹤體重可更準確計算你的相對力量牌位。',
      tone: 'neutral',
    };
  }

  // Default: hypertrophy
  if (muscleDiff !== null && muscleDiff >= 0.2) {
    return {
      text: `近期骨骼肌量增加 +${muscleDiff.toFixed(1)} kg${
        fatDiff !== null && fatDiff <= 0.3
          ? '且體脂控制穩定，乾淨增肌步調非常出色！'
          : '，增肌趨勢明確，繼續保持漸進超負荷！'
      }`,
      tone: 'positive',
    };
  }
  if (weightDiff >= 0.2 && weightDiff <= 1.8) {
    return {
      text: `近期體重溫和上升 +${weightDiff.toFixed(1)} kg，處於理想的增肌熱量盈餘區間，繼續穩定堆疊訓練容量！`,
      tone: 'positive',
    };
  }
  if (weightDiff < -0.5) {
    return {
      text: `近期體重略降 ${Math.abs(weightDiff).toFixed(1)} kg，增肌期建議每日增加約 200–300 大卡優質碳水與蛋白質。`,
      tone: 'attention',
    };
  }
  return {
    text: '近期體態數據穩定維持，持續記錄體重與肌量能幫你精準調整增肌熱量與訓練量。',
    tone: 'neutral',
  };
}

export function BodyMetricsChart({
  records,
  activeMetric,
  onChangeMetric,
  userProfile,
}: BodyMetricsChartProps) {
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  const meta = METRIC_META[activeMetric];

  const series = useMemo(() => {
    const sorted = [...records].sort((a, b) => a.date.localeCompare(b.date));
    return sorted
      .map((r) => ({ date: r.date, value: r[activeMetric] }))
      .filter(
        (item): item is { date: string; value: number } =>
          typeof item.value === 'number' && Number.isFinite(item.value),
      );
  }, [records, activeMetric]);

  const width = 600;
  const height = 200;
  const padLeft = 44;
  const padRight = 22;
  const padTop = 24;
  const padBottom = 30;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const { points, minY, maxY, midY, linePath, areaPath } = useMemo(() => {
    if (series.length === 0) {
      return {
        points: [] as ChartPoint[],
        minY: 0,
        maxY: 100,
        midY: 50,
        linePath: '',
        areaPath: '',
      };
    }

    const values = series.map((s) => s.value);
    const rawMin = Math.min(...values);
    const rawMax = Math.max(...values);
    const span = rawMax - rawMin;
    const padVal = span < 1 ? Math.max(1, rawMin * 0.03) : span * 0.22;
    const computedMin = Math.max(0, Math.floor((rawMin - padVal) * 10) / 10);
    const computedMax = Math.ceil((rawMax + padVal) * 10) / 10;
    const range = Math.max(0.5, computedMax - computedMin);

    const pts: ChartPoint[] = series.map((item, idx) => {
      const x =
        series.length === 1
          ? padLeft + plotW / 2
          : padLeft + (idx / (series.length - 1)) * plotW;
      const y = padTop + (1 - (item.value - computedMin) / range) * plotH;
      return {
        date: item.date,
        value: item.value,
        x,
        y,
      };
    });

    const line = buildSmoothPath(pts);
    const baselineY = padTop + plotH;
    const area =
      pts.length >= 2
        ? `${line} L ${pts[pts.length - 1].x.toFixed(1)} ${baselineY} L ${pts[0].x.toFixed(1)} ${baselineY} Z`
        : '';

    return {
      points: pts,
      minY: computedMin,
      maxY: computedMax,
      midY: Math.round(((computedMin + computedMax) / 2) * 10) / 10,
      linePath: line,
      areaPath: area,
    };
  }, [series, plotW, plotH]);

  const activePoint =
    points.find((p) => p.date === selectedDate) ??
    points[points.length - 1] ??
    null;

  const insight = useMemo(
    () => computeProgressFeedback(records, userProfile?.goal),
    [records, userProfile?.goal],
  );

  return (
    <div className="space-y-4">
      {/* Metric Curve Switcher + Active Point Readout */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-white dark:bg-[#22252E] self-start">
          {METRIC_ORDER.map((key) => {
            const isActive = activeMetric === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => onChangeMetric(key)}
                className={`relative px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-transform duration-150 active:scale-[0.97] cursor-pointer ${
                  isActive
                    ? 'text-white'
                    : 'text-[#6B7684] dark:text-[#9CA3AF] hover:text-[#191F28] dark:hover:text-[#F3F4F6]'
                }`}
              >
                {isActive && (
                  <motion.div
                    layoutId="body-metric-chart-tab"
                    transition={NAV_SPRING}
                    className="absolute inset-0 rounded-lg bg-[#0066FF] dark:bg-[#1677FF]"
                  />
                )}
                <span className="relative z-10">
                  {METRIC_META[key].shortLabel}
                </span>
              </button>
            );
          })}
        </div>

        {activePoint && (
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white dark:bg-[#22252E] text-xs self-start sm:self-center">
            <span className="font-mono tabular-nums text-[#6B7684] dark:text-[#9CA3AF]">
              {activePoint.date}
            </span>
            <span className="font-mono tabular-nums font-bold text-[#0066FF] dark:text-[#4096FF]">
              {activePoint.value.toFixed(1)} {meta.unit}
            </span>
          </div>
        )}
      </div>

      {/* SVG Area Chart Stage */}
      <div className="rounded-xl bg-white dark:bg-[#22252E] p-3 sm:p-4">
        {points.length === 0 ? (
          <div className="py-5 text-center space-y-3">
            <svg
              viewBox="0 0 360 110"
              className="w-full max-w-xs mx-auto h-24"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="emptyWaveGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#1677FF" stopOpacity="0.24" />
                  <stop offset="100%" stopColor="#1677FF" stopOpacity="0.02" />
                </linearGradient>
              </defs>
              <path
                d="M 20 34 C 90 30, 130 40, 185 60 C 235 78, 285 74, 340 58 L 340 100 L 20 100 Z"
                fill="url(#emptyWaveGrad)"
              />
              <path
                d="M 20 34 C 90 30, 130 40, 185 60 C 235 78, 285 74, 340 58"
                fill="none"
                stroke="#1677FF"
                strokeWidth="3"
                strokeLinecap="round"
              />
              <circle cx="20" cy="34" r="4" fill="#1677FF" />
              <circle cx="105" cy="36" r="4" fill="#1677FF" />
              <circle cx="185" cy="60" r="4.5" fill="#1677FF" />
              <circle cx="265" cy="73" r="4" fill="#1677FF" />
              <circle cx="340" cy="58" r="4" fill="#1677FF" />
            </svg>
            <p className="text-xs font-medium text-[#6B7684] dark:text-[#9CA3AF]">
              尚無「{meta.label}」紀錄，新增資料後即可透過圖表檢視變化曲線。
            </p>
          </div>
        ) : (
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="w-full h-44 sm:h-52 select-none"
            role="img"
            aria-label={`${meta.label}變化趨勢圖`}
          >
            <defs>
              <linearGradient
                id="electricBlueArea"
                x1="0"
                y1="0"
                x2="0"
                y2="1"
              >
                <stop offset="0%" stopColor="#1677FF" stopOpacity="0.24" />
                <stop offset="100%" stopColor="#1677FF" stopOpacity="0.01" />
              </linearGradient>
            </defs>

            {/* Horizontal Grid Lines + Y-Axis Mono Labels */}
            {[
              { val: maxY, y: padTop },
              { val: midY, y: padTop + plotH / 2 },
              { val: minY, y: padTop + plotH },
            ].map((tick, i) => (
              <g key={i}>
                <line
                  x1={padLeft}
                  y1={tick.y}
                  x2={width - padRight}
                  y2={tick.y}
                  stroke="currentColor"
                  strokeOpacity="0.1"
                  strokeDasharray="4 4"
                  strokeWidth="1"
                />
                <text
                  x={padLeft - 8}
                  y={tick.y + 4}
                  textAnchor="end"
                  fill="#8B95A1"
                  fontSize="11"
                  fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                >
                  {tick.val.toFixed(1)}
                </text>
              </g>
            ))}

            {/* Selected Vertical Reference Line */}
            {activePoint && (
              <line
                x1={activePoint.x}
                y1={padTop}
                x2={activePoint.x}
                y2={padTop + plotH}
                stroke="#1677FF"
                strokeOpacity="0.35"
                strokeWidth="1.5"
              />
            )}

            {/* Area Fill */}
            {areaPath && (
              <path d={areaPath} fill="url(#electricBlueArea)" />
            )}

            {/* Smooth Curve */}
            {points.length >= 2 && (
              <path
                d={linePath}
                fill="none"
                stroke="#1677FF"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}

            {/* Interactive Data Points */}
            {points.map((pt, idx) => {
              const isSelected = activePoint?.date === pt.date;
              const showXLabel =
                points.length <= 6 ||
                idx === 0 ||
                idx === points.length - 1 ||
                isSelected ||
                idx % Math.ceil(points.length / 5) === 0;

              return (
                <g
                  key={pt.date}
                  className="cursor-pointer"
                  onClick={() => setSelectedDate(pt.date)}
                >
                  <circle cx={pt.x} cy={pt.y} r="16" fill="transparent" />

                  {isSelected && (
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r="9"
                      fill="#1677FF"
                      fillOpacity="0.2"
                    />
                  )}
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={isSelected ? 5.5 : 4}
                    fill={isSelected ? '#1677FF' : '#FFFFFF'}
                    stroke="#1677FF"
                    strokeWidth="2.5"
                  />

                  {showXLabel && (
                    <text
                      x={pt.x}
                      y={height - 8}
                      textAnchor="middle"
                      fill={isSelected ? '#1677FF' : '#8B95A1'}
                      fontWeight={isSelected ? 700 : 500}
                      fontSize="11"
                      fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                    >
                      {formatShortDate(pt.date)}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        )}
      </div>

      {/* Plain-Language Progress Feedback */}
      <div
        className={`px-3.5 py-3 rounded-xl text-xs leading-relaxed font-medium flex items-start gap-2.5 ${
          insight.tone === 'positive'
            ? 'bg-emerald-50 dark:bg-[#00C853]/12 text-emerald-800 dark:text-emerald-200 border border-emerald-200 dark:border-[#00C853]/30'
            : insight.tone === 'attention'
              ? 'bg-amber-50 dark:bg-amber-500/12 text-amber-800 dark:text-amber-200 border border-amber-200 dark:border-amber-500/30'
              : 'bg-white dark:bg-[#22252E] text-[#4E5968] dark:text-[#9CA3AF]'
        }`}
      >
        {insight.tone === 'positive' ? (
          <TrendingUp className="w-4 h-4 text-[#00C853] shrink-0 mt-0.5" />
        ) : insight.tone === 'attention' ? (
          <TrendingDown className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
        ) : (
          <Sparkles className="w-4 h-4 text-[#0066FF] dark:text-[#4096FF] shrink-0 mt-0.5" />
        )}
        <span>{insight.text}</span>
      </div>
    </div>
  );
}
