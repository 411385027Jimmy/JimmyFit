import { Camera, Dumbbell, Target } from 'lucide-react';
import type { Exercise } from '../../types/fitness';

interface ExerciseDemoViewProps {
  exercise: Exercise;
}

/**
 * 離線或圖片載入失敗時的簡潔備援資訊卡（已移除火柴人 SVG）
 */
export function ExerciseDemoView({ exercise }: ExerciseDemoViewProps) {
  const firstCue =
    exercise.instructions[0] ?? '保持核心穩定與動作全程受控，專注目標肌群發力。';

  return (
    <div className="rounded-xl bg-[#0F1115] border border-white/10 p-4 flex flex-col justify-between gap-3.5 min-h-[196px]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium bg-emerald-500/15 text-emerald-400 border border-emerald-500/25">
          <Target className="w-3.5 h-3.5" />
          {exercise.muscleGroup}
        </span>

        <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg text-[11px] bg-white/[0.05] text-zinc-300 border border-white/10">
          <Camera className="w-3 h-3 text-emerald-400" />
          建議機位：{exercise.recommendedCameraAngle}
        </span>
      </div>

      <div className="space-y-1.5">
        <p className="text-xs font-medium text-zinc-400 flex items-center gap-1.5">
          <Dumbbell className="w-3.5 h-3.5 text-zinc-400" />
          使用器材：{exercise.equipment}
        </p>
        <p className="text-sm text-zinc-200 leading-relaxed">{firstCue}</p>
      </div>

      <p className="text-[11px] text-zinc-500">
        示範圖片暫時無法載入（離線模式），請參考右側完整動作要領。
      </p>
    </div>
  );
}
