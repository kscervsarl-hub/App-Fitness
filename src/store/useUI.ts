import { create } from 'zustand';
import type { ID } from '../lib/types';

export type Tab = 'today' | 'training' | 'diet' | 'habits' | 'progress';
export type Route = Tab | 'settings';

const ROUTES: Route[] = ['today', 'training', 'diet', 'habits', 'progress', 'settings'];

function routeFromHash(): Route {
  const h = window.location.hash.replace(/^#\/?/, '') as Route;
  return ROUTES.includes(h) ? h : 'today';
}

interface UIState {
  route: Route;
  /** Dernier onglet principal visité (pour revenir depuis les réglages). */
  lastTab: Tab;
  /** Vrai si l'utilisateur a navigué dans l'app (le bouton retour peut alors utiliser l'historique). */
  hasInternalHistory: boolean;
  selectedWorkoutId: ID | null;
  /** Parcours d'accueil relancé à la demande depuis les réglages. */
  onboardingForced: boolean;
  setOnboardingForced(v: boolean): void;
  dietTab: 'diet' | 'macros' | 'supplements';
  trainingTab: 'session' | 'cardio' | 'program';
  setTrainingTab(t: UIState['trainingTab']): void;
  progressTab: 'body' | 'loads' | 'photos' | 'journal';
  navigate(route: Route): void;
  selectWorkout(id: ID | null): void;
  setDietTab(t: UIState['dietTab']): void;
  setProgressTab(t: UIState['progressTab']): void;
}

const initial = typeof window !== 'undefined' ? routeFromHash() : 'today';

export const useUI = create<UIState>((set, get) => ({
  route: initial,
  lastTab: initial === 'settings' ? 'today' : initial,
  hasInternalHistory: false,
  selectedWorkoutId: null,
  onboardingForced: false,
  setOnboardingForced: (onboardingForced) => set({ onboardingForced }),
  dietTab: 'diet',
  trainingTab: 'session',
  setTrainingTab: (trainingTab) => set({ trainingTab }),
  progressTab: 'body',
  navigate: (route) => {
    if (route === get().route) return;
    // Le hash permet au bouton « retour » du téléphone de fonctionner.
    set({ hasInternalHistory: true });
    window.location.hash = `/${route}`;
  },
  selectWorkout: (id) => set({ selectedWorkoutId: id }),
  setDietTab: (dietTab) => set({ dietTab }),
  setProgressTab: (progressTab) => set({ progressTab }),
}));

if (typeof window !== 'undefined') {
  window.addEventListener('hashchange', () => {
    const route = routeFromHash();
    useUI.setState((s) => ({ route, lastTab: route === 'settings' ? s.lastTab : route }));
    window.scrollTo({ top: 0 });
  });
}
