import { FilesetResolver, PoseLandmarker } from '@mediapipe/tasks-vision';
import {
  DEFAULT_EMA_ALPHA,
  postProcessPoseFrames,
  type FramePoseData,
  type PoseLandmark,
} from '../../utils/biomechanics';

export interface SingleFramePoseResult {
  landmarks: PoseLandmark[];
  worldLandmarks?: PoseLandmark[];
}

const MEDIAPIPE_WASM_CDN =
  'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.2.3/wasm';

const POSE_MODEL_CDN =
  'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';

let landmarkerPromise: Promise<PoseLandmarker> | null = null;

/**
 * 取得單例 MediaPipe PoseLandmarker（IMAGE 模式，支援任意影格精準跳轉與批次採樣）
 */
export async function getPoseLandmarker(): Promise<PoseLandmarker> {
  if (!landmarkerPromise) {
    landmarkerPromise = (async () => {
      const vision = await FilesetResolver.forVisionTasks(MEDIAPIPE_WASM_CDN);

      try {
        return await PoseLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: POSE_MODEL_CDN,
            delegate: 'GPU',
          },
          runningMode: 'IMAGE',
          numPoses: 1,
          minPoseDetectionConfidence: 0.45,
          minPosePresenceConfidence: 0.45,
          minTrackingConfidence: 0.45,
        });
      } catch {
        // GPU delegate 在部分環境可能不可用，自動降級至 CPU
        return await PoseLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: POSE_MODEL_CDN,
            delegate: 'CPU',
          },
          runningMode: 'IMAGE',
          numPoses: 1,
          minPoseDetectionConfidence: 0.45,
          minPosePresenceConfidence: 0.45,
          minTrackingConfidence: 0.45,
        });
      }
    })();
  }
  return landmarkerPromise;
}

/**
 * 對單一 `<video>` 當前影格執行 33 關鍵點骨架偵測（同時回傳 2D 畫面座標與 3D 世界座標）
 */
export async function detectPoseOnVideoFrame(
  video: HTMLVideoElement,
): Promise<SingleFramePoseResult | null> {
  if (video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0) {
    return null;
  }

  const landmarker = await getPoseLandmarker();
  const result = landmarker.detect(video);
  const firstPose = result.landmarks?.[0];
  if (!firstPose || firstPose.length === 0) {
    return null;
  }

  const firstWorld = result.worldLandmarks?.[0];

  return {
    landmarks: firstPose.map((lm) => ({
      x: lm.x,
      y: lm.y,
      z: lm.z,
      visibility: lm.visibility,
    })),
    worldLandmarks:
      firstWorld && firstWorld.length > 0
        ? firstWorld.map((lm) => ({
            x: lm.x,
            y: lm.y,
            z: lm.z,
            visibility: lm.visibility,
          }))
        : undefined,
  };
}

/**
 * 將 `<video>` 精準 seek 至指定時間（秒），等待畫面解碼完成
 */
export function seekVideoToTime(
  video: HTMLVideoElement,
  targetTime: number,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const clamped = Math.max(
      0,
      Math.min(targetTime, Math.max(0, video.duration - 0.001)),
    );

    if (Math.abs(video.currentTime - clamped) < 0.002 && video.readyState >= 2) {
      resolve();
      return;
    }

    const onSeeked = () => {
      cleanup();
      resolve();
    };
    const onError = () => {
      cleanup();
      reject(new Error('影片跳轉影格時發生錯誤'));
    };
    const cleanup = () => {
      video.removeEventListener('seeked', onSeeked);
      video.removeEventListener('error', onError);
    };

    video.addEventListener('seeked', onSeeked, { once: true });
    video.addEventListener('error', onError, { once: true });
    video.currentTime = clamped;
  });
}

export interface BatchAnalysisOptions {
  /** 假設影片基準幀率，預設 30fps */
  fps?: number;
  /** 最大採樣影格數，避免過長影片阻塞瀏覽器 */
  maxSamples?: number;
  signal?: AbortSignal;
  onProgress?: (progress: {
    percent: number;
    currentFrame: number;
    totalFrames: number;
    sampledCount: number;
  }) => void;
}

/**
 * 對整支影片執行高頻率逐格 / 等距採樣，擷取 33 關鍵點序列
 */
export async function analyzeVideoFrames(
  video: HTMLVideoElement,
  options: BatchAnalysisOptions = {},
): Promise<{
  fps: number;
  totalFrames: number;
  frames: FramePoseData[];
}> {
  const fps = options.fps ?? 30;
  const maxSamples = options.maxSamples ?? 180;
  const duration = Number.isFinite(video.duration) ? video.duration : 0;

  if (duration <= 0) {
    throw new Error('影片長度無效，無法執行分析');
  }

  const totalFrames = Math.max(1, Math.round(duration * fps));
  // 決定採樣步距：短片幾乎逐格，長片自動調整步距維持流暢速度
  const frameStep = Math.max(1, Math.ceil(totalFrames / maxSamples));

  const landmarker = await getPoseLandmarker();
  const frames: FramePoseData[] = [];
  const originalTime = video.currentTime;
  const wasPlaying = !video.paused;
  if (wasPlaying) {
    video.pause();
  }

  let sampledCount = 0;

  try {
    for (let frame = 0; frame < totalFrames; frame += frameStep) {
      if (options.signal?.aborted) {
        throw new DOMException('分析已取消', 'AbortError');
      }

      const timestamp = frame / fps;
      await seekVideoToTime(video, timestamp);

      const result = landmarker.detect(video);
      const firstPose = result.landmarks?.[0];
      const firstWorld = result.worldLandmarks?.[0];
      if (firstPose && firstPose.length > 0) {
        frames.push({
          frame,
          timestamp,
          landmarks: firstPose.map((lm) => ({
            x: lm.x,
            y: lm.y,
            z: lm.z,
            visibility: lm.visibility,
          })),
          worldLandmarks:
            firstWorld && firstWorld.length > 0
              ? firstWorld.map((lm) => ({
                  x: lm.x,
                  y: lm.y,
                  z: lm.z,
                  visibility: lm.visibility,
                }))
              : undefined,
        });
      }

      sampledCount += 1;
      options.onProgress?.({
        percent: Math.min(100, Math.round(((frame + frameStep) / totalFrames) * 100)),
        currentFrame: frame,
        totalFrames,
        sampledCount,
      });

      // 讓出主執行緒一個微任務讓 UI 進度條保持流暢渲染
      await new Promise((r) => setTimeout(r, 0));
    }
  } finally {
    if (!options.signal?.aborted) {
      await seekVideoToTime(video, originalTime).catch(() => {});
    }
  }

  const processedFrames = postProcessPoseFrames(frames, DEFAULT_EMA_ALPHA);
  return { fps, totalFrames, frames: processedFrames };
}
