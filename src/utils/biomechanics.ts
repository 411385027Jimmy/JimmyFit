import type {
  BiomechanicalMetric,
  MovementArchetype,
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
}

export const MIN_LANDMARK_VISIBILITY = 0.65;
export const DEFAULT_EMA_ALPHA = 0.4;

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
}

export const ARCHETYPE_LABELS: Record<MovementArchetype, string> = {
  SQUAT: '深蹲原型 (Squat)',
  HINGE: '髖鉸鏈原型 (Hinge)',
  HORIZONTAL_PUSH: '水平推原型 (Horizontal Push)',
  VERTICAL_PUSH: '垂直推原型 (Vertical Push)',
  PULL: '拉類原型 (Pull)',
  ISOLATION: '孤立動作原型 (Isolation)',
  CUSTOM: '自訂通用分析 (Custom)',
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
    });
  }

  return smoothed;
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
      const forearmDev = calcVerticalAngle(pts, use3D, idx.wrist, idx.elbow);

      if (isVisible([idx.shoulder, idx.elbow, idx.wrist])) {
        overlays.push({
          id: 'elbow',
          label: `${idx.labelPrefix}手肘`,
          vertex: elbow,
          pointA: shoulder,
          pointB: wrist,
          angle: round1(elbowAngle),
          idealRange: [45, 85],
          status: elbowAngle < 40 ? 'WARNING' : 'OPTIMAL',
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
          status: evaluateStatus(shoulderAngle, [30, 75], 12),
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
          idealRange: [0, 20],
          status: evaluateStatus(forearmDev, [0, 20], 10),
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
  frameStatuses: Array<{ frame: number; status: 'VALID' | 'WARNING' | 'INVALID' }>,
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
export function analyzeMovementBiomechanics(
  frames: FramePoseData[],
  archetype: MovementArchetype,
): BiomechanicsAnalysisResult {
  const validFrames = frames.filter((f) => f.landmarks.length >= 29);
  if (validFrames.length === 0) {
    return { metrics: [], timelineSegments: [] };
  }

  // 取中間影格判斷主視角側別
  const midFrame = validFrames[Math.floor(validFrames.length / 2)];
  const side = getDominantSide(midFrame.landmarks);
  const idx = getSideIndices(side);

  switch (archetype) {
    case 'SQUAT':
      return analyzeSquat(validFrames, idx);
    case 'HINGE':
      return analyzeHinge(validFrames, idx);
    case 'HORIZONTAL_PUSH':
      return analyzeHorizontalPush(validFrames, idx);
    case 'VERTICAL_PUSH':
      return analyzeVerticalPush(validFrames, idx);
    case 'PULL':
      return analyzePull(validFrames, idx);
    case 'ISOLATION':
      return analyzeIsolation(validFrames, idx);
    case 'CUSTOM':
    default:
      return analyzeCustom(validFrames, idx);
  }
}

type SideIndices = ReturnType<typeof getSideIndices>;

function analyzeSquat(
  frames: FramePoseData[],
  idx: SideIndices,
): BiomechanicsAnalysisResult {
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
): BiomechanicsAnalysisResult {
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
): BiomechanicsAnalysisResult {
  const elbowAll: Array<{ frame: number; value: number }> = [];
  const elbowReliable: Array<{ frame: number; value: number }> = [];
  const shoulderAll: Array<{ frame: number; value: number }> = [];
  const shoulderReliable: Array<{ frame: number; value: number }> = [];
  const forearmAll: Array<{ frame: number; value: number }> = [];
  const forearmReliable: Array<{ frame: number; value: number }> = [];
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
    const forearmDev = calcVerticalAngle(points, is3D, idx.wrist, idx.elbow);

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

    elbowAll.push({ frame: f.frame, value: elbow });
    if (elbowOk) elbowReliable.push({ frame: f.frame, value: elbow });

    shoulderAll.push({ frame: f.frame, value: shoulder });
    if (shoulderOk) shoulderReliable.push({ frame: f.frame, value: shoulder });

    forearmAll.push({ frame: f.frame, value: forearmDev });
    if (forearmOk) forearmReliable.push({ frame: f.frame, value: forearmDev });

    let status: 'VALID' | 'WARNING' | 'INVALID' = 'VALID';
    if ((shoulderOk && shoulder > 85) || (forearmOk && forearmDev > 30)) {
      status = 'INVALID';
    } else if ((shoulderOk && shoulder > 75) || (forearmOk && forearmDev > 20)) {
      status = 'WARNING';
    }
    frameStatuses.push({ frame: f.frame, status });
  }

  const elbowSamples = elbowReliable.length > 0 ? elbowReliable : elbowAll;
  const shoulderSamples =
    shoulderReliable.length > 0 ? shoulderReliable : shoulderAll;
  const forearmSamples =
    forearmReliable.length > 0 ? forearmReliable : forearmAll;

  // P10 / P90 過濾遮擋單格異常值
  const minElbow = getPercentileSample(elbowSamples, 10);
  const maxShoulder = getPercentileSample(shoulderSamples, 90);
  const avgForearm =
    forearmSamples.reduce((sum, s) => sum + s.value, 0) / forearmSamples.length;

  // 校準後臥推（水平推）理想範圍
  const elbowIdeal: [number, number] = [45, 85];
  const shoulderIdeal: [number, number] = [30, 75];
  const forearmIdeal: [number, number] = [0, 20];

  const metrics: BiomechanicalMetric[] = [
    {
      id: 'hpush-elbow-depth',
      name: `${idx.labelPrefix}手肘最低點夾角`,
      value: round1(minElbow.value),
      unit: '°',
      idealRange: elbowIdeal,
      formulaDesc: '3D ∠Shoulder-Elbow-Wrist P10 離心最低點夾角',
      confidence: computeConfidence(frames, [
        idx.shoulder,
        idx.elbow,
        idx.wrist,
      ]),
      status: evaluateStatus(minElbow.value, elbowIdeal, 12),
      evidenceFrames: pickRepresentativeFrames(
        elbowSamples
          .filter(
            (s) => s.value < elbowIdeal[0] || s.value <= minElbow.value + 6,
          )
          .map((s) => ({ frame: s.frame, severity: 110 - s.value })),
      ),
    },
    {
      id: 'hpush-shoulder-abduction',
      name: '肩關節最大外展角 (手肘外開)',
      value: round1(maxShoulder.value),
      unit: '°',
      idealRange: shoulderIdeal,
      formulaDesc: '3D ∠Hip-Shoulder-Elbow P90 最大外展角（>75° 易增加肩關節壓力）',
      confidence: computeConfidence(frames, [idx.hip, idx.shoulder, idx.elbow]),
      status: evaluateStatus(maxShoulder.value, shoulderIdeal, 12),
      evidenceFrames: pickRepresentativeFrames(
        shoulderSamples
          .filter((s) => s.value > shoulderIdeal[1])
          .map((s) => ({
            frame: s.frame,
            severity: s.value - shoulderIdeal[1],
          })),
      ),
    },
    {
      id: 'hpush-forearm-vertical',
      name: '前臂垂直力線偏差',
      value: round1(avgForearm),
      unit: '°',
      idealRange: forearmIdeal,
      formulaDesc: '3D mean(∠(Elbow→Wrist, 垂直軸)) 檢查腕肘對齊',
      confidence: computeConfidence(frames, [idx.elbow, idx.wrist]),
      status: evaluateStatus(avgForearm, forearmIdeal, 10),
      evidenceFrames: pickRepresentativeFrames(
        forearmSamples
          .filter((s) => s.value > forearmIdeal[1])
          .map((s) => ({
            frame: s.frame,
            severity: s.value - forearmIdeal[1],
          })),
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
): BiomechanicsAnalysisResult {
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
): BiomechanicsAnalysisResult {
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
): BiomechanicsAnalysisResult {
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
): BiomechanicsAnalysisResult {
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
