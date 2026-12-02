import type { ReactNode } from 'react';
import {
  Activity,
  BarChart3,
  Cpu,
  Database,
  Dumbbell,
} from 'lucide-react';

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
    label: 'AI 動作分析',
    shortLabel: 'AI 分析',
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
    <div className="min-h-screen bg-[#060913] text-slate-100 flex flex-col md:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 bg-[#0a0f1d] border-r border-slate-800/80 z-30">
        {/* Brand Header */}
        <div className="flex items-center gap-3 px-6 h-16 border-b border-slate-800/80">
          <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-emerald-400 to-cyan-400 flex items-center justify-center shadow-[0_0_20px_rgba(16,185,129,0.3)]">
            <Cpu className="w-5 h-5 text-slate-950" />
          </div>
          <div>
            <h1 className="text-base font-bold tracking-tight text-white">
              IronFlow <span className="text-cyan-400">AI</span>
            </h1>
            <p className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
              Biomech Telemetry
            </p>
          </div>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 px-3 py-5 space-y-1.5" aria-label="主導覽列">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all cursor-pointer ${
                  isActive
                    ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 shadow-[0_0_16px_rgba(16,185,129,0.12)]'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/50 border border-transparent'
                }`}
              >
                <Icon
                  className={`w-5 h-5 ${
                    isActive ? 'text-emerald-400' : 'text-slate-400'
                  }`}
                />
                <span>{item.label}</span>
                {isActive && (
                  <span className="ml-auto w-1.5 h-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Local-First Status Footer */}
        <div className="p-4 border-t border-slate-800/80">
          <div className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl bg-slate-900/80 border border-slate-800">
            <Database className="w-4 h-4 text-cyan-400 shrink-0" />
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-200 truncate">
                Local-First PWA
              </p>
              <p className="text-[11px] font-mono text-emerald-400 truncate">
                IndexedDB Ready
              </p>
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile Top Header */}
      <header className="md:hidden sticky top-0 z-30 flex items-center justify-between px-4 h-14 bg-[#0a0f1d]/95 backdrop-blur-md border-b border-slate-800/80">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-emerald-400 to-cyan-400 flex items-center justify-center">
            <Cpu className="w-4 h-4 text-slate-950" />
          </div>
          <span className="text-base font-bold tracking-tight text-white">
            IronFlow <span className="text-cyan-400">AI</span>
          </span>
        </div>
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-mono bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
          LOCAL-FIRST
        </span>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 md:pl-64 pb-20 md:pb-8">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          {children}
        </div>
      </main>

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="行動端底部導覽列"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-[#0a0f1d]/95 backdrop-blur-md border-t border-slate-800/80 px-2 py-1.5"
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
                    : 'text-slate-400 hover:text-slate-200'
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
