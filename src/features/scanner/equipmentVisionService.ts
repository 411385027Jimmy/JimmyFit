import type { Exercise, MovementArchetype } from '../../types/fitness';

export interface EquipmentRecognitionResult {
  equipmentNameZh: string;
  equipmentNameEn: string;
  primaryMuscles: string[];
  setupTips: string[];
  executionSteps: string[];
  commonMistakes: string[];
  source: 'gemini' | 'demo';
}

export interface CompressedImagePayload {
  dataUrl: string;
  base64: string;
  mimeType: 'image/jpeg';
  width: number;
  height: number;
  sizeKb: number;
}

const GEMINI_KEY_STORAGE = 'ironflow-gemini-api-key';
const MAX_WIDTH_PX = 1024;
const JPEG_QUALITY = 0.8;

export function getSavedGeminiApiKey(): string {
  const envKey = (
    import.meta.env.VITE_GEMINI_API_KEY as string | undefined
  )?.trim();
  if (envKey) return envKey;
  try {
    return localStorage.getItem(GEMINI_KEY_STORAGE)?.trim() ?? '';
  } catch {
    return '';
  }
}

export function hasEnvGeminiApiKey(): boolean {
  return Boolean(
    (import.meta.env.VITE_GEMINI_API_KEY as string | undefined)?.trim(),
  );
}

export function saveLocalGeminiApiKey(apiKey: string): void {
  try {
    const trimmed = apiKey.trim();
    if (trimmed) {
      localStorage.setItem(GEMINI_KEY_STORAGE, trimmed);
    } else {
      localStorage.removeItem(GEMINI_KEY_STORAGE);
    }
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * 將 HTMLVideoElement 當前影格或圖片檔案透過 Canvas 等比例壓縮至最大寬度 1024px (JPEG 0.8)
 */
export function compressVideoFrameToJpeg(
  video: HTMLVideoElement,
): CompressedImagePayload {
  const origW = video.videoWidth || 1280;
  const origH = video.videoHeight || 720;
  const scale = origW > MAX_WIDTH_PX ? MAX_WIDTH_PX / origW : 1;
  const width = Math.max(1, Math.round(origW * scale));
  const height = Math.max(1, Math.round(origH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('無法初始化 Canvas 影像壓縮環境');
  }
  ctx.drawImage(video, 0, 0, width, height);

  const dataUrl = canvas.toDataURL('image/jpeg', JPEG_QUALITY);
  const base64 = dataUrl.split(',')[1] ?? '';
  const sizeKb = Math.max(1, Math.round((base64.length * 3) / 4 / 1024));

  return {
    dataUrl,
    base64,
    mimeType: 'image/jpeg',
    width,
    height,
    sizeKb,
  };
}

export function compressImageFileToJpeg(
  file: File,
): Promise<CompressedImagePayload> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const origW = img.naturalWidth || img.width || 1024;
        const origH = img.naturalHeight || img.height || 768;
        const scale = origW > MAX_WIDTH_PX ? MAX_WIDTH_PX / origW : 1;
        const width = Math.max(1, Math.round(origW * scale));
        const height = Math.max(1, Math.round(origH * scale));

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          throw new Error('無法初始化 Canvas 影像壓縮環境');
        }
        ctx.drawImage(img, 0, 0, width, height);

        const dataUrl = canvas.toDataURL('image/jpeg', JPEG_QUALITY);
        const base64 = dataUrl.split(',')[1] ?? '';
        const sizeKb = Math.max(1, Math.round((base64.length * 3) / 4 / 1024));

        resolve({
          dataUrl,
          base64,
          mimeType: 'image/jpeg',
          width,
          height,
          sizeKb,
        });
      } catch (err) {
        reject(err);
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('圖片讀取失敗，請選擇有效的 JPG / PNG / WebP 照片'));
    };
    img.src = objectUrl;
  });
}

