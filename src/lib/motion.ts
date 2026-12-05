import type { Transition } from 'framer-motion';

export const NAV_SPRING: Transition = {
  type: 'spring',
  stiffness: 460,
  damping: 34,
  mass: 0.8,
};

export const SHEET_SPRING: Transition = {
  type: 'spring',
  stiffness: 420,
  damping: 36,
  mass: 0.85,
};

export const PAGE_TRANSITION: Transition = {
  duration: 0.2,
  ease: [0.22, 1, 0.36, 1],
};

export const BACKDROP_TRANSITION: Transition = {
  duration: 0.18,
  ease: 'easeOut',
};

export const EXPAND_TRANSITION: Transition = {
  duration: 0.22,
  ease: [0.22, 1, 0.36, 1],
};

export const TACTILE_BUTTON_CLASS =
  'transition-[transform,background-color,border-color,color,box-shadow] duration-150 ease-out active:scale-[0.97]';
