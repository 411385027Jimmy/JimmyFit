import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { BACKDROP_TRANSITION, SHEET_SPRING } from '../lib/motion';

export interface BottomSheetFrameProps {
  onClose: () => void;
  ariaLabel: string;
  maxWidthClass?: string;
  className?: string;
  children: ReactNode;
}

export function BottomSheetFrame({
  onClose,
  ariaLabel,
  maxWidthClass = 'sm:max-w-lg',
  className = '',
  children,
}: BottomSheetFrameProps) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose]);

  const content = (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={BACKDROP_TRANSITION}
      className="fixed inset-0 z-[90] flex items-end sm:items-center justify-center bg-[#0D0E12]/50 dark:bg-black/75 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel}
      onClick={onClose}
    >
      <motion.div
        initial={{ y: '100%', opacity: 0.7 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: '100%', opacity: 0.7 }}
        transition={SHEET_SPRING}
        style={{ willChange: 'transform, opacity' }}
        className={`w-full ${maxWidthClass} max-h-[88dvh] flex flex-col rounded-t-[28px] sm:rounded-[28px] bg-white dark:bg-[#181A20] shadow-[0_24px_64px_rgba(0,0,0,0.16)] dark:shadow-[0_24px_64px_rgba(0,0,0,0.55)] overflow-hidden pb-[env(safe-area-inset-bottom)] ${className}`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mobile Drag Handle Indicator */}
        <div className="sm:hidden flex justify-center pt-3 pb-1 shrink-0 bg-white dark:bg-[#181A20]">
          <div className="w-10 h-1 rounded-full bg-[#D1D6DB] dark:bg-white/20" />
        </div>
        {children}
      </motion.div>
    </motion.div>
  );

  if (typeof document !== 'undefined') {
    return createPortal(content, document.body);
  }
  return content;
}

export interface BottomSheetProps extends BottomSheetFrameProps {
  open: boolean;
}

export function BottomSheet({ open, ...props }: BottomSheetProps) {
  return (
    <AnimatePresence>
      {open && <BottomSheetFrame key="bottom-sheet" {...props} />}
    </AnimatePresence>
  );
}
