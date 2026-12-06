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
  return `${d.getMonth() + 1}/${d.getDate()} ${hh}:${mm}`;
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
    <div className="p-5 sm:p-6 rounded-[24px] bg-[#F4F6F8] dark:bg-[#181A20] space-y-3.5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        {/* Left Status / Identity */}
        <div className="flex items-center gap-3.5 min-w-0">
          {user ? (
            avatarUrl ? (
              <img
                src={avatarUrl}
                alt={displayName}
                referrerPolicy="no-referrer"
                className="w-12 h-12 rounded-full object-cover shrink-0"
              />
            ) : (
              <div className="w-12 h-12 rounded-full bg-[#EFF6FF] dark:bg-[#1677FF]/20 text-[#0066FF] dark:text-[#4096FF] flex items-center justify-center shrink-0">
                <UserIcon className="w-5 h-5" />
              </div>
            )
          ) : (
            <div className="w-11 h-11 rounded-full bg-white dark:bg-[#22252E] text-[#0066FF] dark:text-[#4096FF] flex items-center justify-center shrink-0">
              {isConfigured ? (
                <Cloud className="w-5 h-5" />
              ) : (
                <CloudOff className="w-5 h-5 text-[#8B95A1]" />
              )}
            </div>
          )}

          <div className="min-w-0 space-y-1">
            {user ? (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-base font-bold text-[#191F28] dark:text-[#F3F4F6] truncate">
                    {displayName}
                  </p>
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                      syncError
                        ? 'bg-red-500/15 text-red-600 dark:text-red-300'
                        : isSyncing
                          ? 'bg-[#0066FF]/15 text-[#0066FF] dark:text-[#4096FF]'
                          : lastSyncedAt
                            ? 'bg-[#00C853]/15 text-[#00A846] dark:text-[#00C853]'
                            : 'bg-white dark:bg-[#22252E] text-[#6B7684] dark:text-[#9CA3AF]'
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        syncError
                          ? 'bg-red-500'
                          : isSyncing
                            ? 'bg-[#0066FF] animate-pulse'
                            : lastSyncedAt
                              ? 'bg-[#00C853]'
                              : 'bg-[#8B95A1]'
                      }`}
                    />
                    {syncError
                      ? '同步失敗'
                      : isSyncing
                        ? '同步中'
                        : lastSyncedAt
                          ? '已同步'
                          : '待同步'}
                  </span>
                </div>
                <p className="text-xs text-[#6B7684] dark:text-[#9CA3AF] truncate">
                  {user.email} ·{' '}
                  <span className="font-mono tabular-nums font-bold">
                    {formatSyncTime(lastSyncedAt)}
                  </span>
                </p>
              </>
            ) : (
              <p className="text-base font-bold text-[#191F28] dark:text-[#F3F4F6]">
                Google 雲端同步
              </p>
            )}
          </div>
        </div>

        {/* Right Action Buttons */}
        <div className="flex items-center gap-2 shrink-0 self-start sm:self-center">
          {isLoadingAuth ? (
            <span className="text-xs font-mono tabular-nums font-bold text-[#8B95A1]">
              檢查中...
            </span>
          ) : user ? (
            <>
              <button
                type="button"
                disabled={isSyncing}
                onClick={onSyncNow}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold bg-white dark:bg-[#22252E] hover:bg-[#EDF1F7] dark:hover:bg-[#2A2E39] text-[#191F28] dark:text-[#F3F4F6] disabled:opacity-60 transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer"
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
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold bg-white dark:bg-[#22252E] hover:bg-red-50 dark:hover:bg-red-500/15 text-[#4E5968] dark:text-[#9CA3AF] hover:text-red-600 dark:hover:text-red-400 transition-[transform,background-color,color] duration-150 active:scale-[0.97] cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                登出
              </button>
            </>
          ) : isConfigured ? (
            <button
              type="button"
              onClick={onSignInGoogle}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-bold bg-white dark:bg-[#22252E] hover:bg-[#EDF1F7] dark:hover:bg-[#2A2E39] text-[#191F28] dark:text-[#F3F4F6] transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer"
            >
              <GoogleGIcon />
              Google 登入
            </button>
          ) : (
            <span className="px-3.5 py-1.5 rounded-full text-xs font-bold bg-white dark:bg-[#22252E] text-[#6B7684] dark:text-[#9CA3AF]">
              本機模式
            </span>
          )}
        </div>
      </div>

      {syncError && (
        <div className="px-4 py-3 rounded-[20px] bg-red-50 dark:bg-red-500/15 text-xs font-semibold text-red-700 dark:text-red-300 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{syncError}</span>
        </div>
      )}
    </div>
  );
}
