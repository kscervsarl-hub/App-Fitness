import { Trophy } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Badge, Card, cx } from '../../components/ui';
import { useToday } from '../../hooks/useToday';
import { latestRecordDate, personalRecords } from '../../lib/training';
import { daysBetween, formatDayMonth, formatNumber } from '../../lib/utils';
import { useAppStore } from '../../store/useAppStore';

/** Meilleures performances par exercice, tous cycles confondus. */
export function PersonalRecords({ onSelect, selectedKey }: { onSelect?: (key: string) => void; selectedKey?: string }) {
  const today = useToday();
  const workouts = useAppStore((s) => s.logs.workouts);
  const records = useMemo(() => personalRecords(workouts), [workouts]);
  const [showAll, setShowAll] = useState(false);
  if (!records.length) return null;
  const list = showAll ? records : records.slice(0, 6);

  return (
    <Card>
      <p className="mb-3 flex items-center gap-2 font-semibold">
        <Trophy size={18} className="text-warning" /> Records personnels
      </p>
      <ul className="flex flex-col divide-y divide-line">
        {list.map((r) => {
          const recent = daysBetween(latestRecordDate(r), today) <= 7;
          const main = r.bestWeight
            ? `${formatNumber(r.bestWeight.weight, 2)} kg × ${r.bestWeight.reps}`
            : r.bestReps
              ? `${r.bestReps.reps} ${r.timed ? 's' : 'reps'}`
              : '—';
          const mainDate = r.bestWeight?.date ?? r.bestReps?.date;
          return (
            <li key={r.key}>
              <button
                type="button"
                onClick={() => onSelect?.(r.key)}
                className={cx('flex w-full items-center gap-3 py-2.5 text-left', selectedKey === r.key && 'text-accent-strong')}
                aria-label={`${r.name} : ${main}`}
              >
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="truncate font-medium">{r.name}</span>
                    {recent && <Badge tone="warning">Nouveau</Badge>}
                  </span>
                  <span className="block text-xs text-muted">
                    {r.sessions} séance{r.sessions > 1 ? 's' : ''}
                    {r.best1RM && ` · 1RM estimé ${formatNumber(r.best1RM.value, 1)} kg`}
                    {r.bestWeight && r.bestReps && r.bestReps.reps > r.bestWeight.reps && ` · max ${r.bestReps.reps} reps`}
                  </span>
                </span>
                <span className="shrink-0 text-right">
                  <span className="tabular block font-semibold text-fg">{main}</span>
                  {mainDate && <span className="block text-xs text-muted">{formatDayMonth(mainDate)}</span>}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {records.length > 6 && (
        <button type="button" onClick={() => setShowAll(!showAll)} className="mt-1 w-full py-2 text-sm text-muted hover:text-fg">
          {showAll ? 'Réduire' : `Voir les ${records.length} exercices`}
        </button>
      )}
      {onSelect && <p className="mt-1 text-xs text-muted">Touchez un exercice pour voir sa courbe de progression ci-dessous.</p>}
    </Card>
  );
}
