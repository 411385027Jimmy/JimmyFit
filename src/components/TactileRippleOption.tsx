import {
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
} from 'react';
import { motion } from 'framer-motion';

interface RippleWave {
  id: number;
  x: number;
  y: number;
  size: number;
}

export interface TactileRippleOptionProps {
  selected: boolean;
  onSelect: () => void;
  children: ReactNode;
  className?: string;
  staggerIndex?: number;
  staggerBaseDelay?: number;
  disabled?: boolean;
  ariaLabel?: string;
}

/**
 * 具備精準點擊座標雙層物理水波擴散 (Filled Shockwave + Crisp Electric Ring)
 * + 2px 電光藍高光框 + 回彈回饋的互動選項卡。
 */
export function TactileRippleOption({
  selected,
  onSelect,
  children,
  className = '',
  staggerIndex = 0,
  staggerBaseDelay = 0.42,
  disabled = false,
  ariaLabel,
}: TactileRippleOptionProps) {
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const [ripples, setRipples] = useState<RippleWave[]>([]);
  const [pulseKey, setPulseKey] = useState(0);
  const rippleSeqRef = useRef(0);

  const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
    if (disabled) return;
    const rect = buttonRef.current?.getBoundingClientRect();
    if (rect) {
      const isKeyboard = event.clientX === 0 && event.clientY === 0;
      const x = isKeyboard ? rect.width / 2 : event.clientX - rect.left;
      const y = isKeyboard ? rect.height / 2 : event.clientY - rect.top;
      const maxDistX = Math.max(x, rect.width - x);
      const maxDistY = Math.max(y, rect.height - y);
      const size = Math.hypot(maxDistX, maxDistY) * 2.35;

      const id = ++rippleSeqRef.current;
      setRipples((prev) => [...prev.slice(-2), { id, x, y, size }]);
      window.setTimeout(() => {
        setRipples((prev) => prev.filter((r) => r.id !== id));
      }, 480);
    }

    setPulseKey((k) => k + 1);
    onSelect();
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 18, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{
        type: 'spring',
        stiffness: 380,
        damping: 25,
        mass: 0.8,
        delay: staggerBaseDelay + staggerIndex * 0.08,
      }}
    >
      <motion.button
        ref={buttonRef}
        key={pulseKey === 0 ? 'idle' : `pulse-${pulseKey}`}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-pressed={selected}
        onClick={handleClick}
        initial={pulseKey > 0 ? { scale: 0.95 } : false}
        animate={{ scale: 1 }}
        transition={{ type: 'spring', stiffness: 520, damping: 22, mass: 0.65 }}
        className={`relative overflow-hidden w-full rounded-xl border-2 transition-[background-color,border-color,box-shadow,color] duration-150 active:scale-[0.96] cursor-pointer select-none ${
          className.includes('text-center') ? '' : 'text-left'
        } ${
          selected
            ? 'bg-[#EFF6FF] dark:bg-[#1677FF]/20 border-[#0066FF] dark:border-[#1677FF] shadow-[0_0_0_4px_rgba(0,102,255,0.18)] dark:shadow-[0_0_0_4px_rgba(22,119,255,0.32)]'
            : 'bg-[#F4F6F8] dark:bg-[#181A20] border-transparent hover:bg-[#EDF1F7] dark:hover:bg-[#1F222A]'
        } ${className}`}
      >
        {/* Dual-layer physical radial electric-blue shockwave */}
        {ripples.map((r) => (
          <span key={r.id} aria-hidden="true" className="pointer-events-none">
            {/* Layer 1: Filled luminous core wave */}
            <motion.span
              initial={{ scale: 0.04, opacity: 0.9 }}
              animate={{ scale: 1.08, opacity: 0 }}
              transition={{ duration: 0.44, ease: [0.16, 1, 0.3, 1] }}
              style={{
                left: r.x - r.size / 2,
                top: r.y - r.size / 2,
                width: r.size,
                height: r.size,
              }}
              className="pointer-events-none absolute rounded-full bg-[#0066FF]/45 dark:bg-[#1677FF]/55"
            />
            {/* Layer 2: Crisp expanding shockwave ring */}
            <motion.span
              initial={{ scale: 0.06, opacity: 1 }}
              animate={{ scale: 1.15, opacity: 0 }}
              transition={{ duration: 0.38, ease: [0.16, 1, 0.3, 1] }}
              style={{
                left: r.x - r.size / 2,
                top: r.y - r.size / 2,
                width: r.size,
                height: r.size,
              }}
              className="pointer-events-none absolute rounded-full border-[3px] border-[#0066FF]/90 dark:border-[#60A5FA]/95"
            />
          </span>
        ))}

        <div className="relative z-10">{children}</div>
      </motion.button>
    </motion.div>
  );
}
