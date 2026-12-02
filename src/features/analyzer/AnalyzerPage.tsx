import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Camera,
  Cpu,
  Sparkles,
  StopCircle,
} from 'lucide-react';
import { EXERCISES } from '../../data/exercises';
import {
  getAllExercises,
  saveAnalysisReport,
  seedExercisesIfEmpty,
} from '../../db/indexedDb';
import type {
  Exercise,
  FormAnalysisReport,
  KeyframeScreenshot,
  MovementArchetype,
} from '../../types/fitness';
import {
  ARCHETYPE_LABELS,
  analyzeMovementBiomechanics,
  getFrameAngleOverlays,
  type FramePoseData,
} from '../../utils/biomechanics';
import {
  captureCompositeScreenshot,
  type DrawingStroke,
} from './canvasRenderer';
import { DiagnosticPanel } from './components/DiagnosticPanel';
import { VideoWorkbench } from './components/VideoWorkbench';
import {
  analyzeVideoFrames,
  detectPoseOnVideoFrame,
  seekVideoToTime,
  type SingleFramePoseResult,
} from './poseService';

const DEFAULT_FPS = 30;
const ARCHETYPE_OPTIONS: MovementArchetype[] = [
  'SQUAT',
  'HINGE',
  'HORIZONTAL_PUSH',
  'VERTICAL_PUSH',
  'PULL',
  'ISOLATION',
  'CUSTOM',
];

export interface AnalyzerPageProps {
  initialExerciseId?: string;
  initialArchetype?: MovementArchetype;
  selectionRequestKey?: number;
  onViewHistory?: () => void;
}

