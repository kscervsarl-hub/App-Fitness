import { ArrowLeft, Moon, Settings, Sun } from 'lucide-react';
import type { ReactNode } from 'react';
import { useResolvedTheme } from '../hooks/useTheme';
import { useAppStore } from '../store/useAppStore';
import { useUI } from '../store/useUI';
import { IconButton } from './ui';

export function Header({ title, subtitle, back }: { title: string; subtitle?: ReactNode; back?: boolean }) {
  const navigate = useUI((s) => s.navigate);
  const lastTab = useUI((s) => s.lastTab);
  const theme = useResolvedTheme();
  const updateSettings = useAppStore((s) => s.updateSettings);
  return (
    <header className="pt-safe sticky top-0 z-30 border-b border-line/60 bg-bg/85 backdrop-blur-lg">
      <div className="mx-auto flex max-w-2xl items-center gap-2 px-4 py-3">
        {back && (
          <IconButton label="Retour" onClick={() => (useUI.getState().hasInternalHistory ? window.history.back() : navigate(lastTab))} className="-ml-2">
            <ArrowLeft size={22} />
          </IconButton>
        )}
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-xl font-bold tracking-tight">{title}</h1>
          {subtitle && <p className="truncate text-sm text-muted">{subtitle}</p>}
        </div>
        <IconButton
          label={theme === 'dark' ? 'Passer au thème clair' : 'Passer au thème sombre'}
          onClick={() => updateSettings({ theme: theme === 'dark' ? 'light' : 'dark' })}
        >
          {theme === 'dark' ? <Sun size={20} /> : <Moon size={20} />}
        </IconButton>
        {!back && (
          <IconButton label="Réglages, plans & sauvegardes" onClick={() => navigate('settings')}>
            <Settings size={21} />
          </IconButton>
        )}
      </div>
    </header>
  );
}
