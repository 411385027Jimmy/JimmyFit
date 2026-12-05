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
 * 具備精準點擊座標物理水波擴散 (350ms) + 2px 電光藍高光框 + 回彈回饋 (0.98 -> 1.0) 的互動選項卡。
 */
export function TactileRippleOption({
  selected,
  onSelect,
  children,
  className = '',
  staggerIndex = 0,
  staggerBaseDelay = 0.26,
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
      const size = Math.hypot(maxDistX, maxDistY) * 2.2;

      const id = ++rippleSeqRef.current;
      setRipples((prev) => [...prev.slice(-2), { id, x, y, size }]);
      window.setTimeout(() => {
        setRipples((prev) => prev.filter((r) => r.id !== id));
      }, 380);
    }

    setPulseKey((k) => k + 1);
    onSelect();
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: 0.22,
        delay: staggerBaseDelay + staggerIndex * 0.04,
        ease: [0.22, 1, 0.36, 1],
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
        initial={pulseKey > 0 ? { scale: 0.98 } : false}
        animate={{ scale: 1 }}
        transition={{ type: 'spring', stiffness: 520, damping: 28, mass: 0.6 }}
        className={`relative overflow-hidden w-full text-left rounded-xl border-2 transition-[background-color,border-color,color] duration-150 active:scale-[0.98] cursor-pointer select-none ${
          selected
            ? 'bg-[#EFF6FF] dark:bg-[#1677FF]/15 border-[#0066FF] dark:border-[#1677FF] shadow-[0_0_0_1px_rgba(0,102,255,0.12)] dark:shadow-[0_0_0_1px_rgba(22,119,255,0.25)]'
            : 'bg-[#F4F6F8] dark:bg-[#181A20] border-transparent hover:bg-[#EDF1F7] dark:hover:bg-[#1F222A]'
        } ${className}`}
      >
        {/* Radial electric-blue physical ripples */}
        {ripples.map((r) => (
          <motion.span
            key={r.id}
            aria-hidden="true"
            initial={{ scale: 0, opacity: 0.45 }}
            animate={{ scale: 1, opacity: 0 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            style={{
              left: r.x - r.size / 2,
              top: r.y - r.size / 2,
              width: r.size,
              height: r.size,
            }}
            className="pointer-events-none absolute rounded-full bg-[#0066FF]/30 dark:bg-[#1677FF]/40"
          />
        ))}

        <div className="relative z-10">{children}</div>
      </motion.button>
    </motion.div>
  );
}
