import { useEffect, useState } from 'react';
import { Camera, Pause, Play } from 'lucide-react';
import type { Exercise } from '../../types/fitness';
import { ExerciseDemoView } from './ExerciseDemoView';

interface ExerciseDemoPlayerProps {
  exercise: Exercise;
}

const FRAME_LABELS: [string, string] = ['起始位置', '頂峰收縮'];
const AUTO_SWITCH_MS = 800;

export function ExerciseDemoPlayer({ exercise }: ExerciseDemoPlayerProps) {
  const demoImages = exercise.demoImages;
  const [activeFrame, setActiveFrame] = useState<0 | 1>(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [hasImageError, setHasImageError] = useState(false);

  // 切換動作時重設播放器狀態
  useEffect(() => {
    setActiveFrame(0);
    setIsPlaying(true);
    setHasImageError(false);
  }, [exercise.id, demoImages?.[0], demoImages?.[1]]);

  // 每 800ms 自動輪播 0.jpg 與 1.jpg
  useEffect(() => {
    if (!demoImages || hasImageError || !isPlaying) return;
    const timer = window.setInterval(() => {
      setActiveFrame((prev) => (prev === 0 ? 1 : 0));
    }, AUTO_SWITCH_MS);
    return () => window.clearInterval(timer);
  }, [demoImages, hasImageError, isPlaying]);

  // 離線、無圖片設定或圖片載入失敗時，自動 Fallback 回 SVG 動作動畫
  if (!demoImages || hasImageError) {
    return <ExerciseDemoView exercise={exercise} />;
  }

  const handleManualSelect = (frame: 0 | 1) => {
    setIsPlaying(false);
    setActiveFrame(frame);
  };

  return (
    <div className="relative rounded-xl bg-[#0F1115] border border-white/10 overflow-hidden select-none">
      {/* Top Overlay: Recommended Angle & Play/Pause */}
      <div className="absolute top-2.5 inset-x-2.5 flex items-center justify-between gap-2 z-10 pointer-events-none">
        <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-[11px] bg-black/60 backdrop-blur-sm text-zinc-200 border border-white/10">
          <Camera className="w-3 h-3 text-emerald-400" />
          建議機位：{exercise.recommendedCameraAngle}
        </span>

        <button
          type="button"
          onClick={() => setIsPlaying((prev) => !prev)}
          aria-label={isPlaying ? '暫停動作輪播' : '播放動作輪播'}
          className="pointer-events-auto inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium bg-black/60 backdrop-blur-sm text-zinc-200 hover:text-white border border-white/10 transition-colors cursor-pointer"
        >
          {isPlaying ? (
            <>
              <Pause className="w-3 h-3 text-emerald-400" />
              暫停
            </>
          ) : (
            <>
              <Play className="w-3 h-3 text-emerald-400 fill-current" />
              播放
            </>
          )}
        </button>
      </div>

      {/* Dual-Frame Image Stage (click to pause/play) */}
      <button
        type="button"
        onClick={() => setIsPlaying((prev) => !prev)}
        aria-label={`${exercise.name} ${FRAME_LABELS[activeFrame]}（點擊切換播放狀態）`}
        className="relative w-full h-48 sm:h-52 bg-black block cursor-pointer overflow-hidden"
      >
        <img
          src={demoImages[0]}
          alt={`${exercise.name} - ${FRAME_LABELS[0]}`}
          onError={() => setHasImageError(true)}
          className={`absolute inset-0 w-full h-full object-contain transition-opacity duration-200 ${
            activeFrame === 0 ? 'opacity-100' : 'opacity-0'
          }`}
        />
        <img
          src={demoImages[1]}
          alt={`${exercise.name} - ${FRAME_LABELS[1]}`}
          onError={() => setHasImageError(true)}
          className={`absolute inset-0 w-full h-full object-contain transition-opacity duration-200 ${
            activeFrame === 1 ? 'opacity-100' : 'opacity-0'
          }`}
        />
      </button>

      {/* Bottom Controls: Phase Label & Manual Frame Toggle */}
      <div className="px-3 py-2 bg-[#161920] border-t border-white/10 flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-200">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
          {FRAME_LABELS[activeFrame]}
        </span>

        <div className="inline-flex items-center gap-1 bg-[#0F1115] p-0.5 rounded-lg border border-white/10">
          {([0, 1] as const).map((idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => handleManualSelect(idx)}
              className={`px-2 py-0.5 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                activeFrame === idx
                  ? 'bg-emerald-500/15 text-emerald-400'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {FRAME_LABELS[idx]}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
