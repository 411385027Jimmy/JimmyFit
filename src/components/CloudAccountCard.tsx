import {
  AlertCircle,
  Cloud,
  CloudOff,
  LogOut,
  RefreshCw,
  User as UserIcon,
} from 'lucide-react';
import type { User } from '@supabase/supabase-js';

export interface CloudAccountCardProps {
  isConfigured: boolean;
  user: User | null;
  isLoadingAuth: boolean;
  isSyncing: boolean;
  lastSyncedAt: number | null;
  syncError: string | null;
  onSignInGoogle: () => void;
  onSignOut: () => void;
  onSyncNow: () => void;
}

function GoogleGIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.65Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.93-2.9l-3.87-3a7.17 7.17 0 0 1-10.67-3.77H1.4v3.09A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.39 14.33a7.2 7.2 0 0 1 0-4.66V6.58H1.4a12 12 0 0 0 0 10.84l3.99-3.09Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.4 6.58l3.99 3.09A7.16 7.16 0 0 1 12 4.75Z"
      />
    </svg>
  );
}

function formatSyncTime(ts: number | null): string {
  if (!ts) return '尚未同步';
  const d = new Date(ts);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  return `${d.getMonth() + 1}/${d.getDate()} ${hh}:${mm}:${ss}`;
}

export function CloudAccountCard({
  isConfigured,
  user,
  isLoadingAuth,
  isSyncing,
  lastSyncedAt,
  syncError,
  onSignInGoogle,
  onSignOut,
  onSyncNow,
}: CloudAccountCardProps) {
  const avatarUrl =
    (user?.user_metadata?.avatar_url as string | undefined) ||
    (user?.user_metadata?.picture as string | undefined) ||
    null;
  const displayName =
    (user?.user_metadata?.full_name as string | undefined) ||
    (user?.user_metadata?.name as string | undefined) ||
    user?.email?.split('@')[0] ||
    'Google 使用者';

  return (
    <div className="p-4 sm:p-5 rounded-xl bg-[#F4F6F8] dark:bg-[#181A20] space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        {/* Left Status / Identity */}
        <div className="flex items-center gap-3 min-w-0">
          {user ? (
            avatarUrl ? (
              <img
                src={avatarUrl}
                alt={displayName}
                referrerPolicy="no-referrer"
                className="w-11 h-11 rounded-full object-cover shrink-0 border-2 border-[#00C853]/60"
              />
            ) : (
              <div className="w-11 h-11 rounded-full bg-[#0066FF]/15 dark:bg-[#1677FF]/25 text-[#0066FF] dark:text-[#4096FF] flex items-center justify-center shrink-0">
                <UserIcon className="w-5 h-5" />
              </div>
            )
          ) : (
            <div className="w-10 h-10 rounded-lg bg-white dark:bg-[#22252E] text-[#0066FF] dark:text-[#4096FF] flex items-center justify-center shrink-0">
              {isConfigured ? (
                <Cloud className="w-5 h-5" />
              ) : (
                <CloudOff className="w-5 h-5 text-[#8B95A1]" />
              )}
            </div>
          )}

          <div className="min-w-0 space-y-0.5">
            {user ? (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-bold text-[#191F28] dark:text-[#F3F4F6] truncate">
                    {displayName}
                  </p>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-[#00C853]/15 text-[#00A846] dark:text-[#00C853]">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#00C853]" />
                    {isSyncing ? '雲端同步中' : '雲端已連線'}
                  </span>
                </div>
                <p className="text-xs text-[#6B7684] dark:text-[#9CA3AF] truncate">
                  {user.email} · 最近同步{' '}
                  <span className="font-mono tabular-nums">
                    {formatSyncTime(lastSyncedAt)}
                  </span>
                </p>
              </>
            ) : (
              <>
                <p className="text-sm font-bold text-[#191F28] dark:text-[#F3F4F6]">
                  Google 帳號與跨裝置雲端同步
                </p>
                <p className="text-xs text-[#6B7684] dark:text-[#9CA3AF]">
                  {isConfigured
                    ? '不登入仍可本機離線使用；登入後課表、訓練紀錄與體態數據自動跨裝置同步'
                    : '尚未設定 Supabase 環境變數（目前為純本機離線儲存模式，功能不受影響）'}
                </p>
              </>
            )}
          </div>
        </div>

        {/* Right Action Buttons */}
        <div className="flex items-center gap-2 shrink-0 self-start sm:self-center">
          {isLoadingAuth ? (
            <span className="text-xs font-mono tabular-nums text-[#8B95A1]">
              檢查登入狀態...
            </span>
          ) : user ? (
            <>
              <button
                type="button"
                disabled={isSyncing}
                onClick={onSyncNow}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-white dark:bg-[#22252E] hover:bg-[#EDF1F7] dark:hover:bg-[#2A2E39] text-[#191F28] dark:text-[#F3F4F6] disabled:opacity-60 transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 text-[#0066FF] dark:text-[#4096FF] ${
                    isSyncing ? 'animate-spin' : ''
                  }`}
                />
                立即同步
              </button>
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-white dark:bg-[#22252E] hover:bg-red-50 dark:hover:bg-red-500/15 text-[#4E5968] dark:text-[#9CA3AF] hover:text-red-600 dark:hover:text-red-400 transition-[transform,background-color,color] duration-150 active:scale-[0.97] cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                登出
              </button>
            </>
          ) : isConfigured ? (
            <button
              type="button"
              onClick={onSignInGoogle}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold bg-white dark:bg-[#22252E] hover:bg-[#EDF1F7] dark:hover:bg-[#2A2E39] text-[#191F28] dark:text-[#F3F4F6] border border-[#E5E8EB] dark:border-white/[0.1] transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer"
            >
              <GoogleGIcon />
              使用 Google 帳號登入
            </button>
          ) : (
            <span className="px-2.5 py-1 rounded-md text-[11px] font-semibold bg-white dark:bg-[#22252E] text-[#6B7684] dark:text-[#9CA3AF]">
              純本機模式
            </span>
          )}
        </div>
      </div>

      {syncError && (
        <div className="px-3 py-2 rounded-lg bg-red-50 dark:bg-red-500/15 border border-red-200 dark:border-red-500/30 text-xs font-medium text-red-700 dark:text-red-300 flex items-center gap-2">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{syncError}</span>
        </div>
      )}
    </div>
  );
}
