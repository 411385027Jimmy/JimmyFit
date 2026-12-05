import { useState } from 'react';
import { Award, Check, Copy, Download, Trophy, X } from 'lucide-react';
import { BottomSheetFrame } from '../../components/BottomSheet';
import type {
  BrokenPRItem,
  StrengthRankSummary,
} from '../../utils/trainingStats';

export interface WorkoutSummaryData {
  title: string;
  date: string;
  totalVolumeKg: number;
  completedSets: number;
  totalExercises: number;
  brokenPRs: BrokenPRItem[];
  strengthRank: StrengthRankSummary;
}

interface WorkoutSummaryModalProps {
  summary: WorkoutSummaryData;
  onClose: () => void;
}

function renderSummaryShareCanvas(summary: WorkoutSummaryData): HTMLCanvasElement {
  const w = 900;
  const h = 1100;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Background
  ctx.fillStyle = '#0F1115';
  ctx.fillRect(0, 0, w, h);

  // Subtle card frame
  ctx.fillStyle = '#161920';
  ctx.beginPath();
  ctx.roundRect(48, 48, w - 96, h - 96, 32);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Brand header
  ctx.fillStyle = '#10b981';
  ctx.font = '700 26px system-ui, -apple-system, sans-serif';
  ctx.fillText('IRONFLOW · 完訓結算報告', 96, 128);

  ctx.fillStyle = '#ffffff';
  ctx.font = '700 44px system-ui, -apple-system, sans-serif';
  ctx.fillText(summary.title, 96, 194);

  ctx.fillStyle = '#a1a1aa';
  ctx.font = '500 22px ui-monospace, monospace';
  ctx.fillText(summary.date, 96, 234);

  // Metric Boxes
  const boxes = [
    {
      label: '總訓練容量',
      value: `${summary.totalVolumeKg.toLocaleString()} kg`,
      color: '#10b981',
    },
    {
      label: '完成正式組數',
      value: `${summary.completedSets} 組`,
      color: '#ffffff',
    },
    {
      label: '打破 PR 紀錄',
      value: `${summary.brokenPRs.length} 項`,
      color: '#f59e0b',
    },
  ];

  boxes.forEach((box, i) => {
    const bx = 96 + i * 242;
    const by = 286;
    ctx.fillStyle = '#0F1115';
    ctx.beginPath();
    ctx.roundRect(bx, by, 224, 152, 20);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.1)';
    ctx.stroke();

    ctx.fillStyle = '#a1a1aa';
    ctx.font = '500 20px system-ui, sans-serif';
    ctx.fillText(box.label, bx + 22, by + 48);

    ctx.fillStyle = box.color;
    ctx.font = '700 34px ui-monospace, monospace';
    ctx.fillText(box.value, bx + 22, by + 108);
  });

  // Strength Rank Card
  const rx = 96;
  const ry = 480;
  const rw = w - 192;
  ctx.fillStyle = '#0F1115';
  ctx.beginPath();
  ctx.roundRect(rx, ry, rw, 230, 24);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.1)';
  ctx.stroke();

  ctx.fillStyle = '#a1a1aa';
  ctx.font = '500 20px system-ui, sans-serif';
  ctx.fillText('最新綜合力量牌位', rx + 32, ry + 48);

  ctx.fillStyle = summary.strengthRank.accentHex;
  ctx.font = '700 48px system-ui, sans-serif';
  ctx.fillText(`${summary.strengthRank.tierLabel}級`, rx + 32, ry + 112);

  ctx.fillStyle = '#d4d4d8';
  ctx.font = '500 22px ui-monospace, monospace';
  ctx.fillText(
    `推 ${summary.strengthRank.bestPush1RM}kg · 拉 ${summary.strengthRank.bestPull1RM}kg · 蹲 ${summary.strengthRank.bestSquat1RM}kg`,
    rx + 32,
    ry + 160,
  );

  // Progress Bar
  const barX = rx + 32;
  const barY = ry + 184;
  const barW = rw - 64;
  ctx.fillStyle = '#27272a';
  ctx.beginPath();
  ctx.roundRect(barX, barY, barW, 14, 7);
  ctx.fill();

  ctx.fillStyle = '#10b981';
  ctx.beginPath();
  ctx.roundRect(
    barX,
    barY,
    Math.max(14, (barW * summary.strengthRank.progressPercent) / 100),
    14,
    7,
  );
  ctx.fill();

  // PR Highlights
  ctx.fillStyle = '#ffffff';
  ctx.font = '600 24px system-ui, sans-serif';
  ctx.fillText('本次突破亮點', 96, 774);

  if (summary.brokenPRs.length === 0) {
    ctx.fillStyle = '#a1a1aa';
    ctx.font = '400 22px system-ui, sans-serif';
    ctx.fillText('穩定累積訓練容量，持續朝下次 PR 邁進！', 96, 822);
  } else {
    summary.brokenPRs.slice(0, 3).forEach((pr, idx) => {
      const py = 824 + idx * 54;
      ctx.fillStyle = '#f59e0b';
      ctx.font = '600 22px system-ui, sans-serif';
      const shortName = pr.exerciseName.split(' (')[0];
      ctx.fillText(`★ ${shortName}  估算 1RM ${pr.new1RM}kg`, 96, py);
    });
  }

  // Footer
  ctx.fillStyle = '#71717a';
  ctx.font = '500 18px system-ui, sans-serif';
  ctx.fillText('IronFlow 智能訓練助手 · 記錄每一次進步', 96, h - 88);

  return canvas;
}

