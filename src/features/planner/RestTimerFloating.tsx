import { useEffect } from 'react';
import { Minus, Plus, SkipForward, Timer } from 'lucide-react';

interface RestTimerFloatingProps {
  remainingSeconds: number;
  totalSeconds: number;
  exerciseName: string;
  onAdjust: (deltaSeconds: number) => void;
  onSkip: () => void;
  onTick: () => void;
}

function formatTime(seconds: number): string {
  const clamped = Math.max(0, seconds);
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function RestTimerFloating({
  remainingSeconds,
  totalSeconds,
  exerciseName,
  onAdjust,
  onSkip,
  onTick,
}: RestTimerFloatingProps) {
  useEffect(() => {
    if (remainingSeconds <= 0) return;
    const timerId = window.setInterval(() => {
      onTick();
    }, 1000);
    return () => window.clearInterval(timerId);
  }, [remainingSeconds, onTick]);

  const progressPct =
    totalSeconds > 0
      ? Math.min(100, Math.max(0, (remainingSeconds / totalSeconds) * 100))
      : 0;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-20 md:bottom-6 right-4 left-4 md:left-auto md:w-96 z-40 rounded-2xl bg-[#0c1426]/95 backdrop-blur-md border border-cyan-500/40 shadow-[0_12px_40px_rgba(6,182,212,0.22)] p-4 space-y-3"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-400 shrink-0">
            <Timer className="w-5 h-5 animate-pulse" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-mono uppercase tracking-wider text-cyan-300">
              組間休息倒數
            </p>
            <p className="text-xs text-slate-300 truncate">{exerciseName}</p>
          </div>
        </div>
        <span className="text-2xl font-mono font-bold tabular-nums text-white shrink-0">
          {formatTime(remainingSeconds)}
        </span>
      </div>

      {/* Progress Bar */}
      <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
        <div
          className="h-full bg-gradient-to-r from-emerald-400 to-cyan-400 transition-all duration-300"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* Quick Controls */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onAdjust(-15)}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-mono bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 cursor-pointer"
          >
            <Minus className="w-3.5 h-3.5" />
            15s
          </button>
          <button
            type="button"
            onClick={() => onAdjust(15)}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-mono bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            15s
          </button>
        </div>

        <button
          type="button"
          onClick={onSkip}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/30 cursor-pointer"
        >
          <SkipForward className="w-3.5 h-3.5" />
          跳過休息
        </button>
      </div>
    </div>
  );
}
