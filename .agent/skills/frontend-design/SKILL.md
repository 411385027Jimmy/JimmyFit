---
name: frontend-design
description: >-
  Enforces JimmyFit's UI/UX design system and Anthropic's frontend-design
  principles whenever creating, redesigning, or modifying frontend components,
  layouts, or CSS. Use this skill before writing any UI code to establish clear
  visual hierarchy, high contrast, Lucide icons, and monospace numeric
  typography while banning generic AI-style aesthetics.
---

# Frontend Design Specification (JimmyFit)

在建立或修改任何前端 UI、元件或 CSS 樣式前，必須先遵循本規範與 Anthropic 開源 `frontend-design` 的核心精神：先確立明確的設計意圖與視覺層級，再動手實作，拒絕千篇一律的「AI 樣板感」。

## 1. 設計思考前置步驟 (Design Direction First)

在撰寫任何 JSX 或 CSS 前，先明確定義：
1. **核心目的與使用情境**：此畫面在健身訓練／規劃流程中解決什麼問題？（例如：組間快速記錄、課表編排、動作檢視）
2. **視覺層級 (Visual Hierarchy)**：頁面上最重要（Primary）、次要（Secondary）與輔助（Tertiary）的資訊分別是什麼？透過字級、字重、對比度與留白拉開層級，而不是用堆疊卡片或裝飾性發光來製造假層次。
3. **空間節奏與留白 (Whitespace & Composition)**：保持清晰、呼吸感充足的留白與對齊基準線，避免過度擁擠或無意義的空洞框線。

## 2. 嚴格禁止事項 (Hard Bans — Anti-AI-Slop)

以下設計模式**嚴格禁止**出現在本專案中：

- **禁止紫藍發光漸層**：嚴禁使用 AI 常見的紫／靛／藍漸層背景、發光邊框（glowing borders）、霓虹陰影或過度玻璃擬態（heavy glassmorphism）。
- **禁止過度大圓角**：卡片、面板、按鈕與輸入框等容器**嚴禁使用 `rounded-2xl` 及以上**（禁止 `rounded-2xl`、`rounded-3xl` 等）；請維持克制、俐落的圓角尺度（例如 `rounded-none`、`rounded-sm`、`rounded-md`、`rounded-lg` 或最高 `rounded-xl`）。
- **禁止 Emoji 作為功能圖示**：嚴禁在按鈕、導覽列、標籤、狀態指示、空狀態或標題中使用 Emoji（如 💪、🔥、📊、✅）充當 UI 圖示。
- **禁止千篇一律的三欄均分統計卡**：嚴禁無腦套用「三個等寬卡片並排顯示 KPI 數字」的制式版型；請依資訊重要度決定主次比例、清單、橫向數據條或非對稱版面配置。

## 3. 強制規範 (Mandatory Standards)

### 圖示系統 (Icons)
- **統一使用 Lucide Icons (`lucide-react`)**。
- 維持一致的尺寸與線條粗細（`strokeWidth`），確保圖示與文字在視覺重心上對齊。

### 數據與字體排版 (Typography & Telemetry)
- **等寬對齊數字**：所有**重量 (kg/lb)、組數 (Sets)、次數 (Reps)、RPE、計時器與統計數字**，必須加上：
  ```text
  font-mono tabular-nums
  ```
  確保數字在動態更新、列表縱向排列或表格中精準對齊不跳動。
- **高對比與可讀性**：文字與背景之間必須保持高對比度（確保在健身房強光／行動裝置上依然清晰易讀），次要輔助文字不可淡到難以辨識。

### 色彩與材質 (Color & Surface)
- 使用克制、有系統的色彩角色：明確的主背景、層次清楚的表面（Surface）、俐落的邊框線條，以及單一或少數有明確語意的主強調色（Accent）。
- 互動狀態（Hover / Active / Focus / Disabled）必須清晰可辨。

## 4. 實作前自檢清單 (Pre-Implementation Checklist)

- [ ] 是否已確立此畫面的視覺層級與設計語言？
- [ ] 是否完全避開了紫藍發光漸層、`rounded-2xl` 以上大圓角、Emoji 圖示與三欄均分統計卡？
- [ ] 所有圖示是否皆來自 `lucide-react`？
- [ ] 所有重量、組數、RPE 與統計數字是否皆套用 `font-mono tabular-nums`？
- [ ] 對比度與留白是否清晰、不擁擠？
