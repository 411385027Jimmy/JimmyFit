---
name: gymwork-ui-style
description: >-
  Enforces IronFlow's Planfit/GymWork-inspired Organic Native UI Light and Dark
  dual-theme design system across all components and pages. Use whenever
  designing or editing UI to maintain zero-border surface hierarchy, generous
  24px-28px rounded cards, 100% pill controls, floating capsule navigation,
  Electric Blue accents, Emerald recovery indicators, Lucide icons, and
  monospace tabular telemetry in both Light and Dark modes.
---

# GymWork / Planfit Organic Native Dual-Theme UI Style Guide (IronFlow)

所有新增與修改的前端元件必須嚴格遵守本視覺規範，並**同時完整支援亮色（Light）與暗色（Dark）雙模式**（透過 Tailwind v4 class-based `@custom-variant dark` 切換）。

## 1. 色彩規範 (Light & Dark Dual Palette)

| 語意角色 | 亮色模式 (Light) | 暗色模式 (Dark) | Tailwind 建議寫法 |
| :-- | :-- | :-- | :-- |
| **主畫布背景 (Canvas)** | `#FFFFFF` 純白 | `#0D0E12` 深純黑（非死黑 `#000000`） | `bg-white dark:bg-[#0D0E12]` |
| **卡片表面 (Surface)** | `#F4F6F8` 淺冷灰（零邊框） | `#181A20` 深炭灰（零邊框） | `bg-[#F4F6F8] dark:bg-[#181A20]` |
| **內層浮起區塊 (Elevated)** | `#FFFFFF`（零邊框） | `#22252E`（零邊框） | `bg-white dark:bg-[#22252E]` |
| **主文字 (Primary Ink)** | `#191F28` | `#F3F4F6` | `text-[#191F28] dark:text-[#F3F4F6]` |
| **次要文字 (Secondary Ink)** | `#4E5968` / `#6B7684` | `#9CA3AF` / `#8B95A1` | `text-[#4E5968] dark:text-[#9CA3AF]` |
| **主強調色 (Electric Blue)** | `#0066FF` | `#1677FF` | `bg-[#0066FF] dark:bg-[#1677FF]` |
| **次要深炭按鈕 (Charcoal CTA)** | `#333D4B` | `#22252E` | `bg-[#333D4B] dark:bg-[#22252E]` |
| **肌群恢復／完成綠 (Emerald)** | `#00C853` / `#16A34A` | `#00C853` | `text-[#00C853]` |
| **底部懸浮膠囊導航列** | `bg-white/95 backdrop-blur-md` + `shadow-[0_8px_30px_rgba(0,0,0,0.08)]` | `bg-[#181A20]/95 backdrop-blur-md` + `shadow-[0_8px_30px_rgba(0,0,0,0.45)]` | `fixed bottom-3 inset-x-4 rounded-full`（零描邊，含 Shared Layout 彈簧膠囊底襯） |

## 2. 去 AI 味・原生大圓角無框原則 (Organic Native UI)

- **徹底零邊框與零細分隔線 (Zero Borders)**：
  - 全站卡片、列表容器、標籤與底部導航列一律移除 `1px` 描邊線與細分隔線（`border`、`divide-y`、`divide-x`）。
  - 改用純白 `#FFFFFF` 與淺冷灰 `#F4F6F8`（暗色模式 `#0D0E12` 與 `#181A20`／`#22252E`）的色塊層次區分容器；列表項目之間靠 `16px–20px`（`space-y-4` / `gap-4`）垂直留白呼吸，取消大卡片內的巢狀小方框。
- **統一大圓角與寬敞內距**：
  - 大型區塊卡片統一採用 **`rounded-[24px]` 或 `rounded-[28px]`**，內距（Padding）統一放大至 `20px–24px`（`p-5 sm:p-6`），消除方正擁擠感。
  - Bottom Sheet 抽屜採 `rounded-t-[28px] sm:rounded-[28px]`，零描邊。
- **全膠囊化互動元件 (`rounded-full`)**：
  - 所有按鈕、分頁切換器（Tabs）、篩選晶片、狀態標籤與底部懸浮導航列 **100% 採用 `rounded-full`**。
- **首屏單一視覺重心 (Single Visual Focus)**：
  - 首屏（`390×844`）僅保留「極簡頂部列（日期與今日目標＋單一掃描圖示鈕）」、「唯一主角大卡（今日課表＋全寬電光藍膠囊 `開始今日訓練`）」與「次要入口雙膠囊列（`自由訓練`＋`AI 調整／生成課表`）」。
  - 訓練進行時預設進入專注模式，一次聚焦呈現當前動作的重量／次數輸入與全寬 `完成這組` 膠囊大按鈕。
- **肌群恢復度無框浮動排版**：
  - 嚴禁使用網格小方框包覆肌群文字；將人體肌群解剖 SVG 居中放大，各肌群名稱與亮綠色粗體百分比（`100%`）直接懸浮排列於人體左右兩側留白區。
- **字體排版與資訊減法**：
  - 移除多餘的灰色解釋小字，主標題加粗放大（`font-extrabold tracking-tight`）。
  - 所有重量、組數、次數、RPE、體重、體脂、骨骼肌、熱量、營養素克數、計時器與百分比，強制加上 `font-mono tabular-nums font-bold`。
- **圖示與反禁令**：
  - 統一使用 `lucide-react`；嚴禁使用紫藍發光漸層、霓虹陰影與 Emoji 充當功能圖示。
- **觸覺微互動**：
  - 所有互動按鈕、膠囊標籤與卡片加上 `active:scale-[0.97] transition-transform duration-150`；抽屜統一使用 `BottomSheetFrame` 由底部彈簧滑出。
