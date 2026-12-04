import { BottomNav } from './components/BottomNav';
import { ConfirmHost } from './components/Confirm';
import { TimerBar } from './components/TimerBar';
import { Toasts } from './components/Toasts';
import { DietPage } from './features/diet/DietPage';
import { HabitsPage } from './features/habits/HabitsPage';
import { SettingsPage } from './features/settings/SettingsPage';
import { TodayPage } from './features/today/TodayPage';
import { TrainingPage } from './features/training/TrainingPage';
import { useApplyTheme } from './hooks/useTheme';
import { useUI } from './store/useUI';
import { lazy, Suspense } from 'react';

// Recharts n'est chargé qu'à l'ouverture de l'onglet Progression.
const ProgressPage = lazy(() => import('./features/progress/ProgressPage').then((m) => ({ default: m.ProgressPage })));

export default function App() {
  useApplyTheme();
  const route = useUI((s) => s.route);
  return (
    <div className="min-h-dvh pb-[calc(10rem+env(safe-area-inset-bottom))]">
      {route === 'today' && <TodayPage />}
      {route === 'training' && <TrainingPage />}
      {route === 'diet' && <DietPage />}
      {route === 'habits' && <HabitsPage />}
      {route === 'progress' && (
        <Suspense fallback={<div className="p-8 text-center text-muted">Chargement…</div>}>
          <ProgressPage />
        </Suspense>
      )}
      {route === 'settings' && <SettingsPage />}
      <TimerBar />
      <BottomNav />
      <Toasts />
      <ConfirmHost />
    </div>
  );
}
