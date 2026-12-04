import { Apple, CalendarCheck2, Dumbbell, Leaf, LineChart } from 'lucide-react';
import type { ReactNode } from 'react';
import { useAppStore } from '../store/useAppStore';
import { useUI, type Tab } from '../store/useUI';
import { cx } from './ui';

const TABS: { id: Tab; label: string; icon: ReactNode }[] = [
  { id: 'today', label: "Aujourd'hui", icon: <CalendarCheck2 size={22} /> },
  { id: 'training', label: 'Entraînement', icon: <Dumbbell size={22} /> },
  { id: 'diet', label: 'Diète', icon: <Apple size={22} /> },
  { id: 'habits', label: 'Habitudes', icon: <Leaf size={22} /> },
  { id: 'progress', label: 'Progression', icon: <LineChart size={22} /> },
];

export function BottomNav() {
  const route = useUI((s) => s.route);
  const navigate = useUI((s) => s.navigate);
  const sessionActive = useAppStore((s) => !!s.session.active);
  return (
    <nav className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/90 backdrop-blur-lg" aria-label="Navigation principale">
      <ul className="mx-auto flex max-w-2xl">
        {TABS.map((t) => {
          const active = route === t.id;
          return (
            <li key={t.id} className="flex-1">
              <button
                type="button"
                onClick={() => navigate(t.id)}
                aria-current={active ? 'page' : undefined}
                className={cx('relative flex h-16 w-full flex-col items-center justify-center gap-1 text-[10.5px] font-medium tracking-tight transition', active ? 'text-accent-strong' : 'text-muted hover:text-fg')}
              >
                <span className={cx('flex h-8 w-12 items-center justify-center rounded-full transition', active && 'bg-accent/15')}>{t.icon}</span>
                <span className="whitespace-nowrap leading-none">{t.label}</span>
                {t.id === 'training' && sessionActive && (
                  <span className="absolute right-[calc(50%-1.4rem)] top-2.5 h-2.5 w-2.5 rounded-full bg-blue ring-2 ring-surface" aria-label="Séance en cours" />
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
