import type {
  BiomechanicalMetric,
  MovementArchetype,
  RepSummary,
  TimelineSegment,
} from '../types/fitness';

/**
 * MediaPipe Pose Landmarker 33 關鍵點索引常數
 * 使用 const 物件以符合 TypeScript erasableSyntaxOnly 設定
 */
export const POSE_LANDMARKS = {
  NOSE: 0,
  LEFT_EYE_INNER: 1,
  LEFT_EYE: 2,
  LEFT_EYE_OUTER: 3,
  RIGHT_EYE_INNER: 4,
  RIGHT_EYE: 5,
  RIGHT_EYE_OUTER: 6,
  LEFT_EAR: 7,
  RIGHT_EAR: 8,
  MOUTH_LEFT: 9,
  MOUTH_RIGHT: 10,
  LEFT_SHOULDER: 11,
  RIGHT_SHOULDER: 12,
  LEFT_ELBOW: 13,
  RIGHT_ELBOW: 14,
  LEFT_WRIST: 15,
  RIGHT_WRIST: 16,
  LEFT_PINKY: 17,
  RIGHT_PINKY: 18,
  LEFT_INDEX: 19,
  RIGHT_INDEX: 20,
  LEFT_THUMB: 21,
  RIGHT_THUMB: 22,
  LEFT_HIP: 23,
  RIGHT_HIP: 24,
  LEFT_KNEE: 25,
  RIGHT_KNEE: 26,
  LEFT_ANKLE: 27,
  RIGHT_ANKLE: 28,
  LEFT_HEEL: 29,
  RIGHT_HEEL: 30,
  LEFT_FOOT_INDEX: 31,
  RIGHT_FOOT_INDEX: 32,
} as const;

export interface Point2D {
  x: number;
  y: number;
}

export interface PoseLandmark extends Point2D {
  z?: number;
  visibility?: number;
}

export interface FramePoseData {
  frame: number;
  timestamp: number;
  /** 2D 歸一化影像座標（供 Canvas 繪製對齊影片畫面） */
  landmarks: PoseLandmark[];
  /** MediaPipe 3D 真實世界座標（公尺，供無 2D 透視畸變的生物力學角度計算） */
  worldLandmarks?: PoseLandmark[];
  /** 是否因遮擋瞬移或軀幹坍縮而被線性插值重建 */
  isInterpolated?: boolean;
}

export const MIN_LANDMARK_VISIBILITY = 0.65;
export const DEFAULT_EMA_ALPHA = 0.4;
export const VELOCITY_CLAMP_SHOULDER_RATIO = 0.25;
export const TORSO_COLLAPSE_MEDIAN_RATIO = 0.55;

export interface AngleOverlay {
  id: string;
  label: string;
  vertex: Point2D;
  pointA: Point2D;
  pointB: Point2D;
  angle: number;
  idealRange: [number, number];
  status: 'OPTIMAL' | 'WARNING' | 'ERROR';
}

export interface BiomechanicsAnalysisResult {
  metrics: BiomechanicalMetric[];
  timelineSegments: TimelineSegment[];
  reps: RepSummary[];
}

export const ARCHETYPE_LABELS: Record<MovementArchetype, string> = {
  SQUAT: '深蹲動作',
  HINGE: '硬舉 / 髖鉸鏈',
  HORIZONTAL_PUSH: '臥推 / 水平推',
  VERTICAL_PUSH: '肩推 / 垂直推',
  PULL: '划船 / 下拉動作',
  ISOLATION: '單關節孤立訓練',
  CUSTOM: '一般動作分析',
};

// ==========================================
// 基礎 2D / 3D 向量、濾波與統計工具函式
// ==========================================

/**
 * 計算三點構成的 2D 向量夾角（以 vertex 為頂點，計算 vector(vertex->a) 與 vector(vertex->c) 之夾角）
 * @returns 角度值，範圍 [0, 180]
 */
export function calculateAngle2D(
  a: Point2D,
  vertex: Point2D,
  c: Point2D,
): number {
  const v1x = a.x - vertex.x;
  const v1y = a.y - vertex.y;
  const v2x = c.x - vertex.x;
  const v2y = c.y - vertex.y;

  const mag1 = Math.hypot(v1x, v1y);
  const mag2 = Math.hypot(v2x, v2y);

  if (mag1 < 1e-6 || mag2 < 1e-6) {
    return 0;
  }

  const dot = v1x * v2x + v1y * v2y;
  const cosTheta = Math.max(-1, Math.min(1, dot / (mag1 * mag2)));
  return (Math.acos(cosTheta) * 180) / Math.PI;
}

/**
 * 計算三點構成的 3D 真實空間向量夾角（消除 2D 仰拍/斜拍透視畸變）
 * @returns 角度值，範圍 [0, 180]
 */
export function calculateAngle3D(
  a: PoseLandmark,
  vertex: PoseLandmark,
  c: PoseLandmark,
): number {
  const v1x = a.x - vertex.x;
  const v1y = a.y - vertex.y;
  const v1z = (a.z ?? 0) - (vertex.z ?? 0);
  const v2x = c.x - vertex.x;
  const v2y = c.y - vertex.y;
  const v2z = (c.z ?? 0) - (vertex.z ?? 0);

  const mag1 = Math.hypot(v1x, v1y, v1z);
  const mag2 = Math.hypot(v2x, v2y, v2z);

  if (mag1 < 1e-6 || mag2 < 1e-6) {
    return 0;
  }

  const dot = v1x * v2x + v1y * v2y + v1z * v2z;
  const cosTheta = Math.max(-1, Math.min(1, dot / (mag1 * mag2)));
  return (Math.acos(cosTheta) * 180) / Math.PI;
}

/**
 * 計算線段 (bottom -> top) 相對於垂直向上軸 (0, -1, 0) 的 3D 偏角
 * MediaPipe 世界座標系與影像座標系皆為 +Y 朝下，故垂直向上軸為 (0, -1, 0)
 */
export function calculateVerticalDeviation3D(
  top: PoseLandmark,
  bottom: PoseLandmark,
): number {
  const vx = top.x - bottom.x;
  const vy = top.y - bottom.y;
  const vz = (top.z ?? 0) - (bottom.z ?? 0);
  const mag = Math.hypot(vx, vy, vz);

  if (mag < 1e-6) {
    return 0;
  }

  const cosTheta = Math.max(-1, Math.min(1, -vy / mag));
  return (Math.acos(cosTheta) * 180) / Math.PI;
}

/**
 * 計算線段 (top -> bottom) 相對於垂直向下軸 (0, 1, 0) 的 3D 偏角
 */
export function calculateDownwardDeviation3D(
  bottom: PoseLandmark,
  top: PoseLandmark,
): number {
  const vx = bottom.x - top.x;
  const vy = bottom.y - top.y;
  const vz = (bottom.z ?? 0) - (top.z ?? 0);
  const mag = Math.hypot(vx, vy, vz);

  if (mag < 1e-6) {
    return 0;
  }

  const cosTheta = Math.max(-1, Math.min(1, vy / mag));
  return (Math.acos(cosTheta) * 180) / Math.PI;
}

/**
 * 計算線段 (bottom -> top) 相對於畫面垂直向上軸 (0, -1) 的 2D 偏角
 */
export function calculateVerticalDeviation(
  top: Point2D,
  bottom: Point2D,
): number {
  const vx = top.x - bottom.x;
  const vy = top.y - bottom.y;
  const mag = Math.hypot(vx, vy);

  if (mag < 1e-6) {
    return 0;
  }

  // 與垂直向上單位向量 (0, -1) 內積 = -vy
  const cosTheta = Math.max(-1, Math.min(1, -vy / mag));
  return (Math.acos(cosTheta) * 180) / Math.PI;
}

/**
 * 對連續影格的 2D 與 3D 關鍵點套用指數移動平均 (EMA) 平滑濾波，消除單格抖動雜訊
 * 保留原始 visibility 分數，確保低可信度遮擋偵測不受稀釋
 */
export function smoothPoseFrames(
  frames: FramePoseData[],
  alpha = DEFAULT_EMA_ALPHA,
): FramePoseData[] {
  if (frames.length <= 1) return frames;

  const clampedAlpha = Math.max(0.05, Math.min(1, alpha));
  const smoothed: FramePoseData[] = [];

  const smoothArray = (
    prev: PoseLandmark[],
    curr: PoseLandmark[],
  ): PoseLandmark[] => {
    return curr.map((lm, i) => {
      const prevLm = prev[i];
      if (!prevLm) return { ...lm };
      return {
        x: clampedAlpha * lm.x + (1 - clampedAlpha) * prevLm.x,
        y: clampedAlpha * lm.y + (1 - clampedAlpha) * prevLm.y,
        z:
          lm.z !== undefined && prevLm.z !== undefined
            ? clampedAlpha * lm.z + (1 - clampedAlpha) * prevLm.z
            : lm.z,
        visibility: lm.visibility,
      };
    });
  };

  let prevLandmarks = frames[0].landmarks;
  let prevWorld = frames[0].worldLandmarks;
  smoothed.push({
    ...frames[0],
    landmarks: prevLandmarks.map((lm) => ({ ...lm })),
    worldLandmarks: prevWorld?.map((lm) => ({ ...lm })),
  });

  for (let i = 1; i < frames.length; i += 1) {
    const cur = frames[i];
    const nextLandmarks =
      cur.landmarks.length === prevLandmarks.length
        ? smoothArray(prevLandmarks, cur.landmarks)
        : cur.landmarks.map((lm) => ({ ...lm }));

    let nextWorld: PoseLandmark[] | undefined;
    if (cur.worldLandmarks && cur.worldLandmarks.length > 0) {
      nextWorld =
        prevWorld && cur.worldLandmarks.length === prevWorld.length
          ? smoothArray(prevWorld, cur.worldLandmarks)
          : cur.worldLandmarks.map((lm) => ({ ...lm }));
    }

    prevLandmarks = nextLandmarks;
    if (nextWorld) {
      prevWorld = nextWorld;
    }

    smoothed.push({
      frame: cur.frame,
      timestamp: cur.timestamp,
      landmarks: nextLandmarks,
      worldLandmarks: nextWorld,
      isInterpolated: cur.isInterpolated,
    });
  }

  return smoothed;
}

function medianValue(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[mid - 1] + sorted[mid]) / 2
    : sorted[mid];
}

function getShoulderWidth2D(landmarks: PoseLandmark[]): number {
  const l = landmarks[POSE_LANDMARKS.LEFT_SHOULDER];
  const r = landmarks[POSE_LANDMARKS.RIGHT_SHOULDER];
  if (!l || !r) return 0;
  return Math.hypot(l.x - r.x, l.y - r.y);
}

function getTorsoLength2D(landmarks: PoseLandmark[]): number {
  const ls = landmarks[POSE_LANDMARKS.LEFT_SHOULDER];
  const rs = landmarks[POSE_LANDMARKS.RIGHT_SHOULDER];
  const lh = landmarks[POSE_LANDMARKS.LEFT_HIP];
  const rh = landmarks[POSE_LANDMARKS.RIGHT_HIP];
  if (!ls || !rs || !lh || !rh) return 0;
  const midSh = midpoint(ls, rs);
  const midHip = midpoint(lh, rh);
  return Math.hypot(midSh.x - midHip.x, midSh.y - midHip.y);
}

function interpolateLandmarkList(
  prev: PoseLandmark[],
  next: PoseLandmark[],
  t: number,
): PoseLandmark[] {
  const clampedT = Math.max(0, Math.min(1, t));
  return prev.map((a, i) => {
    const b = next[i] ?? a;
    return {
      x: a.x + (b.x - a.x) * clampedT,
      y: a.y + (b.y - a.y) * clampedT,
      z:
        a.z !== undefined && b.z !== undefined
          ? a.z + (b.z - a.z) * clampedT
          : a.z ?? b.z,
      visibility: Math.min(a.visibility ?? 0.5, b.visibility ?? 0.5) * 0.85,
    };
  });
}

const VELOCITY_CHECK_JOINTS: number[] = [
  POSE_LANDMARKS.LEFT_SHOULDER,
  POSE_LANDMARKS.RIGHT_SHOULDER,
  POSE_LANDMARKS.LEFT_ELBOW,
  POSE_LANDMARKS.RIGHT_ELBOW,
  POSE_LANDMARKS.LEFT_WRIST,
  POSE_LANDMARKS.RIGHT_WRIST,
  POSE_LANDMARKS.LEFT_HIP,
  POSE_LANDMARKS.RIGHT_HIP,
  POSE_LANDMARKS.LEFT_KNEE,
  POSE_LANDMARKS.RIGHT_KNEE,
];

/**
 * 全片逐格後處理：
 * 1. 速度限制 (Velocity Clamping)：單幀關鍵點位移超過基準肩寬 25% 即判定瞬移異常
 * 2. 軀幹坍縮檢查：軀幹長度驟減至中位數 55% 以下即判定遮擋失真
 * 3. 遮擋幀線性插值補全：以前後最近正常影格重建平滑軌跡並標記 isInterpolated = true
 * 4. 套用 EMA 平滑濾波消除殘餘抖動
 */
