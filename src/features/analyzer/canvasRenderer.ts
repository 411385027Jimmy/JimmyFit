import {
  MIN_LANDMARK_VISIBILITY,
  POSE_LANDMARKS,
  type AngleOverlay,
  type Point2D,
  type PoseLandmark,
} from '../../utils/biomechanics';

export interface DrawingStroke {
  id: string;
  color: string;
  lineWidth: number;
  /** 正規化座標 [0, 1]，縮放視窗或輸出截圖皆能精準對齊 */
  points: Point2D[];
}

/** 乾淨的運動生物力學骨架連線表（排除臉部過多雜點，聚焦主要力學關節） */
const SKELETON_CONNECTIONS: Array<[number, number]> = [
  // 軀幹
  [POSE_LANDMARKS.LEFT_SHOULDER, POSE_LANDMARKS.RIGHT_SHOULDER],
  [POSE_LANDMARKS.LEFT_SHOULDER, POSE_LANDMARKS.LEFT_HIP],
  [POSE_LANDMARKS.RIGHT_SHOULDER, POSE_LANDMARKS.RIGHT_HIP],
  [POSE_LANDMARKS.LEFT_HIP, POSE_LANDMARKS.RIGHT_HIP],
  // 左臂
  [POSE_LANDMARKS.LEFT_SHOULDER, POSE_LANDMARKS.LEFT_ELBOW],
  [POSE_LANDMARKS.LEFT_ELBOW, POSE_LANDMARKS.LEFT_WRIST],
  // 右臂
  [POSE_LANDMARKS.RIGHT_SHOULDER, POSE_LANDMARKS.RIGHT_ELBOW],
  [POSE_LANDMARKS.RIGHT_ELBOW, POSE_LANDMARKS.RIGHT_WRIST],
  // 左腿
  [POSE_LANDMARKS.LEFT_HIP, POSE_LANDMARKS.LEFT_KNEE],
  [POSE_LANDMARKS.LEFT_KNEE, POSE_LANDMARKS.LEFT_ANKLE],
  [POSE_LANDMARKS.LEFT_ANKLE, POSE_LANDMARKS.LEFT_HEEL],
  [POSE_LANDMARKS.LEFT_ANKLE, POSE_LANDMARKS.LEFT_FOOT_INDEX],
  [POSE_LANDMARKS.LEFT_HEEL, POSE_LANDMARKS.LEFT_FOOT_INDEX],
  // 右腿
  [POSE_LANDMARKS.RIGHT_HIP, POSE_LANDMARKS.RIGHT_KNEE],
  [POSE_LANDMARKS.RIGHT_KNEE, POSE_LANDMARKS.RIGHT_ANKLE],
  [POSE_LANDMARKS.RIGHT_ANKLE, POSE_LANDMARKS.RIGHT_HEEL],
  [POSE_LANDMARKS.RIGHT_ANKLE, POSE_LANDMARKS.RIGHT_FOOT_INDEX],
  [POSE_LANDMARKS.RIGHT_HEEL, POSE_LANDMARKS.RIGHT_FOOT_INDEX],
];

const MAJOR_JOINT_INDICES: number[] = [
  POSE_LANDMARKS.NOSE,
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
  POSE_LANDMARKS.LEFT_ANKLE,
  POSE_LANDMARKS.RIGHT_ANKLE,
];

function statusColor(status: AngleOverlay['status']): {
  stroke: string;
  fill: string;
  text: string;
} {
  switch (status) {
    case 'ERROR':
      return {
        stroke: '#f97316',
        fill: 'rgba(249, 115, 22, 0.25)',
        text: '#fdba74',
      };
    case 'WARNING':
      return {
        stroke: '#f59e0b',
        fill: 'rgba(245, 158, 11, 0.22)',
        text: '#fcd34d',
      };
    case 'OPTIMAL':
    default:
      return {
        stroke: '#10b981',
        fill: 'rgba(16, 185, 129, 0.22)',
        text: '#6ee7b7',
      };
  }
}

export interface RenderOverlayOptions {
  landmarks: PoseLandmark[] | null;
  angleOverlays: AngleOverlay[];
  showSkeleton: boolean;
  strokes: DrawingStroke[];
  clearBeforeDraw?: boolean;
}

/**
 * 在指定 Canvas 2D Context 上繪製 AI 骨架、量角器角度弧線標籤與手繪標註圖層
 */
