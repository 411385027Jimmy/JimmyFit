import { useEffect } from 'react';
import { motion } from 'framer-motion';
import { Minus, Plus, SkipForward, Timer } from 'lucide-react';
import { SHEET_SPRING } from '../../lib/motion';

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
    <motion.div
      initial={{ y: 80, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      exit={{ y: 80, opacity: 0 }}
      transition={SHEET_SPRING}
      style={{ willChange: 'transform, opacity' }}
      role="status"
      aria-live="polite"
      className="fixed bottom-24 md:bottom-6 right-4 left-4 md:left-auto md:w-96 z-40 rounded-[28px] bg-[#191F28] dark:bg-[#22252E] text-white shadow-[0_16px_48px_rgba(0,0,0,0.32)] p-5 space-y-3.5"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-full bg-[#0066FF] flex items-center justify-center text-white shrink-0">
            <Timer className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-bold tracking-wide text-blue-300">
              組間休息
            </p>
            <p className="text-xs font-semibold text-slate-300 truncate">
              {exerciseName}
            </p>
          </div>
        </div>
        <span className="text-3xl font-mono font-extrabold tabular-nums text-white shrink-0">
          {formatTime(remainingSeconds)}
        </span>
      </div>

      {/* Progress Bar */}
      <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden">
        <div
          className="h-full rounded-full bg-[#0066FF] transition-all duration-300"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* Quick Controls */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onAdjust(-15)}
            className="inline-flex items-center gap-1 px-3.5 py-2 rounded-full text-xs font-mono tabular-nums font-bold bg-white/10 hover:bg-white/20 text-white transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer"
          >
            <Minus className="w-3.5 h-3.5" />
            15s
          </button>
          <button
            type="button"
            onClick={() => onAdjust(15)}
            className="inline-flex items-center gap-1 px-3.5 py-2 rounded-full text-xs font-mono tabular-nums font-bold bg-white/10 hover:bg-white/20 text-white transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            15s
          </button>
        </div>

        <button
          type="button"
          onClick={onSkip}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold bg-[#0066FF] hover:bg-[#0052CC] text-white transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer"
        >
          <SkipForward className="w-3.5 h-3.5" />
          跳過休息
        </button>
      </div>
    </motion.div>
  );
}
