import { motion } from 'framer-motion';
import { Monitor, Moon, Sun } from 'lucide-react';
import { NAV_SPRING } from '../lib/motion';
import { useThemeMode, type ThemeMode } from '../lib/theme';

export interface ThemeToggleProps {
  compact?: boolean;
  layoutGroupId?: string;
}

const OPTIONS: { id: ThemeMode; label: string; icon: typeof Sun }[] = [
  { id: 'auto', label: '自動', icon: Monitor },
  { id: 'light', label: '亮色', icon: Sun },
  { id: 'dark', label: '暗色', icon: Moon },
];

export function ThemeToggle({
  compact = false,
  layoutGroupId = 'theme-toggle-pill',
}: ThemeToggleProps) {
  const { mode, setMode } = useThemeMode();

  return (
    <div
      role="radiogroup"
      aria-label="外觀主題切換"
      className={`inline-flex items-center gap-0.5 rounded-xl bg-[#F4F6F8] dark:bg-[#181A20] p-1 ${
        compact ? '' : 'w-full sm:w-auto'
      }`}
    >
      {OPTIONS.map((opt) => {
        const Icon = opt.icon;
        const active = mode === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => setMode(opt.id)}
            className={`relative flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 rounded-lg font-semibold transition-transform duration-150 active:scale-[0.97] cursor-pointer ${
              compact ? 'px-2.5 py-1.5 text-[11px]' : 'px-3 py-1.5 text-xs'
            } ${
              active
                ? 'text-[#191F28] dark:text-[#F3F4F6]'
                : 'text-[#6B7684] dark:text-[#8B95A1] hover:text-[#191F28] dark:hover:text-[#F3F4F6]'
            }`}
          >
            {active && (
              <motion.div
                layoutId={layoutGroupId}
                transition={NAV_SPRING}
                className="absolute inset-0 rounded-lg bg-white dark:bg-[#2A2E39] shadow-xs"
              />
            )}
            <Icon className="relative z-10 w-3.5 h-3.5 shrink-0" />
            <span className="relative z-10">{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}