export function renderAnalyzerOverlay(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  options: RenderOverlayOptions,
): void {
  const {
    landmarks,
    angleOverlays,
    showSkeleton,
    strokes,
    clearBeforeDraw = true,
  } = options;

  if (clearBeforeDraw) {
    ctx.clearRect(0, 0, width, height);
  }

  const scale = Math.max(0.75, Math.min(1.35, width / 640));

  // 1. 繪製 AI 骨架與量角器
  if (showSkeleton && landmarks && landmarks.length >= 29) {
    // 1a. 骨架連線
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    for (const [startIdx, endIdx] of SKELETON_CONNECTIONS) {
      const a = landmarks[startIdx];
      const b = landmarks[endIdx];
      if (!a || !b) continue;

      const vis = Math.min(a.visibility ?? 0.8, b.visibility ?? 0.8);
      if (vis < 0.25) continue;

      const isReliable = vis >= MIN_LANDMARK_VISIBILITY;

      ctx.beginPath();
      ctx.setLineDash(isReliable ? [] : [5 * scale, 4 * scale]);
      ctx.moveTo(a.x * width, a.y * height);
      ctx.lineTo(b.x * width, b.y * height);
      ctx.strokeStyle = isReliable
        ? 'rgba(16, 185, 129, 0.85)'
        : 'rgba(148, 163, 184, 0.38)';
      ctx.lineWidth = (isReliable ? 2.4 : 1.8) * scale;
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.restore();

    // 1b. 量角器角度扇形弧線與度數標籤
    for (const overlay of angleOverlays) {
      drawAngleProtractor(ctx, width, height, overlay, scale);
    }

    // 1c. 主要關節圓點
    ctx.save();
    for (const jointIdx of MAJOR_JOINT_INDICES) {
      const lm = landmarks[jointIdx];
      if (!lm) continue;
      const vis = lm.visibility ?? 0.8;
      if (vis < 0.25) continue;

      const cx = lm.x * width;
      const cy = lm.y * height;
      const isReliable = vis >= MIN_LANDMARK_VISIBILITY;

      if (isReliable) {
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.arc(cx, cy, 4.4 * scale, 0, Math.PI * 2);
        ctx.fillStyle = '#0f1115';
        ctx.fill();
        ctx.lineWidth = 2 * scale;
        ctx.strokeStyle = '#10b981';
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(cx, cy, 1.7 * scale, 0, Math.PI * 2);
        ctx.fillStyle = '#f8fafc';
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.setLineDash([3 * scale, 2.5 * scale]);
        ctx.arc(cx, cy, 4.2 * scale, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(15, 17, 21, 0.35)';
        ctx.fill();
        ctx.lineWidth = 1.6 * scale;
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.5)';
        ctx.stroke();
      }
    }
    ctx.setLineDash([]);
    ctx.restore();
  }

  // 2. 繪製手繪標註畫筆圖層
  if (strokes.length > 0) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const stroke of strokes) {
      if (stroke.points.length < 2) continue;
      ctx.beginPath();
      ctx.moveTo(stroke.points[0].x * width, stroke.points[0].y * height);
      for (let i = 1; i < stroke.points.length; i += 1) {
        ctx.lineTo(stroke.points[i].x * width, stroke.points[i].y * height);
      }
      ctx.strokeStyle = stroke.color;
      ctx.lineWidth = stroke.lineWidth * scale;
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawAngleProtractor(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  overlay: AngleOverlay,
  scale: number,
): void {
  const vx = overlay.vertex.x * width;
  const vy = overlay.vertex.y * height;
  const ax = overlay.pointA.x * width;
  const ay = overlay.pointA.y * height;
  const bx = overlay.pointB.x * width;
  const by = overlay.pointB.y * height;

  const angleA = Math.atan2(ay - vy, ax - vx);
  const angleB = Math.atan2(by - vy, bx - vx);

  // 確保沿著較小的內夾角方向繪製扇形
  let diff = angleB - angleA;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;

  const startAngle = angleA;
  const endAngle = angleA + diff;
  const anticlockwise = diff < 0;
  const radius = 26 * scale;
  const colors = statusColor(overlay.status);

  ctx.save();

  // 若為垂直參考線（例如軀幹前傾角），畫出虛線參考軸
  if (
    overlay.id === 'torso' ||
    overlay.id === 'forearm' ||
    overlay.id === 'upperArm'
  ) {
    ctx.beginPath();
    ctx.setLineDash([4 * scale, 4 * scale]);
    ctx.moveTo(vx, vy);
    ctx.lineTo(ax, ay);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.75)';
    ctx.lineWidth = 1.6 * scale;
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // 扇形填色
  ctx.beginPath();
  ctx.moveTo(vx, vy);
  ctx.arc(vx, vy, radius, startAngle, endAngle, anticlockwise);
  ctx.closePath();
  ctx.fillStyle = colors.fill;
  ctx.fill();

  // 扇形外弧線
  ctx.beginPath();
  ctx.arc(vx, vy, radius, startAngle, endAngle, anticlockwise);
  ctx.strokeStyle = colors.stroke;
  ctx.lineWidth = 2.2 * scale;
  ctx.stroke();

  // 度數標籤膠囊（放在夾角角平分線外側）
  const midAngle = startAngle + diff / 2;
  const labelDist = 42 * scale;
  const rawLx = vx + Math.cos(midAngle) * labelDist;
  const rawLy = vy + Math.sin(midAngle) * labelDist;

  const labelText = `${overlay.label} ${overlay.angle.toFixed(1)}°`;
  ctx.font = `600 ${Math.round(11.5 * scale)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  const textMetrics = ctx.measureText(labelText);
  const padX = 7 * scale;
  const boxW = textMetrics.width + padX * 2;
  const boxH = 20 * scale;

  // 防止標籤超出畫布邊界
  const lx = Math.max(boxW / 2 + 6, Math.min(width - boxW / 2 - 6, rawLx));
  const ly = Math.max(boxH / 2 + 6, Math.min(height - boxH / 2 - 6, rawLy));

  const rx = lx - boxW / 2;
  const ry = ly - boxH / 2;
  const cornerRadius = 6 * scale;

  ctx.beginPath();
  ctx.roundRect(rx, ry, boxW, boxH, cornerRadius);
  ctx.fillStyle = 'rgba(6, 9, 19, 0.88)';
  ctx.fill();
  ctx.strokeStyle = colors.stroke;
  ctx.lineWidth = 1.3 * scale;
  ctx.stroke();

  ctx.fillStyle = colors.text;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(labelText, lx, ly + 0.5);

  ctx.restore();
}

/**
 * 擷取「影片原圖 + AI 骨架量角器 + 手繪標註」合成截圖（DataURL）供寫入 IndexedDB
 */
export function captureCompositeScreenshot(
  video: HTMLVideoElement,
  options: {
    landmarks: PoseLandmark[] | null;
    angleOverlays: AngleOverlay[];
    showSkeleton: boolean;
    strokes: DrawingStroke[];
    frame: number;
    label?: string;
  },
): string | null {
  if (video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0) {
    return null;
  }

  const maxWidth = 720;
  const aspect = video.videoHeight / video.videoWidth;
  const targetWidth = Math.min(maxWidth, video.videoWidth);
  const targetHeight = Math.round(targetWidth * aspect);

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;

  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // 1. 繪製當前影片影格
  ctx.drawImage(video, 0, 0, targetWidth, targetHeight);

  // 2. 疊加 AI 骨架、量角器與手繪標註
  renderAnalyzerOverlay(ctx, targetWidth, targetHeight, {
    landmarks: options.landmarks,
    angleOverlays: options.angleOverlays,
    showSkeleton: options.showSkeleton,
    strokes: options.strokes,
    clearBeforeDraw: false,
  });

  // 3. 角落加入簡潔遙測影格浮水印
  const watermark = `IronFlow AI · Frame #${options.frame}${options.label ? ` · ${options.label}` : ''}`;
  ctx.save();
  ctx.font = '600 12px ui-monospace, SFMono-Regular, Menlo, monospace';
  const tw = ctx.measureText(watermark).width;
  ctx.fillStyle = 'rgba(6, 9, 19, 0.78)';
  ctx.beginPath();
  ctx.roundRect(10, targetHeight - 32, tw + 16, 22, 6);
  ctx.fill();
  ctx.fillStyle = '#22d3ee';
  ctx.textBaseline = 'middle';
  ctx.fillText(watermark, 18, targetHeight - 21);
  ctx.restore();

  return canvas.toDataURL('image/jpeg', 0.82);
}
