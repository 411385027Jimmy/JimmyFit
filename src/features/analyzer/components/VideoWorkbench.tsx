import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
} from 'react';
import {
  Camera,
  Eraser,
  Eye,
  EyeOff,
  Pause,
  PenTool,
  Play,
  SkipBack,
  SkipForward,
  Square,
  Undo2,
  Upload,
  Video,
} from 'lucide-react';
import type { MovementArchetype, TimelineSegment } from '../../../types/fitness';
import {
  getFrameAngleOverlays,
  type PoseLandmark,
} from '../../../utils/biomechanics';
import {
  renderAnalyzerOverlay,
  type DrawingStroke,
} from '../canvasRenderer';

const PLAYBACK_RATES = [0.25, 0.5, 1, 2] as const;
const PEN_COLORS = ['#22d3ee', '#f97316', '#facc15', '#f43f5e'] as const;

export interface VideoWorkbenchProps {
  videoRef: RefObject<HTMLVideoElement | null>;
  videoUrl: string | null;
  videoFileName: string | null;
  archetype: MovementArchetype;
  fps: number;
  currentFrame: number;
  totalFrames: number;
  duration: number;
  isPlaying: boolean;
  playbackRate: number;
  currentLandmarks: PoseLandmark[] | null;
  currentWorldLandmarks?: PoseLandmark[] | null;
  timelineSegments: TimelineSegment[];
  evidenceFrames: number[];
  showSkeleton: boolean;
  isDrawingMode: boolean;
  strokes: DrawingStroke[];
  isAnalyzing: boolean;
  analysisProgress: number;
  onVideoSelected: (url: string, fileName: string) => void;
  onLoadedMetadata: () => void;
  onTimeUpdate: () => void;
  onPlayStateChange: (playing: boolean) => void;
  onTogglePlay: () => void;
  onStepFrame: (delta: number) => void;
  onSeekFrame: (frame: number) => void;
  onPlaybackRateChange: (rate: number) => void;
  onToggleSkeleton: () => void;
  onToggleDrawingMode: () => void;
  onStrokesChange: (strokes: DrawingStroke[]) => void;
}

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00.00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  const cs = Math.floor((seconds % 1) * 100);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

