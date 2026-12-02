import type { Exercise, MovementArchetype } from '../types/fitness';

/**
 * 產生離線可用的向量動作縮圖 Data URI，確保 gifUrl 欄位在任何網路環境下皆不會破圖
 */
function createExercisePreviewDataUrl(
  title: string,
  archetype: MovementArchetype,
): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 240" width="400" height="240">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0a0f1d"/>
      <stop offset="100%" stop-color="#11192c"/>
    </linearGradient>
  </defs>
  <rect width="400" height="240" fill="url(#bg)"/>
  <g stroke="#1e293b" stroke-width="1">
    <line x1="0" y1="200" x2="400" y2="200"/>
    <line x1="200" y1="20" x2="200" y2="220" stroke-dasharray="4 4"/>
  </g>
  <circle cx="200" cy="68" r="14" fill="none" stroke="#22d3ee" stroke-width="3"/>
  <line x1="200" y1="82" x2="200" y2="140" stroke="#10b981" stroke-width="4" stroke-linecap="round"/>
  <line x1="200" y1="96" x2="165" y2="122" stroke="#22d3ee" stroke-width="3.5" stroke-linecap="round"/>
  <line x1="200" y1="96" x2="235" y2="122" stroke="#22d3ee" stroke-width="3.5" stroke-linecap="round"/>
  <line x1="200" y1="140" x2="178" y2="196" stroke="#10b981" stroke-width="4" stroke-linecap="round"/>
  <line x1="200" y1="140" x2="222" y2="196" stroke="#10b981" stroke-width="4" stroke-linecap="round"/>
  <text x="200" y="224" fill="#94a3b8" font-family="monospace" font-size="12" text-anchor="middle">${archetype} · ${title}</text>
</svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export const EXERCISES: Exercise[] = [
  // ==========================================
  // 胸部 (Chest)
  // ==========================================
  {
    id: 'ex-barbell-bench-press',
    name: '槓鈴平板臥推 (Barbell Bench Press)',
    muscleGroup: '胸大肌 / 前三角肌 / 三頭肌',
    equipment: '槓鈴 / 臥推椅',
    gifUrl: createExercisePreviewDataUrl('Barbell Bench Press', 'HORIZONTAL_PUSH'),
    instructions: [
      '仰臥於平板臥推椅，雙眼正對槓鈴下方，雙腳穩踩地面建立下肢張力。',
      '肩胛骨後縮並下沉貼緊椅面，維持自然胸椎微拱。',
      '略寬於肩正握槓鈴出槓，吸氣控制下放至下胸線位置，手肘與軀幹呈約 45–60°。',
      '由胸大肌發力將槓鈴推回起始鎖定位置，保持手腕中立不折腕。',
    ],
    archetype: 'HORIZONTAL_PUSH',
    recommendedCameraAngle: '斜前方 45°',
  },
  {
    id: 'ex-dumbbell-bench-press',
    name: '啞鈴平板臥推 (Dumbbell Bench Press)',
    muscleGroup: '胸大肌 / 前三角肌 / 三頭肌',
    equipment: '啞鈴 / 臥推椅',
    gifUrl: createExercisePreviewDataUrl('Dumbbell Bench Press', 'HORIZONTAL_PUSH'),
    instructions: [
      '仰臥於平板椅，雙腳穩踩地面，肩胛骨後縮下沉貼緊椅面。',
      '雙手將啞鈴推至胸線正上方，手腕保持中立。',
      '手肘以約 45–60° 夾角緩慢下放啞鈴至胸側兩旁。',
      '胸大肌發力將啞鈴沿原軌跡推回頂端，避免肩胛前引。',
    ],
    archetype: 'HORIZONTAL_PUSH',
    recommendedCameraAngle: '斜前方 45°',
  },
  {
    id: 'ex-incline-dumbbell-press',
    name: '上斜啞鈴臥推 (Incline Dumbbell Press)',
    muscleGroup: '上胸肌 / 前三角肌 / 三頭肌',
    equipment: '啞鈴 / 可調式臥推椅',
    gifUrl: createExercisePreviewDataUrl('Incline Dumbbell Press', 'HORIZONTAL_PUSH'),
    instructions: [
      '將臥推椅調整至 30–45° 上斜角度，仰臥後收緊肩胛骨貼緊椅背。',
      '雙手持啞鈴置於鎖骨上方，掌心朝前、前臂垂直地面。',
      '吸氣緩慢下放啞鈴至上胸兩側，感受上胸肌充分拉伸。',
      '呼氣集中上胸發力推起啞鈴，頂端保留微彎不鎖死肘關節。',
    ],
    archetype: 'HORIZONTAL_PUSH',
    recommendedCameraAngle: '斜前方 45°',
  },
  {
    id: 'ex-push-up',
    name: '標準伏地挺身 (Push-Up)',
    muscleGroup: '胸大肌 / 前三角肌 / 三頭肌 / 核心',
    equipment: '徒手',
    gifUrl: createExercisePreviewDataUrl('Push-Up', 'HORIZONTAL_PUSH'),
    instructions: [
      '雙手略寬於肩撐地，手指微張朝前，全身從頭到腳跟呈一直線。',
      '核心與臀部收緊，避免腰部塌陷或臀部過高抬起。',
      '手肘向斜後方約 45° 彎曲下放身體，直至胸口接近地面約一拳距離。',
      '雙手推地回到高平板支撐姿勢，肩胛保持穩定不聳肩。',
    ],
    archetype: 'HORIZONTAL_PUSH',
    recommendedCameraAngle: '側面 90°',
  },

  // ==========================================
  // 背部 (Back)
  // ==========================================
  {
    id: 'ex-pull-up',
    name: '寬握引體向上 (Pull-Up)',
    muscleGroup: '背闊肌 / 菱形肌 / 二頭肌',
    equipment: '單槓',
    gifUrl: createExercisePreviewDataUrl('Pull-Up', 'PULL'),
    instructions: [
      '雙手寬於肩距正握單槓，身體自然垂懸，核心微收避免晃動。',
      '先啟動肩胛骨下沉與後收，再彎曲手肘將胸口拉向單槓。',
      '拉至下巴超過單槓高度並短暫頂峰收縮。',
      '離心控制下放至雙臂接近伸直，保持肩部張力。',
    ],
    archetype: 'PULL',
    recommendedCameraAngle: '側面 90°',
  },
  {
    id: 'ex-barbell-row',
    name: '槓鈴俯身划船 (Barbell Bent-Over Row)',
    muscleGroup: '背闊肌 / 斜方肌中下束 / 菱形肌 / 豎脊肌',
    equipment: '槓鈴',
    gifUrl: createExercisePreviewDataUrl('Barbell Bent-Over Row', 'PULL'),
    instructions: [
      '雙腳與肩同寬站立，屈髖俯身約 45°，保持脊椎中立不圓背。',
      '雙手略寬於肩正握槓鈴，手臂自然垂直下垂。',
      '啟動背部肌群將槓鈴拉向肚臍與下胸之間，手肘順勢向後上方帶動。',
      '頂峰停留 1 秒擠壓背肌後，緩慢控制下放回起始懸垂位置。',
    ],
    archetype: 'PULL',
    recommendedCameraAngle: '側面 90°',
  },
  {
    id: 'ex-dumbbell-row',
    name: '單臂啞鈴划船 (Single-Arm Dumbbell Row)',
    muscleGroup: '背闊肌 / 菱形肌 / 後三角肌',
    equipment: '啞鈴 / 臥推椅',
    gifUrl: createExercisePreviewDataUrl('Single-Arm Dumbbell Row', 'PULL'),
    instructions: [
      '單手與同側膝蓋撐於臥推椅上，另一腳穩踩地面，背部保持平坦平行地面。',
      '另一手持啞鈴自然下垂，肩胛骨微放鬆拉伸背闊肌。',
      '將手肘朝臀部方向弧線拉起，使啞鈴靠近腰際而非垂直拉向肩膀。',
      '感受背闊肌收縮後，緩慢控制離心下放回起始位置。',
    ],
    archetype: 'PULL',
    recommendedCameraAngle: '側面 90°',
  },
  {
    id: 'ex-lat-pulldown',
    name: '滑輪寬握下拉 (Lat Pulldown)',
    muscleGroup: '背闊肌 / 大圓肌 / 二頭肌',
    equipment: '滑輪機',
    gifUrl: createExercisePreviewDataUrl('Lat Pulldown', 'PULL'),
    instructions: [
      '坐姿調整腿墊壓緊大腿上方，雙手寬於肩距正握橫槓。',
      '軀幹微向後傾約 10–15°，挺胸並先將肩胛骨下沉。',
      '呼氣將橫槓垂直下拉至鎖骨上方，手肘垂直指向地面。',
      '控制重量緩慢回放至雙臂伸直，避免聳肩或利用身體大幅度後仰借力。',
    ],
    archetype: 'PULL',
    recommendedCameraAngle: '斜前方 45°',
  },

  // ==========================================
  // 腿部 (Legs)
  // ==========================================
  {
    id: 'ex-barbell-squat',
    name: '槓鈴深蹲 (Barbell Back Squat)',
    muscleGroup: '股四頭肌 / 臀大肌 / 核心',
    equipment: '槓鈴',
    gifUrl: createExercisePreviewDataUrl('Barbell Squat', 'SQUAT'),
    instructions: [
      '雙腳與肩同寬或略寬，腳尖微朝外約 15–30°。',
      '深吸一口氣執行腹式呼吸建立核心張力（Valsalva）。',
      '髖關節與膝關節同時啟動下蹲，保持脊椎中立與重心落於足弓中段。',
      '下蹲至大腿上緣平行地面或低於平行線，隨後由臀腿發力推起站直。',
    ],
    archetype: 'SQUAT',
    recommendedCameraAngle: '側面 90°',
  },
  {
    id: 'ex-goblet-squat',
    name: '啞鈴高腳杯深蹲 (Dumbbell Goblet Squat)',
    muscleGroup: '股四頭肌 / 臀大肌 / 核心',
    equipment: '啞鈴',
    gifUrl: createExercisePreviewDataUrl('Goblet Squat', 'SQUAT'),
    instructions: [
      '雙手掌心托住單顆啞鈴一端置於胸前，手肘自然向下收緊貼近軀幹。',
      '雙腳略寬於肩、腳尖微朝外站立，保持抬頭挺胸。',
      '屈髖屈膝垂直下蹲，手肘可輕觸大腿內側以引導膝蓋對齊腳尖方向。',
      '蹲至大腿平行或低於地面後，全腳掌踩實地面推起回站姿。',
    ],
    archetype: 'SQUAT',
    recommendedCameraAngle: '側面 90°',
  },
  {
    id: 'ex-bodyweight-squat',
    name: '徒手深蹲 (Bodyweight Squat)',
    muscleGroup: '股四頭肌 / 臀大肌 / 核心',
    equipment: '徒手',
    gifUrl: createExercisePreviewDataUrl('Bodyweight Squat', 'SQUAT'),
    instructions: [
      '雙腳與肩同寬站立，腳尖微朝外約 15°，雙手可向前平舉維持平衡。',
      '核心微收，臀部向後下方坐出，膝蓋順著腳尖方向彎曲。',
      '下蹲至大腿與地面平行，保持腳跟全程貼地且背部平直。',
      '由臀部與大腿前側發力起身站直，頂端夾緊臀肌但不過度頂腰。',
    ],
    archetype: 'SQUAT',
    recommendedCameraAngle: '側面 90°',
  },
  {
    id: 'ex-romanian-deadlift',
    name: '羅馬尼亞硬舉 (Romanian Deadlift)',
    muscleGroup: '膕繩肌 / 臀大肌 / 豎脊肌',
    equipment: '槓鈴',
    gifUrl: createExercisePreviewDataUrl('Romanian Deadlift', 'HINGE'),
    instructions: [
      '雙腳與髖同寬站立，雙手正握槓鈴置於大腿前側。',
      '膝蓋微彎鎖定角度，保持背部平直與肩胛下沉。',
      '以髖關節為軸心向後推臀，槓鈴貼近雙腿垂直下放至小腿中上段。',
      '感受膕繩肌拉伸後，由臀部向前推回起始站姿。',
    ],
    archetype: 'HINGE',
    recommendedCameraAngle: '側面 90°',
  },
  {
    id: 'ex-dumbbell-rdl',
    name: '啞鈴羅馬尼亞硬舉 (Dumbbell RDL)',
    muscleGroup: '膕繩肌 / 臀大肌 / 豎脊肌',
    equipment: '啞鈴',
    gifUrl: createExercisePreviewDataUrl('Dumbbell RDL', 'HINGE'),
    instructions: [
      '雙手持啞鈴置於大腿前側，雙腳與髖同寬站立，肩胛骨後縮下沉。',
      '膝蓋保持微彎固定角度，吸氣將臀部水平向後推。',
      '讓啞鈴沿著大腿與小腿前側貼身下放，直到感覺大腿後側明顯緊繃。',
      '呼氣由臀大肌發力將骨盆向前推回直立姿勢，全程保持脊椎中立。',
    ],
    archetype: 'HINGE',
    recommendedCameraAngle: '側面 90°',
  },
  {
    id: 'ex-bulgarian-split-squat',
    name: '保加利亞分腿蹲 (Bulgarian Split Squat)',
    muscleGroup: '股四頭肌 / 臀大肌 / 穩定核心',
    equipment: '啞鈴 / 徒手',
    gifUrl: createExercisePreviewDataUrl('Bulgarian Split Squat', 'SQUAT'),
    instructions: [
      '背對長椅站立，將單腳腳背輕放於後方椅面上，前腳向前跨出約兩步距離。',
      '雙手可自然垂放持啞鈴或叉腰，軀幹保持挺直略微前傾。',
      '前腳屈膝下蹲至前大腿平行地面，後膝接近地面但不撞擊。',
      '前腳全腳掌踩地發力站起，專注於前側臀腿主導發力。',
    ],
    archetype: 'SQUAT',
    recommendedCameraAngle: '斜前方 45°',
  },

  // ==========================================
  // 肩部 (Shoulders)
  // ==========================================
  {
    id: 'ex-overhead-press',
    name: '站姿槓鈴肩推 (Overhead Barbell Press)',
    muscleGroup: '前/中三角肌 / 三頭肌 / 核心',
    equipment: '槓鈴',
    gifUrl: createExercisePreviewDataUrl('Overhead Press', 'VERTICAL_PUSH'),
    instructions: [
      '雙腳與肩同寬站立，臀部與核心收緊避免下背過度反弓。',
      '雙手略寬於肩握槓，將槓鈴置於鎖骨上方，手肘略微向前。',
      '頭部微向後讓開路徑，將槓鈴垂直向上推舉過頭。',
      '槓鈴通過額頭後身體微向前探入鎖定位置，再控制下放回鎖骨。',
    ],
    archetype: 'VERTICAL_PUSH',
    recommendedCameraAngle: '側面 90°',
  },
  {
    id: 'ex-dumbbell-shoulder-press',
    name: '坐姿啞鈴肩推 (Seated Dumbbell Shoulder Press)',
    muscleGroup: '前/中三角肌 / 三頭肌',
    equipment: '啞鈴 / 臥推椅',
    gifUrl: createExercisePreviewDataUrl('Dumbbell Shoulder Press', 'VERTICAL_PUSH'),
    instructions: [
      '將椅背調至近垂直（約 80–85°），背部與臀部貼緊椅墊，雙腳踩穩地面。',
      '雙手持啞鈴舉至耳朵兩側高度，手肘略微內收於肩胛骨平面。',
      '呼氣將啞鈴垂直向上推舉至頭頂上方，頂端啞鈴不互相碰撞。',
      '吸氣控制下放回耳側起始高度，避免聳肩代償。',
    ],
    archetype: 'VERTICAL_PUSH',
    recommendedCameraAngle: '斜前方 45°',
  },
  {
    id: 'ex-dumbbell-lateral-raise',
    name: '啞鈴側平舉 (Dumbbell Lateral Raise)',
    muscleGroup: '中三角肌 / 棘上肌',
    equipment: '啞鈴',
    gifUrl: createExercisePreviewDataUrl('Lateral Raise', 'ISOLATION'),
    instructions: [
      '雙腳與肩同寬站立，雙手持啞鈴置於大腿兩側，手肘保持微彎。',
      '軀幹微向前傾約 5–10°，保持核心穩定不前後晃動借力。',
      '由中三角肌發力將雙臂向兩側平舉至與肩同高，手腕略低於手肘。',
      '在頂端停留半秒後，緩慢控制離心下放回起始位置。',
    ],
    archetype: 'ISOLATION',
    recommendedCameraAngle: '正面 0°',
  },
  {
    id: 'ex-pike-push-up',
    name: '折刀伏地挺身 (Pike Push-Up)',
    muscleGroup: '前/中三角肌 / 三頭肌 / 上胸',
    equipment: '徒手',
    gifUrl: createExercisePreviewDataUrl('Pike Push-Up', 'VERTICAL_PUSH'),
    instructions: [
      '雙手撐地與肩同寬，將臀部高高抬起使身體呈倒 V 字形。',
      '保持雙腿盡量伸直，視線看向雙腳之間。',
      '彎曲手肘將頭頂朝雙手前方地面斜向下放，感受三角肌承重。',
      '肩膀與三頭肌發力推回倒 V 起始姿勢，維持核心穩定。',
    ],
    archetype: 'VERTICAL_PUSH',
    recommendedCameraAngle: '側面 90°',
  },

  // ==========================================
  // 手臂 (Arms)
  // ==========================================
  {
    id: 'ex-dumbbell-curl',
    name: '啞鈴二頭彎舉 (Dumbbell Bicep Curl)',
    muscleGroup: '肱二頭肌 / 肱肌',
    equipment: '啞鈴',
    gifUrl: createExercisePreviewDataUrl('Dumbbell Curl', 'ISOLATION'),
    instructions: [
      '雙腳與肩同寬站立，雙手持啞鈴自然垂放於身體兩側。',
      '大臂固定貼近軀幹兩側，避免借力前後擺動。',
      '呼氣並收縮肱二頭肌，將啞鈴向上彎舉至前臂接近垂直。',
      '緩慢控制離心下放回起始位置，維持全程肌肉張力。',
    ],
    archetype: 'ISOLATION',
    recommendedCameraAngle: '側面 90°',
  },
  {
    id: 'ex-tricep-rope-pushdown',
    name: '滑輪繩索三頭下壓 (Cable Tricep Pushdown)',
    muscleGroup: '肱三頭肌',
    equipment: '滑輪機',
    gifUrl: createExercisePreviewDataUrl('Tricep Pushdown', 'ISOLATION'),
    instructions: [
      '面對滑輪機站立，雙手握住繩索握把，大臂緊貼身體兩側不動。',
      '軀幹微前傾並收緊核心，保持肩部下沉穩定。',
      '呼氣由三頭肌發力將繩索向下壓直，底端可微向兩側拉開增強收縮。',
      '吸氣緩慢控制前臂回升至約 90° 位置，大臂全程保持靜止。',
    ],
    archetype: 'ISOLATION',
    recommendedCameraAngle: '側面 90°',
  },
  {
    id: 'ex-diamond-push-up',
    name: '鑽石伏地挺身 (Diamond Push-Up)',
    muscleGroup: '肱三頭肌 / 內胸 / 前三角肌',
    equipment: '徒手',
    gifUrl: createExercisePreviewDataUrl('Diamond Push-Up', 'HORIZONTAL_PUSH'),
    instructions: [
      '採取伏地挺身姿勢，將雙手食指與拇指於胸口正下方靠攏呈鑽石形。',
      '收緊核心與臀部，維持頭、背、腿呈一直線。',
      '手肘貼近身體兩側向後彎曲下放，直到胸口接近手背。',
      '集中三頭肌發力推起回到頂端位置，避免手肘過度外展。',
    ],
    archetype: 'HORIZONTAL_PUSH',
    recommendedCameraAngle: '側面 90°',
  },
];