export function postProcessPoseFrames(
  frames: FramePoseData[],
  emaAlpha = DEFAULT_EMA_ALPHA,
): FramePoseData[] {
  if (frames.length <= 2) {
    return smoothPoseFrames(frames, emaAlpha);
  }

  const shoulderWidths: number[] = [];
  const torsoLengths: number[] = [];
  for (const f of frames) {
    if (f.landmarks.length < 29) continue;
    const sw = getShoulderWidth2D(f.landmarks);
    const tl = getTorsoLength2D(f.landmarks);
    if (sw > 0.01) shoulderWidths.push(sw);
    if (tl > 0.01) torsoLengths.push(tl);
  }

  const medianShoulder = medianValue(shoulderWidths);
  const medianTorso = medianValue(torsoLengths);
  // 側面視角肩寬投影較窄，以軀幹長度比例保底避免誤判正常移動
  const baselineShoulderScale = Math.max(
    medianShoulder,
    medianTorso * 0.45,
    0.08,
  );
  const maxStepDisp = baselineShoulderScale * VELOCITY_CLAMP_SHOULDER_RATIO;
  const minTorsoLength = medianTorso * TORSO_COLLAPSE_MEDIAN_RATIO;

  const flagged: boolean[] = new Array(frames.length).fill(false);
  let lastValidIdx = -1;
  let consecutiveVelocityFlags = 0;

  for (let i = 0; i < frames.length; i += 1) {
    const f = frames[i];
    if (f.landmarks.length < 29) {
      flagged[i] = true;
      continue;
    }

    // 1. 軀幹長度驟減偵測 (< 55% 中位數)
    const torsoLen = getTorsoLength2D(f.landmarks);
    const torsoCollapsed = medianTorso > 0.05 && torsoLen < minTorsoLength;
    if (torsoCollapsed) {
      flagged[i] = true;
      continue;
    }

    // 2. 單幀關鍵點速度限制 (> 基準肩寬 25%)
    if (lastValidIdx >= 0) {
      const prev = frames[lastValidIdx];
      let maxDisp = 0;
      for (const jIdx of VELOCITY_CHECK_JOINTS) {
        const curLm = f.landmarks[jIdx];
        const prevLm = prev.landmarks[jIdx];
        if (!curLm || !prevLm) continue;
        const vis = Math.min(curLm.visibility ?? 0, prevLm.visibility ?? 0);
        if (vis < 0.4) continue;
        const disp = Math.hypot(curLm.x - prevLm.x, curLm.y - prevLm.y);
        if (disp > maxDisp) {
          maxDisp = disp;
        }
      }

      if (maxDisp > maxStepDisp && consecutiveVelocityFlags < 12) {
        flagged[i] = true;
        consecutiveVelocityFlags += 1;
        continue;
      }
    }

    lastValidIdx = i;
    consecutiveVelocityFlags = 0;
  }

  // 3. 對連續標記為 isInterpolated 的失真區間進行前後正常影格線性插值重建
  const reconstructed: FramePoseData[] = frames.map((f, idx) => ({
    ...f,
    landmarks: f.landmarks.map((lm) => ({ ...lm })),
    worldLandmarks: f.worldLandmarks?.map((lm) => ({ ...lm })),
    isInterpolated: flagged[idx],
  }));

  let i = 0;
  while (i < reconstructed.length) {
    if (!flagged[i]) {
      i += 1;
      continue;
    }

    const spanStart = i;
    while (i < reconstructed.length && flagged[i]) {
      i += 1;
    }
    const spanEnd = i - 1;

    const prevIdx = spanStart - 1;
    const nextIdx = spanEnd + 1;
    const hasPrev = prevIdx >= 0 && !flagged[prevIdx];
    const hasNext = nextIdx < reconstructed.length && !flagged[nextIdx];

    for (let k = spanStart; k <= spanEnd; k += 1) {
      if (hasPrev && hasNext) {
        const prevFrame = reconstructed[prevIdx];
        const nextFrame = reconstructed[nextIdx];
        const totalGap = Math.max(1, nextFrame.frame - prevFrame.frame);
        const t = (reconstructed[k].frame - prevFrame.frame) / totalGap;

        reconstructed[k].landmarks = interpolateLandmarkList(
          prevFrame.landmarks,
          nextFrame.landmarks,
          t,
        );
        if (prevFrame.worldLandmarks && nextFrame.worldLandmarks) {
          reconstructed[k].worldLandmarks = interpolateLandmarkList(
            prevFrame.worldLandmarks,
            nextFrame.worldLandmarks,
            t,
          );
        }
      } else if (hasPrev) {
        const prevFrame = reconstructed[prevIdx];
        reconstructed[k].landmarks = prevFrame.landmarks.map((lm) => ({ ...lm }));
        reconstructed[k].worldLandmarks = prevFrame.worldLandmarks?.map(
          (lm) => ({ ...lm }),
        );
      } else if (hasNext) {
        const nextFrame = reconstructed[nextIdx];
        reconstructed[k].landmarks = nextFrame.landmarks.map((lm) => ({ ...lm }));
        reconstructed[k].worldLandmarks = nextFrame.worldLandmarks?.map(
          (lm) => ({ ...lm }),
        );
      }
      reconstructed[k].isInterpolated = true;
    }
  }

  // 4. 最後套用 EMA 平滑濾波
  return smoothPoseFrames(reconstructed, emaAlpha);
}

/**
 * 檢查指定關節點是否全部達到最低可信度閾值 (預設 visibility >= 0.65)
 */
function areLandmarksReliable(
  frame: FramePoseData,
  indices: number[],
  minVisibility = MIN_LANDMARK_VISIBILITY,
): boolean {
  for (const idx of indices) {
    const vis =
      frame.landmarks[idx]?.visibility ??
      frame.worldLandmarks?.[idx]?.visibility ??
      0;
    if (vis < minVisibility) {
      return false;
    }
  }
  return true;
}

/**
 * 取得計算用的關節座標（優先使用 MediaPipe 3D poseWorldLandmarks，無則降級至 2D landmarks）
 */
function getCalcLandmarks(frame: FramePoseData): {
  points: PoseLandmark[];
  is3D: boolean;
} {
  if (frame.worldLandmarks && frame.worldLandmarks.length >= 29) {
    return { points: frame.worldLandmarks, is3D: true };
  }
  return { points: frame.landmarks, is3D: false };
}

function calcJointAngle(
  points: PoseLandmark[],
  is3D: boolean,
  aIdx: number,
  vIdx: number,
  cIdx: number,
): number {
  return is3D
    ? calculateAngle3D(points[aIdx], points[vIdx], points[cIdx])
    : calculateAngle2D(points[aIdx], points[vIdx], points[cIdx]);
}

function calcVerticalAngle(
  points: PoseLandmark[],
  is3D: boolean,
  topIdx: number,
  bottomIdx: number,
): number {
  return is3D
    ? calculateVerticalDeviation3D(points[topIdx], points[bottomIdx])
    : calculateVerticalDeviation(points[topIdx], points[bottomIdx]);
}

/**
 * 計算樣本陣列的第 P 百分位數（例如 P10 作為抗雜訊最小值、P90 作為抗雜訊最大值）
 * 回傳百分位數值與最接近該數值的代表影格
 */
function getPercentileSample(
  samples: Array<{ frame: number; value: number }>,
  percentile: number,
): { frame: number; value: number } {
  if (samples.length === 0) {
    return { frame: 0, value: 0 };
  }
  const sorted = [...samples].sort((a, b) => a.value - b.value);
  const rank = (percentile / 100) * (sorted.length - 1);
  const lowerIdx = Math.floor(rank);
  const upperIdx = Math.ceil(rank);
  const weight = rank - lowerIdx;
  const value =
    lowerIdx === upperIdx
      ? sorted[lowerIdx].value
      : sorted[lowerIdx].value * (1 - weight) + sorted[upperIdx].value * weight;

  const nearestIdx = Math.round(rank);
  return {
    frame: sorted[nearestIdx].frame,
    value,
  };
}

/**
 * 計算兩點連線相對於水平線的傾角（0° = 完全水平，90° = 垂直）
 */
export function calculateHorizontalDeviation(a: Point2D, b: Point2D): number {
  const dx = Math.abs(b.x - a.x);
  const dy = Math.abs(b.y - a.y);
  if (dx < 1e-6 && dy < 1e-6) {
    return 0;
  }
  return (Math.atan2(dy, dx) * 180) / Math.PI;
}

/**
 * 計算兩點中點
 */
