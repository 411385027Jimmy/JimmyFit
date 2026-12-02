# IronFlow AI

**IronFlow AI** 是一款 Local-First 的智慧健身排課與即時影像生物力學分析應用程式，支援：
- **PWA 離線安裝**：可在手機瀏覽器直接「加入主畫面」，以全螢幕無網址列模式（`standalone`）運行，並透過 Workbox Service Worker 快取靜態資源、動作庫與 AI 模型，在健身房訊號不佳時也能秒開。
- **Capacitor 原生 Android App**：已整合 Ionic Capacitor 與 `@capacitor/camera`，並配置相機與相簿影片權限，可直接打包成 Android APK 安裝至手機使用。

---

## 開發與建置常用指令

```bash
# 啟動本地開發伺服器
npm run dev

# 建置網頁正式版（產出至 dist/）
npm run build

# 預覽正式版網頁（含 PWA）
npm run preview

# 同步最新網頁內容到 Android 原生專案
npx cap sync android
```

---

## 📱 如何打包出 Android APK（白話教學）

每次修改完網頁程式碼後，請先在專案根目錄執行以下兩行指令，把最新的網頁畫面更新到 `android/` 資料夾中：

```bash
npm run build
npx cap sync android
```

接著你可以選擇「**用 Android Studio 點滑鼠打包**」或「**直接用指令行打包**」兩種方式產出 APK 檔案：

### 方法一：使用 Android Studio（最簡單，推薦新手）

1. **安裝 Android Studio**：如果電腦還沒安裝，先到 [Android Studio 官網](https://developer.android.com/studio) 下載並完成初始精靈設定（會自動裝好 Android SDK 與 JDK）。
2. **一鍵開啟專案**：在終端機輸入以下指令，會自動用 Android Studio 打開本專案的 `android/` 資料夾：
   ```bash
   npx cap open android
   ```
3. **等待同步完成**：第一次打開時，右下角會顯示 Gradle 正在下載套件與建置（通常需要 1～3 分鐘），請等它跑完。
4. **產生 APK**：
   - 點選上方選單列：**Build** → **Build Bundle(s) / APK(s)** → **Build APK(s)**。
   - 打包完成後，右下角會跳出提示視窗，點擊裡面的 **locate** 就能直接打開資料夾看到 `app-debug.apk`。
   - 把這個 `.apk` 檔傳到你的 Android 手機點擊安裝即可使用！（若手機提示「禁止安裝未知來源應用程式」，允許安裝即可）。

> 💡 如果想直接用 USB 傳輸線裝到自己的手機測試，只要手機開啟「開發人員選項 → USB 偵錯」，接上電腦後點 Android Studio 上方的綠色三角形 **Run ▶** 按鈕就能直接安裝並啟動。

---

### 方法二：使用指令行（CLI）直接打包（免開 Android Studio 視窗）

> **前置需求**：電腦已安裝 **JDK 17 或以上版本**（`JAVA_HOME` 已設定）以及 **Android SDK**（`ANDROID_HOME` 已設定）。

1. 進入 `android` 資料夾並執行 Gradle 打包指令：

   **Windows（PowerShell / CMD）**：
   ```powershell
   cd android
   .\gradlew.bat assembleDebug
   ```

   **macOS / Linux**：
   ```bash
   cd android
   ./gradlew assembleDebug
   ```

2. 打包成功後，APK 檔案會出現在以下路徑：
   ```text
   android/app/build/outputs/apk/debug/app-debug.apk
   ```

3. 若要打包準備上架或給別人安裝的正式版（Release APK），可改用 `.\gradlew.bat assembleRelease`（需先在 Android Studio 的 **Build → Generate Signed Bundle / APK** 建立簽署金鑰 `.jks`）。
