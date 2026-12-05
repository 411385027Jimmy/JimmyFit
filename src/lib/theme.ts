import { useCallback, useEffect, useState } from 'react';

export type ThemeMode = 'auto' | 'light' | 'dark';

const THEME_STORAGE_KEY = 'ironflow-theme-mode';
const THEME_CHANGE_EVENT = 'ironflow:theme-change';

export function getSavedThemeMode(): ThemeMode {
  try {
    const raw = localStorage.getItem(THEME_STORAGE_KEY);
    if (raw === 'light' || raw === 'dark' || raw === 'auto') {
      return raw;
    }
  } catch {
    // Ignore storage errors
  }
  return 'auto';
}

export function resolveEffectiveTheme(mode: ThemeMode): 'light' | 'dark' {
  if (mode === 'dark') return 'dark';
  if (mode === 'light') return 'light';
  if (
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches
  ) {
    return 'dark';
  }
  return 'light';
}

export function applyThemeMode(mode: ThemeMode): 'light' | 'dark' {
  const effective = resolveEffectiveTheme(mode);
  const root = document.documentElement;
  if (effective === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }

  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute(
      'content',
      effective === 'dark' ? '#0D0E12' : '#FFFFFF',
    );
  }
  return effective;
}

export function setGlobalThemeMode(mode: ThemeMode): void {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, mode);
  } catch {
    // Ignore storage errors
  }
  applyThemeMode(mode);
  window.dispatchEvent(new CustomEvent<ThemeMode>(THEME_CHANGE_EVENT, { detail: mode }));
}

export function useThemeMode() {
  const [mode, setModeState] = useState<ThemeMode>(() => getSavedThemeMode());
  const [systemPrefersDark, setSystemPrefersDark] = useState<boolean>(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
      : false,
  );

  const effectiveTheme: 'light' | 'dark' =
    mode === 'auto' ? (systemPrefersDark ? 'dark' : 'light') : mode;

  useEffect(() => {
    applyThemeMode(mode);

    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleSystemChange = (event: MediaQueryListEvent) => {
      setSystemPrefersDark(event.matches);
      if (getSavedThemeMode() === 'auto') {
        applyThemeMode('auto');
      }
    };

    const handleExternalChange = (event: Event) => {
      const next = (event as CustomEvent<ThemeMode>).detail;
      if (next === 'auto' || next === 'light' || next === 'dark') {
        setModeState(next);
        applyThemeMode(next);
      }
    };

    mediaQuery.addEventListener('change', handleSystemChange);
    window.addEventListener(THEME_CHANGE_EVENT, handleExternalChange);
    return () => {
      mediaQuery.removeEventListener('change', handleSystemChange);
      window.removeEventListener(THEME_CHANGE_EVENT, handleExternalChange);
    };
  }, [mode]);

  const setMode = useCallback((next: ThemeMode) => {
    setModeState(next);
    setGlobalThemeMode(next);
  }, []);

  return { mode, effectiveTheme, setMode };
}
