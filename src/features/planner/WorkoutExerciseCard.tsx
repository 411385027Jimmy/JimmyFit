import {
  Activity,
  Check,
  ChevronDown,
  ChevronUp,
  Plus,
  RefreshCw,
  Timer,
  Trash2,
} from 'lucide-react';
import type { WorkoutSet } from '../../types/fitness';
import { ExerciseDemoView } from './ExerciseDemoView';
import type { PlannedExerciseItem } from './types';

interface WorkoutExerciseCardProps {
  item: PlannedExerciseItem;
  index: number;
  isExpanded: boolean;
  onToggleExpand: () => void;
  onAnalyzePose: (exerciseId: string) => void;
  onReplaceExercise: () => void;
  onRemoveExercise: () => void;
  onUpdateSet: (setId: string, patch: Partial<WorkoutSet>) => void;
  onToggleSetComplete: (setId: string) => void;
  onAddSet: () => void;
  onDeleteSet: (setId: string) => void;
}

export function WorkoutExerciseCard({
  item,
  index,
  isExpanded,
  onToggleExpand,
  onAnalyzePose,
  onReplaceExercise,
  onRemoveExercise,
  onUpdateSet,
  onToggleSetComplete,
  onAddSet,
  onDeleteSet,
}: WorkoutExerciseCardProps) {
  const { exercise, sets, targetRepsRange, restSeconds } = item;
  const completedCount = sets.filter((s) => s.completed).length;
  const allDone = sets.length > 0 && completedCount === sets.length;

  return (
    <article
      className={`rounded-2xl bg-[#0c1220] border transition-colors overflow-hidden ${
        allDone
          ? 'border-emerald-500/40'
          : isExpanded
            ? 'border-cyan-500/40'
            : 'border-slate-800/90'
      }`}
    >
      {/* Card Header */}
      <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <button
          type="button"
          onClick={onToggleExpand}
          className="flex items-start sm:items-center gap-3 text-left flex-1 min-w-0 cursor-pointer"
        >
          <div
            className={`w-8 h-8 rounded-xl flex items-center justify-center text-xs font-mono font-bold shrink-0 border ${
              allDone
                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                : 'bg-slate-900 text-cyan-300 border-slate-700'
            }`}
          >
            {allDone ? <Check className="w-4 h-4" /> : index + 1}
          </div>
          <div className="min-w-0 flex-1">
            <h4 className="text-sm sm:text-base font-bold text-white truncate">
              {exercise.name}
            </h4>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400 mt-0.5">
              <span>{exercise.muscleGroup}</span>
              <span className="font-mono text-emerald-400">
                {completedCount}/{sets.length} 組 · {targetRepsRange} 下
              </span>
              <span className="inline-flex items-center gap-1 font-mono text-cyan-300">
                <Timer className="w-3 h-3" />
                休 {restSeconds}s
              </span>
            </div>
          </div>
        </button>

        {/* Action Buttons beside title */}
        <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
          <button
            type="button"
            onClick={() => onAnalyzePose(exercise.id)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300 border border-cyan-500/40 shadow-[0_0_12px_rgba(34,211,238,0.15)] transition-colors cursor-pointer"
          >
            <Activity className="w-3.5 h-3.5" />
            AI 檢測姿勢
          </button>

          <button
            type="button"
            onClick={onReplaceExercise}
            title="替換動作"
            aria-label={`替換 ${exercise.name}`}
            className="p-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-slate-200 border border-slate-800 cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onRemoveExercise}
            title="刪除動作"
            aria-label={`刪除 ${exercise.name}`}
            className="p-2 rounded-xl bg-slate-900 hover:bg-rose-500/15 text-slate-400 hover:text-rose-400 border border-slate-800 cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onToggleExpand}
            aria-label={isExpanded ? '收合動作卡片' : '展開動作卡片'}
            className="p-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800 cursor-pointer"
          >
            {isExpanded ? (
              <ChevronUp className="w-4 h-4" />
            ) : (
              <ChevronDown className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>

      {/* Expanded Body: Top Demo + Instructions, Bottom Interactive Set Table */}
      {isExpanded && (
        <div className="border-t border-slate-800/80 p-4 space-y-5 bg-[#090e1a]">
          {/* Top: Demo & Instructions */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <ExerciseDemoView exercise={exercise} />

            <div className="p-4 rounded-xl bg-[#0c1220] border border-slate-800/80 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono uppercase tracking-wider text-emerald-400">
                  動作要領提示
                </span>
                <span className="text-[11px] font-mono text-slate-400">
                  器材：{exercise.equipment}
                </span>
              </div>
              <ol className="space-y-2 text-xs sm:text-sm text-slate-300">
                {exercise.instructions.map((step, idx) => (
                  <li key={idx} className="flex items-start gap-2.5">
                    <span className="w-5 h-5 rounded-md bg-emerald-500/10 text-emerald-300 border border-emerald-500/20 font-mono text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                      {idx + 1}
                    </span>
                    <span className="leading-relaxed">{step}</span>
                  </li>
                ))}
              </ol>
            </div>
          </div>

          {/* Bottom: Interactive Set Log Table */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono uppercase tracking-wider text-slate-400">
                組數紀錄表（目標 {targetRepsRange} 下 · 組間休 {restSeconds}s）
              </span>
              <button
                type="button"
                onClick={onAddSet}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 text-emerald-300 border border-slate-700 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                新增一組
              </button>
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-800/90 bg-[#0c1220]">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 text-[11px] font-mono uppercase text-slate-400">
                    <th className="py-2.5 px-3">組別</th>
                    <th className="py-2.5 px-3">重量 (kg)</th>
                    <th className="py-2.5 px-3">次數 (reps)</th>
                    <th className="py-2.5 px-3 text-center">完成</th>
                    <th className="py-2.5 px-2 text-right">移除</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {sets.map((set) => (
                    <tr
                      key={set.id}
                      className={`transition-colors ${
                        set.completed ? 'bg-emerald-500/10' : 'hover:bg-slate-900/50'
                      }`}
                    >
                      <td className="py-2.5 px-3 font-mono text-xs font-bold text-slate-300">
                        SET {set.setNumber}
                      </td>
                      <td className="py-2 px-3">
                        <input
                          type="number"
                          min={0}
                          step={2.5}
                          aria-label={`第 ${set.setNumber} 組重量`}
                          value={set.weightKg}
                          onChange={(e) =>
                            onUpdateSet(set.id, {
                              weightKg: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                          className="w-20 sm:w-24 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-sm font-mono text-white focus:outline-none focus:border-cyan-400"
                        />
                      </td>
                      <td className="py-2 px-3">
                        <input
                          type="number"
                          min={1}
                          step={1}
                          aria-label={`第 ${set.setNumber} 組次數`}
                          value={set.reps}
                          onChange={(e) =>
                            onUpdateSet(set.id, {
                              reps: Math.max(1, Number(e.target.value) || 1),
                            })
                          }
                          className="w-16 sm:w-20 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-sm font-mono text-white focus:outline-none focus:border-cyan-400"
                        />
                      </td>
                      <td className="py-2 px-3 text-center">
                        <button
                          type="button"
                          onClick={() => onToggleSetComplete(set.id)}
                          aria-label={
                            set.completed
                              ? `取消完成第 ${set.setNumber} 組`
                              : `完成第 ${set.setNumber} 組並啟動休息計時`
                          }
                          className={`inline-flex items-center justify-center w-8 h-8 rounded-lg border transition-all cursor-pointer ${
                            set.completed
                              ? 'bg-emerald-400 text-slate-950 border-emerald-300 shadow-[0_0_12px_rgba(16,185,129,0.4)]'
                              : 'bg-slate-900 text-slate-400 border-slate-700 hover:border-emerald-400/60 hover:text-emerald-300'
                          }`}
                        >
                          <Check className="w-4 h-4" />
                        </button>
                      </td>
                      <td className="py-2 px-2 text-right">
                        <button
                          type="button"
                          disabled={sets.length <= 1}
                          onClick={() => onDeleteSet(set.id)}
                          aria-label={`刪除第 ${set.setNumber} 組`}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 disabled:opacity-30 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </article>
  );
}