const EQUIPMENT_PROMPT = `你是一位資深肌力與體能教練 (NSCA-CSCS)。請辨識照片中的健身器材，並嚴格只回傳符合以下欄位的繁體中文 JSON（不可包含 Markdown 程式碼區塊以外的額外文字）：
{
  "equipmentNameZh": "器材中文標準名稱（例如：坐姿胸推機、高位下拉機、史密斯機、斜板腿推機）",
  "equipmentNameEn": "Standard English Name (e.g. Seated Chest Press Machine)",
  "primaryMuscles": ["主練肌群1", "協同肌群2", "協同肌群3"],
  "setupTips": [
    "上機前座椅高度、靠墊位置或握把寬度調整要點 1",
    "上機前安全插銷或重量設定要點 2"
  ],
  "executionSteps": [
    "步驟 1：起始姿勢與核心穩定方式",
    "步驟 2：向心發力軌跡與吐氣時機",
    "步驟 3：離心控制回放與吸氣節奏"
  ],
  "commonMistakes": [
    "常見錯誤 1 與關節代償提醒",
    "常見錯誤 2 與修正提示"
  ]
}
請確保 executionSteps 剛好 3 點、commonMistakes 剛好 2 點，語氣簡潔專業且白話易懂。`;

const RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    equipmentNameZh: { type: 'STRING' },
    equipmentNameEn: { type: 'STRING' },
    primaryMuscles: { type: 'ARRAY', items: { type: 'STRING' } },
    setupTips: { type: 'ARRAY', items: { type: 'STRING' } },
    executionSteps: { type: 'ARRAY', items: { type: 'STRING' } },
    commonMistakes: { type: 'ARRAY', items: { type: 'STRING' } },
  },
  required: [
    'equipmentNameZh',
    'equipmentNameEn',
    'primaryMuscles',
    'setupTips',
    'executionSteps',
    'commonMistakes',
  ],
};

function sanitizeStringArray(value: unknown, fallback: string[]): string[] {
  if (!Array.isArray(value)) return fallback;
  const cleaned = value
    .map((item) => (typeof item === 'string' ? item.trim() : ''))
    .filter(Boolean);
  return cleaned.length > 0 ? cleaned : fallback;
}

function parseJsonPayload(rawText: string): EquipmentRecognitionResult {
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
    equipmentNameZh:
      typeof parsed.equipmentNameZh === 'string' && parsed.equipmentNameZh.trim()
        ? parsed.equipmentNameZh.trim()
        : '健身訓練器材',
    equipmentNameEn:
      typeof parsed.equipmentNameEn === 'string' && parsed.equipmentNameEn.trim()
        ? parsed.equipmentNameEn.trim()
        : 'Gym Training Machine',
    primaryMuscles: sanitizeStringArray(parsed.primaryMuscles, ['綜合肌群']),
    setupTips: sanitizeStringArray(parsed.setupTips, [
      '調整座椅與靠墊至關節與器材轉軸對齊，並先以輕重量測試行程。',
    ]),
    executionSteps: sanitizeStringArray(parsed.executionSteps, [
      '穩定核心與肩胛，雙腳踩穩地面建立支撐。',
      '向心發力時順暢吐氣，專注目標肌群收縮至頂峰。',
      '離心回放時保持 2 秒受控並吸氣，避免配重片直接撞擊。',
    ]).slice(0, 3),
    commonMistakes: sanitizeStringArray(parsed.commonMistakes, [
      '重量過重導致聳肩或下背離墊借力代償。',
      '動作行程過短或回放過快失去張力控制。',
    ]).slice(0, 2),
    source: 'gemini',
  };
}

/**
 * 呼叫 Gemini Vision API 辨識健身器材，嚴格回傳結構化 JSON
 */
