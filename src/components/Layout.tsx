import type { ReactNode } from 'react';
import { Activity, BarChart3, Dumbbell } from 'lucide-react';

export type NavTab = 'planner' | 'analyzer' | 'history';

interface LayoutProps {
  activeTab: NavTab;
  onTabChange: (tab: NavTab) => void;
  children: ReactNode;
}

interface NavItem {
  id: NavTab;
  label: string;
  shortLabel: string;
  icon: typeof Dumbbell;
}

const NAV_ITEMS: NavItem[] = [
  {
    id: 'planner',
    label: '今日課表',
    shortLabel: '課表',
    icon: Dumbbell,
  },
  {
    id: 'analyzer',
    label: '動作分析',
    shortLabel: '分析',
    icon: Activity,
  },
  {
    id: 'history',
    label: '歷史紀錄',
    shortLabel: '紀錄',
    icon: BarChart3,
  },
];

export function Layout({ activeTab, onTabChange, children }: LayoutProps) {
  return (
    <div className="min-h-screen bg-[#0F1115] text-zinc-100 flex flex-col md:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-60 md:flex-col md:fixed md:inset-y-0 bg-[#161920] border-r border-white/10 z-30">
        {/* Brand Header */}
        <div className="flex items-center gap-3 px-5 h-16 border-b border-white/10">
          <div className="w-8 h-8 rounded-lg bg-emerald-500 flex items-center justify-center">
            <Dumbbell className="w-4 h-4 text-zinc-950" />
          </div>
          <div>
            <h1 className="text-base font-bold tracking-tight text-white">
              IronFlow
            </h1>
            <p className="text-xs text-zinc-400">智能訓練助手</p>
          </div>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 px-3 py-4 space-y-1" aria-label="主導覽列">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/25'
                    : 'text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.04] border border-transparent'
                }`}
              >
                <Icon
                  className={`w-4 h-4 ${
                    isActive ? 'text-emerald-400' : 'text-zinc-400'
                  }`}
                />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </aside>

      {/* Mobile Top Header */}
      <header className="md:hidden sticky top-0 z-30 flex items-center justify-between px-4 h-14 bg-[#161920]/95 backdrop-blur-md border-b border-white/10">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg bg-emerald-500 flex items-center justify-center">
            <Dumbbell className="w-4 h-4 text-zinc-950" />
          </div>
          <span className="text-base font-bold tracking-tight text-white">
            IronFlow
          </span>
        </div>
        <span className="text-xs text-zinc-400">智能訓練助手</span>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 md:pl-60 pb-20 md:pb-8">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          {children}
        </div>
      </main>

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="行動端底部導覽列"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-[#161920]/95 backdrop-blur-md border-t border-white/10 px-2 py-1.5"
      >
        <div className="grid grid-cols-3 gap-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                className={`flex flex-col items-center justify-center py-1.5 rounded-xl transition-colors cursor-pointer ${
                  isActive
                    ? 'text-emerald-400 bg-emerald-500/10'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <Icon className="w-5 h-5 mb-0.5" />
                <span className="text-[11px] font-medium">
                  {item.shortLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
