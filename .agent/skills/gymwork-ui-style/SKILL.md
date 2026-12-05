---
name: gymwork-ui-style
description: >-
  Enforces IronFlow's GymWork-inspired minimalist Light and Dark dual-theme UI
  system across all components and pages. Use whenever designing or editing UI
  to maintain borderless surface hierarchy, Electric Blue accents, Emerald
  recovery indicators, Lucide icons, and monospace tabular telemetry in both
  Light and Dark modes.
---

# GymWork Minimalist Dual-Theme UI Style Guide (IronFlow)

所有新增與修改的前端元件必須嚴格遵守本視覺規範，並**同時完整支援亮色（Light）與暗色（Dark）雙模式**（透過 Tailwind v4 class-based `@custom-variant dark` 切換）。

## 1. 色彩規範 (Light & Dark Dual Palette)

| 語意角色 | 亮色模式 (Light) | 暗色模式 (Dark) | Tailwind 建議寫法 |
| :-- | :-- | :-- | :-- |
| **主畫布背景 (Canvas)** | `#FFFFFF` 純白 | `#0D0E12` 深純黑（非死黑 `#000000`） | `bg-white dark:bg-[#0D0E12]` |
| **卡片表面 (Surface)** | `#F4F6F8` 淺冷灰（無框） | `#181A20` 深炭灰（無框） | `bg-[#F4F6F8] dark:bg-[#181A20]` |
| **內層浮起區塊 (Elevated)** | `#FFFFFF` | `#22252E` | `bg-white dark:bg-[#22252E]` |
| **主文字 (Primary Ink)** | `#191F28` | `#F3F4F6` | `text-[#191F28] dark:text-[#F3F4F6]` |
| **次要文字 (Secondary Ink)** | `#4E5968` / `#6B7684` | `#9CA3AF` / `#8B95A1` | `text-[#4E5968] dark:text-[#9CA3AF]` |
| **分隔細線 (Hairline)** | `#E5E8EB` | `rgba(255,255,255,0.08)` | `border-[#E5E8EB] dark:border-white/[0.08]` |
| **主強調色 (Electric Blue)** | `#0066FF` | `#1677FF` | `bg-[#0066FF] dark:bg-[#1677FF]` |
| **肌群恢復／完成綠 (Emerald)** | `#00C853` / `#16A34A` | `#00C853` | `text-[#00C853]` |
| **底部懸浮導航列** | `bg-white/95 backdrop-blur-md` | `bg-[#181A20]/90 backdrop-blur-md` + 微亮細線 `border-white/[0.08]` | 固定底部、含 Shared Layout 彈簧底襯 |

## 2. 排版與元件原則

- **無邊框色塊層級**：主卡片預設採無邊框設計（靠 `#FFFFFF` vs `#F4F6F8` 或 `#0D0E12` vs `#181A20` 拉開層次），僅在選中狀態（例如 `2px` 電光藍高光）或極細分隔線處使用邊框。
- **克制圓角**：容器最高使用 `rounded-xl`（12px），按鈕與輸入框使用 `rounded-lg` 或 `rounded-xl`，嚴禁 `rounded-2xl` 以上過度圓角。
- **等寬對齊數字**：所有重量、組數、次數、RPE、體脂、蛋白質克數、熱量、計時器與統計數字，強制加上 `font-mono tabular-nums`。
- **圖示與反禁令**：統一使用 `lucide-react`；嚴禁使用紫藍發光漸層、霓虹陰影與 Emoji 充當功能圖示。
- **觸覺微互動**：所有互動按鈕、標籤與卡片加上 `active:scale-[0.97] transition-transform duration-150`；抽屜統一使用 `BottomSheetFrame` 由底部彈簧滑出。