export function VideoWorkbench({
  videoRef,
  videoUrl,
  videoFileName,
  archetype,
  fps,
  currentFrame,
  totalFrames,
  duration,
  isPlaying,
  playbackRate,
  currentLandmarks,
  currentWorldLandmarks,
  timelineSegments,
  evidenceFrames,
  showSkeleton,
  isDrawingMode,
  strokes,
  isAnalyzing,
  analysisProgress,
  onVideoSelected,
  onLoadedMetadata,
  onTimeUpdate,
  onPlayStateChange,
  onTogglePlay,
  onStepFrame,
  onSeekFrame,
  onPlaybackRateChange,
  onToggleSkeleton,
  onToggleDrawingMode,
  onStrokesChange,
}: VideoWorkbenchProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const timelineRef = useRef<HTMLDivElement | null>(null);
  const liveVideoRef = useRef<HTMLVideoElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);

  const [penColor, setPenColor] = useState<string>(PEN_COLORS[1]);
  const [activeStroke, setActiveStroke] = useState<DrawingStroke | null>(null);
  const [isScrubbing, setIsScrubbing] = useState(false);

  // 相機錄影狀態
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [cameraError, setCameraError] = useState<string | null>(null);

  // 錄影計時器
  useEffect(() => {
    if (!isRecording) return;
    const timer = window.setInterval(() => {
      setRecordSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isRecording]);

  // 元件卸載時釋放相機串流
  useEffect(() => {
    return () => {
      mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  // 同步 Canvas 尺寸與繪製骨架、量角器、手繪圖層
  useEffect(() => {
    const videoEl = videoRef.current;
    const canvasEl = canvasRef.current;
    if (!videoEl || !canvasEl || !videoUrl) return;

    const redraw = () => {
      const rect = videoEl.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;

      const dpr = window.devicePixelRatio || 1;
      const targetW = Math.round(rect.width * dpr);
      const targetH = Math.round(rect.height * dpr);

      if (canvasEl.width !== targetW || canvasEl.height !== targetH) {
        canvasEl.width = targetW;
        canvasEl.height = targetH;
      }

      const ctx = canvasEl.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const angleOverlays =
        showSkeleton && currentLandmarks
          ? getFrameAngleOverlays(
              currentLandmarks,
              archetype,
              currentWorldLandmarks,
            )
          : [];

      const allStrokes = activeStroke ? [...strokes, activeStroke] : strokes;

      renderAnalyzerOverlay(ctx, rect.width, rect.height, {
        landmarks: currentLandmarks,
        angleOverlays,
        showSkeleton,
        strokes: allStrokes,
      });
    };

    redraw();

    const observer = new ResizeObserver(redraw);
    observer.observe(videoEl);
    return () => observer.disconnect();
  }, [
    videoRef,
    videoUrl,
    currentLandmarks,
    currentWorldLandmarks,
    archetype,
    showSkeleton,
    strokes,
    activeStroke,
    currentFrame,
  ]);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCameraError(null);
    const url = URL.createObjectURL(file);
    onVideoSelected(url, file.name);
    e.target.value = '';
  };

  const handleStartCamera = async () => {
    setCameraError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('此瀏覽器不支援相機存取，請改用本地影片上傳。');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'environment',
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });

      mediaStreamRef.current = stream;
      recordedChunksRef.current = [];
      setRecordSeconds(0);
      setIsRecording(true);

      // 等待 liveVideoRef 掛載後綁定串流
      window.requestAnimationFrame(() => {
        if (liveVideoRef.current) {
          liveVideoRef.current.srcObject = stream;
          liveVideoRef.current.play().catch(() => {});
        }
      });

      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
        ? 'video/webm;codecs=vp9'
        : MediaRecorder.isTypeSupported('video/webm')
          ? 'video/webm'
          : '';

      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          recordedChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        const blob = new Blob(recordedChunksRef.current, {
          type: mimeType || 'video/webm',
        });
        const url = URL.createObjectURL(blob);
        const timestamp = new Date().toTimeString().slice(0, 8).replace(/:/g, '');
        onVideoSelected(url, `camera-capture-${timestamp}.webm`);
        stream.getTracks().forEach((t) => t.stop());
        mediaStreamRef.current = null;
        setIsRecording(false);
      };

      mediaRecorderRef.current = recorder;
      recorder.start(250);
    } catch {
      setCameraError('無法開啟攝影機，請確認瀏覽器相機權限或改用本地影片上傳。');
      setIsRecording(false);
    }
  };

  const handleStopCamera = () => {
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state !== 'inactive'
    ) {
      mediaRecorderRef.current.stop();
    } else {
      mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
      setIsRecording(false);
    }
  };

  // 手繪標註指標事件
  const getNormalizedCanvasPoint = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    return {
      x: Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)),
    };
  };

  const handleCanvasPointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingMode) return;
    const pt = getNormalizedCanvasPoint(e);
    if (!pt) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setActiveStroke({
      id: `stroke-${Date.now()}`,
      color: penColor,
      lineWidth: 3,
      points: [pt],
    });
  };

  const handleCanvasPointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingMode || !activeStroke) return;
    const pt = getNormalizedCanvasPoint(e);
    if (!pt) return;
    setActiveStroke((prev) =>
      prev ? { ...prev, points: [...prev.points, pt] } : null,
    );
  };

  const handleCanvasPointerUp = () => {
    if (!activeStroke) return;
    if (activeStroke.points.length >= 2) {
      onStrokesChange([...strokes, activeStroke]);
    }
    setActiveStroke(null);
  };

  // 時間軸點擊與拖曳跳轉
  const seekFromClientX = (clientX: number) => {
    const bar = timelineRef.current;
    if (!bar || totalFrames <= 1) return;
    const rect = bar.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const targetFrame = Math.round(ratio * (totalFrames - 1));
    onSeekFrame(targetFrame);
  };

  const handleTimelinePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!videoUrl || isAnalyzing) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsScrubbing(true);
    seekFromClientX(e.clientX);
  };

  const handleTimelinePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!isScrubbing) return;
    seekFromClientX(e.clientX);
  };

  const handleTimelinePointerUp = () => {
    setIsScrubbing(false);
  };

  const playheadPercent =
    totalFrames > 1 ? (currentFrame / (totalFrames - 1)) * 100 : 0;

  return (
    <div className="rounded-xl bg-white dark:bg-[#181A20] border border-[#E5E8EB] dark:border-white/[0.08] overflow-hidden flex flex-col">
      {/* Top Toolbar */}
      <div className="px-4 py-3 border-b border-[#E5E8EB] dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-2 bg-white dark:bg-[#181A20]">
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="video/mp4,video/quicktime,video/webm,.mp4,.mov,.webm"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            disabled={isRecording || isAnalyzing}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#F4F6F8] dark:bg-[#22252E] text-[#191F28] dark:text-[#F3F4F6] hover:bg-[#EDF1F7] dark:hover:bg-[#2A2E39] disabled:opacity-50 transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            上傳影片
          </button>

          {!isRecording ? (
            <button
              type="button"
              disabled={isAnalyzing}
              onClick={handleStartCamera}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white dark:bg-[#22252E] text-[#4E5968] dark:text-[#D1D5DB] border border-[#E5E8EB] dark:border-white/10 hover:bg-[#F4F6F8] dark:hover:bg-[#2A2E39] hover:text-[#191F28] dark:hover:text-[#F3F4F6] disabled:opacity-50 transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5" />
              相機錄影
            </button>
          ) : (
            <button
              type="button"
              onClick={handleStopCamera}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-red-50 dark:bg-red-500/15 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-500/30 hover:bg-red-100 transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer font-mono tabular-nums"
            >
              <Square className="w-3.5 h-3.5 fill-current" />
              停止錄影 ({recordSeconds}s)
            </button>
          )}

          {videoFileName && !isRecording && (
            <span className="hidden sm:inline-block text-xs text-[#6B7684] dark:text-[#9CA3AF] truncate max-w-[180px]">
              {videoFileName}
            </span>
          )}
        </div>

        {/* Layer Toggles */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onToggleSkeleton}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-[transform,background-color,color,border-color] duration-150 active:scale-[0.97] cursor-pointer ${
              showSkeleton
                ? 'bg-[#EFF6FF] dark:bg-[#1677FF]/20 text-[#0066FF] dark:text-[#4096FF] border-[#BFDBFE] dark:border-[#1677FF]/40'
                : 'bg-[#F4F6F8] dark:bg-[#22252E] text-[#6B7684] dark:text-[#9CA3AF] border-transparent hover:text-[#191F28] dark:hover:text-[#F3F4F6]'
            }`}
          >
            {showSkeleton ? (
              <Eye className="w-3.5 h-3.5" />
            ) : (
              <EyeOff className="w-3.5 h-3.5" />
            )}
            骨架輔助線
          </button>

          <button
            type="button"
            onClick={onToggleDrawingMode}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-[transform,background-color,color,border-color] duration-150 active:scale-[0.97] cursor-pointer ${
              isDrawingMode
                ? 'bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-500/30'
                : 'bg-[#F4F6F8] dark:bg-[#22252E] text-[#6B7684] dark:text-[#9CA3AF] border-transparent hover:text-[#191F28] dark:hover:text-[#F3F4F6]'
            }`}
          >
            <PenTool className="w-3.5 h-3.5" />
            標註畫筆
          </button>

          {isDrawingMode && (
            <div className="flex items-center gap-1.5 pl-1 border-l border-[#E5E8EB]">
              {PEN_COLORS.map((color) => (
                <button
                  key={color}
                  type="button"
                  aria-label={`選擇畫筆顏色 ${color}`}
                  onClick={() => setPenColor(color)}
                  className={`w-4 h-4 rounded-full cursor-pointer transition-transform ${
                    penColor === color
                      ? 'ring-2 ring-[#191F28] scale-110'
                      : 'opacity-70 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: color }}
                />
              ))}
              <button
                type="button"
                title="復原上一筆"
                disabled={strokes.length === 0}
                onClick={() => onStrokesChange(strokes.slice(0, -1))}
                className="p-1 rounded text-[#6B7684] hover:text-[#191F28] disabled:opacity-30 cursor-pointer"
              >
                <Undo2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                title="清除所有手繪標註"
                disabled={strokes.length === 0}
                onClick={() => onStrokesChange([])}
                className="p-1 rounded text-[#6B7684] hover:text-red-600 disabled:opacity-30 cursor-pointer"
              >
                <Eraser className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>

      {cameraError && (
        <div className="px-4 py-2 bg-red-50 border-b border-red-200 text-xs font-medium text-red-700">
          {cameraError}
        </div>
      )}

      {/* Video + Canvas Stage */}
      <div
        className={`relative min-h-[320px] sm:min-h-[420px] flex items-center justify-center overflow-hidden select-none ${
          isRecording || videoUrl
            ? 'bg-[#0D0E12]'
            : 'bg-[#F4F6F8] dark:bg-[#13151B]'
        }`}
      >
        {isRecording ? (
          <div className="relative w-full flex items-center justify-center">
            <video
              ref={liveVideoRef}
              muted
              playsInline
              className="max-h-[480px] w-auto max-w-full rounded"
            />
            <div className="absolute top-3 left-3 inline-flex items-center gap-2 px-2.5 py-1 rounded-md bg-red-600 text-white text-xs font-mono tabular-nums">
              <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
              REC {formatTime(recordSeconds)}
            </div>
          </div>
        ) : videoUrl ? (
          <div className="relative inline-flex items-center justify-center max-w-full">
            <video
              ref={videoRef}
              src={videoUrl}
              playsInline
              muted
              preload="auto"
              onLoadedMetadata={onLoadedMetadata}
              onTimeUpdate={onTimeUpdate}
              onPlay={() => onPlayStateChange(true)}
              onPause={() => onPlayStateChange(false)}
              onEnded={() => onPlayStateChange(false)}
              className="block max-h-[480px] max-w-full w-auto h-auto"
            />
            <canvas
              ref={canvasRef}
              onPointerDown={handleCanvasPointerDown}
              onPointerMove={handleCanvasPointerMove}
              onPointerUp={handleCanvasPointerUp}
              onPointerCancel={handleCanvasPointerUp}
              className={`absolute inset-0 w-full h-full ${
                isDrawingMode
                  ? 'pointer-events-auto cursor-crosshair touch-none'
                  : 'pointer-events-none'
              }`}
            />

            {/* Minimal Time Badge */}
            <div className="absolute top-3 left-3 px-2.5 py-1 rounded-md bg-[#191F28]/80 text-xs font-mono tabular-nums text-white pointer-events-none">
              {formatTime(currentFrame / fps)}
            </div>

            {/* Analyzing Overlay */}
            {isAnalyzing && (
              <div className="absolute inset-0 bg-[#191F28]/75 backdrop-blur-xs flex flex-col items-center justify-center gap-3 p-6">
                <div className="w-9 h-9 rounded-full border-2 border-white/25 border-t-[#0070F3] animate-spin" />
                <div className="text-center space-y-1">
                  <p className="text-sm font-semibold text-white">
                    正在分析動作軌跡...
                  </p>
                  <p className="text-xs font-mono tabular-nums text-blue-300">
                    {analysisProgress}%
                  </p>
                </div>
                <div className="w-52 h-1.5 rounded-full bg-white/20 overflow-hidden">
                  <div
                    className="h-full bg-[#0070F3] transition-all duration-150"
                    style={{ width: `${analysisProgress}%` }}
                  />
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="p-8 text-center space-y-4 max-w-md">
            <div className="w-12 h-12 mx-auto rounded-xl bg-white dark:bg-[#22252E] border border-[#E5E8EB] dark:border-white/10 flex items-center justify-center text-[#0066FF] dark:text-[#4096FF]">
              <Video className="w-6 h-6" />
            </div>
            <div className="space-y-1.5">
              <h3 className="text-base font-bold text-[#191F28] dark:text-[#F3F4F6]">
                上傳訓練影片或現場錄製
              </h3>
              <p className="text-xs text-[#6B7684] dark:text-[#9CA3AF] leading-relaxed">
                支援 MP4、MOV、WebM 格式，系統將自動檢查動作軌跡並提供教練調整建議。
              </p>
            </div>
            <div className="flex items-center justify-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold bg-[#0066FF] dark:bg-[#1677FF] hover:bg-[#0052CC] text-white transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer"
              >
                <Upload className="w-4 h-4" />
                選擇影片
              </button>
              <button
                type="button"
                onClick={handleStartCamera}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold bg-[#333D4B] dark:bg-[#22252E] hover:bg-[#191F28] dark:hover:bg-[#2A2E39] text-white transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer"
              >
                <Camera className="w-4 h-4" />
                即時錄影
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Timeline Status Bar & Frame-by-Frame Controls */}
      <div className="p-4 border-t border-[#E5E8EB] dark:border-white/[0.08] bg-white dark:bg-[#181A20] space-y-3">
        {/* Colored Timeline Segments Bar */}
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#6B7684] dark:text-[#9CA3AF]">
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-semibold text-[#333D4B] dark:text-[#E5E7EB]">
                動作時間軸
              </span>
              <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-[#00C853] font-medium">
                <span className="w-2 h-2 rounded-full bg-[#00C853]" />
                標準
              </span>
              <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-300 font-medium">
                <span className="w-2 h-2 rounded-full bg-amber-500" />
                可微調
              </span>
              <span className="inline-flex items-center gap-1 text-red-700 dark:text-red-300 font-medium">
                <span className="w-2 h-2 rounded-full bg-red-500" />
                需注意
              </span>
              <span className="inline-flex items-center gap-1 text-[#6B7684] dark:text-[#9CA3AF]">
                <span className="w-2 h-2 rounded-full bg-[#9CA3AF]" />
                準備/放槓
              </span>
            </div>
            <span className="font-mono tabular-nums text-[#4E5968] dark:text-[#D1D5DB] font-medium">
              {formatTime(currentFrame / fps)} / {formatTime(duration)}
            </span>
          </div>

          <div
            ref={timelineRef}
            role="slider"
            tabIndex={0}
            aria-label="影片影格時間軸"
            aria-valuemin={0}
            aria-valuemax={Math.max(0, totalFrames - 1)}
            aria-valuenow={currentFrame}
            onPointerDown={handleTimelinePointerDown}
            onPointerMove={handleTimelinePointerMove}
            onPointerUp={handleTimelinePointerUp}
            onPointerCancel={handleTimelinePointerUp}
            className="relative h-4 rounded-lg bg-[#E5E8EB] dark:bg-[#22252E] border border-[#D1D6DB] dark:border-white/10 overflow-hidden cursor-pointer touch-none"
          >
            {/* Status Segments */}
            {timelineSegments.length > 0 && totalFrames > 1 ? (
              timelineSegments.map((seg, idx) => {
                const leftPct = (seg.startFrame / (totalFrames - 1)) * 100;
                const widthPct = Math.max(
                  1,
                  ((seg.endFrame - seg.startFrame + 1) / totalFrames) * 100,
                );
                const bgClass =
                  seg.status === 'SETUP'
                    ? 'bg-slate-400/60'
                    : seg.status === 'INVALID'
                      ? 'bg-red-500/80'
                      : seg.status === 'WARNING'
                        ? 'bg-amber-400/80'
                        : 'bg-emerald-500/80';
                return (
                  <div
                    key={`${seg.startFrame}-${seg.endFrame}-${idx}`}
                    className={`absolute inset-y-0 ${bgClass}`}
                    style={{
                      left: `${leftPct}%`,
                      width: `${widthPct}%`,
                    }}
                  />
                );
              })
            ) : (
              <div
                className="absolute inset-y-0 left-0 bg-[#0070F3]/40"
                style={{ width: `${playheadPercent}%` }}
              />
            )}

            {/* Evidence Frame Markers */}
            {totalFrames > 1 &&
              evidenceFrames.map((frame) => {
                const leftPct = (frame / (totalFrames - 1)) * 100;
                return (
                  <div
                    key={frame}
                    className="absolute top-0 bottom-0 w-0.5 bg-[#191F28]/60 pointer-events-none"
                    style={{ left: `${leftPct}%` }}
                  />
                );
              })}

            {/* Playhead Needle */}
            <div
              className="absolute top-0 bottom-0 w-1 -ml-0.5 bg-[#191F28] pointer-events-none"
              style={{ left: `${playheadPercent}%` }}
            />
          </div>
        </div>

        {/* Playback Controls Row */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={!videoUrl || isAnalyzing}
              onClick={() => onStepFrame(-1)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-[#F4F6F8] dark:bg-[#22252E] text-[#333D4B] dark:text-[#E5E7EB] hover:bg-[#EDF1F7] dark:hover:bg-[#2A2E39] disabled:opacity-40 transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer"
            >
              <SkipBack className="w-3.5 h-3.5" />
              上一格
            </button>

            <button
              type="button"
              disabled={!videoUrl || isAnalyzing}
              onClick={onTogglePlay}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-[#0066FF] dark:bg-[#1677FF] text-white hover:bg-[#0052CC] disabled:opacity-40 transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer"
            >
              {isPlaying ? (
                <>
                  <Pause className="w-3.5 h-3.5 fill-current" />
                  暫停
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5 fill-current" />
                  播放
                </>
              )}
            </button>

            <button
              type="button"
              disabled={!videoUrl || isAnalyzing}
              onClick={() => onStepFrame(1)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-[#F4F6F8] dark:bg-[#22252E] text-[#333D4B] dark:text-[#E5E7EB] hover:bg-[#EDF1F7] dark:hover:bg-[#2A2E39] disabled:opacity-40 transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer"
            >
              下一格
              <SkipForward className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Playback Speed Selector */}
          <div className="flex items-center gap-1 bg-[#F4F6F8] dark:bg-[#22252E] p-1 rounded-lg">
            {PLAYBACK_RATES.map((rate) => (
              <button
                key={rate}
                type="button"
                disabled={!videoUrl}
                onClick={() => onPlaybackRateChange(rate)}
                className={`px-2 py-1 rounded-md text-xs font-mono tabular-nums font-semibold transition-[transform,background-color,color] duration-150 active:scale-[0.97] cursor-pointer ${
                  playbackRate === rate
                    ? 'bg-white dark:bg-[#2A2E39] text-[#0066FF] dark:text-[#4096FF] shadow-xs'
                    : 'text-[#6B7684] dark:text-[#9CA3AF] hover:text-[#191F28] dark:hover:text-[#F3F4F6]'
                }`}
              >
                {rate}x
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
