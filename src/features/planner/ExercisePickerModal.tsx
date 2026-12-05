import { useMemo, useState } from 'react';
import { Dumbbell, RefreshCw, Search, X } from 'lucide-react';
import { BottomSheetFrame } from '../../components/BottomSheet';
import type { Exercise } from '../../types/fitness';

interface ExercisePickerModalProps {
  mode: 'add' | 'replace';
  exercises: Exercise[];
  excludedIds: string[];
  /** 替換模式時傳入當前動作，自動啟用同肌群智慧推薦 */
  currentExercise?: Exercise;
  /** 可選預設肌群篩選（例如從恢復熱圖點擊指定部位） */
  initialMuscleFilter?: MuscleFilter;
  onSelect: (exercise: Exercise) => void;
  onClose: () => void;
}

const MUSCLE_FILTERS = ['全部', '胸', '背', '腿', '肩', '手', '核心'] as const;
type MuscleFilter = (typeof MUSCLE_FILTERS)[number];

const EQUIPMENT_FILTERS = [
  '全部器材',
  '槓鈴',
  '啞鈴',
  '器械/滑輪',
  '徒手',
] as const;
type EquipmentFilter = (typeof EQUIPMENT_FILTERS)[number];

function detectPrimaryMuscleCategory(muscleGroup: string): MuscleFilter {
  if (muscleGroup.includes('胸')) return '胸';
  if (muscleGroup.includes('背')) return '背';
  if (
    muscleGroup.includes('腿') ||
    muscleGroup.includes('股') ||
    muscleGroup.includes('臀') ||
    muscleGroup.includes('膕')
  ) {
    return '腿';
  }
  if (muscleGroup.includes('肩') || muscleGroup.includes('三角')) return '肩';
  if (
    muscleGroup.includes('手') ||
    muscleGroup.includes('二頭') ||
    muscleGroup.includes('三頭') ||
    muscleGroup.includes('肱')
  ) {
    return '手';
  }
  if (muscleGroup.includes('核心') || muscleGroup.includes('腹')) return '核心';
  return '全部';
}

function matchesEquipment(equipment: string, filter: EquipmentFilter): boolean {
  if (filter === '全部器材') return true;
  if (filter === '槓鈴') return equipment.includes('槓鈴');
  if (filter === '啞鈴') return equipment.includes('啞鈴');
  if (filter === '器械/滑輪') {
    return (
      equipment.includes('器械') ||
      equipment.includes('滑輪') ||
      equipment.includes('固定')
    );
  }
  if (filter === '徒手') {
    return (
      equipment.includes('徒手') ||
      equipment.includes('單槓') ||
      equipment.includes('雙槓')
    );
  }
  return true;
}