export function WorkoutSummaryModal({
  summary,
  onClose,
}: WorkoutSummaryModalProps) {
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'saved'>(
    'idle',
  );

  const handleDownloadPng = () => {
    const canvas = renderSummaryShareCanvas(summary);
    const link = document.createElement('a');
    link.download = `ironflow-workout-${summary.date}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
    setCopyStatus('saved');
    window.setTimeout(() => setCopyStatus('idle'), 2500);
  };

  const handleCopyImage = async () => {
    const canvas = renderSummaryShareCanvas(summary);
    try {
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), 'image/png'),
      );
      if (blob && navigator.clipboard && 'ClipboardItem' in window) {
        await navigator.clipboard.write([
          new ClipboardItem({ 'image/png': blob }),
        ]);
        setCopyStatus('copied');
        window.setTimeout(() => setCopyStatus('idle'), 2500);
        return;
      }
    } catch {
      // Fallback to direct download if clipboard image write is blocked
    }
    handleDownloadPng();
  };

  return (
    <BottomSheetFrame
      onClose={onClose}
      ariaLabel="完訓結算分享卡"
      maxWidthClass="sm:max-w-lg"
    >
      {/* Top Bar */}
      <div className="px-5 py-4 border-b border-[#E5E8EB] dark:border-white/[0.08] flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Trophy className="w-4 h-4 text-[#0066FF] dark:text-[#4096FF]" />
          <h3 className="text-base font-bold text-[#191F28] dark:text-[#F3F4F6]">
            完訓結算報告
          </h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="關閉結算視窗"
          className="p-1.5 rounded-lg text-[#6B7684] dark:text-[#9CA3AF] hover:text-[#191F28] dark:hover:text-[#F3F4F6] hover:bg-[#F4F6F8] dark:hover:bg-white/[0.06] transition-transform duration-150 active:scale-[0.97] cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Visual Summary Dashboard Card */}
      <div className="p-5 space-y-5 overflow-y-auto">
        <div>
          <p className="text-xs font-mono tabular-nums font-semibold text-[#0066FF] dark:text-[#4096FF]">
            {summary.date}
          </p>
          <h4 className="text-xl font-bold text-[#191F28] dark:text-[#F3F4F6] mt-0.5">
            {summary.title}
          </h4>
        </div>

        {/* Asymmetric Telemetry Summary */}
        <div className="p-4 rounded-xl bg-[#F4F6F8] dark:bg-[#22252E] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#6B7684] dark:text-[#9CA3AF]">
              本次總訓練容量
            </p>
            <p className="text-2xl font-bold font-mono tabular-nums text-[#0066FF] dark:text-[#4096FF] mt-0.5">
              {summary.totalVolumeKg.toLocaleString()}
              <span className="text-sm font-normal text-[#6B7684] dark:text-[#9CA3AF] ml-1">
                kg
              </span>
            </p>
          </div>
          <div className="flex items-center divide-x divide-[#D1D6DB] dark:divide-white/10">
            <div className="pr-4">
              <p className="text-[11px] text-[#6B7684] dark:text-[#9CA3AF]">
                完成正式組
              </p>
              <p className="text-base font-bold font-mono tabular-nums text-[#191F28] dark:text-[#F3F4F6]">
                {summary.completedSets} 組
              </p>
            </div>
            <div className="pl-4">
              <p className="text-[11px] text-[#6B7684] dark:text-[#9CA3AF]">
                打破 PR
              </p>
              <p className="text-base font-bold font-mono tabular-nums text-amber-600 dark:text-amber-400">
                {summary.brokenPRs.length} 項
              </p>
            </div>
          </div>
        </div>

        {/* Strength Rank Section */}
        <div className="p-4 rounded-xl bg-[#F4F6F8] dark:bg-[#22252E] space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Award
                className="w-5 h-5"
                style={{ color: summary.strengthRank.accentHex }}
              />
              <div>
                <p className="text-[11px] text-[#6B7684] dark:text-[#9CA3AF]">
                  最新力量牌位
                </p>
                <p
                  className="text-base font-bold"
                  style={{ color: summary.strengthRank.accentHex }}
                >
                  {summary.strengthRank.tierLabel}級
                  <span className="text-xs font-mono tabular-nums text-[#4E5968] dark:text-[#9CA3AF] ml-2">
                    ({summary.strengthRank.relativeScore.toFixed(2)}× 體重)
                  </span>
                </p>
              </div>
            </div>
            {summary.strengthRank.nextTierLabel && (
              <span className="text-xs font-mono tabular-nums text-[#4E5968] dark:text-[#9CA3AF]">
                距離{summary.strengthRank.nextTierLabel}{' '}
                {summary.strengthRank.progressPercent}%
              </span>
            )}
          </div>

          <div className="h-2 rounded-full bg-[#E5E8EB] dark:bg-white/10 overflow-hidden">
            <div
              className="h-full bg-[#0066FF] dark:bg-[#1677FF] rounded-full transition-all"
              style={{ width: `${summary.strengthRank.progressPercent}%` }}
            />
          </div>

          <div className="flex items-center justify-between pt-1 text-xs font-mono tabular-nums font-semibold text-[#333D4B] dark:text-[#D1D5DB]">
            <span>推 {summary.strengthRank.bestPush1RM}kg</span>
            <span>拉 {summary.strengthRank.bestPull1RM}kg</span>
            <span>蹲 {summary.strengthRank.bestSquat1RM}kg</span>
          </div>
        </div>

        {/* Broken PRs List */}
        {summary.brokenPRs.length > 0 && (
          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-amber-700 dark:text-amber-300">
              本次新個人紀錄 (PR)
            </p>
            <div className="space-y-1.5 max-h-28 overflow-y-auto">
              {summary.brokenPRs.map((pr) => (
                <div
                  key={pr.exerciseId}
                  className="px-3 py-2 rounded-lg bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/30 flex items-center justify-between text-xs"
                >
                  <span className="text-[#191F28] dark:text-[#F3F4F6] font-medium truncate pr-2">
                    {pr.exerciseName.split(' (')[0]}
                  </span>
                  <span className="font-mono tabular-nums font-bold text-amber-700 dark:text-amber-300 shrink-0">
                    1RM {pr.new1RM}kg
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Export / Copy Buttons */}
        <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => void handleCopyImage()}
            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-[#0066FF] dark:bg-[#1677FF] hover:bg-[#0052CC] text-white transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer"
          >
            {copyStatus === 'copied' ? (
              <>
                <Check className="w-4 h-4" />
                已複製分享圖
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" />
                複製分享圖
              </>
            )}
          </button>
          <button
            type="button"
            onClick={handleDownloadPng}
            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-[#333D4B] dark:bg-[#22252E] hover:bg-[#191F28] dark:hover:bg-[#2A2E39] text-white transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer"
          >
            <Download className="w-4 h-4" />
            {copyStatus === 'saved' ? '已下載 PNG' : '匯出 PNG 圖片'}
          </button>
        </div>
      </div>
    </BottomSheetFrame>
  );
}
