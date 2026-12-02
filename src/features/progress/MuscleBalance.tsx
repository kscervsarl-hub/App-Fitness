import { Activity } from 'lucide-react';
import { useMemo, useState } from 'react';
import { heatColor, MuscleMap } from '../../components/MuscleMap';
import { Card, cx, EmptyState, Segmented } from '../../components/ui';
import { useToday } from '../../hooks/useToday';
import { MUSCLE_IDS, MUSCLE_LABELS } from '../../lib/muscles';
import { muscleVolume, VOLUME_LABELS, volumeLevel, WEEKLY_SETS_TARGET } from '../../lib/training';
import type { MuscleId } from '../../lib/types';
import { addDays, formatNumber } from '../../lib/utils';
import { useAppStore } from '../../store/useAppStore';

/** Groupes principaux sur lesquels on attire l'attention quand ils sont négligés. */
const MAJOR: MuscleId[] = ['chest', 'lats', 'upper_back', 'side_delts', 'rear_delts', 'biceps', 'triceps', 'quads', 'hamstrings', 'glutes', 'abs', 'calves'];

const SCALE_MAX = 25;

/** Séries par muscle sur la semaine (ou en moyenne sur 4 semaines), sur l'avatar et en barres. */
export function MuscleBalance() {
  const today = useToday();
  const workouts = useAppStore((s) => s.logs.workouts);
  const plans = useAppStore((s) => s.plans);
  const [period, setPeriod] = useState<'7' | '28'>('7');

  const volume = useMemo(() => {
    const days = Number(period);
    const raw = muscleVolume(workouts, plans, addDays(today, -(days - 1)), today);
    const weeks = days / 7;
    return Object.fromEntries(MUSCLE_IDS.map((m) => [m, raw[m] / weeks])) as Record<MuscleId, number>;
  }, [workouts, plans, today, period]);

  const total = MUSCLE_IDS.reduce((n, m) => n + volume[m], 0);
  const heat = Object.fromEntries(MUSCLE_IDS.map((m) => [m, volume[m] / WEEKLY_SETS_TARGET.max]));
  const neglected = MAJOR.filter((m) => volume[m] < 5);
  const sorted = [...MUSCLE_IDS].sort((a, b) => volume[b] - volume[a]);

  return (
    <Card>
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <p className="flex items-center gap-2 font-semibold">
            <Activity size={18} className="text-accent" /> Équilibre musculaire
          </p>
          <p className="text-sm text-muted">Séries effectuées par muscle {period === '7' ? 'sur les 7 derniers jours' : 'par semaine, en moyenne sur 4 semaines'}.</p>
        </div>
      </div>
      <Segmented
        value={period}
        onChange={setPeriod}
        className="mb-3"
        options={[
          { value: '7', label: '7 jours' },
          { value: '28', label: 'Moy. 4 semaines' },
        ]}
      />
      {total === 0 ? (
        <EmptyState icon={<Activity size={28} />} title="Aucune série sur la période">
          Terminez une séance pour voir quels muscles vous avez travaillés.
        </EmptyState>
      ) : (
        <>
          <div className="flex flex-col items-center gap-2 rounded-2xl bg-surface-2/60 py-3">
            <MuscleMap
              primary={[]}
              secondary={[]}
              heat={heat}
              height={200}
              labels
              ariaLabel={`Séries par muscle : ${sorted.filter((m) => volume[m] > 0).map((m) => `${MUSCLE_LABELS[m]} ${formatNumber(volume[m], 1)}`).join(', ')}`}
            />
            <div className="flex w-56 flex-col gap-1">
              <div className="h-2 rounded-full" style={{ background: `linear-gradient(to right, ${heatColor(0)}, ${heatColor(0.5)}, ${heatColor(1)})` }} />
              <div className="tabular flex justify-between text-[11px] text-muted">
                <span>0</span>
                <span>{WEEKLY_SETS_TARGET.min}</span>
                <span>{WEEKLY_SETS_TARGET.max}+ séries</span>
              </div>
            </div>
          </div>

          {neglected.length > 0 && (
            <p className="mt-3 rounded-xl bg-warning/10 px-3 py-2 text-sm">
              <span className="font-semibold text-warning">Peu travaillés : </span>
              {neglected.map((m) => MUSCLE_LABELS[m].toLowerCase()).join(', ')}.
            </p>
          )}

          <ul className="mt-3 flex flex-col gap-2">
            {sorted.map((m) => {
              const v = volume[m];
              const level = volumeLevel(v);
              return (
                <li key={m} className="grid grid-cols-[7.5rem_1fr_auto] items-center gap-2 text-sm">
                  <span className={cx('truncate', v === 0 && 'text-muted')}>{MUSCLE_LABELS[m]}</span>
                  <span className="relative h-2.5 overflow-hidden rounded-full bg-surface-3" aria-hidden="true">
                    {/* Zone repère 10–20 séries */}
                    <span
                      className="absolute inset-y-0 bg-fg/10"
                      style={{ left: `${(WEEKLY_SETS_TARGET.min / SCALE_MAX) * 100}%`, width: `${((WEEKLY_SETS_TARGET.max - WEEKLY_SETS_TARGET.min) / SCALE_MAX) * 100}%` }}
                    />
                    <span className="absolute inset-y-0 left-0 rounded-full bg-accent" style={{ width: `${Math.min(1, v / SCALE_MAX) * 100}%` }} />
                  </span>
                  <span className="tabular w-28 text-right text-xs">
                    <span className="font-semibold text-fg">{formatNumber(v, 1)}</span>
                    <span className={cx('ml-1', level === 'target' ? 'text-accent-strong' : level === 'high' ? 'text-warning' : 'text-muted')}>{VOLUME_LABELS[level]}</span>
                  </span>
                </li>
              );
            })}
          </ul>
          <p className="mt-3 text-xs text-muted">
            Muscle principal = 1 série, secondaire = ½. Repère indicatif : {WEEKLY_SETS_TARGET.min} à {WEEKLY_SETS_TARGET.max} séries par muscle et par semaine (zone grisée). Un débutant progresse déjà bien avec moins.
          </p>
        </>
      )}
    </Card>
  );
}
