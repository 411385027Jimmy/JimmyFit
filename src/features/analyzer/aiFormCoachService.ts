import {
  compressVideoFrameToJpeg,
  getSavedGeminiApiKey,
  hasEnvGeminiApiKey,
  saveLocalGeminiApiKey,
  type CompressedImagePayload,
} from '../scanner/equipmentVisionService';
import type { BiomechanicalMetric } from '../../types/fitness';

export type AnalysisEngineMode = 'local' | 'gemini';

export interface AiFormReview {
  overallScore: number;
  summary: string;
  strengths: string[];
  corrections: string[];
  safetyCue: string;
  modelUsed: string;
  analyzedAt: number;
}

const ENGINE_MODE_STORAGE_KEY = 'ironflow-analyzer-engine-mode';

export { getSavedGeminiApiKey, hasEnvGeminiApiKey, saveLocalGeminiApiKey, compressVideoFrameToJpeg };

export function getSavedAnalysisEngineMode(): AnalysisEngineMode {
  try {
    const raw = localStorage.getItem(ENGINE_MODE_STORAGE_KEY);
    return raw === 'gemini' ? 'gemini' : 'local';
  } catch {
    return 'local';
  }
}

export function saveAnalysisEngineMode(mode: AnalysisEngineMode): void {
  try {
    localStorage.setItem(ENGINE_MODE_STORAGE_KEY, mode);
  } catch {
    // Ignore storage quota errors
  }
}

const FORM_REVIEW_SCHEMA = {
  type: 'OBJECT',
  properties: {
    overallScore: { type: 'INTEGER' },
    summary: { type: 'STRING' },
    strengths: { type: 'ARRAY', items: { type: 'STRING' } },
    corrections: { type: 'ARRAY', items: { type: 'STRING' } },
    safetyCue: { type: 'STRING' },
  },
  required: ['overallScore', 'summary', 'strengths', 'corrections', 'safetyCue'],
};

function sanitizeList(value: unknown, fallback: string[]): string[] {
  if (!Array.isArray(value)) return fallback;
  const cleaned = value
    .map((item) => (typeof item === 'string' ? item.trim() : ''))
    .filter(Boolean);
  return cleaned.length > 0 ? cleaned : fallback;
}

function clampScore(value: unknown): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num)) return 78;
  return Math.max(0, Math.min(100, Math.round(num)));
}

function parseFormReviewJson(rawText: string, modelUsed: string): AiFormReview {
  const cleaned = rawText
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();

  const startIdx = cleaned.indexOf('{');
  const endIdx = cleaned.lastIndexOf('}');
  const jsonStr =
    startIdx >= 0 && endIdx > startIdx
      ? cleaned.slice(startIdx, endIdx + 1)
      : cleaned;

  const parsed = JSON.parse(jsonStr) as Record<string, unknown>;

  return {
    overallScore: clampScore(parsed.overallScore),
    summary:
      typeof parsed.summary === 'string' && parsed.summary.trim()
        ? parsed.summary.trim()
        : '已完成動作關鍵影格與生物力學綜合評估。',
    strengths: sanitizeList(parsed.strengths, [
      '動作節奏整體連貫，具備良好的核心穩定意圖。',
    ]).slice(0, 3),
    corrections: sanitizeList(parsed.corrections, [
      '建議放慢離心階段控制速度，確認關節排列與重心分布。',
    ]).slice(0, 3),
    safetyCue:
      typeof parsed.safetyCue === 'string' && parsed.safetyCue.trim()
        ? parsed.safetyCue.trim()
        : '保持脊椎中立與呼吸節奏，避免末段代償借力。',
    modelUsed,
    analyzedAt: Date.now(),
  };
}

export interface AnalyzeFormWithGeminiParams {
  exerciseName: string;
  archetypeLabel: string;
  frames: CompressedImagePayload[];
  metrics: BiomechanicalMetric[];
  repsCount: number;
  apiKey: string;
  signal?: AbortSignal;
}

