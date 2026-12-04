import { CalendarDays, ChevronLeft, ChevronRight, Flame } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Card, cx } from '../../components/ui';
import { useToday } from '../../hooks/useToday';
import { dayTotals } from '../../lib/nutrition';
import { monthGrid, weeklyStreak } from '../../lib/training';
import { activityInfo, activityLabel } from '../../lib/activities';
import { formatLongDate, parseISODate } from '../../lib/utils';
import { useAppStore } from '../../store/useAppStore';

const DAY_HEADERS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

/** Calendrier mensuel des séances, avec la régularité (semaines consécutives). */
export function TrainingCalendar() {
  const today = useToday();
  const workouts = useAppStore((s) => s.logs.workouts);
  const daily = useAppStore((s) => s.logs.daily);
  const activities = useAppStore((s) => s.logs.activities);
  const actsByDate = useMemo(() => {
    const m = new Map<string, typeof activities>();
    for (const a of activities) m.set(a.date, [...(m.get(a.date) ?? []), a]);
    return m;
  }, [activities]);
  const t = parseISODate(today);
  const [ym, setYm] = useState({ y: t.getFullYear(), m: t.getMonth() });
  const [selected, setSelected] = useState<string | null>(null);

  const byDate = useMemo(() => {
    const m = new Map<string, typeof workouts>();
    for (const w of workouts) m.set(w.date, [...(m.get(w.date) ?? []), w]);
    return m;
  }, [workouts]);
  const cells = monthGrid(ym.y, ym.m);
  const monthPrefix = `${ym.y}-${String(ym.m + 1).padStart(2, '0')}`;
  const monthCount = workouts.filter((w) => w.date.startsWith(monthPrefix)).length;
  const streak = useMemo(() => weeklyStreak(workouts, today), [workouts, today]);
  const isCurrentMonth = ym.y === t.getFullYear() && ym.m === t.getMonth();
  const monthLabel = new Date(ym.y, ym.m, 1).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
  const shift = (d: number) => {
    const n = new Date(ym.y, ym.m + d, 1);
    setYm({ y: n.getFullYear(), m: n.getMonth() });
    setSelected(null);
  };
  const sel = selected ? byDate.get(selected) : undefined;

  return (
    <Card>
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="flex items-center gap-2 font-semibold">
          <CalendarDays size={18} className="text-accent" /> Calendrier
        </p>
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => shift(-1)} className="flex h-8 w-8 items-center justify-center rounded-lg text-muted hover:bg-surface-2" aria-label="Mois précédent">
            <ChevronLeft size={18} />
          </button>
          <span className="w-32 text-center text-sm font-medium capitalize">{monthLabel}</span>
          <button type="button" onClick={() => shift(1)} disabled={isCurrentMonth} className="flex h-8 w-8 items-center justify-center rounded-lg text-muted hover:bg-surface-2 disabled:opacity-30" aria-label="Mois suivant">
            <ChevronRight size={18} />
          </button>
        </div>
      </div>

      <div className="mb-3 grid grid-cols-3 gap-2 text-center">
        <div className="rounded-xl bg-surface-2 py-2">
          <p className="tabular text-lg font-bold">{monthCount}</p>
          <p className="text-[11px] text-muted">séance{monthCount > 1 ? 's' : ''} ce mois</p>
        </div>
        <div className="rounded-xl bg-surface-2 py-2">
          <p className="tabular flex items-center justify-center gap-1 text-lg font-bold">
            {streak > 0 && <Flame size={16} className="text-warning" />}
            {streak}
          </p>
          <p className="text-[11px] text-muted">semaine{streak > 1 ? 's' : ''} d’affilée</p>
        </div>
        <div className="rounded-xl bg-surface-2 py-2">
          <p className="tabular text-lg font-bold">{workouts.length}</p>
          <p className="text-[11px] text-muted">au total</p>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center" role="grid" aria-label={`Séances de ${monthLabel}`}>
        {DAY_HEADERS.map((d, i) => (
          <span key={i} className="pb-1 text-[11px] font-semibold text-muted">
            {d}
          </span>
        ))}
        {cells.map((date, i) => {
          if (!date) return <span key={i} />;
          const sessions = byDate.get(date)?.length ?? 0;
          const acts = actsByDate.get(date)?.length ?? 0;
          const d = daily[date];
          const tracked = !!d && (dayTotals(d).entries > 0 || Object.values(d.supplements).some((x) => x.done) || d.waterMl > 0 || !!d.note.trim());
          const future = date > today;
          return (
            <button
              key={date}
              type="button"
              role="gridcell"
              disabled={future}
              onClick={() => setSelected(date === selected ? null : date)}
              aria-label={`${formatLongDate(date)} : ${sessions ? `${sessions} séance${sessions > 1 ? 's' : ''}` : 'pas de séance'}${acts ? `, ${acts} activité${acts > 1 ? 's' : ''} cardio` : ''}${tracked ? ', journal rempli' : ''}`}
              className={cx(
                'tabular relative mx-auto flex h-9 w-9 flex-col items-center justify-center rounded-full text-sm transition',
                sessions ? 'bg-accent font-bold text-on-accent' : acts ? 'bg-ring-1/25 font-semibold text-fg' : 'text-fg hover:bg-surface-2',
                sessions && acts ? 'ring-2 ring-ring-1/50 ring-offset-1 ring-offset-surface' : '',
                future && 'text-muted/50',
                date === today && !sessions && 'ring-2 ring-accent/60',
                date === selected && 'ring-2 ring-blue',
              )}
            >
              {parseISODate(date).getDate()}
              {tracked && !sessions && <span className="absolute bottom-1 h-1 w-1 rounded-full bg-blue" />}
            </button>
          );
        })}
      </div>
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted">
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-full bg-accent" /> Séance
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-full bg-ring-1/25" /> Cardio / activité
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-blue" /> Journal rempli (repas, eau, note…)
        </span>
      </div>
      {selected && (
        <p className="mt-3 rounded-xl bg-surface-2 px-3 py-2 text-sm">
          <span className="font-semibold capitalize">{formatLongDate(selected)} : </span>
          {[
            ...(sel ?? []).map((w) => `${w.workoutName}${w.durationMin ? ` (${w.durationMin} min)` : ''}`),
            ...(actsByDate.get(selected) ?? []).map((a) => `${activityInfo(a.type).emoji} ${activityLabel(a)} (${a.durationMin} min)`),
          ].join(', ') || 'pas de séance'}
        </p>
      )}
    </Card>
  );
}
