import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import {
  Award,
  Edit3,
  Palette,
  Plus,
  RotateCcw,
  Trash2,
  User,
} from 'lucide-react';
import { CloudAccountCard } from '../../components/CloudAccountCard';
import { ThemeToggle } from '../../components/ThemeToggle';
import { EXERCISES } from '../../data/exercises';
import {
  deleteBodyMetric,
  getAllBodyMetrics,
  getAllWorkoutLogs,
  saveBodyMetric,
} from '../../db/indexedDb';
import { CLOUD_SYNCED_EVENT, type useCloudAuth } from '../../lib/cloudSync';
import type {
  BodyMetricRecord,
  Exercise,
  UserProfile,
  WorkoutLog,
} from '../../types/fitness';
import {
  computeStrengthRank,
  getSavedBodyweightKg,
  saveBodyweightKg,
} from '../../utils/trainingStats';
import { EXPERIENCE_LABELS } from '../planner/planGenerator';
import { GOAL_PRESCRIPTIONS } from '../planner/types';
import { BodyMetricFormSheet } from './BodyMetricFormSheet';
import { BodyMetricsChart, type MetricChartKey } from './BodyMetricsChart';

export interface ProfileBodyMetricsPageProps {
  userProfile: UserProfile | null;
  onRestartOnboarding?: () => void;
  cloudAuth?: ReturnType<typeof useCloudAuth>;
}

interface MetricCardSummary {
  key: MetricChartKey;
  label: string;
  unit: string;
  latestValue: number | null;
  delta: number | null;
  hasAnyRecord: boolean;
}

function computeDeltaTag(
  key: MetricChartKey,
  delta: number | null,
  hasLatest: boolean,
): { text: string; cls: string } {
  if (!hasLatest) {
    return {
      text: '輸入前',
      cls: 'bg-[#E5E8EB] dark:bg-white/10 text-[#6B7684] dark:text-[#9CA3AF]',
    };
  }
  if (delta === null) {
    return {
      text: '首筆基準',
      cls: 'bg-[#EFF6FF] dark:bg-[#1677FF]/20 text-[#0066FF] dark:text-[#4096FF]',
    };
  }
  const unit = key === 'bodyFatPct' ? '%' : 'kg';
  if (Math.abs(delta) < 0.05) {
    return {
      text: `0.0 ${unit}`,
      cls: 'bg-[#F4F6F8] dark:bg-white/10 text-[#6B7684] dark:text-[#9CA3AF]',
    };
  }
  const sign = delta > 0 ? '+' : '';
  const text = `${sign}${delta.toFixed(1)} ${unit}`;

  if (key === 'skeletalMuscleKg') {
    return {
      text,
      cls:
        delta > 0
          ? 'bg-emerald-50 dark:bg-[#00C853]/15 text-emerald-700 dark:text-[#00C853]'
          : 'bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300',
    };
  }
  if (key === 'bodyFatPct') {
    return {
      text,
      cls:
        delta < 0
          ? 'bg-emerald-50 dark:bg-[#00C853]/15 text-emerald-700 dark:text-[#00C853]'
          : 'bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300',
    };
  }
  return {
    text,
    cls: 'bg-[#EFF6FF] dark:bg-[#1677FF]/20 text-[#0066FF] dark:text-[#4096FF]',
  };
}