/**
 * 透過使用者自備的 Gemini API Key 進行多關鍵影格與生物力學深度動作分析
 */
export async function analyzeFormWithGemini({
  exerciseName,
  archetypeLabel,
  frames,
  metrics,
  repsCount,
  apiKey,
  signal,
}: AnalyzeFormWithGeminiParams): Promise<AiFormReview> {
  const trimmedKey = apiKey.trim();
  if (!trimmedKey) {
    throw new Error('尚未設定 Gemini API Key，請先輸入您的個人金鑰。');
  }
  if (frames.length === 0) {
    throw new Error('無法擷取影片關鍵影格，請確認影片可正常播放後重試。');
  }

  const metricsSummary =
    metrics.length > 0
      ? metrics
          .map(
            (m) =>
              `- ${m.plainTitle ?? m.name}: ${m.value}${m.unit}（理想範圍 ${m.idealRange[0]}~${m.idealRange[1]}${m.unit}，狀態：${m.status}）`,
          )
          .join('\n')
      : '（本支影片未偵測到完整全身骨架，請直接依據附帶的關鍵影格畫面進行動作評估）';

  const prompt = `你是一位擁有 NSCA-CSCS 證照的資深肌力與體能教練。
請根據使用者上傳的訓練影片關鍵影格（依時間順序排列）與以下量化數據，進行專業、簡潔且具體的繁體中文動作技術評估。

訓練動作：${exerciseName}
動作類型：${archetypeLabel}
偵測重複次數：${repsCount > 0 ? `${repsCount} 下` : '未完整切分'}
輕量模型量測指標：
${metricsSummary}

請嚴格只回傳符合以下 JSON 結構的內容（不要包含額外說明）：
{
  "overallScore": 0 到 100 的整數（動作技術綜合評分）,
  "summary": "2 句以內的整體動作總評，指出發力節奏與姿勢重心表現",
  "strengths": ["表現良好的技術細節 1", "表現良好的技術細節 2"],
  "corrections": ["最優先可優化的具體動作建議 1", "次要可微調建議 2"],
  "safetyCue": "1 句關鍵安全與呼吸/核心穩定提示"
}`;

  const models = ['gemini-2.5-flash', 'gemini-2.0-flash'];
  let lastError: Error | null = null;

  for (const model of models) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(trimmedKey)}`;

    const response = await fetch(endpoint, {
      method: 'POST',
      signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          {
            role: 'user',
            parts: [
              { text: prompt },
              ...frames.map((frame) => ({
                inlineData: {
                  mimeType: frame.mimeType,
                  data: frame.base64,
                },
              })),
            ],
          },
        ],
        generationConfig: {
          temperature: 0.25,
          responseMimeType: 'application/json',
          responseSchema: FORM_REVIEW_SCHEMA,
        },
      }),
    });

    if (response.status === 404) {
      lastError = new Error(`模型 ${model} 暫不可用`);
      continue;
    }

    if (!response.ok) {
      let detail = `HTTP ${response.status}`;
      try {
        const errJson = (await response.json()) as {
          error?: { message?: string };
        };
        if (errJson?.error?.message) {
          detail = errJson.error.message;
        }
      } catch {
        // Ignore parse error
      }
      if (response.status === 400 || response.status === 401 || response.status === 403) {
        throw new Error(`Gemini API Key 驗證失敗（${detail}），請檢查金鑰是否正確。`);
      }
      if (response.status === 429) {
        throw new Error('Gemini API 請求已達配額上限，請稍後再試或先切換回網頁輕量模型。');
      }
      throw new Error(`Gemini 動作分析請求失敗（${detail}）`);
    }

    const payload = (await response.json()) as {
      candidates?: Array<{
        content?: {
          parts?: Array<{ text?: string }>;
        };
      }>;
    };

    const rawText = payload?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      lastError = new Error('Gemini 未回傳有效的分析結果');
      continue;
    }

    return parseFormReviewJson(rawText, model);
  }

  throw lastError ?? new Error('無法連線至 Gemini 動作分析服務，請稍後再試。');
}
