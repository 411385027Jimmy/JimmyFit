import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
} from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  Camera,
  ImagePlus,
  KeyRound,
  RotateCcw,
  ScanLine,
  Sparkles,
  X,
} from 'lucide-react';
import { BACKDROP_TRANSITION } from '../../lib/motion';
import { EquipmentResultSheet } from './EquipmentResultSheet';
import {
  buildDemoEquipmentResult,
  compressImageFileToJpeg,
  compressVideoFrameToJpeg,
  getSavedGeminiApiKey,
  hasEnvGeminiApiKey,
  recognizeEquipmentWithGemini,
  saveLocalGeminiApiKey,
  type CompressedImagePayload,
  type EquipmentRecognitionResult,
} from './equipmentVisionService';

export interface EquipmentScannerModalProps {
  onAddRecognizedEquipment: (
    result: EquipmentRecognitionResult,
    capturedImage: CompressedImagePayload,
  ) => void;
  onClose: () => void;
}

export function EquipmentScannerModal({
  onAddRecognizedEquipment,
  onClose,
}: EquipmentScannerModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [capturedImage, setCapturedImage] =
    useState<CompressedImagePayload | null>(null);
  const [capturedFileName, setCapturedFileName] = useState<string | undefined>(
    undefined,
  );
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [result, setResult] = useState<EquipmentRecognitionResult | null>(null);

  const [apiKeyInput, setApiKeyInput] = useState<string>(() =>
    getSavedGeminiApiKey(),
  );
  const [showKeyPanel, setShowKeyPanel] = useState(false);
  const isEnvKeyConfigured = hasEnvGeminiApiKey();

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraReady(false);
  }, []);

  const openCameraStream = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError(
        '此裝置或瀏覽器不支援即時相機預覽，請點擊下方「從相簿上傳照片」進行辨識。',
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });
      streamRef.current = stream;
      setCameraError(null);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
        setCameraReady(true);
      }
    } catch {
      setCameraError(
        '無法啟動後置鏡頭（可能尚未授權或無鏡頭），請改用下方「從相簿上傳照片」。',
      );
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    const init = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        if (!cancelled) {
          setCameraError(
            '此裝置或瀏覽器不支援即時相機預覽，請點擊下方「從相簿上傳照片」進行辨識。',
          );
        }
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: 'environment' },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
          if (!cancelled) setCameraReady(true);
        }
      } catch {
        if (!cancelled) {
          setCameraError(
            '無法啟動後置鏡頭（可能尚未授權或無鏡頭），請改用下方「從相簿上傳照片」。',
          );
        }
      }
    };
    void init();
    return () => {
      cancelled = true;
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        stopCamera();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, stopCamera]);

  const runRecognition = async (
    payload: CompressedImagePayload,
    fileName?: string,
  ) => {
    setCapturedImage(payload);
    setCapturedFileName(fileName);
    setScanError(null);
    setResult(null);

    const activeKey = apiKeyInput.trim() || getSavedGeminiApiKey();
    if (!activeKey) {
      setScanError(
        '尚未設定 Gemini API Key：可點擊右上角鑰匙輸入金鑰進行即時 AI 視覺辨識，或點擊下方「使用模擬結果體驗」。',
      );
      return;
    }

    setIsAnalyzing(true);
    try {
      const recognized = await recognizeEquipmentWithGemini(payload, activeKey);
      setResult(recognized);
    } catch (err) {
      setScanError(
        err instanceof Error
          ? err.message
          : '器材辨識過程發生錯誤，請稍後重試。',
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleCaptureFrame = () => {
    const video = videoRef.current;
    if (!video || !cameraReady) return;
    try {
      const compressed = compressVideoFrameToJpeg(video);
      stopCamera();
      void runRecognition(compressed, 'camera-capture.jpg');
    } catch (err) {
      setScanError(
        err instanceof Error ? err.message : '擷取畫面失敗，請重試。',
      );
    }
  };

  const handleFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const compressed = await compressImageFileToJpeg(file);
      stopCamera();
      void runRecognition(compressed, file.name);
    } catch (err) {
      setScanError(
        err instanceof Error ? err.message : '圖片壓縮失敗，請更換圖片重試。',
      );
    }
  };

  const handleUseDemoResult = () => {
    if (!capturedImage) return;
    setScanError(null);
    setResult(buildDemoEquipmentResult(capturedFileName));
  };

  const handleRescan = () => {
    setResult(null);
    setCapturedImage(null);
    setScanError(null);
    setCameraError(null);
    void openCameraStream();
  };

  const handleSaveApiKey = () => {
    saveLocalGeminiApiKey(apiKeyInput);
    setShowKeyPanel(false);
    if (capturedImage && apiKeyInput.trim()) {
      void runRecognition(capturedImage, capturedFileName);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={BACKDROP_TRANSITION}
      className="fixed inset-0 z-50 bg-[#0B0F17] text-white flex flex-col"
      role="dialog"
      aria-modal="true"
      aria-label="AI 鏡頭掃描健身器材辨識"
    >
      {/* Hidden File Input for Album Upload */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={(e) => void handleFileUpload(e)}
        className="hidden"
      />

      {/* Top Bar */}
      <header className="px-4 py-3.5 flex items-center justify-between gap-2 bg-[#0B0F17]/90 border-b border-white/10 shrink-0 z-10">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-[#0066FF] flex items-center justify-center">
            <ScanLine className="w-4 h-4 text-white" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-white">AI 器材鏡頭辨識</h2>
            <p className="text-[11px] text-slate-400">
              對準健身器材拍照或上傳照片，自動解析操作要領
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowKeyPanel((v) => !v)}
            title="設定 Gemini API Key"
            aria-label="設定 Gemini API Key"
            className={`p-2 rounded-lg transition-transform duration-150 active:scale-[0.97] cursor-pointer ${
              showKeyPanel
                ? 'bg-[#0066FF] text-white'
                : 'bg-white/10 text-slate-200 hover:bg-white/15'
            }`}
          >
            <KeyRound className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              stopCamera();
              onClose();
            }}
            aria-label="關閉器材掃描"
            className="p-2 rounded-lg bg-white/10 hover:bg-white/15 text-slate-200 transition-transform duration-150 active:scale-[0.97] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Collapsible Gemini API Key Settings Bar */}
      {showKeyPanel && (
        <div className="px-4 py-3 bg-[#151B26] border-b border-white/10 space-y-2 shrink-0 z-10">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-200">
              Gemini Vision API Key
            </span>
            {isEnvKeyConfigured && (
              <span className="text-[11px] text-emerald-400 font-mono">
                已偵測 .env 金鑰
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <input
              type="password"
              value={apiKeyInput}
              onChange={(e) => setApiKeyInput(e.target.value)}
              placeholder="貼上 Gemini API Key（僅存於本機瀏覽器）"
              className="flex-1 px-3 py-2 rounded-lg bg-[#0B0F17] border border-white/15 text-xs font-mono text-white placeholder-slate-500 focus:outline-none focus:border-[#0066FF]"
            />
            <button
              type="button"
              onClick={handleSaveApiKey}
              className="px-3.5 py-2 rounded-lg text-xs font-bold bg-[#0066FF] hover:bg-[#0052CC] text-white transition-transform duration-150 active:scale-[0.97] cursor-pointer shrink-0"
            >
              套用
            </button>
          </div>
        </div>
      )}

      {/* Main Viewfinder / Captured Preview Stage */}
      <div className="relative flex-1 flex items-center justify-center overflow-hidden bg-black">
        {capturedImage ? (
          <img
            src={capturedImage.dataUrl}
            alt="已擷取的器材照片"
            className="max-h-full max-w-full object-contain"
          />
        ) : (
          <>
            <video
              ref={videoRef}
              playsInline
              muted
              className={`w-full h-full object-cover ${
                cameraReady ? 'opacity-100' : 'opacity-0'
              }`}
            />
            {!cameraReady && (
              <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center space-y-4">
                <div className="w-14 h-14 rounded-xl bg-white/10 flex items-center justify-center text-[#0066FF]">
                  <Camera className="w-7 h-7" />
                </div>
                <div className="space-y-1.5 max-w-xs">
                  <p className="text-sm font-bold text-white">
                    {cameraError ? '請改用相簿上傳照片' : '正在啟動後置鏡頭...'}
                  </p>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    {cameraError ??
                      '請允許瀏覽器使用相機權限，或直接點選下方從相簿挑選器材照片。'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold bg-[#0066FF] hover:bg-[#0052CC] text-white transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer"
                >
                  <ImagePlus className="w-4 h-4" />
                  從相簿上傳照片
                </button>
              </div>
            )}
          </>
        )}

        {/* Crisp Electric Blue Viewfinder Reticle (when live camera is active) */}
        {!capturedImage && cameraReady && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-8">
            <div className="relative w-full max-w-sm aspect-[4/3]">
              <div className="absolute top-0 left-0 w-7 h-7 border-t-3 border-l-3 border-[#0066FF] rounded-tl-md" />
              <div className="absolute top-0 right-0 w-7 h-7 border-t-3 border-r-3 border-[#0066FF] rounded-tr-md" />
              <div className="absolute bottom-0 left-0 w-7 h-7 border-b-3 border-l-3 border-[#0066FF] rounded-bl-md" />
              <div className="absolute bottom-0 right-0 w-7 h-7 border-b-3 border-r-3 border-[#0066FF] rounded-br-md" />
            </div>
          </div>
        )}

        {/* Analyzing Overlay */}
        {isAnalyzing && (
          <div className="absolute inset-0 bg-[#0B0F17]/75 backdrop-blur-xs flex flex-col items-center justify-center gap-3 p-6">
            <div className="w-11 h-11 rounded-full border-3 border-white/20 border-t-[#0066FF] animate-spin" />
            <p className="text-sm font-bold text-white">
              Gemini AI 正在辨識健身器材...
            </p>
            {capturedImage && (
              <p className="text-xs font-mono tabular-nums text-slate-300">
                已壓縮影像 {capturedImage.width}×{capturedImage.height} ·{' '}
                {capturedImage.sizeKb} KB (JPEG 0.8)
              </p>
            )}
          </div>
        )}

        {/* Error / Missing API Key Action Banner */}
        {scanError && !isAnalyzing && (
          <div className="absolute inset-x-4 bottom-4 max-w-md mx-auto p-4 rounded-xl bg-[#151B26]/95 border border-white/15 space-y-3">
            <div className="flex items-start gap-2 text-xs text-amber-200 leading-relaxed">
              <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <span>{scanError}</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowKeyPanel(true)}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-white/10 hover:bg-white/15 text-white transition-transform duration-150 active:scale-[0.97] cursor-pointer"
              >
                <KeyRound className="w-3.5 h-3.5" />
                輸入 API Key
              </button>
              {capturedImage && (
                <button
                  type="button"
                  onClick={handleUseDemoResult}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold bg-[#0066FF] hover:bg-[#0052CC] text-white transition-transform duration-150 active:scale-[0.97] cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  使用模擬結果體驗
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Bottom Camera Controls */}
      <footer className="px-4 py-5 bg-[#0B0F17] border-t border-white/10 shrink-0">
        <div className="max-w-md mx-auto flex items-center justify-between gap-4">
          <button
            type="button"
            disabled={isAnalyzing}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold bg-white/10 hover:bg-white/15 text-white disabled:opacity-40 transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer"
          >
            <ImagePlus className="w-4 h-4" />
            相簿上傳
          </button>

          <button
            type="button"
            disabled={!cameraReady || isAnalyzing || Boolean(capturedImage)}
            onClick={handleCaptureFrame}
            aria-label="拍照辨識器材"
            className="w-16 h-16 rounded-full border-4 border-white flex items-center justify-center disabled:opacity-35 transition-transform duration-150 active:scale-95 cursor-pointer"
          >
            <span className="w-12 h-12 rounded-full bg-[#0066FF]" />
          </button>

          <button
            type="button"
            disabled={isAnalyzing || !capturedImage}
            onClick={handleRescan}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold bg-white/10 hover:bg-white/15 text-white disabled:opacity-40 transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            重拍
          </button>
        </div>
      </footer>

      {/* Recognition Result Bottom Sheet */}
      <AnimatePresence>
        {result && capturedImage && (
          <EquipmentResultSheet
            key="equipment-result-sheet"
            result={result}
            capturedImage={capturedImage}
            onAddToTodayWorkout={() => {
              onAddRecognizedEquipment(result, capturedImage);
              onClose();
            }}
            onRescan={handleRescan}
            onClose={handleRescan}
          />
        )}
      </AnimatePresence>
    </motion.div>
  );
}
