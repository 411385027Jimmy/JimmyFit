import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Cpu,
  Eye,
  EyeOff,
  KeyRound,
  Play,
  Sparkles,
  Square,
  Trash2,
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
import type { CompressedImagePayload } from '../scanner/equipmentVisionService';
import {
  analyzeFormWithGemini,
  compressVideoFrameToJpeg,
  getSavedAnalysisEngineMode,
  getSavedGeminiApiKey,
  hasEnvGeminiApiKey,
  saveAnalysisEngineMode,
  saveLocalGeminiApiKey,
  type AiFormReview,
  type AnalysisEngineMode,
} from './aiFormCoachService';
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
  const [selectedRep, setSelectedRep] = useState<number | 'ALL'>('ALL');
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [analysisProgress, setAnalysisProgress] = useState<number>(0);
  const [analysisError, setAnalysisError] = useState<string | null>(null);

  // 分析引擎與個人 AI API Key 狀態
  const [engineMode, setEngineMode] = useState<AnalysisEngineMode>(() =>
    getSavedAnalysisEngineMode(),
  );
  const [apiKeyInput, setApiKeyInput] = useState<string>(() =>
    getSavedGeminiApiKey(),
  );
  const [showApiKeySettings, setShowApiKeySettings] = useState<boolean>(false);
  const [showApiKeyText, setShowApiKeyText] = useState<boolean>(false);
  const [apiKeyNotice, setApiKeyNotice] = useState<string | null>(null);
  const [isAiAnalyzing, setIsAiAnalyzing] = useState<boolean>(false);
  const [aiReview, setAiReview] = useState<AiFormReview | null>(null);
  const isEnvKeyConfigured = hasEnvGeminiApiKey();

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

  // 依據已建模骨架影格與動作原型，即時衍生有效次數診斷指標、逐次 Rep 摘要與時間軸區段
  const { metrics, timelineSegments, reps } = useMemo(() => {
    if (poseFrames.length === 0) {
      return { metrics: [], timelineSegments: [], reps: [] };
    }
    return analyzeMovementBiomechanics(poseFrames, archetype);
  }, [poseFrames, archetype]);

  // 依據目前選擇的 Rep（全部有效次數 或 單一 Rep）決定顯示的診斷指標
  const displayedMetrics = useMemo(() => {
    if (selectedRep === 'ALL') return metrics;
    const found = reps.find((r) => r.repNumber === selectedRep);
    return found ? found.metrics : metrics;
  }, [selectedRep, metrics, reps]);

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
    setSelectedRep('ALL');
    setStrokes([]);
    setCurrentFrame(0);
    setIsPlaying(false);
    setSavedReportInfo(null);
    setAiReview(null);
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

  const handleEngineModeChange = (mode: AnalysisEngineMode) => {
    setEngineMode(mode);
    saveAnalysisEngineMode(mode);
    setAnalysisError(null);
    if (mode === 'gemini' && !apiKeyInput.trim() && !getSavedGeminiApiKey()) {
      setShowApiKeySettings(true);
    }
  };

  const handleSaveApiKey = () => {
    const trimmed = apiKeyInput.trim();
    saveLocalGeminiApiKey(trimmed);
    setApiKeyInput(trimmed);
    setAnalysisError(null);
    setApiKeyNotice(trimmed ? '已儲存至瀏覽器本機' : '已清除本機金鑰');
    window.setTimeout(() => setApiKeyNotice(null), 2600);
  };

  const handleClearApiKey = () => {
    saveLocalGeminiApiKey('');
    setApiKeyInput('');
    setApiKeyNotice('已清除本機金鑰');
    window.setTimeout(() => setApiKeyNotice(null), 2600);
  };

  // 從影片擷取最多 3 張代表性關鍵影格供個人 AI 模型分析
  const extractKeyframesForGemini = async (
    video: HTMLVideoElement,
    analyzedFps: number,
    analyzedTotal: number,
    biomechResult: ReturnType<typeof analyzeMovementBiomechanics> | null,
    signal: AbortSignal,
  ): Promise<CompressedImagePayload[]> => {
    const candidateFrames: number[] = [];
    if (biomechResult && biomechResult.reps.length > 0) {
      const firstRep = biomechResult.reps[0];
      candidateFrames.push(
        firstRep.startFrame,
        firstRep.bottomFrame,
        firstRep.endFrame,
      );
    } else if (
      biomechResult &&
      biomechResult.metrics[0]?.evidenceFrames.length
    ) {
      candidateFrames.push(...biomechResult.metrics[0].evidenceFrames.slice(0, 3));
    } else {
      const safeTotal = Math.max(3, analyzedTotal);
      candidateFrames.push(
        Math.round(safeTotal * 0.2),
        Math.round(safeTotal * 0.5),
        Math.round(safeTotal * 0.8),
      );
    }

    const uniqueFrames = Array.from(
      new Set(
        candidateFrames.map((f) =>
          Math.max(0, Math.min(Math.max(0, analyzedTotal - 1), f)),
        ),
      ),
    ).slice(0, 3);

    const payloads: CompressedImagePayload[] = [];
    for (const frameIdx of uniqueFrames) {
      if (signal.aborted) {
        throw new DOMException('Aborted', 'AbortError');
      }
      await seekVideoToTime(video, frameIdx / Math.max(1, analyzedFps));
      payloads.push(compressVideoFrameToJpeg(video));
    }
    return payloads;
  };

  // 啟動動作分析（支援網頁輕量模型與個人 Gemini AI API Key）
  const handleStartAnalysis = async () => {
    const video = videoRef.current;
    if (!video || !videoUrl) return;

    const activeKey = apiKeyInput.trim() || getSavedGeminiApiKey();
    if (engineMode === 'gemini' && !activeKey) {
      setShowApiKeySettings(true);
      setAnalysisError(
        '尚未設定 Gemini API Key：請先輸入個人金鑰並儲存，或切換回「網頁輕量模型」。',
      );
      return;
    }

    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setIsAnalyzing(true);
    setIsAiAnalyzing(false);
    setAnalysisProgress(0);
    setAnalysisError(null);
    setSavedReportInfo(null);
    setSelectedRep('ALL');

    try {
      let analyzedFps = fps;
      let analyzedTotal = totalFrames;
      let frames = poseFrames;

      if (frames.length === 0) {
        const poseResult = await analyzeVideoFrames(video, {
          fps,
          maxSamples: 180,
          signal: controller.signal,
          onProgress: ({ percent }) => setAnalysisProgress(percent),
        });
        analyzedFps = poseResult.fps;
        analyzedTotal = poseResult.totalFrames;
        frames = poseResult.frames;
        setFps(analyzedFps);
        setTotalFrames(analyzedTotal);
        setPoseFrames(frames);
      } else {
        setAnalysisProgress(100);
      }

      const biomechResult =
        frames.length > 0
          ? analyzeMovementBiomechanics(frames, archetype)
          : null;

      if (engineMode === 'local') {
        if (frames.length === 0) {
          setAnalysisError(
            '影片中未偵測到清晰的人體骨架，請確認拍攝光線與全身入鏡角度後重試。',
          );
        } else if (biomechResult) {
          const firstEvidence = biomechResult.metrics[0]?.evidenceFrames[0];
          if (typeof firstEvidence === 'number') {
            await seekVideoToTime(video, firstEvidence / analyzedFps);
            setCurrentFrame(firstEvidence);
          }
        }
      } else {
        setIsAiAnalyzing(true);
        const keyframes = await extractKeyframesForGemini(
          video,
          analyzedFps,
          analyzedTotal,
          biomechResult,
          controller.signal,
        );
        const review = await analyzeFormWithGemini({
          exerciseName: selectedExercise?.name ?? selectedExerciseId,
          archetypeLabel: ARCHETYPE_LABELS[archetype],
          frames: keyframes,
          metrics: biomechResult?.metrics ?? [],
          repsCount: biomechResult?.reps.length ?? 0,
          apiKey: activeKey,
          signal: controller.signal,
        });
        setAiReview(review);

        const firstEvidence = biomechResult?.metrics[0]?.evidenceFrames[0];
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
            : '影片分析過程發生錯誤，請確認網路連線後重試。',
        );
      }
    } finally {
      setIsAnalyzing(false);
      setIsAiAnalyzing(false);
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
          : '儲存分析報告失敗，請稍後重試。',
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleSelectRep = (rep: number | 'ALL') => {
    setSelectedRep(rep);
    if (rep !== 'ALL') {
      const target = reps.find((r) => r.repNumber === rep);
      if (target) {
        void handleSeekFrame(target.bottomFrame);
      }
    }
  };

  return (
    <div className="space-y-6 pb-6">
      {/* Top Header & Exercise Selector */}
      <div className="p-5 sm:p-6 rounded-[24px] bg-[#F4F6F8] dark:bg-[#181A20] space-y-5">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-xl sm:text-2xl font-extrabold text-[#191F28] dark:text-[#F3F4F6] tracking-tight">
            動作分析
          </h2>

          {/* Primary Analysis CTA */}
          <div className="flex items-center gap-2.5 shrink-0">
            {!isAnalyzing ? (
              <button
                type="button"
                disabled={!videoUrl}
                onClick={handleStartAnalysis}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full text-sm font-bold bg-[#0066FF] dark:bg-[#1677FF] hover:bg-[#0052CC] text-white disabled:opacity-40 transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                開始分析
              </button>
            ) : (
              <button
                type="button"
                onClick={handleCancelAnalysis}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full text-sm font-bold bg-red-500/15 text-red-600 dark:text-red-300 hover:bg-red-500/25 transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer font-mono tabular-nums"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
                停止 ({analysisProgress}%)
              </button>
            )}
          </div>
        </div>

        {/* Exercise & Movement Type Selector Row (Zero Borders) */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <label className="space-y-1.5">
            <span className="text-xs font-bold text-[#4E5968] dark:text-[#9CA3AF]">
              訓練動作
            </span>
            <select
              value={selectedExerciseId}
              onChange={(e) => handleExerciseChange(e.target.value)}
              className="w-full px-4 py-2.5 rounded-full bg-white dark:bg-[#22252E] text-sm font-bold text-[#191F28] dark:text-[#F3F4F6] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
            >
              {exercises.map((ex) => (
                <option key={ex.id} value={ex.id}>
                  {ex.name}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1.5">
            <span className="text-xs font-bold text-[#4E5968] dark:text-[#9CA3AF]">
              動作類型
            </span>
            <select
              value={archetype}
              onChange={(e) =>
                setArchetype(e.target.value as MovementArchetype)
              }
              className="w-full px-4 py-2.5 rounded-full bg-white dark:bg-[#22252E] text-sm font-bold text-[#191F28] dark:text-[#F3F4F6] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
            >
              {ARCHETYPE_OPTIONS.map((arch) => (
                <option key={arch} value={arch}>
                  {ARCHETYPE_LABELS[arch]}
                </option>
              ))}
            </select>
          </label>

          <div className="space-y-1.5">
            <span className="text-xs font-bold text-[#4E5968] dark:text-[#9CA3AF]">
              建議拍攝視角
            </span>
            <div className="h-[42px] px-4 rounded-full bg-white dark:bg-[#22252E] flex items-center gap-2 text-sm font-bold text-[#333D4B] dark:text-[#E5E7EB]">
              <Camera className="w-4 h-4 text-[#0066FF] dark:text-[#4096FF] shrink-0" />
              <span className="truncate">
                {selectedExercise?.recommendedCameraAngle ?? '側面 90°'}
              </span>
            </div>
          </div>
        </div>

        {/* Analysis Engine Selector & Personal AI API Key Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-[#4E5968] dark:text-[#9CA3AF] mr-1">
              分析模型
            </span>
            <div className="inline-flex items-center p-1 rounded-full bg-white dark:bg-[#22252E]">
              <button
                type="button"
                disabled={isAnalyzing}
                onClick={() => handleEngineModeChange('local')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold transition-[transform,background-color,color] duration-150 active:scale-[0.97] cursor-pointer disabled:opacity-50 ${
                  engineMode === 'local'
                    ? 'bg-[#191F28] dark:bg-[#1677FF] text-white'
                    : 'text-[#4E5968] dark:text-[#9CA3AF] hover:text-[#191F28] dark:hover:text-[#F3F4F6]'
                }`}
              >
                <Cpu className="w-3.5 h-3.5" />
                網頁輕量模型
              </button>
              <button
                type="button"
                disabled={isAnalyzing}
                onClick={() => handleEngineModeChange('gemini')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold transition-[transform,background-color,color] duration-150 active:scale-[0.97] cursor-pointer disabled:opacity-50 ${
                  engineMode === 'gemini'
                    ? 'bg-[#0066FF] dark:bg-[#1677FF] text-white'
                    : 'text-[#4E5968] dark:text-[#9CA3AF] hover:text-[#191F28] dark:hover:text-[#F3F4F6]'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                個人 AI API Key
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowApiKeySettings((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold bg-white dark:bg-[#22252E] text-[#333D4B] dark:text-[#E5E7EB] hover:bg-[#EDF1F7] dark:hover:bg-[#2A2E39] transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer"
          >
            <KeyRound className="w-3.5 h-3.5 text-[#0066FF] dark:text-[#4096FF]" />
            {apiKeyInput.trim() || isEnvKeyConfigured
              ? '已設定 Gemini Key'
              : '設定 Gemini Key'}
          </button>
        </div>

        {showApiKeySettings && (
          <div className="p-4 rounded-[20px] bg-white dark:bg-[#22252E] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-[#191F28] dark:text-[#F3F4F6]">
                個人 Gemini API Key 設定
              </span>
              {apiKeyNotice ? (
                <span className="text-xs font-bold text-[#00A846] dark:text-[#00C853]">
                  {apiKeyNotice}
                </span>
              ) : isEnvKeyConfigured ? (
                <span className="text-xs font-bold text-[#0066FF] dark:text-[#4096FF]">
                  已偵測到環境變數金鑰
                </span>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[200px]">
                <input
                  type={showApiKeyText ? 'text' : 'password'}
                  value={apiKeyInput}
                  onChange={(e) => setApiKeyInput(e.target.value)}
                  placeholder="貼上您的 Gemini API Key (AIza...)"
                  aria-label="Gemini API Key"
                  className="w-full pl-4 pr-10 py-2 rounded-full bg-[#F4F6F8] dark:bg-[#181A20] text-xs font-bold text-[#191F28] dark:text-[#F3F4F6] placeholder:text-[#6B7684] dark:placeholder:text-[#9CA3AF] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
                />
                <button
                  type="button"
                  onClick={() => setShowApiKeyText((v) => !v)}
                  aria-label={showApiKeyText ? '隱藏金鑰' : '顯示金鑰'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#6B7684] dark:text-[#9CA3AF] hover:text-[#191F28] dark:hover:text-[#F3F4F6] cursor-pointer"
                >
                  {showApiKeyText ? (
                    <EyeOff className="w-3.5 h-3.5" />
                  ) : (
                    <Eye className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>

              <button
                type="button"
                onClick={handleSaveApiKey}
                className="px-4 py-2 rounded-full text-xs font-bold bg-[#0066FF] dark:bg-[#1677FF] text-white hover:bg-[#0052CC] transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer"
              >
                儲存金鑰
              </button>

              {apiKeyInput.trim() && (
                <button
                  type="button"
                  onClick={handleClearApiKey}
                  aria-label="清除金鑰"
                  className="inline-flex items-center gap-1 px-3.5 py-2 rounded-full text-xs font-bold bg-[#F4F6F8] dark:bg-[#181A20] text-[#4E5968] dark:text-[#9CA3AF] hover:text-red-600 dark:hover:text-red-400 transition-transform active:scale-[0.97] cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  清除
                </button>
              )}
            </div>

            <p className="text-[11px] font-medium text-[#6B7684] dark:text-[#9CA3AF] leading-relaxed">
              金鑰僅儲存在您的瀏覽器本機（與「器材掃描」共用），不會上傳至伺服器。切換至「個人 AI API Key」後，除了輕量骨架量測外，還會擷取關鍵影格交由 Gemini 進行深度教練評估。
            </p>
          </div>
        )}

        {analysisError && (
          <div className="px-4 py-3 rounded-[20px] bg-red-500/12 text-xs font-bold text-red-600 dark:text-red-300">
            {analysisError}
          </div>
        )}
      </div>

      {/* Main Split Dashboard: Left Video Player + Right Coaching Report */}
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
            metrics={displayedMetrics}
            reps={reps}
            selectedRep={selectedRep}
            onSelectRep={handleSelectRep}
            fps={fps}
            currentFrame={currentFrame}
            isAnalyzing={isAnalyzing}
            isAiAnalyzing={isAiAnalyzing}
            aiReview={aiReview}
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
