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
import { Onboarding } from './features/onboarding/Onboarding';
import { useAppStore } from './store/useAppStore';
import { EXAMPLE_PLAN_NAME } from './lib/defaults';
import { useEffect } from 'react';
import { CelebrationHost } from './components/Celebration';
import { startCelebrationWatchers } from './store/celebrations';
import { lazy, Suspense } from 'react';

// Recharts n'est chargé qu'à l'ouverture de l'onglet Progression.
const ProgressPage = lazy(() => import('./features/progress/ProgressPage').then((m) => ({ default: m.ProgressPage })));

export default function App() {
  useApplyTheme();
  const route = useUI((s) => s.route);
  const forced = useUI((s) => s.onboardingForced);
  const onboarded = useAppStore((s) => !!s.settings.onboarded);
  // Accueil seulement pour une installation neuve : aucun historique et le programme d'exemple.
  const fresh = useAppStore((s) => s.logs.workouts.length === 0 && s.plans.training.name === EXAMPLE_PLAN_NAME);
  const showOnboarding = !onboarded && (fresh || forced);
  useEffect(() => startCelebrationWatchers(), []);
  useEffect(() => {
    if (!onboarded && !fresh && !forced) useAppStore.getState().updateSettings({ onboarded: true });
  }, [onboarded, fresh, forced]);
  return (
    <div className="min-h-dvh pb-[calc(10rem+env(safe-area-inset-bottom))]">
      {/* Contenu inactif (clavier, lecteurs d'écran) tant que l'accueil est ouvert. */}
      <div inert={showOnboarding || undefined}>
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
      </div>
      <Toasts />
      <CelebrationHost />
      <ConfirmHost />
      {showOnboarding && <Onboarding />}
    </div>
  );
}
