import { Activity, Cpu, ScanLine, Video } from 'lucide-react';

export function AnalyzerPage() {
  return (
    <div className="space-y-6">
      <div className="p-5 rounded-2xl bg-[#0c1220] border border-slate-800/80 space-y-2">
        <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full text-xs font-mono bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
          <Activity className="w-3.5 h-3.5" />
          STAGE 1 PLACEHOLDER
        </div>
        <h2 className="text-xl font-bold text-white">AI 影像生物力學分析</h2>
        <p className="text-sm text-slate-400">
          此模組將整合 <code className="text-cyan-300 font-mono">@mediapipe/tasks-vision</code> 進行骨架姿態估計、關節角度運算與關鍵影格診斷報告生成。
        </p>
      </div>

      {/* Skeleton Readiness Placeholder */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 p-8 rounded-2xl bg-[#0c1220] border border-dashed border-slate-700 flex flex-col items-center justify-center text-center min-h-[280px] space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center text-cyan-400">
            <Video className="w-6 h-6" />
          </div>
          <h3 className="text-base font-semibold text-slate-200">
            影像分析視窗預留區
          </h3>
          <p className="text-xs text-slate-400 max-w-md">
            後續階段將支援本地影片上傳與即時攝影機骨架疊加渲染，並輸出逐影格時間軸標記。
          </p>
        </div>

        <div className="p-5 rounded-2xl bg-[#0c1220] border border-slate-800/80 space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono uppercase tracking-wider text-slate-400">
              診斷指標面板預留區
            </span>
            <ScanLine className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="space-y-2.5">
            {['軀幹前傾角', '關節活動度 (ROM)', '左右對稱性'].map((label) => (
              <div
                key={label}
                className="p-3 rounded-xl bg-slate-900/80 border border-slate-800 flex items-center justify-between"
              >
                <span className="text-sm text-slate-300">{label}</span>
                <span className="text-xs font-mono text-slate-500 flex items-center gap-1">
                  <Cpu className="w-3.5 h-3.5" />
                  PENDING
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
