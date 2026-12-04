import { useEffect } from 'react';
import { useAppStore } from '../store/useAppStore';

/** Applique le thème choisi (sombre par défaut) sur <html data-theme>. */
export function useApplyTheme() {
  const mode = useAppStore((s) => s.settings.theme);
  const accent = useAppStore((s) => s.settings.accent ?? 'emerald');
  useEffect(() => {
    document.documentElement.dataset.accent = accent;
  }, [accent]);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: light)');
    const apply = () => {
      const theme = mode === 'system' ? (mq.matches ? 'light' : 'dark') : mode;
      document.documentElement.dataset.theme = theme;
      const meta = document.querySelector('meta[name="theme-color"]');
      meta?.setAttribute('content', theme === 'light' ? '#f3f5f8' : '#090c11');
    };
    apply();
    if (mode === 'system') {
      mq.addEventListener('change', apply);
      return () => mq.removeEventListener('change', apply);
    }
  }, [mode]);
}

export function useResolvedTheme(): 'dark' | 'light' {
  const mode = useAppStore((s) => s.settings.theme);
  if (mode !== 'system') return mode;
  return typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
}
