import { useState } from 'react';
import { Award, Check, Copy, Download, Trophy, X } from 'lucide-react';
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
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="完訓結算分享卡"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl bg-[#161920] border border-white/10 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Bar */}
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Trophy className="w-4 h-4 text-emerald-400" />
            <h3 className="text-base font-bold text-white">完訓結算報告</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="關閉結算視窗"
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.06] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Visual Summary Dashboard Card */}
        <div className="p-5 space-y-5">
          <div>
            <p className="text-xs font-mono text-emerald-400">{summary.date}</p>
            <h4 className="text-xl font-bold text-white mt-0.5">
              {summary.title}
            </h4>
          </div>

          {/* Key KPIs */}
          <div className="grid grid-cols-3 gap-3">
            <div className="p-3.5 rounded-xl bg-[#0F1115] border border-white/10">
              <p className="text-[11px] text-zinc-400">本次總容量</p>
              <p className="text-lg font-bold font-mono text-emerald-400 mt-1">
                {summary.totalVolumeKg.toLocaleString()}
                <span className="text-xs font-normal text-zinc-400 ml-0.5">
                  kg
                </span>
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-[#0F1115] border border-white/10">
              <p className="text-[11px] text-zinc-400">完成正式組</p>
              <p className="text-lg font-bold font-mono text-white mt-1">
                {summary.completedSets}
                <span className="text-xs font-normal text-zinc-400 ml-0.5">
                  組
                </span>
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-[#0F1115] border border-white/10">
              <p className="text-[11px] text-zinc-400">打破 PR</p>
              <p className="text-lg font-bold font-mono text-amber-300 mt-1">
                {summary.brokenPRs.length}
                <span className="text-xs font-normal text-zinc-400 ml-0.5">
                  項
                </span>
              </p>
            </div>
          </div>

          {/* Strength Rank Section */}
          <div className="p-4 rounded-xl bg-[#0F1115] border border-white/10 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Award
                  className="w-5 h-5"
                  style={{ color: summary.strengthRank.accentHex }}
                />
                <div>
                  <p className="text-[11px] text-zinc-400">最新力量牌位</p>
                  <p
                    className="text-base font-bold"
                    style={{ color: summary.strengthRank.accentHex }}
                  >
                    {summary.strengthRank.tierLabel}級
                    <span className="text-xs font-mono text-zinc-400 ml-2">
                      ({summary.strengthRank.relativeScore.toFixed(2)}× 體重)
                    </span>
                  </p>
                </div>
              </div>
              {summary.strengthRank.nextTierLabel && (
                <span className="text-xs text-zinc-400">
                  距離{summary.strengthRank.nextTierLabel}{' '}
                  {summary.strengthRank.progressPercent}%
                </span>
              )}
            </div>

            <div className="h-2 rounded-full bg-zinc-800 overflow-hidden">
              <div
                className="h-full bg-emerald-500 rounded-full transition-all"
                style={{ width: `${summary.strengthRank.progressPercent}%` }}
              />
            </div>

            <div className="grid grid-cols-3 gap-2 pt-1 text-center text-xs font-mono text-zinc-300">
              <div>推 {summary.strengthRank.bestPush1RM}kg</div>
              <div>拉 {summary.strengthRank.bestPull1RM}kg</div>
              <div>蹲 {summary.strengthRank.bestSquat1RM}kg</div>
            </div>
          </div>

          {/* Broken PRs List */}
          {summary.brokenPRs.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-amber-300">
                本次新個人紀錄 (PR)
              </p>
              <div className="space-y-1.5 max-h-28 overflow-y-auto">
                {summary.brokenPRs.map((pr) => (
                  <div
                    key={pr.exerciseId}
                    className="px-3 py-2 rounded-lg bg-amber-500/10 border border-amber-500/25 flex items-center justify-between text-xs"
                  >
                    <span className="text-zinc-100 truncate pr-2">
                      {pr.exerciseName.split(' (')[0]}
                    </span>
                    <span className="font-mono font-bold text-amber-300 shrink-0">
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
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-emerald-500 hover:bg-emerald-400 text-zinc-950 transition-colors cursor-pointer"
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
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium bg-[#0F1115] hover:bg-white/[0.06] text-zinc-200 border border-white/10 transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4" />
              {copyStatus === 'saved' ? '已下載 PNG' : '匯出 PNG 圖片'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
