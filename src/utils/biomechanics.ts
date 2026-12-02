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
  landmarks: PoseLandmark[];
}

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
// 基礎 2D 向量與角度計算函式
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
 * 計算線段 (bottom -> top) 相對於畫面垂直向上軸 (0, -1) 的偏角
 * 影像座標系 y 軸向下遞增，垂直向上為 (0, -1)
 * @returns 偏角，範圍 [0, 180]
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

  const overlays: AngleOverlay[] = [];

  const verticalRefFromHip: Point2D = { x: hip.x, y: hip.y - 0.18 };
  const verticalRefFromShoulder: Point2D = {
    x: shoulder.x,
    y: shoulder.y + 0.18,
  };
  const verticalRefFromElbow: Point2D = { x: elbow.x, y: elbow.y - 0.16 };

  switch (archetype) {
    case 'SQUAT': {
      const kneeAngle = calculateAngle2D(hip, knee, ankle);
      const hipAngle = calculateAngle2D(shoulder, hip, knee);
      const torsoLean = calculateVerticalDeviation(shoulder, hip);

      overlays.push(
        {
          id: 'knee',
          label: `${idx.labelPrefix}膝`,
          vertex: knee,
          pointA: hip,
          pointB: ankle,
          angle: round1(kneeAngle),
          idealRange: [65, 105],
          status:
            kneeAngle < 60
              ? 'ERROR'
              : kneeAngle <= 105
                ? 'OPTIMAL'
                : 'OPTIMAL',
        },
        {
          id: 'torso',
          label: '軀幹前傾',
          vertex: hip,
          pointA: verticalRefFromHip,
          pointB: shoulder,
          angle: round1(torsoLean),
          idealRange: [0, 45],
          status: evaluateStatus(torsoLean, [0, 45], 10),
        },
        {
          id: 'hip',
          label: `${idx.labelPrefix}髖`,
          vertex: hip,
          pointA: shoulder,
          pointB: knee,
          angle: round1(hipAngle),
          idealRange: [55, 180],
          status: hipAngle < 45 ? 'WARNING' : 'OPTIMAL',
        },
      );
      break;
    }

    case 'HINGE': {
      const hipAngle = calculateAngle2D(shoulder, hip, knee);
      const torsoLean = calculateVerticalDeviation(shoulder, hip);
      const kneeAngle = calculateAngle2D(hip, knee, ankle);

      overlays.push(
        {
          id: 'hip',
          label: `${idx.labelPrefix}髖鉸鏈`,
          vertex: hip,
          pointA: shoulder,
          pointB: knee,
          angle: round1(hipAngle),
          idealRange: [65, 175],
          status: hipAngle < 55 ? 'ERROR' : 'OPTIMAL',
        },
        {
          id: 'torso',
          label: '軀幹前傾',
          vertex: hip,
          pointA: verticalRefFromHip,
          pointB: shoulder,
          angle: round1(torsoLean),
          idealRange: [0, 82],
          status: evaluateStatus(torsoLean, [0, 82], 10),
        },
        {
          id: 'knee',
          label: `${idx.labelPrefix}膝鎖定`,
          vertex: knee,
          pointA: hip,
          pointB: ankle,
          angle: round1(kneeAngle),
          idealRange: [145, 180],
          status: evaluateStatus(kneeAngle, [145, 180], 12),
        },
      );
      break;
    }

    case 'HORIZONTAL_PUSH': {
      const elbowAngle = calculateAngle2D(shoulder, elbow, wrist);
      const shoulderAngle = calculateAngle2D(hip, shoulder, elbow);
      const forearmDev = calculateVerticalDeviation(wrist, elbow);

      overlays.push(
        {
          id: 'elbow',
          label: `${idx.labelPrefix}手肘`,
          vertex: elbow,
          pointA: shoulder,
          pointB: wrist,
          angle: round1(elbowAngle),
          idealRange: [70, 175],
          status: elbowAngle < 60 ? 'WARNING' : 'OPTIMAL',
        },
        {
          id: 'shoulder',
          label: `${idx.labelPrefix}肩外展`,
          vertex: shoulder,
          pointA: hip,
          pointB: elbow,
          angle: round1(shoulderAngle),
          idealRange: [30, 70],
          status: evaluateStatus(shoulderAngle, [30, 70], 12),
        },
        {
          id: 'forearm',
          label: '前臂偏角',
          vertex: elbow,
          pointA: verticalRefFromElbow,
          pointB: wrist,
          angle: round1(forearmDev),
          idealRange: [0, 20],
          status: evaluateStatus(forearmDev, [0, 20], 10),
        },
      );
      break;
    }

    case 'VERTICAL_PUSH': {
      const elbowAngle = calculateAngle2D(shoulder, elbow, wrist);
      const shoulderAngle = calculateAngle2D(hip, shoulder, elbow);
      const torsoLean = calculateVerticalDeviation(shoulder, hip);

      overlays.push(
        {
          id: 'elbow',
          label: `${idx.labelPrefix}手肘`,
          vertex: elbow,
          pointA: shoulder,
          pointB: wrist,
          angle: round1(elbowAngle),
          idealRange: [65, 180],
          status: 'OPTIMAL',
        },
        {
          id: 'shoulder',
          label: `${idx.labelPrefix}肩屈`,
          vertex: shoulder,
          pointA: hip,
          pointB: elbow,
          angle: round1(shoulderAngle),
          idealRange: [40, 180],
          status: 'OPTIMAL',
        },
        {
          id: 'torso',
          label: '軀幹後仰',
          vertex: hip,
          pointA: verticalRefFromHip,
          pointB: shoulder,
          angle: round1(torsoLean),
          idealRange: [0, 15],
          status: evaluateStatus(torsoLean, [0, 15], 8),
        },
      );
      break;
    }

    case 'PULL': {
      const elbowAngle = calculateAngle2D(shoulder, elbow, wrist);
      const shoulderAngle = calculateAngle2D(hip, shoulder, elbow);
      const torsoSwing = calculateVerticalDeviation(shoulder, hip);

      overlays.push(
        {
          id: 'elbow',
          label: `${idx.labelPrefix}手肘`,
          vertex: elbow,
          pointA: shoulder,
          pointB: wrist,
          angle: round1(elbowAngle),
          idealRange: [35, 175],
          status: 'OPTIMAL',
        },
        {
          id: 'shoulder',
          label: `${idx.labelPrefix}肩角`,
          vertex: shoulder,
          pointA: hip,
          pointB: elbow,
          angle: round1(shoulderAngle),
          idealRange: [20, 170],
          status: 'OPTIMAL',
        },
        {
          id: 'torso',
          label: '軀幹擺動',
          vertex: hip,
          pointA: verticalRefFromHip,
          pointB: shoulder,
          angle: round1(torsoSwing),
          idealRange: [0, 22],
          status: evaluateStatus(torsoSwing, [0, 22], 10),
        },
      );
      break;
    }

    case 'ISOLATION': {
      const elbowAngle = calculateAngle2D(shoulder, elbow, wrist);
      // 大臂相對於垂直向下的偏移角
      const upperArmDrift = calculateAngle2D(
        verticalRefFromShoulder,
        shoulder,
        elbow,
      );

      overlays.push(
        {
          id: 'elbow',
          label: `${idx.labelPrefix}屈肘`,
          vertex: elbow,
          pointA: shoulder,
          pointB: wrist,
          angle: round1(elbowAngle),
          idealRange: [30, 175],
          status: 'OPTIMAL',
        },
        {
          id: 'upperArm',
          label: '大臂擺動',
          vertex: shoulder,
          pointA: verticalRefFromShoulder,
          pointB: elbow,
          angle: round1(upperArmDrift),
          idealRange: [0, 22],
          status: evaluateStatus(upperArmDrift, [0, 22], 10),
        },
      );
      break;
    }

    case 'CUSTOM':
    default: {
      const kneeAngle = calculateAngle2D(hip, knee, ankle);
      const elbowAngle = calculateAngle2D(shoulder, elbow, wrist);
      const torsoLean = calculateVerticalDeviation(shoulder, hip);

      overlays.push(
        {
          id: 'torso',
          label: '軀幹偏角',
          vertex: hip,
          pointA: verticalRefFromHip,
          pointB: shoulder,
          angle: round1(torsoLean),
          idealRange: [0, 35],
          status: evaluateStatus(torsoLean, [0, 35], 12),
        },
        {
          id: 'knee',
          label: `${idx.labelPrefix}膝`,
          vertex: knee,
          pointA: hip,
          pointB: ankle,
          angle: round1(kneeAngle),
          idealRange: [60, 180],
          status: 'OPTIMAL',
        },
        {
          id: 'elbow',
          label: `${idx.labelPrefix}肘`,
          vertex: elbow,
          pointA: shoulder,
          pointB: wrist,
          angle: round1(elbowAngle),
          idealRange: [35, 180],
          status: 'OPTIMAL',
        },
      );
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
  const kneeSamples: Array<{ frame: number; value: number }> = [];
  const torsoSamples: Array<{ frame: number; value: number }> = [];
  const hipSamples: Array<{ frame: number; value: number }> = [];
  const symSamples: Array<{ frame: number; value: number }> = [];
  const frameStatuses: Array<{
    frame: number;
    status: 'VALID' | 'WARNING' | 'INVALID';
  }> = [];

  for (const f of frames) {
    const lm = f.landmarks;
    const knee = calculateAngle2D(lm[idx.hip], lm[idx.knee], lm[idx.ankle]);
    const hip = calculateAngle2D(lm[idx.shoulder], lm[idx.hip], lm[idx.knee]);
    const torso = calculateVerticalDeviation(lm[idx.shoulder], lm[idx.hip]);

    const leftKnee = calculateAngle2D(
      lm[POSE_LANDMARKS.LEFT_HIP],
      lm[POSE_LANDMARKS.LEFT_KNEE],
      lm[POSE_LANDMARKS.LEFT_ANKLE],
    );
    const rightKnee = calculateAngle2D(
      lm[POSE_LANDMARKS.RIGHT_HIP],
      lm[POSE_LANDMARKS.RIGHT_KNEE],
      lm[POSE_LANDMARKS.RIGHT_ANKLE],
    );
    const symDiff = Math.abs(leftKnee - rightKnee);

    kneeSamples.push({ frame: f.frame, value: knee });
    torsoSamples.push({ frame: f.frame, value: torso });
    hipSamples.push({ frame: f.frame, value: hip });
    symSamples.push({ frame: f.frame, value: symDiff });

    let status: 'VALID' | 'WARNING' | 'INVALID' = 'VALID';
    if (torso > 55 || knee < 55) {
      status = 'INVALID';
    } else if (torso > 45 || symDiff > 15) {
      status = 'WARNING';
    }
    frameStatuses.push({ frame: f.frame, status });
  }

  // 1. 最低點膝關節夾角（評估深蹲深度）
  const minKneeSample = kneeSamples.reduce((best, cur) =>
    cur.value < best.value ? cur : best,
  );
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

  // 2. 軀幹前傾角（取最大值）
  const maxTorsoSample = torsoSamples.reduce((best, cur) =>
    cur.value > best.value ? cur : best,
  );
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

  // 3. 髖關節折疊角（取最小值）
  const minHipSample = hipSamples.reduce((best, cur) =>
    cur.value < best.value ? cur : best,
  );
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
      formulaDesc: '∠Hip-Knee-Ankle 全程最小值（≤100° 達平行深度）',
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
      formulaDesc: '∠(Hip→Shoulder, 垂直向上軸) 全程最大值',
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
      formulaDesc: '∠Shoulder-Hip-Knee 波谷最低點夾角',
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
      formulaDesc: 'mean(|∠左膝 - ∠右膝|) 雙側協調性檢查',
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
  const hipSamples: Array<{ frame: number; value: number }> = [];
  const torsoSamples: Array<{ frame: number; value: number }> = [];
  const kneeSamples: Array<{ frame: number; value: number }> = [];
  const frameStatuses: Array<{
    frame: number;
    status: 'VALID' | 'WARNING' | 'INVALID';
  }> = [];

  for (const f of frames) {
    const lm = f.landmarks;
    const hip = calculateAngle2D(lm[idx.shoulder], lm[idx.hip], lm[idx.knee]);
    const torso = calculateVerticalDeviation(lm[idx.shoulder], lm[idx.hip]);
    const knee = calculateAngle2D(lm[idx.hip], lm[idx.knee], lm[idx.ankle]);

    hipSamples.push({ frame: f.frame, value: hip });
    torsoSamples.push({ frame: f.frame, value: torso });
    kneeSamples.push({ frame: f.frame, value: knee });

    let status: 'VALID' | 'WARNING' | 'INVALID' = 'VALID';
    if (torso > 92 || knee < 125) {
      status = 'INVALID';
    } else if (torso > 82 || knee < 145) {
      status = 'WARNING';
    }
    frameStatuses.push({ frame: f.frame, status });
  }

  const minHip = hipSamples.reduce((b, c) => (c.value < b.value ? c : b));
  const maxTorso = torsoSamples.reduce((b, c) => (c.value > b.value ? c : b));
  const minKnee = kneeSamples.reduce((b, c) => (c.value < b.value ? c : b));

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
      formulaDesc: '∠Shoulder-Hip-Knee 離心底端最小值',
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
      formulaDesc: '∠(Hip→Shoulder, 垂直向上軸) 硬舉下放最大前傾',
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
      formulaDesc: '∠Hip-Knee-Ankle 全程最小值（避免膝過度彎曲深蹲化）',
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
  const elbowSamples: Array<{ frame: number; value: number }> = [];
  const shoulderSamples: Array<{ frame: number; value: number }> = [];
  const forearmSamples: Array<{ frame: number; value: number }> = [];
  const frameStatuses: Array<{
    frame: number;
    status: 'VALID' | 'WARNING' | 'INVALID';
  }> = [];

  for (const f of frames) {
    const lm = f.landmarks;
    const elbow = calculateAngle2D(
      lm[idx.shoulder],
      lm[idx.elbow],
      lm[idx.wrist],
    );
    const shoulder = calculateAngle2D(
      lm[idx.hip],
      lm[idx.shoulder],
      lm[idx.elbow],
    );
    const forearmDev = calculateVerticalDeviation(lm[idx.wrist], lm[idx.elbow]);

    elbowSamples.push({ frame: f.frame, value: elbow });
    shoulderSamples.push({ frame: f.frame, value: shoulder });
    forearmSamples.push({ frame: f.frame, value: forearmDev });

    let status: 'VALID' | 'WARNING' | 'INVALID' = 'VALID';
    if (shoulder > 80 || forearmDev > 30) {
      status = 'INVALID';
    } else if (shoulder > 68 || forearmDev > 20) {
      status = 'WARNING';
    }
    frameStatuses.push({ frame: f.frame, status });
  }

  const minElbow = elbowSamples.reduce((b, c) => (c.value < b.value ? c : b));
  const maxShoulder = shoulderSamples.reduce((b, c) =>
    c.value > b.value ? c : b,
  );
  const avgForearm =
    forearmSamples.reduce((sum, s) => sum + s.value, 0) / forearmSamples.length;

  const elbowIdeal: [number, number] = [70, 100];
  const shoulderIdeal: [number, number] = [35, 65];
  const forearmIdeal: [number, number] = [0, 18];

  const metrics: BiomechanicalMetric[] = [
    {
      id: 'hpush-elbow-depth',
      name: `${idx.labelPrefix}手肘最低點夾角`,
      value: round1(minElbow.value),
      unit: '°',
      idealRange: elbowIdeal,
      formulaDesc: '∠Shoulder-Elbow-Wrist 離心最低點活動度',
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
      formulaDesc: '∠Hip-Shoulder-Elbow 最大值（>75° 易造成肩峰夾擠）',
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
      formulaDesc: 'mean(∠(Elbow→Wrist, 垂直軸)) 檢查腕肘對齊',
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
  const elbowSamples: Array<{ frame: number; value: number }> = [];
  const shoulderSamples: Array<{ frame: number; value: number }> = [];
  const torsoSamples: Array<{ frame: number; value: number }> = [];
  const frameStatuses: Array<{
    frame: number;
    status: 'VALID' | 'WARNING' | 'INVALID';
  }> = [];

  for (const f of frames) {
    const lm = f.landmarks;
    const elbow = calculateAngle2D(
      lm[idx.shoulder],
      lm[idx.elbow],
      lm[idx.wrist],
    );
    const shoulder = calculateAngle2D(
      lm[idx.hip],
      lm[idx.shoulder],
      lm[idx.elbow],
    );
    const torso = calculateVerticalDeviation(lm[idx.shoulder], lm[idx.hip]);

    elbowSamples.push({ frame: f.frame, value: elbow });
    shoulderSamples.push({ frame: f.frame, value: shoulder });
    torsoSamples.push({ frame: f.frame, value: torso });

    let status: 'VALID' | 'WARNING' | 'INVALID' = 'VALID';
    if (torso > 24) {
      status = 'INVALID';
    } else if (torso > 15) {
      status = 'WARNING';
    }
    frameStatuses.push({ frame: f.frame, status });
  }

  const maxElbow = elbowSamples.reduce((b, c) => (c.value > b.value ? c : b));
  const maxShoulder = shoulderSamples.reduce((b, c) =>
    c.value > b.value ? c : b,
  );
  const maxTorso = torsoSamples.reduce((b, c) => (c.value > b.value ? c : b));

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
      formulaDesc: '∠Shoulder-Elbow-Wrist 過頭推舉最高點鎖定度',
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
      formulaDesc: '∠Hip-Shoulder-Elbow 評估過頭肩關節活動度',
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
      formulaDesc: '∠(Hip→Shoulder, 垂直軸) 偵測下背過度反弓',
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
  const elbowSamples: Array<{ frame: number; value: number }> = [];
  const shoulderSamples: Array<{ frame: number; value: number }> = [];
  const torsoSamples: Array<{ frame: number; value: number }> = [];
  const frameStatuses: Array<{
    frame: number;
    status: 'VALID' | 'WARNING' | 'INVALID';
  }> = [];

  for (const f of frames) {
    const lm = f.landmarks;
    const elbow = calculateAngle2D(
      lm[idx.shoulder],
      lm[idx.elbow],
      lm[idx.wrist],
    );
    const shoulder = calculateAngle2D(
      lm[idx.hip],
      lm[idx.shoulder],
      lm[idx.elbow],
    );
    const torso = calculateVerticalDeviation(lm[idx.shoulder], lm[idx.hip]);

    elbowSamples.push({ frame: f.frame, value: elbow });
    shoulderSamples.push({ frame: f.frame, value: shoulder });
    torsoSamples.push({ frame: f.frame, value: torso });

    let status: 'VALID' | 'WARNING' | 'INVALID' = 'VALID';
    if (torso > 32) {
      status = 'INVALID';
    } else if (torso > 20) {
      status = 'WARNING';
    }
    frameStatuses.push({ frame: f.frame, status });
  }

  const minElbow = elbowSamples.reduce((b, c) => (c.value < b.value ? c : b));
  const minShoulder = shoulderSamples.reduce((b, c) =>
    c.value < b.value ? c : b,
  );
  const maxTorso = torsoSamples.reduce((b, c) => (c.value > b.value ? c : b));
  const minTorso = torsoSamples.reduce((b, c) => (c.value < b.value ? c : b));
  const torsoSwingRange = maxTorso.value - minTorso.value;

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
      formulaDesc: '∠Shoulder-Elbow-Wrist 向心頂峰拉幅檢查',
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
      formulaDesc: '∠Hip-Shoulder-Elbow 背闊肌收縮行程',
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
      formulaDesc: 'Δ∠(Hip→Shoulder, 垂直軸) 評估借力擺盪程度',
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
  const elbowSamples: Array<{ frame: number; value: number }> = [];
  const driftSamples: Array<{ frame: number; value: number }> = [];
  const frameStatuses: Array<{
    frame: number;
    status: 'VALID' | 'WARNING' | 'INVALID';
  }> = [];

  for (const f of frames) {
    const lm = f.landmarks;
    const shoulder = lm[idx.shoulder];
    const elbow = lm[idx.elbow];
    const wrist = lm[idx.wrist];

    const elbowAngle = calculateAngle2D(shoulder, elbow, wrist);
    const downRef: Point2D = { x: shoulder.x, y: shoulder.y + 0.2 };
    const upperArmDrift = calculateAngle2D(downRef, shoulder, elbow);

    elbowSamples.push({ frame: f.frame, value: elbowAngle });
    driftSamples.push({ frame: f.frame, value: upperArmDrift });

    let status: 'VALID' | 'WARNING' | 'INVALID' = 'VALID';
    if (upperArmDrift > 32) {
      status = 'INVALID';
    } else if (upperArmDrift > 22) {
      status = 'WARNING';
    }
    frameStatuses.push({ frame: f.frame, status });
  }

  const minElbow = elbowSamples.reduce((b, c) => (c.value < b.value ? c : b));
  const maxElbow = elbowSamples.reduce((b, c) => (c.value > b.value ? c : b));
  const maxDrift = driftSamples.reduce((b, c) => (c.value > b.value ? c : b));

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
      formulaDesc: '∠Shoulder-Elbow-Wrist 向心頂峰收縮最小夾角',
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
      formulaDesc: '∠Shoulder-Elbow-Wrist 離心完整伸展行程',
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
      formulaDesc: '∠(Shoulder→Elbow, 垂直向下軸) 檢驗是否借力甩動',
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
  const torsoSamples: Array<{ frame: number; value: number }> = [];
  const kneeSamples: Array<{ frame: number; value: number }> = [];
  const elbowSamples: Array<{ frame: number; value: number }> = [];
  const frameStatuses: Array<{
    frame: number;
    status: 'VALID' | 'WARNING' | 'INVALID';
  }> = [];

  for (const f of frames) {
    const lm = f.landmarks;
    const torso = calculateVerticalDeviation(lm[idx.shoulder], lm[idx.hip]);
    const knee = calculateAngle2D(lm[idx.hip], lm[idx.knee], lm[idx.ankle]);
    const elbow = calculateAngle2D(
      lm[idx.shoulder],
      lm[idx.elbow],
      lm[idx.wrist],
    );

    torsoSamples.push({ frame: f.frame, value: torso });
    kneeSamples.push({ frame: f.frame, value: knee });
    elbowSamples.push({ frame: f.frame, value: elbow });

    frameStatuses.push({
      frame: f.frame,
      status: torso > 50 ? 'WARNING' : 'VALID',
    });
  }

  const maxTorso = torsoSamples.reduce((b, c) => (c.value > b.value ? c : b));
  const minKnee = kneeSamples.reduce((b, c) => (c.value < b.value ? c : b));
  const minElbow = elbowSamples.reduce((b, c) => (c.value < b.value ? c : b));

  const metrics: BiomechanicalMetric[] = [
    {
      id: 'custom-torso',
      name: '軀幹最大偏角',
      value: round1(maxTorso.value),
      unit: '°',
      idealRange: [0, 35],
      formulaDesc: '∠(Hip→Shoulder, 垂直向上軸) 全程最大值',
      confidence: computeConfidence(frames, [idx.shoulder, idx.hip]),
      status: evaluateStatus(maxTorso.value, [0, 35], 15),
      evidenceFrames: [{ frame: maxTorso.frame, severity: 10 }].map(
        (x) => x.frame,
      ),
    },
    {
      id: 'custom-knee',
      name: `${idx.labelPrefix}膝最小夾角`,
      value: round1(minKnee.value),
      unit: '°',
      idealRange: [65, 165],
      formulaDesc: '∠Hip-Knee-Ankle 全程最小值',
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
      formulaDesc: '∠Shoulder-Elbow-Wrist 全程最小值',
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