export function midpoint(a: Point2D, b: Point2D): Point2D {
  return {
    x: (a.x + b.x) / 2,
    y: (a.y + b.y) / 2,
  };
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

/**
 * 判斷影片中較清晰（面向鏡頭）的一側：LEFT 或 RIGHT
 */
export function getDominantSide(landmarks: PoseLandmark[]): 'LEFT' | 'RIGHT' {
  const leftIndices = [
    POSE_LANDMARKS.LEFT_SHOULDER,
    POSE_LANDMARKS.LEFT_ELBOW,
    POSE_LANDMARKS.LEFT_HIP,
    POSE_LANDMARKS.LEFT_KNEE,
    POSE_LANDMARKS.LEFT_ANKLE,
  ];
  const rightIndices = [
    POSE_LANDMARKS.RIGHT_SHOULDER,
    POSE_LANDMARKS.RIGHT_ELBOW,
    POSE_LANDMARKS.RIGHT_HIP,
    POSE_LANDMARKS.RIGHT_KNEE,
    POSE_LANDMARKS.RIGHT_ANKLE,
  ];

  const leftVis =
    leftIndices.reduce((sum, i) => sum + (landmarks[i]?.visibility ?? 0.5), 0) /
    leftIndices.length;
  const rightVis =
    rightIndices.reduce((sum, i) => sum + (landmarks[i]?.visibility ?? 0.5), 0) /
    rightIndices.length;

  return leftVis >= rightVis ? 'LEFT' : 'RIGHT';
}

function getSideIndices(side: 'LEFT' | 'RIGHT') {
  if (side === 'LEFT') {
    return {
      shoulder: POSE_LANDMARKS.LEFT_SHOULDER,
      elbow: POSE_LANDMARKS.LEFT_ELBOW,
      wrist: POSE_LANDMARKS.LEFT_WRIST,
      hip: POSE_LANDMARKS.LEFT_HIP,
      knee: POSE_LANDMARKS.LEFT_KNEE,
      ankle: POSE_LANDMARKS.LEFT_ANKLE,
      labelPrefix: '左',
    };
  }
  return {
    shoulder: POSE_LANDMARKS.RIGHT_SHOULDER,
    elbow: POSE_LANDMARKS.RIGHT_ELBOW,
    wrist: POSE_LANDMARKS.RIGHT_WRIST,
    hip: POSE_LANDMARKS.RIGHT_HIP,
    knee: POSE_LANDMARKS.RIGHT_KNEE,
    ankle: POSE_LANDMARKS.RIGHT_ANKLE,
    labelPrefix: '右',
  };
}

function computeConfidence(
  frames: FramePoseData[],
  landmarkIndices: number[],
): 'HIGH' | 'MEDIUM' | 'LOW' {
  if (frames.length === 0 || landmarkIndices.length === 0) return 'LOW';
  let sum = 0;
  let count = 0;
  for (const f of frames) {
    for (const idx of landmarkIndices) {
      const lm = f.landmarks[idx];
      if (lm) {
        sum += lm.visibility ?? 0.65;
        count += 1;
      }
    }
  }
  const avg = count > 0 ? sum / count : 0;
  if (avg >= 0.72) return 'HIGH';
  if (avg >= 0.45) return 'MEDIUM';
  return 'LOW';
}

function evaluateStatus(
  value: number,
  idealRange: [number, number],
  warningMargin = 10,
): 'OPTIMAL' | 'WARNING' | 'ERROR' {
  const [min, max] = idealRange;
  if (value >= min && value <= max) return 'OPTIMAL';
  if (value >= min - warningMargin && value <= max + warningMargin) {
    return 'WARNING';
  }
  return 'ERROR';
}

/**
 * 從異常影格候選陣列中挑選最具代表性、間距分佈均勻的關鍵影格（最多 maxCount 個）
 */
function pickRepresentativeFrames(
  candidates: Array<{ frame: number; severity: number }>,
  maxCount = 5,
): number[] {
  if (candidates.length === 0) return [];
  const sortedBySeverity = [...candidates].sort(
    (a, b) => b.severity - a.severity,
  );
  const selected: number[] = [];
  const minGap = 6; // 至少間隔 6 影格避免按鈕過於密集

  for (const item of sortedBySeverity) {
    if (selected.length >= maxCount) break;
    const tooClose = selected.some((f) => Math.abs(f - item.frame) < minGap);
    if (!tooClose) {
      selected.push(item.frame);
    }
  }

  // 若過濾後不足且原本有候選，補上最嚴重的影格
  if (selected.length === 0 && sortedBySeverity[0]) {
    selected.push(sortedBySeverity[0].frame);
  }

  return selected.sort((a, b) => a - b);
}

// ==========================================
// 單一影格即時量角器疊加資料（供 Canvas 繪製）
// ==========================================

/**
 * 依據當前動作原型與 33 關鍵點，回傳要在影片畫面上即時繪製的關節角度弧線與標籤
 */
export function getFrameAngleOverlays(
  landmarks: PoseLandmark[],
  archetype: MovementArchetype,
  worldLandmarks?: PoseLandmark[] | null,
): AngleOverlay[] {
  if (landmarks.length < 29) return [];

  const side = getDominantSide(landmarks);
  const idx = getSideIndices(side);
  const shoulder = landmarks[idx.shoulder];
  const elbow = landmarks[idx.elbow];
  const wrist = landmarks[idx.wrist];
  const hip = landmarks[idx.hip];
  const knee = landmarks[idx.knee];
  const ankle = landmarks[idx.ankle];

  const use3D = Boolean(worldLandmarks && worldLandmarks.length >= 29);
  const pts = use3D && worldLandmarks ? worldLandmarks : landmarks;

  const isVisible = (indices: number[]) =>
    indices.every((i) => (landmarks[i]?.visibility ?? 0) >= MIN_LANDMARK_VISIBILITY);

  const overlays: AngleOverlay[] = [];

  const verticalRefFromHip: Point2D = { x: hip.x, y: hip.y - 0.18 };
  const verticalRefFromShoulder: Point2D = {
    x: shoulder.x,
    y: shoulder.y + 0.18,
  };
  const verticalRefFromElbow: Point2D = { x: elbow.x, y: elbow.y - 0.16 };

  switch (archetype) {
    case 'SQUAT': {
      const kneeAngle = calcJointAngle(pts, use3D, idx.hip, idx.knee, idx.ankle);
      const hipAngle = calcJointAngle(pts, use3D, idx.shoulder, idx.hip, idx.knee);
      const torsoLean = calcVerticalAngle(pts, use3D, idx.shoulder, idx.hip);

      if (isVisible([idx.hip, idx.knee, idx.ankle])) {
        overlays.push({
          id: 'knee',
          label: `${idx.labelPrefix}膝`,
          vertex: knee,
          pointA: hip,
          pointB: ankle,
          angle: round1(kneeAngle),
          idealRange: [65, 105],
          status: kneeAngle < 60 ? 'ERROR' : 'OPTIMAL',
        });
      }
      if (isVisible([idx.shoulder, idx.hip])) {
        overlays.push({
          id: 'torso',
          label: '軀幹前傾',
          vertex: hip,
          pointA: verticalRefFromHip,
          pointB: shoulder,
          angle: round1(torsoLean),
          idealRange: [0, 45],
          status: evaluateStatus(torsoLean, [0, 45], 10),
        });
      }
      if (isVisible([idx.shoulder, idx.hip, idx.knee])) {
        overlays.push({
          id: 'hip',
          label: `${idx.labelPrefix}髖`,
          vertex: hip,
          pointA: shoulder,
          pointB: knee,
          angle: round1(hipAngle),
          idealRange: [55, 180],
          status: hipAngle < 45 ? 'WARNING' : 'OPTIMAL',
        });
      }
      break;
    }

    case 'HINGE': {
      const hipAngle = calcJointAngle(pts, use3D, idx.shoulder, idx.hip, idx.knee);
      const torsoLean = calcVerticalAngle(pts, use3D, idx.shoulder, idx.hip);
      const kneeAngle = calcJointAngle(pts, use3D, idx.hip, idx.knee, idx.ankle);

      if (isVisible([idx.shoulder, idx.hip, idx.knee])) {
        overlays.push({
          id: 'hip',
          label: `${idx.labelPrefix}髖鉸鏈`,
          vertex: hip,
          pointA: shoulder,
          pointB: knee,
          angle: round1(hipAngle),
          idealRange: [65, 175],
          status: hipAngle < 55 ? 'ERROR' : 'OPTIMAL',
        });
      }
      if (isVisible([idx.shoulder, idx.hip])) {
        overlays.push({
          id: 'torso',
          label: '軀幹前傾',
          vertex: hip,
          pointA: verticalRefFromHip,
          pointB: shoulder,
          angle: round1(torsoLean),
          idealRange: [0, 82],
          status: evaluateStatus(torsoLean, [0, 82], 10),
        });
      }
      if (isVisible([idx.hip, idx.knee, idx.ankle])) {
        overlays.push({
          id: 'knee',
          label: `${idx.labelPrefix}膝鎖定`,
          vertex: knee,
          pointA: hip,
          pointB: ankle,
          angle: round1(kneeAngle),
          idealRange: [145, 180],
          status: evaluateStatus(kneeAngle, [145, 180], 12),
        });
      }
      break;
    }

    case 'HORIZONTAL_PUSH': {
      const elbowAngle = calcJointAngle(
        pts,
        use3D,
        idx.shoulder,
        idx.elbow,
        idx.wrist,
      );
      const shoulderAngle = calcJointAngle(
        pts,
        use3D,
        idx.hip,
        idx.shoulder,
        idx.elbow,
      );
      const forearmDev3D = calcVerticalAngle(pts, use3D, idx.wrist, idx.elbow);
      const forearmDev2D = calculateVerticalDeviation(wrist, elbow);
      const forearmDev = Math.min(forearmDev3D, forearmDev2D);
      const isBottomPhase = elbowAngle <= 115;

      if (isVisible([idx.shoulder, idx.elbow, idx.wrist])) {
        overlays.push({
          id: 'elbow',
          label: `${idx.labelPrefix}手肘`,
          vertex: elbow,
          pointA: shoulder,
          pointB: wrist,
          angle: round1(elbowAngle),
          idealRange: [45, 95],
          status: elbowAngle < 38 ? 'WARNING' : 'OPTIMAL',
        });
      }
      if (isVisible([idx.hip, idx.shoulder, idx.elbow])) {
        overlays.push({
          id: 'shoulder',
          label: `${idx.labelPrefix}肩外展`,
          vertex: shoulder,
          pointA: hip,
          pointB: elbow,
          angle: round1(shoulderAngle),
          idealRange: [30, 75],
          // 頂端鎖定時手臂垂直於軀幹（自然 ~90°），僅在下放階段評估手肘外開
          status: isBottomPhase
            ? evaluateStatus(shoulderAngle, [30, 75], 12)
            : 'OPTIMAL',
        });
      }
      if (isVisible([idx.elbow, idx.wrist])) {
        overlays.push({
          id: 'forearm',
          label: '前臂偏角',
          vertex: elbow,
          pointA: verticalRefFromElbow,
          pointB: wrist,
          angle: round1(forearmDev),
          idealRange: [0, 22],
          status: evaluateStatus(forearmDev, [0, 22], 12),
        });
      }
      break;
    }

    case 'VERTICAL_PUSH': {
      const elbowAngle = calcJointAngle(
        pts,
        use3D,
        idx.shoulder,
        idx.elbow,
        idx.wrist,
      );
      const shoulderAngle = calcJointAngle(
        pts,
        use3D,
        idx.hip,
        idx.shoulder,
        idx.elbow,
      );
      const torsoLean = calcVerticalAngle(pts, use3D, idx.shoulder, idx.hip);

      if (isVisible([idx.shoulder, idx.elbow, idx.wrist])) {
        overlays.push({
          id: 'elbow',
          label: `${idx.labelPrefix}手肘`,
          vertex: elbow,
          pointA: shoulder,
          pointB: wrist,
          angle: round1(elbowAngle),
          idealRange: [65, 180],
          status: 'OPTIMAL',
        });
      }
      if (isVisible([idx.hip, idx.shoulder, idx.elbow])) {
        overlays.push({
          id: 'shoulder',
          label: `${idx.labelPrefix}肩屈`,
          vertex: shoulder,
          pointA: hip,
          pointB: elbow,
          angle: round1(shoulderAngle),
          idealRange: [40, 180],
          status: 'OPTIMAL',
        });
      }
      if (isVisible([idx.shoulder, idx.hip])) {
        overlays.push({
          id: 'torso',
          label: '軀幹後仰',
          vertex: hip,
          pointA: verticalRefFromHip,
          pointB: shoulder,
          angle: round1(torsoLean),
          idealRange: [0, 15],
          status: evaluateStatus(torsoLean, [0, 15], 8),
        });
      }
      break;
    }

    case 'PULL': {
      const elbowAngle = calcJointAngle(
        pts,
        use3D,
        idx.shoulder,
        idx.elbow,
        idx.wrist,
      );
      const shoulderAngle = calcJointAngle(
        pts,
        use3D,
        idx.hip,
        idx.shoulder,
        idx.elbow,
      );
      const torsoSwing = calcVerticalAngle(pts, use3D, idx.shoulder, idx.hip);

      if (isVisible([idx.shoulder, idx.elbow, idx.wrist])) {
        overlays.push({
          id: 'elbow',
          label: `${idx.labelPrefix}手肘`,
          vertex: elbow,
          pointA: shoulder,
          pointB: wrist,
          angle: round1(elbowAngle),
          idealRange: [35, 175],
          status: 'OPTIMAL',
        });
      }
      if (isVisible([idx.hip, idx.shoulder, idx.elbow])) {
        overlays.push({
          id: 'shoulder',
          label: `${idx.labelPrefix}肩角`,
          vertex: shoulder,
          pointA: hip,
          pointB: elbow,
          angle: round1(shoulderAngle),
          idealRange: [20, 170],
          status: 'OPTIMAL',
        });
      }
      if (isVisible([idx.shoulder, idx.hip])) {
        overlays.push({
          id: 'torso',
          label: '軀幹擺動',
          vertex: hip,
          pointA: verticalRefFromHip,
          pointB: shoulder,
          angle: round1(torsoSwing),
          idealRange: [0, 22],
          status: evaluateStatus(torsoSwing, [0, 22], 10),
        });
      }
      break;
    }

    case 'ISOLATION': {
      const elbowAngle = calcJointAngle(
        pts,
        use3D,
        idx.shoulder,
        idx.elbow,
        idx.wrist,
      );
      const upperArmDrift = use3D
        ? calculateDownwardDeviation3D(pts[idx.elbow], pts[idx.shoulder])
        : calculateAngle2D(verticalRefFromShoulder, shoulder, elbow);

      if (isVisible([idx.shoulder, idx.elbow, idx.wrist])) {
        overlays.push({
          id: 'elbow',
          label: `${idx.labelPrefix}屈肘`,
          vertex: elbow,
          pointA: shoulder,
          pointB: wrist,
          angle: round1(elbowAngle),
          idealRange: [30, 175],
          status: 'OPTIMAL',
        });
      }
      if (isVisible([idx.shoulder, idx.elbow])) {
        overlays.push({
          id: 'upperArm',
          label: '大臂擺動',
          vertex: shoulder,
          pointA: verticalRefFromShoulder,
          pointB: elbow,
          angle: round1(upperArmDrift),
          idealRange: [0, 22],
          status: evaluateStatus(upperArmDrift, [0, 22], 10),
        });
      }
      break;
    }

    case 'CUSTOM':
    default: {
      const kneeAngle = calcJointAngle(pts, use3D, idx.hip, idx.knee, idx.ankle);
      const elbowAngle = calcJointAngle(
        pts,
        use3D,
        idx.shoulder,
        idx.elbow,
        idx.wrist,
      );
      const torsoLean = calcVerticalAngle(pts, use3D, idx.shoulder, idx.hip);

      if (isVisible([idx.shoulder, idx.hip])) {
        overlays.push({
          id: 'torso',
          label: '軀幹偏角',
          vertex: hip,
          pointA: verticalRefFromHip,
          pointB: shoulder,
          angle: round1(torsoLean),
          idealRange: [0, 35],
          status: evaluateStatus(torsoLean, [0, 35], 12),
        });
      }
      if (isVisible([idx.hip, idx.knee, idx.ankle])) {
        overlays.push({
          id: 'knee',
          label: `${idx.labelPrefix}膝`,
          vertex: knee,
          pointA: hip,
          pointB: ankle,
          angle: round1(kneeAngle),
          idealRange: [60, 180],
          status: 'OPTIMAL',
        });
      }
      if (isVisible([idx.shoulder, idx.elbow, idx.wrist])) {
        overlays.push({
          id: 'elbow',
          label: `${idx.labelPrefix}肘`,
          vertex: elbow,
          pointA: shoulder,
          pointB: wrist,
          angle: round1(elbowAngle),
          idealRange: [35, 180],
          status: 'OPTIMAL',
        });
      }
      break;
    }
  }

  return overlays;
}

// ==========================================
// 時間軸區段合併工具
// ==========================================

function mergeTimelineSegments(
  frameStatuses: Array<{
    frame: number;
    status: 'VALID' | 'WARNING' | 'INVALID' | 'SETUP';
  }>,
): TimelineSegment[] {
  if (frameStatuses.length === 0) return [];

  const segments: TimelineSegment[] = [];
  let current: TimelineSegment = {
    startFrame: frameStatuses[0].frame,
    endFrame: frameStatuses[0].frame,
    status: frameStatuses[0].status,
  };

  for (let i = 1; i < frameStatuses.length; i += 1) {
    const item = frameStatuses[i];
    if (item.status === current.status) {
      current.endFrame = item.frame;
    } else {
      segments.push(current);
      current = {
        startFrame: item.frame,
        endFrame: item.frame,
        status: item.status,
      };
    }
  }
  segments.push(current);
  return segments;
}

// ==========================================
// 六大動作原型生物力學分析主引擎
// ==========================================

/**
 * 針對完整影格序列執行對應動作原型的生物力學診斷，產出指標陣列與異常區段時間軸
 */
/**
 * 為每項生物力學指標生成私人教練口吻的白話標題與具體調整建議
 */
function buildCoachingCopy(metric: BiomechanicalMetric): {
  plainTitle: string;
  coachingTip: string;
} {
  const { id, value, idealRange, status, name } = metric;
  const isLow = value < idealRange[0];
  const isHigh = value > idealRange[1];

  switch (id) {
    case 'squat-knee-depth':
      return {
        plainTitle: '下蹲深度',
        coachingTip:
          status === 'OPTIMAL'
            ? '下蹲深度很到位，大腿已達平行或略低位置，能充分刺激股四頭與臀部肌群。'
            : isHigh
              ? '下蹲還差一點深度，試著放慢離心並讓髖關節再往下沉至與膝蓋平行，發力會更完整。'
              : '蹲得非常深，請留意底部時骨盆是否出現眨眼（圓背），核心要全程繃緊。',
      };
    case 'squat-torso-lean':
      return {
        plainTitle: '上半身前傾控制',
        coachingTip:
          status === 'OPTIMAL'
            ? '上半身角度控制得非常穩，重心有好好壓在足中上方，下背負擔很低。'
            : isHigh
              ? '起身或底部時上半身稍微太往前趴了，試著吸氣撐開核心、挺胸讓胸口朝向正前方。'
              : '軀幹保持得很直立，只要重心穩定、膝蓋對準腳尖即可繼續保持。',
      };
    case 'squat-hip-angle':
      return {
        plainTitle: '髖關節下沉幅度',
        coachingTip:
          status === 'OPTIMAL'
            ? '屈髖與屈膝的節奏配合得很順暢，臀腿共同分擔了重量。'
            : isLow
              ? '底部折髖角度偏小，容易把壓力轉移到下背，試著稍微墊高腳跟或調整站距。'
              : '髖關節尚未完全打開下沉，下蹲時可以先想像屁股微微往後坐。',
      };
    case 'squat-knee-symmetry':
      return {
        plainTitle: '左右腿發力對稱度',
        coachingTip:
          status === 'OPTIMAL'
            ? '雙腿下蹲與起身非常對稱，左右平衡感很棒。'
            : '左右腳的受力稍微不太平均，起槓前確認雙腳站距對稱，起身時雙腳均勻踩地發力。',
      };
    case 'hinge-hip-angle':
      return {
        plainTitle: '屈髖折疊幅度',
        coachingTip:
          status === 'OPTIMAL'
            ? '髖鉸鏈動作很標準，有確實把臀部向後推來拉長腿後側。'
            : isLow
              ? '下放角度較深，確認背部全程打直不圓背，感受腿後側緊繃即可折返拉起。'
              : '屈髖幅度可以再多一點，試著把重心往後移、想像用屁股去輕碰身後的牆壁。',
      };
    case 'hinge-torso-lean':
      return {
        plainTitle: '背部前傾角度',
        coachingTip:
          status === 'OPTIMAL'
            ? '背部角度非常理想，力量有集中傳導到臀大肌與腿後側。'
            : isHigh
              ? '上半身放得有點太低平，留意腰椎是否承受過多剪力，下放至小腿中段即可。'
              : '上半身前傾幅度偏小，可以試著讓臀部再往後推、胸口自然朝地板延伸。',
      };
    case 'hinge-knee-lock':
      return {
        plainTitle: '膝蓋微彎穩定度',
        coachingTip:
          status === 'OPTIMAL'
            ? '膝蓋維持很棒的微彎角度，沒有把硬舉做成深蹲，後側鏈發力很純粹。'
            : isLow
              ? '下放時膝蓋彎得稍微太多了，試著固定小腿幾乎垂直地面，專注在屁股往後推。'
              : '膝蓋幾乎完全鎖死，建議保持約 10°～15° 的自然微彎，能保護膝關節並更好啟動臀肌。',
      };
    case 'hpush-elbow-depth':
      return {
        plainTitle: '下放深度與手肘折疊',
        coachingTip:
          status === 'OPTIMAL'
            ? '下放深度非常標準，胸肌有得到完整拉伸，手肘與肩膀都處於安全發力位置。'
            : isLow
              ? '下放到底部時手肘折疊得比較緊，試著稍微加寬一點握距，讓前臂更自然垂直地面。'
              : '下放幅度偏淺，可以放慢控制讓槓鈴或啞鈴再往下多帶一點行程，胸肌感受度會更好。',
      };
    case 'hpush-shoulder-abduction':
      return {
        plainTitle: '手肘開合角度',
        coachingTip:
          status === 'OPTIMAL'
            ? '手肘開合角度控制得很漂亮，既能保護肩膀又能把張力集中在胸肌上。'
            : isHigh
              ? '下放時手肘稍微太開了，試著讓大臂與身體呈約 45° 夾角，能更保護肩膀並集中胸肌發力。'
              : '手肘夾得比較靠近身體，這樣會偏向三頭肌發力；若想練胸，可以讓手肘稍微打開一點。',
      };
    case 'hpush-forearm-vertical':
      return {
        plainTitle: '前臂垂直穩定度',
        coachingTip:
          status === 'OPTIMAL'
            ? '手腕穩穩疊在手肘正上方，推舉力量傳導非常直接有效率。'
            : '下放與推起時前臂有些微傾斜，試著調整握距與落點，讓手腕始終對齊在手肘正上方。',
      };
    case 'vpush-lockout-elbow':
      return {
        plainTitle: '頂端推直鎖定',
        coachingTip:
          status === 'OPTIMAL'
            ? '過頭推舉的頂端伸展非常完整，肩部與三頭都有充分收縮。'
            : '推到最高點時手肘還差一點點伸直，試著在頂端多推高一點並穩定停頓半秒。',
      };
    case 'vpush-shoulder-flexion':
      return {
        plainTitle: '過頭舉高行程',
        coachingTip:
          status === 'OPTIMAL'
            ? '手臂有順利舉到耳朵兩側正上方，肩關節活動度表現很好。'
            : '舉高時手臂稍微偏在身體前方，推過頭頂後可以讓頭部微微往前探、把重量穩在重心正上方。',
      };
    case 'vpush-torso-arch':
      return {
        plainTitle: '核心穩定與下背控制',
        coachingTip:
          status === 'OPTIMAL'
            ? '推舉過程核心繃得很穩，沒有出現過度後仰借力的情況。'
            : '推起時下背稍微有點反弓後仰，試著夾緊臀部與腹部、肋骨微微下壓來保護腰椎。',
      };
    case 'pull-elbow-peak':
      return {
        plainTitle: '拉至頂峰收縮度',
        coachingTip:
          status === 'OPTIMAL'
            ? '拉動的行程非常完整，頂峰收縮很到位。'
            : isHigh
              ? '拉到頂點時行程還差一點，試著專注把「手肘往後下方帶」，並在最緊處停頓一秒。'
              : '手肘彎曲非常深，留意不要過度用手臂代償，把專注力放回肩胛骨後收。',
      };
    case 'pull-shoulder-adduction':
      return {
        plainTitle: '背部夾緊行程',
        coachingTip:
          status === 'OPTIMAL'
            ? '背闊肌與中背的收縮行程很漂亮，發力軌跡順暢。'
            : '拉動時試著先沉肩再向後帶動手肘，避免聳肩，能讓背部發力感更明顯。',
      };
    case 'pull-torso-swing':
      return {
        plainTitle: '身體穩定度',
        coachingTip:
          status === 'OPTIMAL'
            ? '軀幹全程保持得非常穩，沒有靠慣性甩動借力，訓練品質很高。'
            : '拉起時身體稍微有前後晃動借力，建議稍微減輕一點重量並收緊核心，讓背部主導發力。',
      };
    case 'iso-elbow-peak':
      return {
        plainTitle: '頂峰收縮幅度',
        coachingTip:
          status === 'OPTIMAL'
            ? '頂峰收縮非常到位，目標肌群有達到完整的擠壓感。'
            : '彎舉頂端可以再多收進來一點，在最高點稍微停頓半秒會更有泵感。',
      };
    case 'iso-elbow-extension':
      return {
        plainTitle: '底端完整伸展',
        coachingTip:
          status === 'OPTIMAL'
            ? '下放伸展做得很完整，離心張力維持得很好。'
            : '下放時可以多伸直一點再拉起，完整的離心行程能帶來更好的肌肥大效果。',
      };
    case 'iso-upper-arm-drift':
      return {
        plainTitle: '大臂固定穩定度',
        coachingTip:
          status === 'OPTIMAL'
            ? '大臂穩穩貼在身體兩側，完全沒有聳肩或甩動借力，非常標準。'
            : '拉起時大臂稍微往前或往後擺動了，試著把手肘定在身體兩側當作固定軸心。',
      };
    case 'custom-torso':
      return {
        plainTitle: '軀幹穩定度',
        coachingTip:
          status === 'OPTIMAL'
            ? '動作過程中上半身保持得很穩定，核心控制良好。'
            : '動作中上半身傾角變化較大，留意收緊腹部核心以維持脊柱中立。',
      };
    case 'custom-knee':
      return {
        plainTitle: '膝關節活動幅度',
        coachingTip:
          status === 'OPTIMAL'
            ? '膝關節彎曲與伸展的活動幅度在正常且安全的範圍內。'
            : '留意動作底部膝蓋受力方向，確保膝蓋與腳尖維持同方向。',
      };
    case 'custom-elbow':
    default:
      return {
        plainTitle: id === 'custom-elbow' ? '手肘活動幅度' : name,
        coachingTip:
          status === 'OPTIMAL'
            ? '動作軌跡與關節角度控制良好，請繼續保持穩定的發力節奏。'
            : '此項角度略微偏離建議區間，建議放慢動作速度並確認發力軌跡是否穩定。',
      };
  }
}

interface RepBoundary {
  repNumber: number;
  startIndex: number;
  bottomIndex: number;
  endIndex: number;
  startFrame: number;
  bottomFrame: number;
  endFrame: number;
}

/**
 * 依據動作類型提取主要發力關節的垂直位置曲線 Y（影像座標系 +Y 朝下：數值越大位置越低）
 * 臥推/肩推/拉類/孤立追蹤雙手手腕 (15, 16)；深蹲追蹤髖部 (23, 24)；硬舉追蹤肩部 (11, 12)
 */
function extractPrimaryVerticalSignal(
  frames: FramePoseData[],
  archetype: MovementArchetype,
): number[] {
  const pairIndices: [number, number] =
    archetype === 'SQUAT'
      ? [POSE_LANDMARKS.LEFT_HIP, POSE_LANDMARKS.RIGHT_HIP]
      : archetype === 'HINGE'
        ? [POSE_LANDMARKS.LEFT_SHOULDER, POSE_LANDMARKS.RIGHT_SHOULDER]
        : [POSE_LANDMARKS.LEFT_WRIST, POSE_LANDMARKS.RIGHT_WRIST];

  const raw = frames.map((f) => {
    const a = f.landmarks[pairIndices[0]];
    const b = f.landmarks[pairIndices[1]];
    const visA = a?.visibility ?? 0;
    const visB = b?.visibility ?? 0;
    if (a && b && visA >= 0.45 && visB >= 0.45) {
      return (a.y + b.y) / 2;
    }
    if (a && visA >= visB) return a.y;
    if (b) return b.y;
    return 0.5;
  });

  // 5 點移動平均濾波，平滑曲線以便精準抓取波峰與波谷
  return raw.map((_, i) => {
    let sum = 0;
    let count = 0;
    for (let d = -2; d <= 2; d += 1) {
      const k = i + d;
      if (k >= 0 && k < raw.length) {
        sum += raw[k];
        count += 1;
      }
    }
    return count > 0 ? sum / count : raw[i];
  });
}

/**
 * 自動切分有效動作次數（Rep 1, Rep 2...）
 * 依據動作生物力學方向固定識別「下放最低點（波谷）」與「推起頂點（波峰）」：
 * - 即使影片從底端開始或最後一下尚在推起中結束，仍能完整識別有效次數
 * - 僅將真正的起槓前/放槓後靜止區間標記為 SETUP，不誤吞有效動作
 */
export function segmentRepetitions(
  frames: FramePoseData[],
  archetype: MovementArchetype,
): RepBoundary[] {
  if (frames.length < 8) return [];

  const signal = extractPrimaryVerticalSignal(frames, archetype);
  const sortedSig = [...signal].sort((a, b) => a - b);
  const p5 = sortedSig[Math.floor((sortedSig.length - 1) * 0.05)];
  const p95 = sortedSig[Math.floor((sortedSig.length - 1) * 0.95)];
  const amplitude = p95 - p5;

  if (amplitude < 0.035) {
    return [];
  }

  // 依據動作力學特性決定「反轉點 (TURN)」方向，避免影片從底端起拍時方向誤判
  // 影像座標 +Y 朝下：臥推/深蹲/硬舉的底端是 Y 最大值；肩推/拉類/孤立彎舉的頂峰是 Y 最小值
  const turnIsMaxY =
    archetype === 'HORIZONTAL_PUSH' ||
    archetype === 'SQUAT' ||
    archetype === 'HINGE' ||
    archetype === 'CUSTOM';

  // 正規化為 excursion：0 = 起始/鎖定端點，越大 = 越接近反轉點（臥推觸胸 / 深蹲最底）
  const excursion = signal.map((v) =>
    turnIsMaxY ? v - p5 : p95 - v,
  );
  const prominenceThreshold = amplitude * 0.22;

  // 1. 先找出所有交替的局部極值（START = 鎖定高點，TURN = 下放最低點）
  const extrema: Array<{ index: number; type: 'START' | 'TURN'; val: number }> =
    [];

  // 判斷初始狀態：若開頭就已在反轉端附近（例如影片直接從觸胸底端開始），先找第一個 START
  const initialExcursion = excursion[0];
  let seeking: 'TURN' | 'START' =
    initialExcursion > amplitude * 0.55 ? 'START' : 'TURN';
  let candidateIdx = 0;
  let candidateVal = initialExcursion;

  for (let i = 1; i < excursion.length; i += 1) {
    const val = excursion[i];
    if (seeking === 'TURN') {
      if (val > candidateVal) {
        candidateVal = val;
        candidateIdx = i;
      } else if (candidateVal - val >= prominenceThreshold) {
        extrema.push({ index: candidateIdx, type: 'TURN', val: candidateVal });
        seeking = 'START';
        candidateIdx = i;
        candidateVal = val;
      }
    } else {
      if (val < candidateVal) {
        candidateVal = val;
        candidateIdx = i;
      } else if (val - candidateVal >= prominenceThreshold) {
        extrema.push({ index: candidateIdx, type: 'START', val: candidateVal });
        seeking = 'TURN';
        candidateIdx = i;
        candidateVal = val;
      }
    }
  }

  // 補上最後一個尚未反轉回去的尾部極值（例如最後一下推起中影片就結束）
  if (extrema.length > 0) {
    const last = extrema[extrema.length - 1];
    if (
      seeking === 'TURN' &&
      candidateVal - last.val >= prominenceThreshold * 0.75
    ) {
      extrema.push({ index: candidateIdx, type: 'TURN', val: candidateVal });
    } else if (
      seeking === 'START' &&
      last.val - candidateVal >= prominenceThreshold * 0.35
    ) {
      extrema.push({ index: candidateIdx, type: 'START', val: candidateVal });
    }
  }

  // 2. 以每一個 TURN（下放最低點）為核心，向左右尋找最近的 START（推起頂點）切出完整 Rep
  const reps: RepBoundary[] = [];
  const staticTrimThreshold = amplitude * 0.08;

  for (let i = 0; i < extrema.length; i += 1) {
    const cur = extrema[i];
    if (cur.type !== 'TURN') continue;

    // 過濾太淺的微小晃動（非真正下放）
    if (cur.val < amplitude * 0.35) continue;

    const prevStart = i > 0 && extrema[i - 1].type === 'START' ? extrema[i - 1] : null;
    const nextStart =
      i + 1 < extrema.length && extrema[i + 1].type === 'START'
        ? extrema[i + 1]
        : null;

    // 若開頭就在底端但前面完全沒有下降段（例如 00:00 剛起槓瞬間），跳過不計為獨立 Rep
    if (!prevStart && cur.index <= 2) continue;

    let rawStartIdx = prevStart ? prevStart.index : 0;
    let rawEndIdx = nextStart ? nextStart.index : frames.length - 1;

    // 若這是最後一下且影片在尚未完全推直前就結束，確認有確實往上推起一段（或剛到底部）即保留
    if (!nextStart) {
      const tailEndVal = excursion[frames.length - 1];
      const movedBackUp = cur.val - tailEndVal >= amplitude * 0.15;
      if (!movedBackUp && frames.length - 1 - cur.index < 3) {
        continue;
      }
    }

    // 內縮首尾真正的靜止停留期（保留實際離心開始到向心鎖定）
    const startBaseVal = prevStart ? prevStart.val : excursion[rawStartIdx];
    while (
      rawStartIdx < cur.index - 1 &&
      excursion[rawStartIdx] - startBaseVal < staticTrimThreshold
    ) {
      rawStartIdx += 1;
    }
    rawStartIdx = Math.max(prevStart ? prevStart.index : 0, rawStartIdx - 1);

    if (nextStart) {
      const endBaseVal = nextStart.val;
      while (
        rawEndIdx > cur.index + 1 &&
        excursion[rawEndIdx] - endBaseVal < staticTrimThreshold
      ) {
        rawEndIdx -= 1;
      }
      rawEndIdx = Math.min(nextStart.index, rawEndIdx + 1);
    }

    if (rawEndIdx - rawStartIdx >= 3) {
      reps.push({
        repNumber: reps.length + 1,
        startIndex: rawStartIdx,
        bottomIndex: cur.index,
        endIndex: rawEndIdx,
        startFrame: frames[rawStartIdx].frame,
        bottomFrame: frames[cur.index].frame,
        endFrame: frames[rawEndIdx].frame,
      });
    }
  }

  return reps;
}

interface InternalArchetypeResult {
  metrics: BiomechanicalMetric[];
  timelineSegments: TimelineSegment[];
}

function runArchetypeAnalyzer(
  frames: FramePoseData[],
  archetype: MovementArchetype,
  idx: SideIndices,
  repBottomFrames?: number[],
): InternalArchetypeResult {
  let result: InternalArchetypeResult;
  switch (archetype) {
    case 'SQUAT':
      result = analyzeSquat(frames, idx);
      break;
    case 'HINGE':
      result = analyzeHinge(frames, idx);
      break;
    case 'HORIZONTAL_PUSH':
      result = analyzeHorizontalPush(frames, idx, repBottomFrames);
      break;
    case 'VERTICAL_PUSH':
      result = analyzeVerticalPush(frames, idx);
      break;
    case 'PULL':
      result = analyzePull(frames, idx);
      break;
    case 'ISOLATION':
      result = analyzeIsolation(frames, idx);
      break;
    case 'CUSTOM':
    default:
      result = analyzeCustom(frames, idx);
      break;
  }

  return {
    ...result,
    metrics: result.metrics.map((metric) => ({
      ...metric,
      ...buildCoachingCopy(metric),
    })),
  };
}

function getStatusForFrameFromSegments(
  frame: number,
  segments: TimelineSegment[],
): 'VALID' | 'WARNING' | 'INVALID' {
  for (const seg of segments) {
    if (frame >= seg.startFrame && frame <= seg.endFrame) {
      return seg.status === 'SETUP' ? 'VALID' : seg.status;
    }
  }
  return 'VALID';
}

export function analyzeMovementBiomechanics(
  frames: FramePoseData[],
  archetype: MovementArchetype,
): BiomechanicsAnalysisResult {
  const validFrames = frames.filter((f) => f.landmarks.length >= 29);
  if (validFrames.length === 0) {
    return { metrics: [], timelineSegments: [], reps: [] };
  }

  // 取中間影格判斷主視角側別
  const midFrame = validFrames[Math.floor(validFrames.length / 2)];
  const side = getDominantSide(midFrame.landmarks);
  const idx = getSideIndices(side);

  // 1. 自動切分有效動作次數（排除起槓前/放槓後 SETUP 片段）
  const repBoundaries = segmentRepetitions(validFrames, archetype);

  if (repBoundaries.length === 0) {
    const fallback = runArchetypeAnalyzer(validFrames, archetype, idx);
    return {
      metrics: fallback.metrics,
      timelineSegments: fallback.timelineSegments,
      reps: [],
    };
  }

  // 2. 收集所有屬於「有效次數 (Valid Reps)」的影格
  const activeFrameSet = new Set<number>();
  for (const rep of repBoundaries) {
    for (let i = rep.startIndex; i <= rep.endIndex; i += 1) {
      activeFrameSet.add(validFrames[i].frame);
    }
  }
  const activeRepFrames = validFrames.filter((f) => activeFrameSet.has(f.frame));

  // 3. 僅以有效次數內的影格計算整體生物力學指標（SETUP 不納入異常統計）
  const allBottomFrames = repBoundaries.map((r) => r.bottomFrame);
  const overall = runArchetypeAnalyzer(
    activeRepFrames.length > 0 ? activeRepFrames : validFrames,
    archetype,
    idx,
    allBottomFrames,
  );

  // 4. 逐次計算每次 Rep 的獨立指標，供右側面板按 Rep 切換檢視
  const reps: RepSummary[] = repBoundaries.map((rep) => {
    const repFrames = validFrames.slice(rep.startIndex, rep.endIndex + 1);
    const repResult = runArchetypeAnalyzer(repFrames, archetype, idx, [
      rep.bottomFrame,
    ]);
    return {
      repNumber: rep.repNumber,
      startFrame: rep.startFrame,
      bottomFrame: rep.bottomFrame,
      endFrame: rep.endFrame,
      metrics: repResult.metrics,
    };
  });

  // 5. 組合全片時間軸：非有效次數的起槓/調整/放槓片段標記為 SETUP（中性灰）
  const fullFrameStatuses: Array<{
    frame: number;
    status: 'VALID' | 'WARNING' | 'INVALID' | 'SETUP';
  }> = validFrames.map((f) => {
    if (!activeFrameSet.has(f.frame)) {
      return { frame: f.frame, status: 'SETUP' };
    }
    return {
      frame: f.frame,
      status: getStatusForFrameFromSegments(f.frame, overall.timelineSegments),
    };
  });

  return {
    metrics: overall.metrics,
    timelineSegments: mergeTimelineSegments(fullFrameStatuses),
    reps,
  };
}

type SideIndices = ReturnType<typeof getSideIndices>;

function analyzeSquat(
  frames: FramePoseData[],
  idx: SideIndices,
): InternalArchetypeResult {
  const kneeAll: Array<{ frame: number; value: number }> = [];
  const kneeReliable: Array<{ frame: number; value: number }> = [];
  const torsoAll: Array<{ frame: number; value: number }> = [];
  const torsoReliable: Array<{ frame: number; value: number }> = [];
  const hipAll: Array<{ frame: number; value: number }> = [];
  const hipReliable: Array<{ frame: number; value: number }> = [];
  const symAll: Array<{ frame: number; value: number }> = [];
  const symReliable: Array<{ frame: number; value: number }> = [];
  const frameStatuses: Array<{
    frame: number;
    status: 'VALID' | 'WARNING' | 'INVALID';
  }> = [];

  for (const f of frames) {
    const { points, is3D } = getCalcLandmarks(f);
    const knee = calcJointAngle(points, is3D, idx.hip, idx.knee, idx.ankle);
    const hip = calcJointAngle(points, is3D, idx.shoulder, idx.hip, idx.knee);
    const torso = calcVerticalAngle(points, is3D, idx.shoulder, idx.hip);

    const leftKnee = calcJointAngle(
      points,
      is3D,
      POSE_LANDMARKS.LEFT_HIP,
      POSE_LANDMARKS.LEFT_KNEE,
      POSE_LANDMARKS.LEFT_ANKLE,
    );
    const rightKnee = calcJointAngle(
      points,
      is3D,
      POSE_LANDMARKS.RIGHT_HIP,
      POSE_LANDMARKS.RIGHT_KNEE,
      POSE_LANDMARKS.RIGHT_ANKLE,
    );
    const symDiff = Math.abs(leftKnee - rightKnee);

    const kneeOk = areLandmarksReliable(f, [idx.hip, idx.knee, idx.ankle]);
    const torsoOk = areLandmarksReliable(f, [idx.shoulder, idx.hip]);
    const hipOk = areLandmarksReliable(f, [idx.shoulder, idx.hip, idx.knee]);
    const symOk = areLandmarksReliable(f, [
      POSE_LANDMARKS.LEFT_HIP,
      POSE_LANDMARKS.LEFT_KNEE,
      POSE_LANDMARKS.LEFT_ANKLE,
      POSE_LANDMARKS.RIGHT_HIP,
      POSE_LANDMARKS.RIGHT_KNEE,
      POSE_LANDMARKS.RIGHT_ANKLE,
    ]);

    kneeAll.push({ frame: f.frame, value: knee });
    if (kneeOk) kneeReliable.push({ frame: f.frame, value: knee });

    torsoAll.push({ frame: f.frame, value: torso });
    if (torsoOk) torsoReliable.push({ frame: f.frame, value: torso });

    hipAll.push({ frame: f.frame, value: hip });
    if (hipOk) hipReliable.push({ frame: f.frame, value: hip });

    symAll.push({ frame: f.frame, value: symDiff });
    if (symOk) symReliable.push({ frame: f.frame, value: symDiff });

    let status: 'VALID' | 'WARNING' | 'INVALID' = 'VALID';
    if ((torsoOk && torso > 55) || (kneeOk && knee < 55)) {
      status = 'INVALID';
    } else if ((torsoOk && torso > 45) || (symOk && symDiff > 15)) {
      status = 'WARNING';
    }
    frameStatuses.push({ frame: f.frame, status });
  }

  const kneeSamples = kneeReliable.length > 0 ? kneeReliable : kneeAll;
  const torsoSamples = torsoReliable.length > 0 ? torsoReliable : torsoAll;
  const hipSamples = hipReliable.length > 0 ? hipReliable : hipAll;
  const symSamples = symReliable.length > 0 ? symReliable : symAll;

  // 1. 最低點膝關節夾角（使用 P10 過濾單格異常值）
  const minKneeSample = getPercentileSample(kneeSamples, 10);
  const kneeIdeal: [number, number] = [65, 100];
  const kneeAbnormal = kneeSamples
    .filter((s) => s.value < kneeIdeal[0] || s.value <= minKneeSample.value + 8)
    .map((s) => ({
      frame: s.frame,
      severity:
        s.value < kneeIdeal[0]
          ? kneeIdeal[0] - s.value + 20
          : Math.max(1, 120 - s.value),
    }));

  // 2. 軀幹前傾角（使用 P90 過濾單格異常值）
  const maxTorsoSample = getPercentileSample(torsoSamples, 90);
  const torsoIdeal: [number, number] = [15, 45];
  const torsoAbnormal = torsoSamples
    .filter((s) => s.value > torsoIdeal[1] || s.value < torsoIdeal[0] - 5)
    .map((s) => ({
      frame: s.frame,
      severity:
        s.value > torsoIdeal[1]
          ? s.value - torsoIdeal[1]
          : torsoIdeal[0] - s.value,
    }));

  // 3. 髖關節折疊角（使用 P10）
  const minHipSample = getPercentileSample(hipSamples, 10);
  const hipIdeal: [number, number] = [55, 95];
  const hipAbnormal = hipSamples
    .filter((s) => s.value < hipIdeal[0] || s.value <= minHipSample.value + 6)
    .map((s) => ({
      frame: s.frame,
      severity:
        s.value < hipIdeal[0] ? hipIdeal[0] - s.value + 15 : 100 - s.value,
    }));

  // 4. 左右膝對稱偏差（取平均值）
  const avgSym =
    symSamples.reduce((sum, s) => sum + s.value, 0) / symSamples.length;
  const symIdeal: [number, number] = [0, 10];
  const symAbnormal = symSamples
    .filter((s) => s.value > symIdeal[1])
    .map((s) => ({ frame: s.frame, severity: s.value - symIdeal[1] }));

  const metrics: BiomechanicalMetric[] = [
    {
      id: 'squat-knee-depth',
      name: `${idx.labelPrefix}膝最低點夾角 (蹲深)`,
      value: round1(minKneeSample.value),
      unit: '°',
      idealRange: kneeIdeal,
      formulaDesc: '3D ∠Hip-Knee-Ankle P10 最低點（≤100° 達平行深度）',
      confidence: computeConfidence(frames, [idx.hip, idx.knee, idx.ankle]),
      status: evaluateStatus(minKneeSample.value, kneeIdeal, 12),
      evidenceFrames: pickRepresentativeFrames(
        kneeAbnormal.length > 0
          ? kneeAbnormal
          : [{ frame: minKneeSample.frame, severity: 10 }],
      ),
    },
    {
      id: 'squat-torso-lean',
      name: '軀幹最大前傾角',
      value: round1(maxTorsoSample.value),
      unit: '°',
      idealRange: torsoIdeal,
      formulaDesc: '3D ∠(Hip→Shoulder, 垂直向上軸) P90 最大前傾',
      confidence: computeConfidence(frames, [idx.shoulder, idx.hip]),
      status: evaluateStatus(maxTorsoSample.value, torsoIdeal, 10),
      evidenceFrames: pickRepresentativeFrames(
        torsoAbnormal.length > 0
          ? torsoAbnormal
          : [{ frame: maxTorsoSample.frame, severity: 10 }],
      ),
    },
    {
      id: 'squat-hip-angle',
      name: `${idx.labelPrefix}髖關節折疊角`,
      value: round1(minHipSample.value),
      unit: '°',
      idealRange: hipIdeal,
      formulaDesc: '3D ∠Shoulder-Hip-Knee P10 最低點折疊夾角',
      confidence: computeConfidence(frames, [idx.shoulder, idx.hip, idx.knee]),
      status: evaluateStatus(minHipSample.value, hipIdeal, 12),
      evidenceFrames: pickRepresentativeFrames(
        hipAbnormal.length > 0
          ? hipAbnormal
          : [{ frame: minHipSample.frame, severity: 10 }],
      ),
    },
    {
      id: 'squat-knee-symmetry',
      name: '左右膝對稱偏差',
      value: round1(avgSym),
      unit: '°',
      idealRange: symIdeal,
      formulaDesc: 'mean(|∠左膝 - ∠右膝|) 雙側 3D 協調性檢查',
      confidence: computeConfidence(frames, [
        POSE_LANDMARKS.LEFT_KNEE,
        POSE_LANDMARKS.RIGHT_KNEE,
      ]),
      status: evaluateStatus(avgSym, symIdeal, 6),
      evidenceFrames: pickRepresentativeFrames(symAbnormal),
    },
  ];

  return {
    metrics,
    timelineSegments: mergeTimelineSegments(frameStatuses),
  };
}

function analyzeHinge(
  frames: FramePoseData[],
  idx: SideIndices,
): InternalArchetypeResult {
  const hipAll: Array<{ frame: number; value: number }> = [];
  const hipReliable: Array<{ frame: number; value: number }> = [];
  const torsoAll: Array<{ frame: number; value: number }> = [];
  const torsoReliable: Array<{ frame: number; value: number }> = [];
  const kneeAll: Array<{ frame: number; value: number }> = [];
  const kneeReliable: Array<{ frame: number; value: number }> = [];
  const frameStatuses: Array<{
    frame: number;
    status: 'VALID' | 'WARNING' | 'INVALID';
  }> = [];

  for (const f of frames) {
    const { points, is3D } = getCalcLandmarks(f);
    const hip = calcJointAngle(points, is3D, idx.shoulder, idx.hip, idx.knee);
    const torso = calcVerticalAngle(points, is3D, idx.shoulder, idx.hip);
    const knee = calcJointAngle(points, is3D, idx.hip, idx.knee, idx.ankle);

    const hipOk = areLandmarksReliable(f, [idx.shoulder, idx.hip, idx.knee]);
    const torsoOk = areLandmarksReliable(f, [idx.shoulder, idx.hip]);
    const kneeOk = areLandmarksReliable(f, [idx.hip, idx.knee, idx.ankle]);

    hipAll.push({ frame: f.frame, value: hip });
    if (hipOk) hipReliable.push({ frame: f.frame, value: hip });

    torsoAll.push({ frame: f.frame, value: torso });
    if (torsoOk) torsoReliable.push({ frame: f.frame, value: torso });

    kneeAll.push({ frame: f.frame, value: knee });
    if (kneeOk) kneeReliable.push({ frame: f.frame, value: knee });

    let status: 'VALID' | 'WARNING' | 'INVALID' = 'VALID';
    if ((torsoOk && torso > 92) || (kneeOk && knee < 125)) {
      status = 'INVALID';
    } else if ((torsoOk && torso > 82) || (kneeOk && knee < 145)) {
      status = 'WARNING';
    }
    frameStatuses.push({ frame: f.frame, status });
  }

  const hipSamples = hipReliable.length > 0 ? hipReliable : hipAll;
  const torsoSamples = torsoReliable.length > 0 ? torsoReliable : torsoAll;
  const kneeSamples = kneeReliable.length > 0 ? kneeReliable : kneeAll;

  const minHip = getPercentileSample(hipSamples, 10);
  const maxTorso = getPercentileSample(torsoSamples, 90);
  const minKnee = getPercentileSample(kneeSamples, 10);

  const hipIdeal: [number, number] = [65, 110];
  const torsoIdeal: [number, number] = [45, 82];
  const kneeIdeal: [number, number] = [145, 175];

  const metrics: BiomechanicalMetric[] = [
    {
      id: 'hinge-hip-angle',
      name: '髖鉸鏈最低折疊角',
      value: round1(minHip.value),
      unit: '°',
      idealRange: hipIdeal,
      formulaDesc: '3D ∠Shoulder-Hip-Knee P10 離心底端折疊角',
      confidence: computeConfidence(frames, [idx.shoulder, idx.hip, idx.knee]),
      status: evaluateStatus(minHip.value, hipIdeal, 12),
      evidenceFrames: pickRepresentativeFrames(
        hipSamples
          .filter((s) => s.value < hipIdeal[0] || s.value <= minHip.value + 6)
          .map((s) => ({
            frame: s.frame,
            severity: Math.abs(s.value - 85) + 5,
          })),
      ),
    },
    {
      id: 'hinge-torso-lean',
      name: '軀幹最大前傾角',
      value: round1(maxTorso.value),
      unit: '°',
      idealRange: torsoIdeal,
      formulaDesc: '3D ∠(Hip→Shoulder, 垂直向上軸) P90 最大前傾',
      confidence: computeConfidence(frames, [idx.shoulder, idx.hip]),
      status: evaluateStatus(maxTorso.value, torsoIdeal, 10),
      evidenceFrames: pickRepresentativeFrames(
        torsoSamples
          .filter((s) => s.value > torsoIdeal[1])
          .map((s) => ({ frame: s.frame, severity: s.value - torsoIdeal[1] })),
      ),
    },
    {
      id: 'hinge-knee-lock',
      name: '膝關節微彎穩定角',
      value: round1(minKnee.value),
      unit: '°',
      idealRange: kneeIdeal,
      formulaDesc: '3D ∠Hip-Knee-Ankle P10 最小值（避免膝過度彎曲深蹲化）',
      confidence: computeConfidence(frames, [idx.hip, idx.knee, idx.ankle]),
      status: evaluateStatus(minKnee.value, kneeIdeal, 12),
      evidenceFrames: pickRepresentativeFrames(
        kneeSamples
          .filter((s) => s.value < kneeIdeal[0])
          .map((s) => ({ frame: s.frame, severity: kneeIdeal[0] - s.value })),
      ),
    },
  ];

  return {
    metrics,
    timelineSegments: mergeTimelineSegments(frameStatuses),
  };
}

function analyzeHorizontalPush(
  frames: FramePoseData[],
  idx: SideIndices,
  repBottomFrames?: number[],
): InternalArchetypeResult {
  interface PushFrameMetrics {
    frame: number;
    elbow: number;
    shoulder: number;
    forearmDev: number;
    elbowOk: boolean;
    shoulderOk: boolean;
    forearmOk: boolean;
    isNearBottom: boolean;
  }

  const perFrame: PushFrameMetrics[] = [];
  const frameStatuses: Array<{
    frame: number;
    status: 'VALID' | 'WARNING' | 'INVALID';
  }> = [];

  for (const f of frames) {
    const { points, is3D } = getCalcLandmarks(f);
    const elbow = calcJointAngle(
      points,
      is3D,
      idx.shoulder,
      idx.elbow,
      idx.wrist,
    );
    const shoulder = calcJointAngle(
      points,
      is3D,
      idx.hip,
      idx.shoulder,
      idx.elbow,
    );
    // 前臂垂直度：比對 3D 與 2D 影像垂直偏角取較小值，避免腳底/仰拍視角單目深度誤差造成誤判
    const forearmDev3D = calcVerticalAngle(points, is3D, idx.wrist, idx.elbow);
    const forearmDev2D = calculateVerticalDeviation(
      f.landmarks[idx.wrist],
      f.landmarks[idx.elbow],
    );
    const forearmDev = Math.min(forearmDev3D, forearmDev2D);

    const elbowOk = areLandmarksReliable(f, [
      idx.shoulder,
      idx.elbow,
      idx.wrist,
    ]);
    const shoulderOk = areLandmarksReliable(f, [
      idx.hip,
      idx.shoulder,
      idx.elbow,
    ]);
    const forearmOk = areLandmarksReliable(f, [idx.elbow, idx.wrist]);

    const isNearBottom = Boolean(
      repBottomFrames &&
        repBottomFrames.length > 0 &&
        repBottomFrames.some((bf) => Math.abs(f.frame - bf) <= 10),
    );

    perFrame.push({
      frame: f.frame,
      elbow,
      shoulder,
      forearmDev,
      elbowOk,
      shoulderOk,
      forearmOk,
      isNearBottom,
    });

    // 重要：臥推在頂端推直鎖定時手臂垂直於軀幹，∠Hip-Shoulder-Elbow 自然約 90°！
    // 因此僅在下放階段（手肘彎曲 <= 115° 或接近波谷）才檢查肩外展外翻，不拿鎖定幀亮紅燈
    const inBottomCheckPhase = elbow <= 115 || isNearBottom;
    let status: 'VALID' | 'WARNING' | 'INVALID' = 'VALID';
    if (
      (inBottomCheckPhase && shoulderOk && shoulder > 88) ||
      (forearmOk && forearmDev > 38)
    ) {
      status = 'INVALID';
    } else if (
      (inBottomCheckPhase && shoulderOk && shoulder > 78) ||
      (forearmOk && forearmDev > 26)
    ) {
      status = 'WARNING';
    }
    frameStatuses.push({ frame: f.frame, status });
  }

  // 1. 下放深度（手肘最低點夾角）：嚴格只在每個 Rep 的最低點（波谷視窗內）評估
  const elbowIdeal: [number, number] = [45, 95];
  let bottomElbowValue = 0;
  let bottomEvidenceFrames: number[] = [];

  if (repBottomFrames && repBottomFrames.length > 0) {
    const repMinValues: number[] = [];
    const repBestFrames: number[] = [];

    for (const bf of repBottomFrames) {
      const windowFrames = perFrame.filter((p) => Math.abs(p.frame - bf) <= 10);
      const reliableWin = windowFrames.filter((p) => p.elbowOk);
      const pool = reliableWin.length > 0 ? reliableWin : windowFrames;
      if (pool.length === 0) continue;

      // 取該 Rep 波谷視窗內真正的手肘最小折疊角
      const best = pool.reduce((minItem, cur) =>
        cur.elbow < minItem.elbow ? cur : minItem,
      );
      repMinValues.push(best.elbow);
      repBestFrames.push(best.frame);
    }

    if (repMinValues.length > 0) {
      bottomElbowValue =
        repMinValues.reduce((sum, v) => sum + v, 0) / repMinValues.length;
      bottomEvidenceFrames = repBestFrames.slice(0, 5);
    }
  }

  if (bottomEvidenceFrames.length === 0) {
    const elbowReliable = perFrame.filter((p) => p.elbowOk);
    const pool = elbowReliable.length > 0 ? elbowReliable : perFrame;
    const minSample = getPercentileSample(
      pool.map((p) => ({ frame: p.frame, value: p.elbow })),
      10,
    );
    bottomElbowValue = minSample.value;
    bottomEvidenceFrames = [minSample.frame];
  }

  // 2. 肩關節外展角（手肘開合角度）：嚴格僅在下放/底端階段評估（排除鎖定 90° 誤判）
  const shoulderIdeal: [number, number] = [30, 75];
  const bottomPhaseFrames = perFrame.filter(
    (p) => p.isNearBottom || p.elbow <= 115,
  );
  const shoulderPoolRaw =
    bottomPhaseFrames.length > 0 ? bottomPhaseFrames : perFrame;
  const shoulderReliable = shoulderPoolRaw.filter((p) => p.shoulderOk);
  const shoulderPool =
    shoulderReliable.length > 0 ? shoulderReliable : shoulderPoolRaw;
  const shoulderSamples = shoulderPool.map((p) => ({
    frame: p.frame,
    value: p.shoulder,
  }));
  // 以底端階段 P75 代表手肘開合角度（抗單格雜訊且不被鎖定幀干擾）
  const repShoulderSample = getPercentileSample(shoulderSamples, 75);

  const shoulderAbnormal = shoulderSamples
    .filter((s) => s.value > shoulderIdeal[1])
    .map((s) => ({ frame: s.frame, severity: s.value - shoulderIdeal[1] }));

  // 3. 前臂垂直穩定度：在實際推舉與下放階段（手肘 <= 135°）計算平均偏角
  const forearmIdeal: [number, number] = [0, 22];
  const pressingFrames = perFrame.filter(
    (p) => p.isNearBottom || p.elbow <= 135,
  );
  const forearmPoolRaw =
    pressingFrames.length > 0 ? pressingFrames : perFrame;
  const forearmReliable = forearmPoolRaw.filter((p) => p.forearmOk);
  const forearmPool =
    forearmReliable.length > 0 ? forearmReliable : forearmPoolRaw;
  const forearmSamples = forearmPool.map((p) => ({
    frame: p.frame,
    value: p.forearmDev,
  }));
  const avgForearm =
    forearmSamples.reduce((sum, s) => sum + s.value, 0) /
    Math.max(1, forearmSamples.length);

  const forearmAbnormal = forearmSamples
    .filter((s) => s.value > forearmIdeal[1])
    .map((s) => ({ frame: s.frame, severity: s.value - forearmIdeal[1] }));

  const metrics: BiomechanicalMetric[] = [
    {
      id: 'hpush-elbow-depth',
      name: `${idx.labelPrefix}手肘最低點夾角`,
      value: round1(bottomElbowValue),
      unit: '°',
      idealRange: elbowIdeal,
      formulaDesc: '3D ∠Shoulder-Elbow-Wrist 各次下放波谷最低點平均',
      confidence: computeConfidence(frames, [
        idx.shoulder,
        idx.elbow,
        idx.wrist,
      ]),
      status: evaluateStatus(bottomElbowValue, elbowIdeal, 12),
      evidenceFrames: bottomEvidenceFrames,
    },
    {
      id: 'hpush-shoulder-abduction',
      name: '肩關節最大外展角 (手肘外開)',
      value: round1(repShoulderSample.value),
      unit: '°',
      idealRange: shoulderIdeal,
      formulaDesc: '3D ∠Hip-Shoulder-Elbow 下放底端階段 P75（已排除頂端鎖定）',
      confidence: computeConfidence(frames, [idx.hip, idx.shoulder, idx.elbow]),
      status: evaluateStatus(repShoulderSample.value, shoulderIdeal, 12),
      evidenceFrames: pickRepresentativeFrames(
        shoulderAbnormal.length > 0
          ? shoulderAbnormal
          : [{ frame: repShoulderSample.frame, severity: 10 }],
      ),
    },
    {
      id: 'hpush-forearm-vertical',
      name: '前臂垂直力線偏差',
      value: round1(avgForearm),
      unit: '°',
      idealRange: forearmIdeal,
      formulaDesc: 'mean(∠(Elbow→Wrist, 垂直軸)) 推舉與下放階段平均偏角',
      confidence: computeConfidence(frames, [idx.elbow, idx.wrist]),
      status: evaluateStatus(avgForearm, forearmIdeal, 12),
      evidenceFrames: pickRepresentativeFrames(
        forearmAbnormal.length > 0
          ? forearmAbnormal
          : bottomEvidenceFrames.map((f) => ({ frame: f, severity: 5 })),
      ),
    },
  ];

  return {
    metrics,
    timelineSegments: mergeTimelineSegments(frameStatuses),
  };
}

function analyzeVerticalPush(
  frames: FramePoseData[],
  idx: SideIndices,
): InternalArchetypeResult {
  const elbowAll: Array<{ frame: number; value: number }> = [];
  const elbowReliable: Array<{ frame: number; value: number }> = [];
  const shoulderAll: Array<{ frame: number; value: number }> = [];
  const shoulderReliable: Array<{ frame: number; value: number }> = [];
  const torsoAll: Array<{ frame: number; value: number }> = [];
  const torsoReliable: Array<{ frame: number; value: number }> = [];
  const frameStatuses: Array<{
    frame: number;
    status: 'VALID' | 'WARNING' | 'INVALID';
  }> = [];

  for (const f of frames) {
    const { points, is3D } = getCalcLandmarks(f);
    const elbow = calcJointAngle(
      points,
      is3D,
      idx.shoulder,
      idx.elbow,
      idx.wrist,
    );
    const shoulder = calcJointAngle(
      points,
      is3D,
      idx.hip,
      idx.shoulder,
      idx.elbow,
    );
    const torso = calcVerticalAngle(points, is3D, idx.shoulder, idx.hip);

    const elbowOk = areLandmarksReliable(f, [
      idx.shoulder,
      idx.elbow,
      idx.wrist,
    ]);
    const shoulderOk = areLandmarksReliable(f, [
      idx.hip,
      idx.shoulder,
      idx.elbow,
    ]);
    const torsoOk = areLandmarksReliable(f, [idx.shoulder, idx.hip]);

    elbowAll.push({ frame: f.frame, value: elbow });
    if (elbowOk) elbowReliable.push({ frame: f.frame, value: elbow });

    shoulderAll.push({ frame: f.frame, value: shoulder });
    if (shoulderOk) shoulderReliable.push({ frame: f.frame, value: shoulder });

    torsoAll.push({ frame: f.frame, value: torso });
    if (torsoOk) torsoReliable.push({ frame: f.frame, value: torso });

    let status: 'VALID' | 'WARNING' | 'INVALID' = 'VALID';
    if (torsoOk && torso > 24) {
      status = 'INVALID';
    } else if (torsoOk && torso > 15) {
      status = 'WARNING';
    }
    frameStatuses.push({ frame: f.frame, status });
  }

  const elbowSamples = elbowReliable.length > 0 ? elbowReliable : elbowAll;
  const shoulderSamples =
    shoulderReliable.length > 0 ? shoulderReliable : shoulderAll;
  const torsoSamples = torsoReliable.length > 0 ? torsoReliable : torsoAll;

  const maxElbow = getPercentileSample(elbowSamples, 90);
  const maxShoulder = getPercentileSample(shoulderSamples, 90);
  const maxTorso = getPercentileSample(torsoSamples, 90);

  const elbowIdeal: [number, number] = [160, 180];
  const shoulderIdeal: [number, number] = [155, 180];
  const torsoIdeal: [number, number] = [0, 15];

  const metrics: BiomechanicalMetric[] = [
    {
      id: 'vpush-lockout-elbow',
      name: '頂端鎖定手肘角',
      value: round1(maxElbow.value),
      unit: '°',
      idealRange: elbowIdeal,
      formulaDesc: '3D ∠Shoulder-Elbow-Wrist P90 過頭推舉最高點鎖定度',
      confidence: computeConfidence(frames, [
        idx.shoulder,
        idx.elbow,
        idx.wrist,
      ]),
      status: evaluateStatus(maxElbow.value, elbowIdeal, 12),
      evidenceFrames: pickRepresentativeFrames([
        { frame: maxElbow.frame, severity: 10 },
      ]),
    },
    {
      id: 'vpush-shoulder-flexion',
      name: '過頭肩屈最大角度',
      value: round1(maxShoulder.value),
      unit: '°',
      idealRange: shoulderIdeal,
      formulaDesc: '3D ∠Hip-Shoulder-Elbow P90 評估過頭肩關節活動度',
      confidence: computeConfidence(frames, [idx.hip, idx.shoulder, idx.elbow]),
      status: evaluateStatus(maxShoulder.value, shoulderIdeal, 12),
      evidenceFrames: pickRepresentativeFrames([
        { frame: maxShoulder.frame, severity: 10 },
      ]),
    },
    {
      id: 'vpush-torso-arch',
      name: '軀幹後仰代償角',
      value: round1(maxTorso.value),
      unit: '°',
      idealRange: torsoIdeal,
      formulaDesc: '3D ∠(Hip→Shoulder, 垂直軸) P90 偵測下背過度反弓',
      confidence: computeConfidence(frames, [idx.shoulder, idx.hip]),
      status: evaluateStatus(maxTorso.value, torsoIdeal, 8),
      evidenceFrames: pickRepresentativeFrames(
        torsoSamples
          .filter((s) => s.value > torsoIdeal[1])
          .map((s) => ({ frame: s.frame, severity: s.value - torsoIdeal[1] })),
      ),
    },
  ];

  return {
    metrics,
    timelineSegments: mergeTimelineSegments(frameStatuses),
  };
}

function analyzePull(
  frames: FramePoseData[],
  idx: SideIndices,
): InternalArchetypeResult {
  const elbowAll: Array<{ frame: number; value: number }> = [];
  const elbowReliable: Array<{ frame: number; value: number }> = [];
  const shoulderAll: Array<{ frame: number; value: number }> = [];
  const shoulderReliable: Array<{ frame: number; value: number }> = [];
  const torsoAll: Array<{ frame: number; value: number }> = [];
  const torsoReliable: Array<{ frame: number; value: number }> = [];
  const frameStatuses: Array<{
    frame: number;
    status: 'VALID' | 'WARNING' | 'INVALID';
  }> = [];

  for (const f of frames) {
    const { points, is3D } = getCalcLandmarks(f);
    const elbow = calcJointAngle(
      points,
      is3D,
      idx.shoulder,
      idx.elbow,
      idx.wrist,
    );
    const shoulder = calcJointAngle(
      points,
      is3D,
      idx.hip,
      idx.shoulder,
      idx.elbow,
    );
    const torso = calcVerticalAngle(points, is3D, idx.shoulder, idx.hip);

    const elbowOk = areLandmarksReliable(f, [
      idx.shoulder,
      idx.elbow,
      idx.wrist,
    ]);
    const shoulderOk = areLandmarksReliable(f, [
      idx.hip,
      idx.shoulder,
      idx.elbow,
    ]);
    const torsoOk = areLandmarksReliable(f, [idx.shoulder, idx.hip]);

    elbowAll.push({ frame: f.frame, value: elbow });
    if (elbowOk) elbowReliable.push({ frame: f.frame, value: elbow });

    shoulderAll.push({ frame: f.frame, value: shoulder });
    if (shoulderOk) shoulderReliable.push({ frame: f.frame, value: shoulder });

    torsoAll.push({ frame: f.frame, value: torso });
    if (torsoOk) torsoReliable.push({ frame: f.frame, value: torso });

    let status: 'VALID' | 'WARNING' | 'INVALID' = 'VALID';
    if (torsoOk && torso > 32) {
      status = 'INVALID';
    } else if (torsoOk && torso > 20) {
      status = 'WARNING';
    }
    frameStatuses.push({ frame: f.frame, status });
  }

  const elbowSamples = elbowReliable.length > 0 ? elbowReliable : elbowAll;
  const shoulderSamples =
    shoulderReliable.length > 0 ? shoulderReliable : shoulderAll;
  const torsoSamples = torsoReliable.length > 0 ? torsoReliable : torsoAll;

  const minElbow = getPercentileSample(elbowSamples, 10);
  const minShoulder = getPercentileSample(shoulderSamples, 10);
  const maxTorso = getPercentileSample(torsoSamples, 90);
  const minTorso = getPercentileSample(torsoSamples, 10);
  const torsoSwingRange = Math.max(0, maxTorso.value - minTorso.value);

  const elbowIdeal: [number, number] = [40, 85];
  const shoulderIdeal: [number, number] = [20, 75];
  const swingIdeal: [number, number] = [0, 20];

  const metrics: BiomechanicalMetric[] = [
    {
      id: 'pull-elbow-peak',
      name: '頂峰收縮手肘夾角',
      value: round1(minElbow.value),
      unit: '°',
      idealRange: elbowIdeal,
      formulaDesc: '3D ∠Shoulder-Elbow-Wrist P10 向心頂峰拉幅檢查',
      confidence: computeConfidence(frames, [
        idx.shoulder,
        idx.elbow,
        idx.wrist,
      ]),
      status: evaluateStatus(minElbow.value, elbowIdeal, 12),
      evidenceFrames: pickRepresentativeFrames([
        { frame: minElbow.frame, severity: 10 },
      ]),
    },
    {
      id: 'pull-shoulder-adduction',
      name: '肩部內收收縮角',
      value: round1(minShoulder.value),
      unit: '°',
      idealRange: shoulderIdeal,
      formulaDesc: '3D ∠Hip-Shoulder-Elbow P10 背闊肌收縮行程',
      confidence: computeConfidence(frames, [idx.hip, idx.shoulder, idx.elbow]),
      status: evaluateStatus(minShoulder.value, shoulderIdeal, 12),
      evidenceFrames: pickRepresentativeFrames([
        { frame: minShoulder.frame, severity: 10 },
      ]),
    },
    {
      id: 'pull-torso-swing',
      name: '軀幹晃動幅度',
      value: round1(torsoSwingRange),
      unit: '°',
      idealRange: swingIdeal,
      formulaDesc: '3D Δ∠(Hip→Shoulder, 垂直軸) P90-P10 評估借力擺盪程度',
      confidence: computeConfidence(frames, [idx.shoulder, idx.hip]),
      status: evaluateStatus(torsoSwingRange, swingIdeal, 10),
      evidenceFrames: pickRepresentativeFrames(
        torsoSamples
          .filter((s) => s.value > swingIdeal[1])
          .map((s) => ({ frame: s.frame, severity: s.value - swingIdeal[1] })),
      ),
    },
  ];

  return {
    metrics,
    timelineSegments: mergeTimelineSegments(frameStatuses),
  };
}

function analyzeIsolation(
  frames: FramePoseData[],
  idx: SideIndices,
): InternalArchetypeResult {
  const elbowAll: Array<{ frame: number; value: number }> = [];
  const elbowReliable: Array<{ frame: number; value: number }> = [];
  const driftAll: Array<{ frame: number; value: number }> = [];
  const driftReliable: Array<{ frame: number; value: number }> = [];
  const frameStatuses: Array<{
    frame: number;
    status: 'VALID' | 'WARNING' | 'INVALID';
  }> = [];

  for (const f of frames) {
    const { points, is3D } = getCalcLandmarks(f);
    const shoulder = points[idx.shoulder];
    const elbow = points[idx.elbow];

    const elbowAngle = calcJointAngle(
      points,
      is3D,
      idx.shoulder,
      idx.elbow,
      idx.wrist,
    );
    const upperArmDrift = is3D
      ? calculateDownwardDeviation3D(elbow, shoulder)
      : calculateAngle2D({ x: shoulder.x, y: shoulder.y + 0.2 }, shoulder, elbow);

    const elbowOk = areLandmarksReliable(f, [
      idx.shoulder,
      idx.elbow,
      idx.wrist,
    ]);
    const driftOk = areLandmarksReliable(f, [idx.shoulder, idx.elbow]);

    elbowAll.push({ frame: f.frame, value: elbowAngle });
    if (elbowOk) elbowReliable.push({ frame: f.frame, value: elbowAngle });

    driftAll.push({ frame: f.frame, value: upperArmDrift });
    if (driftOk) driftReliable.push({ frame: f.frame, value: upperArmDrift });

    let status: 'VALID' | 'WARNING' | 'INVALID' = 'VALID';
    if (driftOk && upperArmDrift > 32) {
      status = 'INVALID';
    } else if (driftOk && upperArmDrift > 22) {
      status = 'WARNING';
    }
    frameStatuses.push({ frame: f.frame, status });
  }

  const elbowSamples = elbowReliable.length > 0 ? elbowReliable : elbowAll;
  const driftSamples = driftReliable.length > 0 ? driftReliable : driftAll;

  const minElbow = getPercentileSample(elbowSamples, 10);
  const maxElbow = getPercentileSample(elbowSamples, 90);
  const maxDrift = getPercentileSample(driftSamples, 90);

  const peakIdeal: [number, number] = [30, 65];
  const extIdeal: [number, number] = [150, 178];
  const driftIdeal: [number, number] = [0, 22];

  const metrics: BiomechanicalMetric[] = [
    {
      id: 'iso-elbow-peak',
      name: '頂峰屈肘收縮角',
      value: round1(minElbow.value),
      unit: '°',
      idealRange: peakIdeal,
      formulaDesc: '3D ∠Shoulder-Elbow-Wrist P10 向心頂峰收縮夾角',
      confidence: computeConfidence(frames, [
        idx.shoulder,
        idx.elbow,
        idx.wrist,
      ]),
      status: evaluateStatus(minElbow.value, peakIdeal, 12),
      evidenceFrames: pickRepresentativeFrames([
        { frame: minElbow.frame, severity: 10 },
      ]),
    },
    {
      id: 'iso-elbow-extension',
      name: '底端伸展手肘角',
      value: round1(maxElbow.value),
      unit: '°',
      idealRange: extIdeal,
      formulaDesc: '3D ∠Shoulder-Elbow-Wrist P90 離心完整伸展行程',
      confidence: computeConfidence(frames, [
        idx.shoulder,
        idx.elbow,
        idx.wrist,
      ]),
      status: evaluateStatus(maxElbow.value, extIdeal, 12),
      evidenceFrames: pickRepresentativeFrames([
        { frame: maxElbow.frame, severity: 10 },
      ]),
    },
    {
      id: 'iso-upper-arm-drift',
      name: '大臂擺動代償角',
      value: round1(maxDrift.value),
      unit: '°',
      idealRange: driftIdeal,
      formulaDesc: '3D ∠(Shoulder→Elbow, 垂直向下軸) P90 檢驗借力甩動',
      confidence: computeConfidence(frames, [idx.shoulder, idx.elbow]),
      status: evaluateStatus(maxDrift.value, driftIdeal, 10),
      evidenceFrames: pickRepresentativeFrames(
        driftSamples
          .filter((s) => s.value > driftIdeal[1])
          .map((s) => ({ frame: s.frame, severity: s.value - driftIdeal[1] })),
      ),
    },
  ];

  return {
    metrics,
    timelineSegments: mergeTimelineSegments(frameStatuses),
  };
}

function analyzeCustom(
  frames: FramePoseData[],
  idx: SideIndices,
): InternalArchetypeResult {
  const torsoAll: Array<{ frame: number; value: number }> = [];
  const torsoReliable: Array<{ frame: number; value: number }> = [];
  const kneeAll: Array<{ frame: number; value: number }> = [];
  const kneeReliable: Array<{ frame: number; value: number }> = [];
  const elbowAll: Array<{ frame: number; value: number }> = [];
  const elbowReliable: Array<{ frame: number; value: number }> = [];
  const frameStatuses: Array<{
    frame: number;
    status: 'VALID' | 'WARNING' | 'INVALID';
  }> = [];

  for (const f of frames) {
    const { points, is3D } = getCalcLandmarks(f);
    const torso = calcVerticalAngle(points, is3D, idx.shoulder, idx.hip);
    const knee = calcJointAngle(points, is3D, idx.hip, idx.knee, idx.ankle);
    const elbow = calcJointAngle(
      points,
      is3D,
      idx.shoulder,
      idx.elbow,
      idx.wrist,
    );

    const torsoOk = areLandmarksReliable(f, [idx.shoulder, idx.hip]);
    const kneeOk = areLandmarksReliable(f, [idx.hip, idx.knee, idx.ankle]);
    const elbowOk = areLandmarksReliable(f, [
      idx.shoulder,
      idx.elbow,
      idx.wrist,
    ]);

    torsoAll.push({ frame: f.frame, value: torso });
    if (torsoOk) torsoReliable.push({ frame: f.frame, value: torso });

    kneeAll.push({ frame: f.frame, value: knee });
    if (kneeOk) kneeReliable.push({ frame: f.frame, value: knee });

    elbowAll.push({ frame: f.frame, value: elbow });
    if (elbowOk) elbowReliable.push({ frame: f.frame, value: elbow });

    frameStatuses.push({
      frame: f.frame,
      status: torsoOk && torso > 50 ? 'WARNING' : 'VALID',
    });
  }

  const torsoSamples = torsoReliable.length > 0 ? torsoReliable : torsoAll;
  const kneeSamples = kneeReliable.length > 0 ? kneeReliable : kneeAll;
  const elbowSamples = elbowReliable.length > 0 ? elbowReliable : elbowAll;

  const maxTorso = getPercentileSample(torsoSamples, 90);
  const minKnee = getPercentileSample(kneeSamples, 10);
  const minElbow = getPercentileSample(elbowSamples, 10);

  const metrics: BiomechanicalMetric[] = [
    {
      id: 'custom-torso',
      name: '軀幹最大偏角',
      value: round1(maxTorso.value),
      unit: '°',
      idealRange: [0, 35],
      formulaDesc: '3D ∠(Hip→Shoulder, 垂直向上軸) P90 最大值',
      confidence: computeConfidence(frames, [idx.shoulder, idx.hip]),
      status: evaluateStatus(maxTorso.value, [0, 35], 15),
      evidenceFrames: [maxTorso.frame],
    },
    {
      id: 'custom-knee',
      name: `${idx.labelPrefix}膝最小夾角`,
      value: round1(minKnee.value),
      unit: '°',
      idealRange: [65, 165],
      formulaDesc: '3D ∠Hip-Knee-Ankle P10 最小值',
      confidence: computeConfidence(frames, [idx.hip, idx.knee, idx.ankle]),
      status: evaluateStatus(minKnee.value, [65, 165], 15),
      evidenceFrames: [minKnee.frame],
    },
    {
      id: 'custom-elbow',
      name: `${idx.labelPrefix}肘最小夾角`,
      value: round1(minElbow.value),
      unit: '°',
      idealRange: [40, 165],
      formulaDesc: '3D ∠Shoulder-Elbow-Wrist P10 最小值',
      confidence: computeConfidence(frames, [
        idx.shoulder,
        idx.elbow,
        idx.wrist,
      ]),
      status: evaluateStatus(minElbow.value, [40, 165], 15),
      evidenceFrames: [minElbow.frame],
    },
  ];

  return {
    metrics,
    timelineSegments: mergeTimelineSegments(frameStatuses),
  };
}
