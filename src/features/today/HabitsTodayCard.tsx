import { ChevronRight, Flame } from 'lucide-react';
import { Card, SectionTitle } from '../../components/ui';
import { currentStreak, dueToday, habitValue } from '../../lib/habits';
import { useAppStore } from '../../store/useAppStore';
import { useUI } from '../../store/useUI';
import { HabitBadge, HabitInput } from '../habits/HabitControls';

/** Habitudes attendues aujourd'hui, à cocher sans quitter l'écran. */
export function HabitsTodayCard({ today }: { today: string }) {
  const habits = useAppStore((s) => s.plans.habits);
  const logs = useAppStore((s) => s.logs);
  const navigate = useUI((s) => s.navigate);
  const due = dueToday(habits, logs, today);
  if (!habits.length) return null;
  const done = due.filter((h) => habitValue(logs, today, h.id) >= (h.kind === 'check' ? 1 : h.target)).length;

  return (
    <Card>
      <SectionTitle
        action={
          <button type="button" onClick={() => navigate('habits')} className="flex items-center gap-0.5 text-sm text-muted hover:text-fg">
            {done}/{due.length} <ChevronRight size={16} />
          </button>
        }
      >
        Habitudes du jour
      </SectionTitle>
      {due.length === 0 ? (
        <p className="text-sm text-muted">Objectifs de la semaine déjà atteints. Bravo !</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {due.map((h) => {
            const v = habitValue(logs, today, h.id);
            const streak = currentStreak(h, logs, today);
            return (
              <li key={h.id} className="flex items-center gap-3">
                <HabitBadge habit={h} value={v} size={36} />
                <span className="min-w-0 flex-1 truncate text-sm font-medium">
                  {h.name}
                  {streak > 1 && (
                    <span className="ml-1.5 inline-flex items-center gap-0.5 text-xs font-semibold text-warning">
                      <Flame size={11} />
                      {streak}
                    </span>
                  )}
                </span>
                <HabitInput habit={h} value={v} date={today} compact />
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
