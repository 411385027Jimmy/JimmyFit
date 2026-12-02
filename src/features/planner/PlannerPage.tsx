import { useEffect, useState } from 'react';
import { CalendarCheck, Camera, Dumbbell, Layers } from 'lucide-react';
import { EXERCISES } from '../../data/exercises';
import { getAllExercises, seedExercisesIfEmpty } from '../../db/indexedDb';
import type { Exercise } from '../../types/fitness';

export function PlannerPage() {
  const [exercises, setExercises] = useState<Exercise[]>([]);

  useEffect(() => {
    let active = true;
    async function init() {
      await seedExercisesIfEmpty(EXERCISES);
      const list = await getAllExercises();
      if (active) {
        setExercises(list);
      }
    }
    void init();
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 p-5 rounded-2xl bg-[#0c1220] border border-slate-800/80">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full text-xs font-mono bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
            <CalendarCheck className="w-3.5 h-3.5" />
            STAGE 1 PLACEHOLDER
          </div>
          <h2 className="text-xl font-bold text-white">今日課表與訓練執行</h2>
          <p className="text-sm text-slate-400">
            此模組將負責 AI 個人化課表編排、組數 / 重量 / RPE 紀錄與動作分析連動。
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs font-mono text-cyan-400 bg-cyan-500/10 border border-cyan-500/20 px-3 py-2 rounded-xl shrink-0">
          <Layers className="w-4 h-4" />
          <span>已載入動作庫：{exercises.length} 項</span>
        </div>
      </div>

      {/* Exercise Library Preview Grid */}
      <div className="space-y-3">
        <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-400">
          內建生物力學動作庫預覽 (IndexedDB)
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {exercises.map((ex) => (
            <div
              key={ex.id}
              className="p-4 rounded-2xl bg-[#0c1220] border border-slate-800/80 hover:border-cyan-500/40 transition-colors space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-center text-emerald-400 shrink-0">
                    <Dumbbell className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-sm font-semibold text-slate-100 leading-snug">
                      {ex.name}
                    </h4>
                    <p className="text-xs text-slate-400">{ex.muscleGroup}</p>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <span className="px-2 py-0.5 rounded-md text-[11px] font-mono bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
                  {ex.archetype}
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-mono bg-slate-900 text-cyan-300 border border-slate-800">
                  <Camera className="w-3 h-3" />
                  {ex.recommendedCameraAngle}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
