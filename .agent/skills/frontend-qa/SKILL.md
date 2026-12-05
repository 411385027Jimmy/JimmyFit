---
name: frontend-qa
description: >-
  Mandatory visual and console QA verification after any frontend UI or CSS
  change. Launches the Browser Subagent against the local preview server to
  inspect both desktop and mobile (390px width) viewports for layout issues,
  overlapping elements, and console errors, then captures screenshots to report
  back to the user.
---

# Frontend Visual & Console QA

每次修改前端 UI 元件、版面配置或 CSS 樣式後，**必須**執行本流程進行實機畫面驗證，不可僅憑程式碼推斷畫面正常。

## 1. 準備本機預覽伺服器

1. 確認本機開發伺服器（`npm run dev`）是否已在背景執行；若尚未啟動，先以背景 Daemon 方式啟動 `npm run dev`（預設為 Vite 本機埠號，例如 `http://localhost:5173`）。
2. 取得實際的本機預覽 URL 後，立即透過 `browser` subagent 開啟該頁面（不要用 `curl` 或腳本代替瀏覽器檢查）。

## 2. Browser Subagent 檢查步驟

指派 `browser` subagent 開啟預覽頁面並依序完成以下兩組視口（Viewport）檢查，若需切換特定頁面、Modal 或互動狀態（例如剛修改的元件），應一併操作進入該狀態再檢查：

### A. 桌面版檢查 (Desktop Viewport)
- 設定視口寬度為桌面尺寸（例如 `1280x800` 或 `1440x900`）。
- 檢查項目：
  1. **無跑版**：版面結構符合預期，無異常水平捲軸（`document.documentElement.scrollWidth <= window.innerWidth`）。
  2. **元件無重疊**：文字、按鈕、圖示、表單與卡片之間無重疊、無裁切或溢出容器。
  3. **Console 無紅色報錯**：開啟並檢查 Console logs，確認無紅色 Error、未捕獲的 Exception 或失敗的關鍵資源載入。
- **截圖保存**桌面版畫面。

### B. 手機版檢查 (Mobile Viewport — 390px 寬度)
- 將視口寬度調整為 **`390px`**（例如 `390x844`）。
- 檢查項目：
  1. **無跑版**：所有內容能自適應 `390px` 寬度，無水平溢出或被擠出視窗外。
  2. **元件無重疊**：導覽列、卡片、數字欄位（`font-mono tabular-nums`）、按鈕與 Modal 在窄螢幕下無重疊或文字截斷。
  3. **Console 無紅色報錯**：確認操作或切換視口後 Console 依然無紅色 Error。
- **截圖保存**手機版（`390px`）畫面。

## 3. 回報格式

向使用者回報 QA 結果時，必須包含：
1. **桌面版檢查結果**（版面、重疊狀況、Console 狀態）與**桌面版截圖**。
2. **手機版（390px）檢查結果**（版面、重疊狀況、Console 狀態）與**手機版截圖**。
3. 若發現任何跑版、重疊或 Console 紅色報錯，需明確列出問題並先修復後再重新驗證，直到兩組視口皆通過為止。