export function ProfileBodyMetricsPage({
  userProfile,
  onRestartOnboarding,
  cloudAuth,
}: ProfileBodyMetricsPageProps) {
  const [records, setRecords] = useState<BodyMetricRecord[]>([]);
  const [workoutLogs, setWorkoutLogs] = useState<WorkoutLog[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [activeMetric, setActiveMetric] = useState<MetricChartKey>('weightKg');
  const [formState, setFormState] = useState<{
    open: boolean;
    editing: BodyMetricRecord | null;
  }>({ open: false, editing: null });

  useEffect(() => {
    let mounted = true;
    async function fetchAll() {
      try {
        const [metrics, logs] = await Promise.all([
          getAllBodyMetrics(),
          getAllWorkoutLogs(),
        ]);
        if (!mounted) return;
        setRecords(metrics);
        setWorkoutLogs(logs);
      } catch {
        // Ignore IndexedDB errors
      } finally {
        if (mounted) setIsLoading(false);
      }
    }
    void fetchAll();
    const onCloudSynced = () => {
      void fetchAll();
    };
    window.addEventListener(CLOUD_SYNCED_EVENT, onCloudSynced);
    return () => {
      mounted = false;
      window.removeEventListener(CLOUD_SYNCED_EVENT, onCloudSynced);
    };
  }, []);

  const sortedAsc = useMemo(
    () => [...records].sort((a, b) => a.date.localeCompare(b.date)),
    [records],
  );
  const sortedDesc = useMemo(() => [...sortedAsc].reverse(), [sortedAsc]);

  const exerciseMap = useMemo(() => {
    const map = new Map<string, Exercise>();
    for (const ex of EXERCISES) map.set(ex.id, ex);
    return map;
  }, []);

  const latestWeight =
    sortedAsc[sortedAsc.length - 1]?.weightKg ??
    userProfile?.weightKg ??
    getSavedBodyweightKg();

  const strengthRank = useMemo(
    () => computeStrengthRank(workoutLogs, exerciseMap, latestWeight),
    [workoutLogs, exerciseMap, latestWeight],
  );

  const kpiCards: MetricCardSummary[] = useMemo(() => {
    const buildSummary = (
      key: MetricChartKey,
      label: string,
      unit: string,
    ): MetricCardSummary => {
      const valid = sortedAsc.filter(
        (r) => typeof r[key] === 'number' && Number.isFinite(r[key]),
      );
      if (valid.length === 0) {
        return {
          key,
          label,
          unit,
          latestValue: null,
          delta: null,
          hasAnyRecord: false,
        };
      }
      const latest = valid[valid.length - 1][key] as number;
      const prev =
        valid.length >= 2 ? (valid[valid.length - 2][key] as number) : null;
      const delta =
        prev !== null ? Math.round((latest - prev) * 10) / 10 : null;
      return {
        key,
        label,
        unit,
        latestValue: latest,
        delta,
        hasAnyRecord: true,
      };
    };

    return [
      buildSummary('weightKg', '體重', 'kg'),
      buildSummary('skeletalMuscleKg', '骨骼肌量', 'kg'),
      buildSummary('bodyFatPct', '體脂率', '%'),
    ];
  }, [sortedAsc]);

  const handleSaveRecord = async (record: BodyMetricRecord) => {
    await saveBodyMetric(record).catch(() => {});
    setRecords((prev) => {
      const withoutSameDate = prev.filter((r) => r.date !== record.date);
      return [...withoutSameDate, record].sort((a, b) =>
        a.date.localeCompare(b.date),
      );
    });
    // Sync latest weight to Strength Rank calculation
    const nextSorted = [
      ...records.filter((r) => r.date !== record.date),
      record,
    ].sort((a, b) => a.date.localeCompare(b.date));
    const newest = nextSorted[nextSorted.length - 1];
    if (newest) {
      saveBodyweightKg(newest.weightKg);
    }
    setFormState({ open: false, editing: null });
  };

  const handleDeleteRecord = async (date: string) => {
    await deleteBodyMetric(date).catch(() => {});
    setRecords((prev) => prev.filter((r) => r.date !== date));
  };

  return (
    <div className="space-y-5 pb-12">
      {/* Appearance Theme Switcher Bar (Auto / Light / Dark) */}
      <div className="p-4 rounded-xl bg-[#F4F6F8] dark:bg-[#181A20] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-white dark:bg-[#22252E] flex items-center justify-center text-[#0066FF] dark:text-[#4096FF]">
            <Palette className="w-4 h-4" />
          </div>
          <div>
            <p className="text-sm font-bold text-[#191F28] dark:text-[#F3F4F6]">
              外觀主題
            </p>
            <p className="text-xs text-[#6B7684] dark:text-[#9CA3AF]">
              支援跟隨系統自動切換，或手動指定亮色／暗色模式
            </p>
          </div>
        </div>
        <ThemeToggle layoutGroupId="profile-theme-toggle" />
      </div>

      {/* Google Auth & Cross-Device Cloud Sync Card */}
      {cloudAuth && (
        <CloudAccountCard
          isConfigured={cloudAuth.isConfigured}
          user={cloudAuth.user}
          isLoadingAuth={cloudAuth.isLoadingAuth}
          isSyncing={cloudAuth.isSyncing}
          lastSyncedAt={cloudAuth.lastSyncedAt}
          syncError={cloudAuth.syncError}
          onSignInGoogle={() => void cloudAuth.signInWithGoogle()}
          onSignOut={() => void cloudAuth.signOut()}
          onSyncNow={() => void cloudAuth.syncNow()}
        />
      )}

      {/* User Profile Top Card (Gymwork-inspired) */}
      <div className="p-5 rounded-xl bg-[#F4F6F8] dark:bg-[#181A20] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-14 h-14 rounded-full bg-[#EFF6FF] dark:bg-[#1677FF]/20 border-2 border-[#BFDBFE] dark:border-[#1677FF]/40 flex items-center justify-center text-[#0066FF] dark:text-[#4096FF] shrink-0">
            <User className="w-7 h-7" />
          </div>
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-bold text-[#191F28] dark:text-[#F3F4F6] tracking-tight">
                個人檔案與身體數據
              </h2>
              <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-[#0066FF] dark:bg-[#1677FF] text-white">
                {strengthRank.tierLabel}級
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#4E5968] dark:text-[#9CA3AF]">
              <span className="inline-flex items-center gap-1 font-mono tabular-nums font-semibold text-[#191F28] dark:text-[#F3F4F6]">
                <Award className="w-3.5 h-3.5 text-[#0066FF] dark:text-[#4096FF]" />
                健力三項估算 {strengthRank.totalEstimated1RM}kg
              </span>
              {userProfile && (
                <>
                  <span>
                    {GOAL_PRESCRIPTIONS[userProfile.goal].label} ·{' '}
                    {EXPERIENCE_LABELS[userProfile.experienceLevel]}
                  </span>
                  <span className="font-mono tabular-nums text-[#6B7684] dark:text-[#9CA3AF]">
                    {userProfile.gender
                      ? `${userProfile.gender === 'female' ? '女性' : '男性'} · `
                      : ''}
                    {userProfile.age ? `${userProfile.age} 歲 · ` : ''}
                    身高 {userProfile.heightCm} cm
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        {onRestartOnboarding && (
          <button
            type="button"
            onClick={onRestartOnboarding}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-white dark:bg-[#22252E] hover:bg-[#EDF1F7] dark:hover:bg-[#2A2E39] text-[#333D4B] dark:text-[#F3F4F6] transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer self-start sm:self-center shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            重新評估目標
          </button>
        )}
      </div>

      {/* Main Body Metrics Dashboard Card */}
      <section className="p-4 sm:p-5 rounded-xl bg-[#F4F6F8] dark:bg-[#181A20] space-y-5">
        {/* Three-Column Core Metrics Cards (Weight / Skeletal Muscle / Body Fat) */}
        <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
          {kpiCards.map((card) => {
            const isActive = activeMetric === card.key;
            const deltaTag = computeDeltaTag(
              card.key,
              card.delta,
              card.hasAnyRecord,
            );
            return (
              <button
                key={card.key}
                type="button"
                onClick={() => setActiveMetric(card.key)}
                className={`p-3 sm:p-4 rounded-xl bg-white dark:bg-[#22252E] text-center border-2 transition-[transform,border-color,box-shadow] duration-150 active:scale-[0.97] cursor-pointer space-y-1.5 ${
                  isActive
                    ? 'border-[#0066FF] dark:border-[#1677FF] shadow-xs'
                    : 'border-transparent hover:border-[#D1D6DB] dark:hover:border-white/15'
                }`}
              >
                <p className="text-xs font-medium text-[#6B7684] dark:text-[#9CA3AF]">
                  {card.label}
                </p>
                <p className="text-base sm:text-xl font-bold font-mono tabular-nums text-[#191F28] dark:text-[#F3F4F6] leading-tight">
                  {card.latestValue !== null
                    ? card.latestValue.toFixed(1)
                    : '-'}
                  <span className="text-xs font-medium text-[#6B7684] dark:text-[#9CA3AF] ml-0.5">
                    {card.unit}
                  </span>
                </p>
                <div className="pt-0.5 flex justify-center">
                  <span
                    className={`inline-block px-2 py-0.5 rounded-md text-[10px] sm:text-[11px] font-mono tabular-nums font-semibold ${deltaTag.cls}`}
                  >
                    {deltaTag.text}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Interactive Smooth Area Trend Chart & Plain-Language Insight */}
        <BodyMetricsChart
          records={records}
          activeMetric={activeMetric}
          onChangeMetric={setActiveMetric}
          userProfile={userProfile}
        />

        {/* Primary Electric Blue Capsule CTA */}
        <div className="flex justify-center pt-1">
          <button
            type="button"
            onClick={() => setFormState({ open: true, editing: null })}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3 rounded-xl text-sm font-bold bg-[#0066FF] dark:bg-[#1677FF] hover:bg-[#0052CC] text-white transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            新增紀錄
          </button>
        </div>
      </section>

      {/* Historical Body Metrics Records List */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-[#191F28] dark:text-[#F3F4F6]">
            歷史量測紀錄
          </h3>
          <span className="text-xs font-mono tabular-nums text-[#6B7684] dark:text-[#9CA3AF]">
            共 {sortedDesc.length} 筆
          </span>
        </div>

        {isLoading ? (
          <div className="p-8 rounded-xl bg-[#F4F6F8] dark:bg-[#181A20] text-center text-sm text-[#6B7684] dark:text-[#9CA3AF]">
            正在載入體態紀錄...
          </div>
        ) : sortedDesc.length === 0 ? (
          <div className="p-8 rounded-xl bg-[#F4F6F8] dark:bg-[#181A20] border border-dashed border-[#D1D6DB] dark:border-white/15 text-center text-sm text-[#6B7684] dark:text-[#9CA3AF]">
            尚未有任何體態紀錄，點擊上方「+ 新增紀錄」開始追蹤你的進步。
          </div>
        ) : (
          <div className="space-y-2">
            {sortedDesc.map((record) => (
              <div
                key={record.date}
                className="p-3.5 sm:p-4 rounded-xl bg-[#F4F6F8] dark:bg-[#181A20] flex items-center justify-between gap-3"
              >
                <div className="min-w-0 space-y-1">
                  <p className="text-xs font-mono tabular-nums font-bold text-[#0066FF] dark:text-[#4096FF]">
                    {record.date}
                  </p>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs sm:text-sm font-mono tabular-nums text-[#191F28] dark:text-[#F3F4F6]">
                    <span>
                      <span className="font-sans text-[#6B7684] dark:text-[#9CA3AF] mr-1">
                        體重
                      </span>
                      <span className="font-bold">
                        {record.weightKg.toFixed(1)} kg
                      </span>
                    </span>
                    {record.skeletalMuscleKg !== undefined && (
                      <span>
                        <span className="font-sans text-[#6B7684] dark:text-[#9CA3AF] mr-1">
                          骨骼肌
                        </span>
                        <span className="font-bold">
                          {record.skeletalMuscleKg.toFixed(1)} kg
                        </span>
                      </span>
                    )}
                    {record.bodyFatPct !== undefined && (
                      <span>
                        <span className="font-sans text-[#6B7684] dark:text-[#9CA3AF] mr-1">
                          體脂
                        </span>
                        <span className="font-bold">
                          {record.bodyFatPct.toFixed(1)}%
                        </span>
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      setFormState({ open: true, editing: record })
                    }
                    aria-label={`編輯 ${record.date} 紀錄`}
                    className="p-2 rounded-lg bg-white dark:bg-[#22252E] hover:bg-[#EDF1F7] dark:hover:bg-[#2A2E39] text-[#4E5968] dark:text-[#9CA3AF] hover:text-[#191F28] dark:hover:text-[#F3F4F6] transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDeleteRecord(record.date)}
                    aria-label={`刪除 ${record.date} 紀錄`}
                    className="p-2 rounded-lg bg-white dark:bg-[#22252E] hover:bg-red-50 dark:hover:bg-red-500/15 text-[#6B7684] dark:text-[#9CA3AF] hover:text-red-600 dark:hover:text-red-400 transition-[transform,background-color,color] duration-150 active:scale-[0.97] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Add / Edit Body Metric Bottom Sheet */}
      <AnimatePresence>
        {formState.open && (
          <BodyMetricFormSheet
            key="body-metric-form-sheet"
            initialRecord={formState.editing}
            existingDates={records.map((r) => r.date)}
            onSave={(rec) => void handleSaveRecord(rec)}
            onClose={() => setFormState({ open: false, editing: null })}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
