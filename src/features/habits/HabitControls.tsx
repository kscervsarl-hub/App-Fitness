import { Minus, Plus } from 'lucide-react';
import { CheckCircle, cx } from '../../components/ui';
import { habitProgress, isHabitDone } from '../../lib/habits';
import type { Habit } from '../../lib/types';
import { formatNumber } from '../../lib/utils';
import { useAppStore } from '../../store/useAppStore';

/** Pas d'incrément : 1 pour un compteur, 5 minutes pour une durée. */
export const habitStep = (h: Habit) => (h.kind === 'duration' ? 5 : 1);

/** Pastille avec l'emoji, remplie selon la progression du jour. */
export function HabitBadge({ habit, value, size = 44 }: { habit: Habit; value: number; size?: number }) {
  const p = habitProgress(habit, value);
  const done = isHabitDone(habit, value);
  const r = size / 2 - 3;
  const c = 2 * Math.PI * r;
  return (
    <span className="relative inline-flex shrink-0 items-center justify-center" style={{ width: size, height: size }} aria-hidden="true">
      <svg width={size} height={size} className="absolute inset-0 -rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill={done ? 'color-mix(in srgb, var(--accent) 18%, transparent)' : 'var(--surface-2)'} stroke="var(--surface-3)" strokeWidth={3} />
        {p > 0 && <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--accent)" strokeWidth={3} strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - p)} />}
      </svg>
      <span className="relative" style={{ fontSize: size * 0.45 }}>
        {habit.emoji}
      </span>
    </span>
  );
}

/** Saisie rapide : case pour oui/non, boutons −/+ pour un compteur ou une durée. */
export function HabitInput({ habit, value, date, compact = false }: { habit: Habit; value: number; date: string; compact?: boolean }) {
  const setValue = useAppStore((s) => s.setHabitValue);
  if (habit.kind === 'check') {
    return <CheckCircle checked={value >= 1} onChange={() => setValue(date, habit.id, value >= 1 ? 0 : 1)} label={`${habit.name} : ${value >= 1 ? 'fait' : 'à faire'}`} size={compact ? 'sm' : 'md'} />;
  }
  const step = habitStep(habit);
  const unit = habit.kind === 'duration' ? 'min' : (habit.unit ?? '');
  const btn = cx('flex shrink-0 items-center justify-center rounded-full bg-surface-2 text-fg transition hover:bg-surface-3 active:scale-90 disabled:opacity-30', compact ? 'h-8 w-8' : 'h-9 w-9');
  return (
    <div className="flex shrink-0 items-center gap-1.5">
      {!compact && (
        <button type="button" className={btn} onClick={() => setValue(date, habit.id, Math.max(0, value - step))} disabled={value <= 0} aria-label={`Retirer ${step} ${unit} — ${habit.name}`}>
          <Minus size={16} />
        </button>
      )}
      <span className={cx('tabular min-w-12 text-center text-sm', isHabitDone(habit, value) ? 'font-bold text-accent-strong' : 'font-semibold')}>
        {formatNumber(value)}
        <span className="font-normal text-muted">/{habit.target}</span>
      </span>
      <button
        type="button"
        className={cx(btn, 'bg-accent/15 text-accent-strong hover:bg-accent/25')}
        onClick={() => setValue(date, habit.id, value + step)}
        aria-label={`Ajouter ${step} ${unit} — ${habit.name}`}
      >
        <Plus size={16} />
      </button>
    </div>
  );
}