export function ExercisePickerModal({
  mode,
  exercises,
  excludedIds,
  currentExercise,
  initialMuscleFilter,
  onSelect,
  onClose,
}: ExercisePickerModalProps) {
  const defaultMuscle: MuscleFilter =
    initialMuscleFilter ??
    (mode === 'replace' && currentExercise
      ? detectPrimaryMuscleCategory(currentExercise.muscleGroup)
      : '全部');

  const [query, setQuery] = useState('');
  const [muscleFilter, setMuscleFilter] = useState<MuscleFilter>(defaultMuscle);
  const [equipmentFilter, setEquipmentFilter] =
    useState<EquipmentFilter>('全部器材');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return exercises.filter((ex) => {
      if (excludedIds.includes(ex.id)) return false;

      if (muscleFilter !== '全部') {
        const primary = detectPrimaryMuscleCategory(ex.muscleGroup);
        if (primary !== muscleFilter) return false;
      }

      if (!matchesEquipment(ex.equipment, equipmentFilter)) {
        return false;
      }

      if (!q) return true;
      return (
        ex.name.toLowerCase().includes(q) ||
        ex.muscleGroup.toLowerCase().includes(q) ||
        ex.equipment.toLowerCase().includes(q)
      );
    });
  }, [exercises, excludedIds, muscleFilter, equipmentFilter, query]);

  return (
    <BottomSheetFrame
      onClose={onClose}
      ariaLabel={mode === 'add' ? '新增訓練動作' : '同肌群智慧替換'}
      maxWidthClass="sm:max-w-xl"
    >
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-4 border-b border-[#E5E8EB] dark:border-white/[0.08]">
        <div className="min-w-0 pr-2">
          <h3 className="text-base font-bold text-[#191F28] dark:text-[#F3F4F6] flex items-center gap-2">
            {mode === 'replace' && (
              <RefreshCw className="w-4 h-4 text-[#0066FF] dark:text-[#4096FF] shrink-0" />
            )}
            {mode === 'add' ? '新增動作至今日課表' : '同肌群智慧替換'}
          </h3>
          <p className="text-xs text-[#6B7684] dark:text-[#9CA3AF] truncate mt-0.5">
            {mode === 'replace' && currentExercise
              ? `已自動篩選「${defaultMuscle}」同肌群動作，替換後將保留原定組數`
              : `共 ${exercises.length} 項動作，支援依肌群與器材快速篩選`}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="關閉動作選擇視窗"
          className="p-1.5 rounded-lg text-[#6B7684] dark:text-[#9CA3AF] hover:text-[#191F28] dark:hover:text-[#F3F4F6] hover:bg-[#F4F6F8] dark:hover:bg-white/[0.06] transition-transform duration-150 active:scale-[0.97] cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Search & Filters */}
      <div className="p-4 space-y-3 border-b border-[#E5E8EB] dark:border-white/[0.08] bg-[#F4F6F8] dark:bg-[#13151B]">
        <div className="relative">
          <Search className="w-4 h-4 text-[#8B95A1] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜尋動作名稱、肌群或器材..."
            className="w-full pl-9 pr-3 py-2 rounded-lg bg-white dark:bg-[#22252E] border border-[#D1D6DB] dark:border-white/10 text-sm text-[#191F28] dark:text-[#F3F4F6] placeholder-[#8B95A1] focus:outline-none focus:border-[#0066FF] dark:focus:border-[#1677FF]"
          />
        </div>

        {/* Muscle Group Chips */}
        <div className="flex flex-wrap gap-1.5">
          {MUSCLE_FILTERS.map((filter) => (
            <button
              key={filter}
              type="button"
              onClick={() => setMuscleFilter(filter)}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition-[transform,background-color,color,border-color] duration-150 active:scale-[0.97] cursor-pointer border ${
                muscleFilter === filter
                  ? 'bg-[#191F28] dark:bg-[#1677FF] text-white border-[#191F28] dark:border-[#1677FF]'
                  : 'bg-white dark:bg-[#22252E] text-[#4E5968] dark:text-[#9CA3AF] border-[#E5E8EB] dark:border-transparent hover:text-[#191F28] dark:hover:text-[#F3F4F6]'
              }`}
            >
              {filter}
            </button>
          ))}
        </div>

        {/* Equipment Chips */}
        <div className="flex flex-wrap gap-1.5">
          {EQUIPMENT_FILTERS.map((eq) => (
            <button
              key={eq}
              type="button"
              onClick={() => setEquipmentFilter(eq)}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-[transform,background-color,color,border-color] duration-150 active:scale-[0.97] cursor-pointer border ${
                equipmentFilter === eq
                  ? 'bg-[#EFF6FF] dark:bg-[#1677FF]/20 text-[#0066FF] dark:text-[#4096FF] border-[#BFDBFE] dark:border-[#1677FF]/40'
                  : 'bg-transparent text-[#6B7684] dark:text-[#9CA3AF] border-[#E5E8EB] dark:border-white/10 hover:text-[#191F28] dark:hover:text-[#F3F4F6]'
              }`}
            >
              {eq}
            </button>
          ))}
        </div>
      </div>

      {/* Exercise List */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2 bg-white dark:bg-[#181A20]">
        {filtered.length === 0 ? (
          <p className="text-center text-sm text-[#6B7684] dark:text-[#9CA3AF] py-8">
            找不到符合條件的動作，請嘗試切換器材或肌群篩選
          </p>
        ) : (
          filtered.map((ex) => (
            <button
              key={ex.id}
              type="button"
              onClick={() => onSelect(ex)}
              className="w-full text-left p-2.5 rounded-xl bg-[#F4F6F8] dark:bg-[#22252E] hover:bg-[#EFF6FF] dark:hover:bg-[#1677FF]/15 transition-[transform,background-color] duration-150 active:scale-[0.97] flex items-center justify-between gap-3 cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                {ex.demoImages?.[0] ? (
                  <img
                    src={ex.demoImages[0]}
                    alt={ex.name}
                    loading="lazy"
                    className="w-11 h-11 rounded-lg object-cover bg-white dark:bg-[#0D0E12] shrink-0"
                  />
                ) : (
                  <div className="w-11 h-11 rounded-lg bg-white dark:bg-[#181A20] flex items-center justify-center text-[#0066FF] dark:text-[#4096FF] shrink-0">
                    <Dumbbell className="w-4 h-4" />
                  </div>
                )}
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#191F28] dark:text-[#F3F4F6] truncate">
                    {ex.name}
                  </p>
                  <p className="text-xs text-[#6B7684] dark:text-[#9CA3AF] truncate mt-0.5">
                    {ex.muscleGroup} · {ex.equipment}
                  </p>
                </div>
              </div>
              <span className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-white dark:bg-[#181A20] text-[#0066FF] dark:text-[#4096FF] shrink-0">
                {mode === 'replace' ? '替換' : '加入'}
              </span>
            </button>
          ))
        )}
      </div>
    </BottomSheetFrame>
  );
}
