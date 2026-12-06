import type { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { Activity, BarChart3, Dumbbell, User } from 'lucide-react';
import { NAV_SPRING, PAGE_TRANSITION } from '../lib/motion';
import { ShibaMascot } from './ShibaMascot';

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
      {/* Desktop Sidebar (Zero Borders, Surface Contrast) */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 bg-[#F4F6F8] dark:bg-[#181A20] z-30">
        {/* Brand Header */}
        <div className="flex items-center gap-3 px-6 pt-7 pb-5">
          <ShibaMascot className="w-9 h-9 rounded-full" alt="IronFlow Logo" />
          <div>
            <h1 className="text-lg font-extrabold tracking-tight text-[#191F28] dark:text-[#F3F4F6]">
              IronFlow
            </h1>
          </div>
        </div>

        {/* Navigation Links with Shared Layout Spring Pill Indicator */}
        <nav className="flex-1 px-4 py-2 space-y-2" aria-label="主導覽列">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                className={`relative w-full flex items-center gap-3 px-4 py-3 rounded-full text-sm font-bold transition-transform duration-150 active:scale-[0.97] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0066FF] ${
                  isActive
                    ? 'text-[#0066FF] dark:text-[#4096FF]'
                    : 'text-[#4E5968] dark:text-[#9CA3AF] hover:text-[#191F28] dark:hover:text-[#F3F4F6] hover:bg-white/70 dark:hover:bg-white/[0.04]'
                }`}
              >
                {isActive && (
                  <motion.div
                    layoutId="desktop-sidebar-nav-indicator"
                    transition={NAV_SPRING}
                    className="absolute inset-0 rounded-full bg-white dark:bg-[#22252E] shadow-[0_4px_16px_rgba(0,0,0,0.06)] dark:shadow-[0_4px_16px_rgba(0,0,0,0.3)]"
                  />
                )}
                <Icon
                  className={`relative z-10 w-[18px] h-[18px] transition-colors duration-150 ${
                    isActive
                      ? 'text-[#0066FF] dark:text-[#4096FF]'
                      : 'text-[#6B7684] dark:text-[#8B95A1]'
                  }`}
                  strokeWidth={isActive ? 2.3 : 2}
                />
                <span className="relative z-10">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </aside>

      {/* Main Content Area with Page Fade + Slight Vertical Slide */}
      <main className="flex-1 md:pl-64 pb-28 md:pb-10">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 sm:pt-6 pb-4">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={PAGE_TRANSITION}
          >
            {children}
          </motion.div>
        </div>
      </main>

      {/* Mobile Floating Capsule Bottom Tab Bar (Planfit/GymWork Native Style) */}
      <nav
        aria-label="行動端底部導覽列"
        className="md:hidden fixed bottom-3 inset-x-4 z-30 rounded-full bg-white/95 dark:bg-[#181A20]/95 backdrop-blur-md shadow-[0_8px_30px_rgba(0,0,0,0.08)] dark:shadow-[0_8px_30px_rgba(0,0,0,0.45)] p-1.5"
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
                className={`relative flex flex-col items-center justify-center py-2 rounded-full transition-transform duration-150 active:scale-[0.95] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0066FF] ${
                  isActive
                    ? 'text-[#0066FF] dark:text-[#4096FF]'
                    : 'text-[#6B7684] dark:text-[#8B95A1] hover:text-[#191F28] dark:hover:text-[#F3F4F6]'
                }`}
              >
                {isActive && (
                  <motion.div
                    layoutId="mobile-bottom-nav-indicator"
                    transition={NAV_SPRING}
                    className="absolute inset-0 rounded-full bg-[#F0F5FF] dark:bg-[#1677FF]/20"
                  />
                )}
                <Icon
                  className="relative z-10 w-5 h-5 mb-0.5 transition-colors duration-150"
                  strokeWidth={isActive ? 2.35 : 2}
                />
                <span className="relative z-10 text-[11px] font-bold leading-none">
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
