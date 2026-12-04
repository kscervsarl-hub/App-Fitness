import { celebrate } from '../components/Celebration';
import { currentStreak, dayHabitsProgress, isDaily, isHabitDone } from '../lib/habits';
import { toISODate } from '../lib/utils';
import { useAppStore } from './useAppStore';

const MILESTONES_DAYS = [7, 14, 30, 50, 100, 200, 365];
const MILESTONES_WEEKS = [4, 8, 12, 26, 52];

/**
 * Déclenche une célébration quand toutes les habitudes du jour sont faites,
 * ou quand une habitude atteint un palier de série (7, 14, 30 jours…).
 */
export function startCelebrationWatchers(): () => void {
  return useAppStore.subscribe((state, prev) => {
    const today = toISODate();
    // Une restauration ou un import remplace aussi les plans : pas de fête dans ce cas.
    if (state.logs.habits[today] === prev.logs.habits[today] || state.plans !== prev.plans) return;
    const habits = state.plans.habits;
    for (const h of habits) {
      const before = isHabitDone(h, prev.logs.habits[today]?.[h.id] ?? 0);
      const after = isHabitDone(h, state.logs.habits[today]?.[h.id] ?? 0);
      if (before || !after) continue;
      const streak = currentStreak(h, state.logs, today);
      const daily = isDaily(h);
      if ((daily ? MILESTONES_DAYS : MILESTONES_WEEKS).includes(streak) && (daily || streak !== currentStreak(h, prev.logs, today))) {
        celebrate({ emoji: '🔥', title: `${streak} ${daily ? 'jours' : 'semaines'} d’affilée !`, subtitle: `${h.emoji} ${h.name}` });
        return;
      }
    }
    const b = dayHabitsProgress(habits, prev.logs, today);
    const a = dayHabitsProgress(habits, state.logs, today);
    if (a.total > 0 && a.done === a.total && b.done < b.total) {
      celebrate({ emoji: '🎉', title: 'Habitudes du jour : 100 %', subtitle: 'Toutes vos habitudes sont faites.' });
    }
  });
}
