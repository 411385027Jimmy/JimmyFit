import type { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { Activity, BarChart3, Dumbbell, User } from 'lucide-react';
import { NAV_SPRING, PAGE_TRANSITION } from '../lib/motion';

export type NavTab = 'planner' | 'analyzer' | 'history' | 'profile';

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
    shortLabel: '運動',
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
  {
    id: 'profile',
    label: '個人檔案',
    shortLabel: '個人檔案',
    icon: User,
  },
];

export function Layout({ activeTab, onTabChange, children }: LayoutProps) {
  return (
    <div className="min-h-screen bg-white dark:bg-[#0D0E12] text-[#191F28] dark:text-[#F3F4F6] flex flex-col md:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-60 md:flex-col md:fixed md:inset-y-0 bg-white dark:bg-[#181A20] border-r border-[#E5E8EB] dark:border-white/[0.08] z-30">
        {/* Brand Header */}
        <div className="flex items-center gap-3 px-5 h-16 border-b border-[#E5E8EB] dark:border-white/[0.08]">
          <div className="w-8 h-8 rounded-lg bg-[#0066FF] dark:bg-[#1677FF] flex items-center justify-center">
            <Dumbbell className="w-4 h-4 text-white" />
          </div>
          <div>
            <h1 className="text-base font-bold tracking-tight text-[#191F28] dark:text-[#F3F4F6]">
              IronFlow
            </h1>
            <p className="text-xs text-[#6B7684] dark:text-[#8B95A1]">
              智能訓練助手
            </p>
          </div>
        </div>

        {/* Navigation Links with Shared Layout Spring Indicator */}
        <nav className="flex-1 px-3 py-4 space-y-1" aria-label="主導覽列">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                className={`relative w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-transform duration-150 active:scale-[0.97] cursor-pointer ${
                  isActive
                    ? 'text-[#0066FF] dark:text-[#4096FF]'
                    : 'text-[#4E5968] dark:text-[#9CA3AF] hover:text-[#191F28] dark:hover:text-[#F3F4F6] hover:bg-[#F4F6F8] dark:hover:bg-white/[0.04]'
                }`}
              >
                {isActive && (
                  <motion.div
                    layoutId="desktop-sidebar-nav-indicator"
                    transition={NAV_SPRING}
                    className="absolute inset-0 rounded-xl bg-[#EFF6FF] dark:bg-[#1677FF]/15 border border-[#DBEAFE] dark:border-[#1677FF]/30"
                  />
                )}
                <Icon
                  className={`relative z-10 w-4 h-4 transition-colors duration-150 ${
                    isActive
                      ? 'text-[#0066FF] dark:text-[#4096FF]'
                      : 'text-[#6B7684] dark:text-[#8B95A1]'
                  }`}
                />
                <span className="relative z-10">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </aside>

      {/* Mobile Top Header */}
      <header className="md:hidden sticky top-0 z-30 flex items-center justify-between px-4 h-14 bg-white/95 dark:bg-[#181A20]/90 backdrop-blur-md border-b border-[#E5E8EB] dark:border-white/[0.08]">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg bg-[#0066FF] dark:bg-[#1677FF] flex items-center justify-center">
            <Dumbbell className="w-4 h-4 text-white" />
          </div>
          <span className="text-base font-bold tracking-tight text-[#191F28] dark:text-[#F3F4F6]">
            IronFlow
          </span>
        </div>
        <span className="text-xs font-medium text-[#6B7684] dark:text-[#8B95A1]">
          智能訓練助手
        </span>
      </header>

      {/* Main Content Area with Page Fade + Slight Vertical Slide */}
      <main className="flex-1 md:pl-60 pb-20 md:pb-8">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={PAGE_TRANSITION}
            style={{ willChange: 'transform, opacity' }}
          >
            {children}
          </motion.div>
        </div>
      </main>

      {/* Mobile Floating Bottom Tab Bar with Shared Layout Spring Indicator */}
      <nav
        aria-label="行動端底部導覽列"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 dark:bg-[#181A20]/90 backdrop-blur-md border-t border-[#E5E8EB] dark:border-white/[0.08] px-2 py-1.5"
      >
        <div className="grid grid-cols-4 gap-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                className={`relative flex flex-col items-center justify-center py-1.5 rounded-xl transition-transform duration-150 active:scale-[0.97] cursor-pointer ${
                  isActive
                    ? 'text-[#0066FF] dark:text-[#4096FF]'
                    : 'text-[#6B7684] dark:text-[#8B95A1] hover:text-[#191F28] dark:hover:text-[#F3F4F6]'
                }`}
              >
                {isActive && (
                  <motion.div
                    layoutId="mobile-bottom-nav-indicator"
                    transition={NAV_SPRING}
                    className="absolute inset-0 rounded-xl bg-[#EFF6FF] dark:bg-[#1677FF]/15"
                  />
                )}
                <Icon
                  className="relative z-10 w-5 h-5 mb-0.5 transition-colors duration-150"
                  strokeWidth={isActive ? 2.25 : 2}
                />
                <span className="relative z-10 text-[11px] font-semibold">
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