export function AnalyzerPage({
  initialExerciseId,
  initialArchetype,
  selectionRequestKey,
  onViewHistory,
}: AnalyzerPageProps = {}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const initialExercise = useMemo(() => {
    if (initialExerciseId) {
      return EXERCISES.find((ex) => ex.id === initialExerciseId) ?? EXERCISES[0];
    }
    return EXERCISES[0];
  }, [initialExerciseId]);

  // 動作與原型狀態
  const [exercises, setExercises] = useState<Exercise[]>(EXERCISES);
  const [selectedExerciseId, setSelectedExerciseId] = useState<string>(
    initialExerciseId ?? initialExercise?.id ?? 'ex-barbell-squat',
  );
  const [archetype, setArchetype] = useState<MovementArchetype>(
    initialArchetype ?? initialExercise?.archetype ?? 'SQUAT',
  );

  // 影片與播放控制狀態
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [videoFileName, setVideoFileName] = useState<string | null>(null);
  const [fps, setFps] = useState<number>(DEFAULT_FPS);
  const [duration, setDuration] = useState<number>(0);
  const [totalFrames, setTotalFrames] = useState<number>(0);
  const [currentFrame, setCurrentFrame] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [playbackRate, setPlaybackRate] = useState<number>(1);

  // 圖層與手繪狀態
  const [showSkeleton, setShowSkeleton] = useState<boolean>(true);
  const [isDrawingMode, setIsDrawingMode] = useState<boolean>(false);
  const [strokes, setStrokes] = useState<DrawingStroke[]>([]);

  // MediaPipe 分析結果狀態
  const [poseFrames, setPoseFrames] = useState<FramePoseData[]>([]);
  const [singleFrameCache, setSingleFrameCache] = useState<
    Record<number, SingleFramePoseResult>
  >({});
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [analysisProgress, setAnalysisProgress] = useState<number>(0);
  const [analysisError, setAnalysisError] = useState<string | null>(null);

  // 儲存報告狀態
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [savedReportInfo, setSavedReportInfo] = useState<{
    id: string;
    screenshotCount: number;
    savedAt: number;
  } | null>(null);

  // 當從課表頁或歷史紀錄跳轉帶入指定動作時，自動同步動作與生物力學原型
  useEffect(() => {
    if (!initialExerciseId) return;
    setSelectedExerciseId(initialExerciseId);
    const matched =
      exercises.find((ex) => ex.id === initialExerciseId) ??
      EXERCISES.find((ex) => ex.id === initialExerciseId);
    const resolvedArchetype = initialArchetype ?? matched?.archetype;
    if (resolvedArchetype) {
      setArchetype(resolvedArchetype);
    }
  }, [initialExerciseId, initialArchetype, selectionRequestKey, exercises]);

  // 載入 IndexedDB 動作清單
  useEffect(() => {
    let active = true;
    seedExercisesIfEmpty(EXERCISES)
      .then(() => getAllExercises())
      .then((list) => {
        if (active && list.length > 0) {
          const map = new Map<string, Exercise>();
          for (const ex of EXERCISES) map.set(ex.id, ex);
          for (const ex of list) map.set(ex.id, ex);
          setExercises(Array.from(map.values()));
        }
      })
      .catch(() => {
        // Fallback to built-in EXERCISES
      });
    return () => {
      active = false;
    };
  }, []);

  // 釋放舊的 ObjectURL 避免記憶體洩漏
  useEffect(() => {
    return () => {
      if (videoUrl) {
        URL.revokeObjectURL(videoUrl);
      }
    };
  }, [videoUrl]);

  // 依據已建模骨架影格與動作原型，即時衍生生物力學診斷指標與時間軸區段
  const { metrics, timelineSegments } = useMemo(() => {
    if (poseFrames.length === 0) {
      return { metrics: [], timelineSegments: [] };
    }
    return analyzeMovementBiomechanics(poseFrames, archetype);
  }, [poseFrames, archetype]);

  // 播放期間以 requestAnimationFrame 同步影格編號
  useEffect(() => {
    if (!isPlaying) return;
    let rafId = 0;

    const tick = () => {
      const video = videoRef.current;
      if (video && !video.paused) {
        const frame = Math.min(
          Math.max(0, totalFrames - 1),
          Math.round(video.currentTime * fps),
        );
        setCurrentFrame(frame);
        rafId = window.requestAnimationFrame(tick);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [isPlaying, fps, totalFrames]);

  const selectedExercise = useMemo(
    () => exercises.find((ex) => ex.id === selectedExerciseId) ?? exercises[0],
    [exercises, selectedExerciseId],
  );

  // 取得最接近當前影格的 2D 與 3D 關鍵點（優先取單格快取，其次取批次分析中最近影格）
  const getPoseForFrame = useCallback(
    (targetFrame: number): SingleFramePoseResult | null => {
      if (singleFrameCache[targetFrame]) {
        return singleFrameCache[targetFrame];
      }
      if (poseFrames.length === 0) return null;

      let closest: FramePoseData | null = null;
      let minDist = Infinity;
      for (const item of poseFrames) {
        const dist = Math.abs(item.frame - targetFrame);
        if (dist < minDist) {
          minDist = dist;
          closest = item;
        }
      }
      // 允許鄰近採樣影格內插顯示（例如步距為 2~4 影格時）
      return closest && minDist <= 12
        ? {
            landmarks: closest.landmarks,
            worldLandmarks: closest.worldLandmarks,
          }
        : null;
    },
    [poseFrames, singleFrameCache],
  );

  const currentPose = useMemo(
    () => getPoseForFrame(currentFrame),
    [getPoseForFrame, currentFrame],
  );
  const currentLandmarks = currentPose?.landmarks ?? null;
  const currentWorldLandmarks = currentPose?.worldLandmarks ?? null;

  // 匯整所有指標的唯一證據影格（用於時間軸標記與報告截圖）
  const allEvidenceFrames = useMemo(() => {
    const set = new Set<number>();
    for (const m of metrics) {
      for (const f of m.evidenceFrames) {
        set.add(f);
      }
    }
    return Array.from(set).sort((a, b) => a - b);
  }, [metrics]);

  const handleExerciseChange = (exerciseId: string) => {
    setSelectedExerciseId(exerciseId);
    const found = exercises.find((ex) => ex.id === exerciseId);
    if (found) {
      setArchetype(found.archetype);
    }
  };

  const handleVideoSelected = (url: string, fileName: string) => {
    abortControllerRef.current?.abort();
    setIsAnalyzing(false);
    setAnalysisProgress(0);
    setAnalysisError(null);
    setVideoUrl(url);
    setVideoFileName(fileName);
    setPoseFrames([]);
    setSingleFrameCache({});
    setStrokes([]);
    setCurrentFrame(0);
    setIsPlaying(false);
    setSavedReportInfo(null);
  };

  const handleLoadedMetadata = () => {
    const video = videoRef.current;
    if (!video) return;
    const vidDuration = Number.isFinite(video.duration) ? video.duration : 0;
    setDuration(vidDuration);
    setFps(DEFAULT_FPS);
    setTotalFrames(Math.max(1, Math.round(vidDuration * DEFAULT_FPS)));
    setCurrentFrame(0);
    video.playbackRate = playbackRate;
  };

  const handleTimeUpdate = () => {
    const video = videoRef.current;
    if (!video || isAnalyzing) return;
    const frame = Math.min(
      Math.max(0, totalFrames - 1),
      Math.round(video.currentTime * fps),
    );
    setCurrentFrame(frame);
  };

  const handleTogglePlay = () => {
    const video = videoRef.current;
    if (!video || !videoUrl || isAnalyzing) return;
    if (video.paused) {
      video.playbackRate = playbackRate;
      video.play().catch(() => {});
    } else {
      video.pause();
    }
  };

  const handlePlaybackRateChange = (rate: number) => {
    setPlaybackRate(rate);
    if (videoRef.current) {
      videoRef.current.playbackRate = rate;
    }
  };

  // 精準跳轉至指定影格並定格（同時確保該影格有骨架資料）
  const handleSeekFrame = useCallback(
    async (targetFrame: number) => {
      const video = videoRef.current;
      if (!video || !videoUrl || totalFrames <= 0) return;

      const clamped = Math.max(0, Math.min(totalFrames - 1, targetFrame));
      if (!video.paused) {
        video.pause();
      }

      try {
        await seekVideoToTime(video, clamped / fps);
        setCurrentFrame(clamped);

        // 若尚未有該影格骨架且已開啟骨架顯示，即時補偵測單格
        if (
          showSkeleton &&
          !singleFrameCache[clamped] &&
          !poseFrames.some((p) => p.frame === clamped)
        ) {
          const detected = await detectPoseOnVideoFrame(video).catch(
            () => null,
          );
          if (detected) {
            setSingleFrameCache((prev) => ({ ...prev, [clamped]: detected }));
          }
        }
      } catch {
        // Ignore seek interruption
      }
    },
    [videoUrl, totalFrames, fps, showSkeleton, singleFrameCache, poseFrames],
  );

  const handleStepFrame = (delta: number) => {
    void handleSeekFrame(currentFrame + delta);
  };

  // 啟動 MediaPipe 整支影片逐格 / 高頻率分析
  const handleStartAnalysis = async () => {
    const video = videoRef.current;
    if (!video || !videoUrl) return;

    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setIsAnalyzing(true);
    setAnalysisProgress(0);
    setAnalysisError(null);
    setSavedReportInfo(null);

    try {
      const {
        fps: analyzedFps,
        totalFrames: analyzedTotal,
        frames,
      } = await analyzeVideoFrames(video, {
        fps,
        maxSamples: 180,
        signal: controller.signal,
        onProgress: ({ percent }) => setAnalysisProgress(percent),
      });

      setFps(analyzedFps);
      setTotalFrames(analyzedTotal);
      setPoseFrames(frames);

      if (frames.length === 0) {
        setAnalysisError(
          '影片中未偵測到清晰的人體骨架，請確認拍攝光線與全身入鏡角度後重試。',
        );
      } else {
        const result = analyzeMovementBiomechanics(frames, archetype);

        // 分析完成後自動跳轉至第一個關鍵證據影格方便檢視
        const firstEvidence = result.metrics[0]?.evidenceFrames[0];
        if (typeof firstEvidence === 'number') {
          await seekVideoToTime(video, firstEvidence / analyzedFps);
          setCurrentFrame(firstEvidence);
        }
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setAnalysisError('已取消分析。');
      } else {
        setAnalysisError(
          err instanceof Error
            ? `分析失敗：${err.message}`
            : 'MediaPipe 模型載入或分析過程發生錯誤，請檢查網路連線。',
        );
      }
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleCancelAnalysis = () => {
    abortControllerRef.current?.abort();
  };

  // 儲存分析報告至 IndexedDB（含關鍵證據影格 Canvas 合成截圖）
  const handleSaveReport = async () => {
    const video = videoRef.current;
    if (!video || !videoUrl || metrics.length === 0) return;

    setIsSaving(true);
    setAnalysisError(null);

    const prevFrame = currentFrame;
    if (!video.paused) {
      video.pause();
    }

    try {
      // 挑選最多 4 張具代表性的關鍵證據影格進行合成截圖
      const targetFrames =
        allEvidenceFrames.length > 0
          ? allEvidenceFrames.slice(0, 4)
          : [currentFrame];

      const keyframeScreenshots: KeyframeScreenshot[] = [];

      for (const frame of targetFrames) {
        await seekVideoToTime(video, frame / fps);
        let pose = getPoseForFrame(frame);
        if (!pose) {
          pose = await detectPoseOnVideoFrame(video).catch(() => null);
        }
        const overlays = pose
          ? getFrameAngleOverlays(pose.landmarks, archetype, pose.worldLandmarks)
          : [];

        const dataUrl = captureCompositeScreenshot(video, {
          landmarks: pose?.landmarks ?? null,
          angleOverlays: overlays,
          showSkeleton: true,
          strokes,
          frame,
          label: selectedExercise?.name.split(' ')[0] ?? archetype,
        });

        if (dataUrl) {
          keyframeScreenshots.push({ frame, dataUrl });
        }
      }

      // 還原原本停格影格
      await seekVideoToTime(video, prevFrame / fps).catch(() => {});
      setCurrentFrame(prevFrame);

      const now = Date.now();
      const report: FormAnalysisReport = {
        id: `report-${now}-${Math.random().toString(36).slice(2, 7)}`,
        exerciseId: selectedExercise?.id ?? selectedExerciseId,
        archetype,
        createdAt: now,
        fps,
        totalFrames,
        metrics,
        timelineSegments,
        keyframeScreenshots,
      };

      await saveAnalysisReport(report);
      setSavedReportInfo({
        id: report.id,
        screenshotCount: keyframeScreenshots.length,
        savedAt: now,
      });
    } catch (err) {
      setAnalysisError(
        err instanceof Error
          ? `儲存報告失敗：${err.message}`
          : '儲存分析報告至 IndexedDB 失敗。',
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Workbench Header & Controls */}
      <div className="p-4 sm:p-5 rounded-2xl bg-[#0c1220] border border-slate-800/80 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full text-[11px] font-mono bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
              <Activity className="w-3.5 h-3.5" />
              BIOMECHANICS TELEMETRY WORKBENCH
            </div>
            <h2 className="text-xl font-bold text-white tracking-tight">
              AI 影像生物力學分析工作台
            </h2>
            <p className="text-xs sm:text-sm text-slate-400">
              整合 MediaPipe 33 關鍵點骨架量角器、六大動作原型診斷引擎與證據影格精準跳轉。
            </p>
          </div>

          {/* Primary Analysis CTA */}
          <div className="flex items-center gap-2.5 shrink-0">
            {!isAnalyzing ? (
              <button
                type="button"
                disabled={!videoUrl}
                onClick={handleStartAnalysis}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 hover:opacity-95 disabled:opacity-40 shadow-[0_0_20px_rgba(16,185,129,0.2)] transition-all cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                開始 AI 逐格分析
              </button>
            ) : (
              <button
                type="button"
                onClick={handleCancelAnalysis}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-rose-500/20 text-rose-300 border border-rose-500/40 hover:bg-rose-500/30 transition-colors cursor-pointer"
              >
                <StopCircle className="w-4 h-4" />
                取消分析 ({analysisProgress}%)
              </button>
            )}
          </div>
        </div>

        {/* Exercise & Archetype Selector Row */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2 border-t border-slate-800/80">
          <label className="space-y-1">
            <span className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
              訓練動作
            </span>
            <select
              value={selectedExerciseId}
              onChange={(e) => handleExerciseChange(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700/80 text-sm text-slate-100 focus:outline-none focus:border-cyan-500"
            >
              {exercises.map((ex) => (
                <option key={ex.id} value={ex.id}>
                  {ex.name}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <span className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
              生物力學分析原型
            </span>
            <select
              value={archetype}
              onChange={(e) =>
                setArchetype(e.target.value as MovementArchetype)
              }
              className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700/80 text-sm text-slate-100 focus:outline-none focus:border-cyan-500"
            >
              {ARCHETYPE_OPTIONS.map((arch) => (
                <option key={arch} value={arch}>
                  {ARCHETYPE_LABELS[arch]}
                </option>
              ))}
            </select>
          </label>

          <div className="space-y-1">
            <span className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
              建議拍攝視角 & 引擎狀態
            </span>
            <div className="h-[38px] px-3 rounded-xl bg-slate-900/70 border border-slate-800 flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 text-cyan-300">
                <Camera className="w-3.5 h-3.5" />
                {selectedExercise?.recommendedCameraAngle ?? '側面 90°'}
              </span>
              <span className="inline-flex items-center gap-1 font-mono text-emerald-400">
                <Cpu className="w-3.5 h-3.5" />
                {poseFrames.length > 0
                  ? `${poseFrames.length} 影格已建模`
                  : 'MediaPipe Ready'}
              </span>
            </div>
          </div>
        </div>

        {analysisError && (
          <div className="px-3.5 py-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
            {analysisError}
          </div>
        )}
      </div>

      {/* Main Split Dashboard: Left Video Workbench + Right Diagnostic Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 xl:col-span-8">
          <VideoWorkbench
            videoRef={videoRef}
            videoUrl={videoUrl}
            videoFileName={videoFileName}
            archetype={archetype}
            fps={fps}
            currentFrame={currentFrame}
            totalFrames={totalFrames}
            duration={duration}
            isPlaying={isPlaying}
            playbackRate={playbackRate}
            currentLandmarks={currentLandmarks}
            currentWorldLandmarks={currentWorldLandmarks}
            timelineSegments={timelineSegments}
            evidenceFrames={allEvidenceFrames}
            showSkeleton={showSkeleton}
            isDrawingMode={isDrawingMode}
            strokes={strokes}
            isAnalyzing={isAnalyzing}
            analysisProgress={analysisProgress}
            onVideoSelected={handleVideoSelected}
            onLoadedMetadata={handleLoadedMetadata}
            onTimeUpdate={handleTimeUpdate}
            onPlayStateChange={setIsPlaying}
            onTogglePlay={handleTogglePlay}
            onStepFrame={handleStepFrame}
            onSeekFrame={handleSeekFrame}
            onPlaybackRateChange={handlePlaybackRateChange}
            onToggleSkeleton={() => setShowSkeleton((v) => !v)}
            onToggleDrawingMode={() => setIsDrawingMode((v) => !v)}
            onStrokesChange={setStrokes}
          />
        </div>

        <div className="lg:col-span-5 xl:col-span-4">
          <DiagnosticPanel
            metrics={metrics}
            currentFrame={currentFrame}
            isAnalyzing={isAnalyzing}
            isSaving={isSaving}
            savedReportInfo={savedReportInfo}
            hasVideo={Boolean(videoUrl)}
            onJumpToFrame={handleSeekFrame}
            onSaveReport={handleSaveReport}
            onViewHistory={onViewHistory}
          />
        </div>
      </div>
    </div>
  );
}
