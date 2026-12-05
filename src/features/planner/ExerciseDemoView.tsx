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
    <div className="rounded-xl bg-[#F4F6F8] dark:bg-[#181A20] p-4 flex flex-col justify-between gap-3.5 min-h-[196px]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold bg-[#EFF6FF] dark:bg-[#1677FF]/20 text-[#0066FF] dark:text-[#4096FF]">
          <Target className="w-3.5 h-3.5" />
          {exercise.muscleGroup}
        </span>

        <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-[11px] font-medium bg-white dark:bg-[#22252E] text-[#4E5968] dark:text-[#9CA3AF]">
          <Camera className="w-3 h-3 text-[#0066FF] dark:text-[#4096FF]" />
          建議機位：{exercise.recommendedCameraAngle}
        </span>
      </div>

      <div className="space-y-1.5">
        <p className="text-xs font-medium text-[#6B7684] dark:text-[#9CA3AF] flex items-center gap-1.5">
          <Dumbbell className="w-3.5 h-3.5" />
          使用器材：{exercise.equipment}
        </p>
        <p className="text-sm text-[#191F28] dark:text-[#F3F4F6] leading-relaxed">
          {firstCue}
        </p>
      </div>

      <p className="text-[11px] text-[#8B95A1]">
        示範圖片暫時無法載入（離線模式），請參考右側完整動作要領。
      </p>
    </div>
  );
}
