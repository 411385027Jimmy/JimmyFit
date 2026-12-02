import { BarChart3, Clock, FileCheck2 } from 'lucide-react';

export function HistoryPage() {
  return (
    <div className="space-y-6">
      <div className="p-5 rounded-2xl bg-[#0c1220] border border-slate-800/80 space-y-2">
        <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full text-xs font-mono bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
          <BarChart3 className="w-3.5 h-3.5" />
          STAGE 1 PLACEHOLDER
        </div>
        <h2 className="text-xl font-bold text-white">歷史紀錄與分析報表</h2>
        <p className="text-sm text-slate-400">
          此模組將彙整本地 IndexedDB 中的訓練日誌（WorkoutLog）與動作分析報告（FormAnalysisReport），追蹤長期負荷與技術進步曲線。
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="p-6 rounded-2xl bg-[#0c1220] border border-slate-800/80 flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 shrink-0">
            <Clock className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-mono uppercase text-slate-400">
              訓練日誌 (Workout Logs)
            </p>
            <p className="text-lg font-bold text-white">0 筆紀錄</p>
          </div>
        </div>

        <div className="p-6 rounded-2xl bg-[#0c1220] border border-slate-800/80 flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center text-cyan-400 shrink-0">
            <FileCheck2 className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-mono uppercase text-slate-400">
              生物力學報告 (Analysis Reports)
            </p>
            <p className="text-lg font-bold text-white">0 份報告</p>
          </div>
        </div>
      </div>
    </div>
  );
}
