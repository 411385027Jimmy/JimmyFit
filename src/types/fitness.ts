export type MovementArchetype =
  | 'SQUAT'
  | 'HINGE'
  | 'HORIZONTAL_PUSH'
  | 'VERTICAL_PUSH'
  | 'PULL'
  | 'ISOLATION'
  | 'CUSTOM';

export interface Exercise {
  id: string;
  name: string;
  muscleGroup: string;
  equipment: string;
  /** 動作示範縮圖網址 */
  gifUrl: string;
  /** 雙幀動態示範圖片：[起始姿勢 0.jpg, 頂峰姿勢 1.jpg] */
  demoImages?: [string, string];
  /** 動作要領步驟 */
  instructions: string[];
  /** 對應的生物力學分析原型 */
  archetype: MovementArchetype;
  /** 建議拍攝角度，例如 "側面 90°" 或 "斜前方 45°" */
  recommendedCameraAngle: string;
}

export interface BiomechanicalMetric {
  id: string;
  /** 指標名稱，例如 "軀幹前傾角"、"右手肘夾角" */
  name: string;
  /** 白話項目名稱，例如 "手肘開合角度"、"前臂垂直穩定度" */
  plainTitle?: string;
  /** 私人教練口吻的具體調整建議 */
  coachingTip?: string;
  value: number;
  unit: string;
  idealRange: [number, number];
  /** 計算公式說明 */
  formulaDesc: string;
  confidence: 'HIGH' | 'MEDIUM' | 'LOW';
  status: 'OPTIMAL' | 'WARNING' | 'ERROR';
  /** 異常或關鍵影格編號陣列，供點擊跳轉 */
  evidenceFrames: number[];
}

export interface TimelineSegment {
  startFrame: number;
  endFrame: number;
  status: 'VALID' | 'WARNING' | 'INVALID' | 'SETUP';
}

export interface RepSummary {
  repNumber: number;
  startFrame: number;
  bottomFrame: number;
  endFrame: number;
  metrics: BiomechanicalMetric[];
}

export interface KeyframeScreenshot {
  frame: number;
  dataUrl: string;
}

export interface FormAnalysisReport {
  id: string;
  exerciseId: string;
  archetype: MovementArchetype;
  createdAt: number;
  fps: number;
  totalFrames: number;
  metrics: BiomechanicalMetric[];
  timelineSegments: TimelineSegment[];
  /** 只存關鍵證據影格截圖，不存整支影片以節省空間 */
  keyframeScreenshots: KeyframeScreenshot[];
}

export interface WorkoutSet {
  id: string;
  setNumber: number;
  /** 重量 (kg) */
  weightKg: number;
  /** 次數 (reps) */
  reps: number;
  /** 自覺運動強度 (1-10) */
  rpe?: number;
  /** 是否為漸進熱身組（不計入正式容量與 PR 統計） */
  isWarmup?: boolean;
  completed: boolean;
  /** 可選關聯的 AI 動作分析報告 ID */
  analysisReportId?: string;
}

export interface WorkoutExerciseLog {
  exerciseId: string;
  sets: WorkoutSet[];
}

export interface WorkoutLog {
  id: string;
  /** ISO 日期字串 (YYYY-MM-DD) */
  date: string;
  createdAt: number;
  title: string;
  exercises: WorkoutExerciseLog[];
  notes?: string;
  /** 可選關聯的整體分析報告 ID */
  analysisReportId?: string;
}