export async function recognizeEquipmentWithGemini(
  image: CompressedImagePayload,
  apiKey: string,
): Promise<EquipmentRecognitionResult> {
  const trimmedKey = apiKey.trim();
  if (!trimmedKey) {
    throw new Error(
      '尚未設定 Gemini API Key，請點擊右上角鑰匙圖示輸入金鑰，或於 .env.local 設定 VITE_GEMINI_API_KEY。',
    );
  }

  const models = ['gemini-2.5-flash', 'gemini-2.0-flash'];
  let lastError: Error | null = null;

  for (const model of models) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(trimmedKey)}`;

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          {
            role: 'user',
            parts: [
              { text: EQUIPMENT_PROMPT },
              {
                inlineData: {
                  mimeType: image.mimeType,
                  data: image.base64,
                },
              },
            ],
          },
        ],
        generationConfig: {
          temperature: 0.2,
          responseMimeType: 'application/json',
          responseSchema: RESPONSE_SCHEMA,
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
      throw new Error(`Gemini 辨識失敗：${detail}`);
    }

    const data = (await response.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };

    const rawText = data.candidates?.[0]?.content?.parts
      ?.map((p) => p.text ?? '')
      .join('')
      .trim();

    if (!rawText) {
      throw new Error('Gemini 回傳內容為空，請重新拍攝較清晰的器材畫面');
    }

    return parseJsonPayload(rawText);
  }

  throw lastError ?? new Error('無法連線至 Gemini Vision API');
}

/**
 * 未設定 API Key 時可選的本地體驗模擬辨識結果（方便離線或桌面快速測試完整互動流程）
 */
export function buildDemoEquipmentResult(
  fileName?: string,
): EquipmentRecognitionResult {
  const lower = (fileName ?? '').toLowerCase();
  if (lower.includes('lat') || lower.includes('pull') || lower.includes('背')) {
    return {
      equipmentNameZh: '高位下拉機',
      equipmentNameEn: 'Lat Pulldown Machine',
      primaryMuscles: ['背闊肌', '中下斜方肌', '肱二頭肌'],
      setupTips: [
        '將大腿固定護墊下壓貼緊大腿上方，避免拉重時身體被向上帶離座椅。',
        '握距略寬於肩寬（約 1.2–1.5 倍肩寬），插銷設定在可完成 10–12 下的重量。',
      ],
      executionSteps: [
        '挺胸微後傾約 10–15°，先做肩胛骨下壓啟動背部肌群。',
        '吐氣將手肘朝身體兩側下方拉動，橫桿拉至鎖骨上胸位置。',
        '吸氣以 2 秒速度受控還原至手臂接近伸直，全程保持背闊肌張力。',
      ],
      commonMistakes: [
        '過度後仰用體重甩動借力，導致下背壓力增加且背闊肌感受度下降。',
        '拉動時聳肩或過度用手臂彎舉，未先下沉肩胛骨。',
      ],
      source: 'demo',
    };
  }

  if (lower.includes('leg') || lower.includes('squat') || lower.includes('腿')) {
    return {
      equipmentNameZh: '斜板腿推機',
      equipmentNameEn: '45° Leg Press Machine',
      primaryMuscles: ['股四頭肌', '臀大肌', '腿後肌群'],
      setupTips: [
        '調整椅背角度讓骨盆與下背全程貼緊靠墊，雙腳踩踏板中央與肩同寬。',
        '確認兩側安全限位桿已調整至下放最低點不壓迫膝關節的位置。',
      ],
      executionSteps: [
        '雙手緊握兩側輔助把手穩定骨盆，解開安全鎖扣並深吸氣撐緊核心。',
        '離心下放至膝蓋約 90°、臀部不捲起離墊，保持膝蓋與腳尖同方向。',
        '吐氣以全腳掌均勻發力推起，頂端保留微彎不鎖死膝關節。',
      ],
      commonMistakes: [
        '下放過深導致下背與尾椎捲起離開靠墊，容易造成腰椎剪切壓力。',
        '推至最高點時膝蓋完全鎖死或內夾（Knee Valgus）。',
      ],
      source: 'demo',
    };
  }

  return {
    equipmentNameZh: '坐姿胸推機',
    equipmentNameEn: 'Seated Chest Press Machine',
    primaryMuscles: ['胸大肌', '前三角肌', '肱三頭肌'],
    setupTips: [
      '調整座椅高度，使雙手握把位於胸線中段（約乳頭連線高度），避免過高造成肩關節擠壓。',
      '背部與後腦平貼靠墊，肩胛骨微收下沉並先以輕重量試推確認軌跡。',
    ],
    executionSteps: [
      '雙腳踩穩地板、核心微收，雙手自然握住握把保持手腕中立不後折。',
      '吐氣由胸大肌主導平穩向前推出，感受胸肌中內側集中收縮。',
      '吸氣以 2 秒受控回放至手肘略低於身體平面，維持張力不讓配重片撞擊。',
    ],
    commonMistakes: [
      '推出時肩膀前移圓肩（肩胛前引），導致前三角肌過度代償。',
      '手肘過度外展至 90°，增加肩峰夾擠風險；建議保持 45–60° 夾角。',
    ],
    source: 'demo',
  };
}

function inferArchetype(result: EquipmentRecognitionResult): MovementArchetype {
  const combined = `${result.equipmentNameZh} ${result.equipmentNameEn} ${result.primaryMuscles.join(' ')}`.toLowerCase();
  if (
    combined.includes('深蹲') ||
    combined.includes('腿推') ||
    combined.includes('squat') ||
    combined.includes('leg press') ||
    combined.includes('股四')
  ) {
    return 'SQUAT';
  }
  if (
    combined.includes('硬舉') ||
    combined.includes('羅馬尼亞') ||
    combined.includes('deadlift') ||
    combined.includes('hip thrust')
  ) {
    return 'HINGE';
  }
  if (
    combined.includes('肩推') ||
    combined.includes('shoulder press') ||
    combined.includes('overhead')
  ) {
    return 'VERTICAL_PUSH';
  }
  if (
    combined.includes('胸推') ||
    combined.includes('臥推') ||
    combined.includes('chest press') ||
    combined.includes('bench')
  ) {
    return 'HORIZONTAL_PUSH';
  }
  if (
    combined.includes('划船') ||
    combined.includes('下拉') ||
    combined.includes('引體') ||
    combined.includes('row') ||
    combined.includes('pulldown') ||
    combined.includes('背')
  ) {
    return 'PULL';
  }
  return 'ISOLATION';
}

/**
 * 將辨識結果轉換為可加入今日課表的標準 Exercise 物件（若有現有動作匹配則優先沿用，否則建立新動作）
 */
export function resolveExerciseFromScan(
  result: EquipmentRecognitionResult,
  existingExercises: Exercise[],
  capturedThumbnailUrl: string,
): { exercise: Exercise; isCustomCreated: boolean } {
  const zhNorm = result.equipmentNameZh.trim().toLowerCase();
  const enNorm = result.equipmentNameEn.trim().toLowerCase();

  const matched = existingExercises.find((ex) => {
    const nameLower = ex.name.toLowerCase();
    return (
      nameLower.includes(zhNorm) ||
      (enNorm.length >= 4 && nameLower.includes(enNorm))
    );
  });

  if (matched) {
    return { exercise: matched, isCustomCreated: false };
  }

  const slug = result.equipmentNameEn
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 28);

  const customExercise: Exercise = {
    id: `ex-scan-${slug || 'machine'}-${Date.now().toString(36).slice(-4)}`,
    name: `${result.equipmentNameZh} (${result.equipmentNameEn})`,
    muscleGroup: result.primaryMuscles.join(' / '),
    equipment: '固定器械',
    gifUrl: capturedThumbnailUrl,
    instructions: [...result.setupTips.slice(0, 1), ...result.executionSteps],
    archetype: inferArchetype(result),
    recommendedCameraAngle: '側面 90°',
  };

  return { exercise: customExercise, isCustomCreated: true };
}
