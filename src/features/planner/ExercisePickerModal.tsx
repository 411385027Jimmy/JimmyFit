import { useMemo, useState } from 'react';
import { Dumbbell, Search, X } from 'lucide-react';
import type { Exercise } from '../../types/fitness';

interface ExercisePickerModalProps {
  mode: 'add' | 'replace';
  exercises: Exercise[];
  excludedIds: string[];
  onSelect: (exercise: Exercise) => void;
  onClose: () => void;
}

const MUSCLE_FILTERS = ['全部', '胸', '背', '腿', '肩', '手'] as const;

export function ExercisePickerModal({
  mode,
  exercises,
  excludedIds,
  onSelect,
  onClose,
}: ExercisePickerModalProps) {
  const [query, setQuery] = useState('');
  const [muscleFilter, setMuscleFilter] =
    useState<(typeof MUSCLE_FILTERS)[number]>('全部');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return exercises.filter((ex) => {
      if (excludedIds.includes(ex.id)) return false;
      if (muscleFilter !== '全部') {
        const mg = ex.muscleGroup;
        if (muscleFilter === '腿') {
          if (
            !mg.includes('腿') &&
            !mg.includes('股') &&
            !mg.includes('臀') &&
            !mg.includes('膕')
          ) {
            return false;
          }
        } else if (muscleFilter === '手') {
          if (!mg.includes('二頭') && !mg.includes('三頭') && !mg.includes('肱')) {
            return false;
          }
        } else if (!mg.includes(muscleFilter)) {
          return false;
        }
      }
      if (!q) return true;
      return (
        ex.name.toLowerCase().includes(q) ||
        ex.muscleGroup.toLowerCase().includes(q) ||
        ex.equipment.toLowerCase().includes(q)
      );
    });
  }, [exercises, excludedIds, muscleFilter, query]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={mode === 'add' ? '新增訓練動作' : '替換訓練動作'}
    >
      <div className="w-full sm:max-w-xl max-h-[85vh] flex flex-col rounded-t-2xl sm:rounded-2xl bg-[#0c1220] border border-slate-800 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
          <div>
            <h3 className="text-base font-bold text-white">
              {mode === 'add' ? '新增動作至今日課表' : '替換此訓練動作'}
            </h3>
            <p className="text-xs text-slate-400">
              從內建動作庫挑選合適的重訓或徒手動作
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="關閉動作選擇視窗"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Search & Filter */}
        <div className="p-4 space-y-3 border-b border-slate-800/80 bg-[#090e1a]">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜尋動作名稱、肌群或器材..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-500"
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {MUSCLE_FILTERS.map((filter) => (
              <button
                key={filter}
                type="button"
                onClick={() => setMuscleFilter(filter)}
                className={`px-3 py-1 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                  muscleFilter === filter
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                    : 'bg-slate-900 text-slate-400 border border-slate-800 hover:text-slate-200'
                }`}
              >
                {filter}
              </button>
            ))}
          </div>
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          {filtered.length === 0 ? (
            <p className="text-center text-sm text-slate-500 py-8">
              找不到符合條件的動作
            </p>
          ) : (
            filtered.map((ex) => (
              <button
                key={ex.id}
                type="button"
                onClick={() => onSelect(ex)}
                className="w-full text-left p-3 rounded-xl bg-slate-900/70 hover:bg-slate-800/80 border border-slate-800 hover:border-cyan-500/40 transition-colors flex items-center justify-between gap-3 cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-lg bg-slate-950 border border-slate-800 flex items-center justify-center text-emerald-400 shrink-0">
                    <Dumbbell className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-100 truncate">
                      {ex.name}
                    </p>
                    <p className="text-xs text-slate-400 truncate">
                      {ex.muscleGroup} · {ex.equipment}
                    </p>
                  </div>
                </div>
                <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-cyan-500/10 text-cyan-300 border border-cyan-500/20 shrink-0">
                  {ex.archetype}
                </span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
