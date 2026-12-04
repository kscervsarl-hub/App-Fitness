import { Activity, BedDouble, ChevronRight, Dumbbell, Minus, Pencil, Play, Sparkles, Zap } from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';
import { Header } from '../../components/Header';
import { Badge, Button, Card, cx, Field, Input, Modal, SectionTitle, Textarea } from '../../components/ui';
import { useToday } from '../../hooks/useToday';
import { todayProgress } from '../../lib/history';
import { daysBetween, formatLongDate, formatNumber, relativeDay, weekdayOf } from '../../lib/utils';
import { useAppStore } from '../../store/useAppStore';
import { useUI } from '../../store/useUI';
import { dayTotals, resolveTargets } from '../../lib/nutrition';
import { MACRO_COLORS, MacroBar } from '../nutrition/MacroBar';
import { MuscleMap } from '../../components/MuscleMap';
import { exerciseMuscles } from '../../lib/exerciseLibrary';
import { mergeTargets } from '../../lib/muscles';
import { BackupReminder } from './BackupReminder';
import { HabitsTodayCard } from './HabitsTodayCard';
import { activityInfo, activityLabel } from '../../lib/activities';
import { DayRingsCard, NextActionsCard } from './DayOverview';

export function TodayPage() {
  const today = useToday();
  const plans = useAppStore((s) => s.plans);
  const daily = useAppStore((s) => s.logs.daily[today]);
  const progress = todayProgress(plans, daily);
  const dateLabel = formatLongDate(today);

  return (
    <>
      <Header title="Aujourd'hui" subtitle={dateLabel.charAt(0).toUpperCase() + dateLabel.slice(1)} />
      <main className="mx-auto flex max-w-2xl flex-col gap-4 px-4 py-4">
        <BackupReminder today={today} />
        <DayRingsCard today={today} />
        <PlannedWorkoutCard today={today} />
        <NextActionsCard today={today} />
        <HabitsTodayCard today={today} />
        <NutritionCard today={today} />
        <WaterCard today={today} waterMl={progress.waterMl} goal={progress.waterGoal} />
        <DayNoteCard today={today} />
        <WeekStats today={today} />
      </main>
    </>
  );
}

function PlannedWorkoutCard({ today }: { today: string }) {
  const training = useAppStore((s) => s.plans.training);
  const active = useAppStore((s) => s.session.active);
  const workouts = useAppStore((s) => s.logs.workouts);
  const doneToday = useMemo(() => workouts.filter((w) => w.date === today), [workouts, today]);
  const activities = useAppStore((s) => s.logs.activities);
  const actsToday = useMemo(() => activities.filter((a) => a.date === today), [activities, today]);
  const navigate = useUI((s) => s.navigate);
  const setTrainingTab = useUI((s) => s.setTrainingTab);
  const goCardio = () => {
    setTrainingTab('cardio');
    navigate('training');
  };
  const selectWorkout = useUI((s) => s.selectWorkout);

  const plannedId = training.schedule[weekdayOf(today)];
  const planned = training.workouts.find((w) => w.id === plannedId);
  const activeWorkout = active && training.workouts.find((w) => w.id === active.workoutId);
  const plannedMuscles = useMemo(() => mergeTargets((planned?.exercises ?? []).map((e) => exerciseMuscles(e))), [planned]);

  const go = (id: string) => {
    selectWorkout(id);
    setTrainingTab('session');
    navigate('training');
  };

  return (
    <Card className="relative overflow-hidden">
      <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-accent/10 blur-2xl" />
      <div className="relative flex items-start gap-4">
        <div className={cx('flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl', planned ? 'bg-accent/15 text-accent-strong' : 'bg-surface-2 text-muted')}>
          {planned ? <Dumbbell size={24} /> : <BedDouble size={24} />}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted">Séance prévue</p>
          <p className="truncate text-xl font-bold">{planned ? planned.name : 'Jour de repos'}</p>
          <p className="text-sm text-muted">
            {planned
              ? [planned.focus, `${planned.exercises.length} exercice${planned.exercises.length > 1 ? 's' : ''}`].filter(Boolean).join(' · ')
              : 'Récupération, mobilité ou marche légère.'}
          </p>
          <p className="mt-1 truncate text-xs text-muted">Cycle : {training.name}</p>
        </div>
        {planned && plannedMuscles.primary.length > 0 && (
          <MuscleMap primary={plannedMuscles.primary} secondary={plannedMuscles.secondary} height={72} className="shrink-0" />
        )}
      </div>

      {doneToday.length + actsToday.length > 0 && (
        <div className="relative mt-3 flex flex-wrap gap-2">
          {doneToday.map((w) => (
            <Badge key={w.id} tone="accent">
              ✓ {w.workoutName} terminée{w.durationMin ? ` (${w.durationMin} min)` : ''}
            </Badge>
          ))}
          {actsToday.map((a) => (
            <Badge key={a.id} tone="accent">
              {activityInfo(a.type).emoji} {activityLabel(a)} · {a.durationMin} min
            </Badge>
          ))}
        </div>
      )}

      <div className="relative mt-4 flex gap-2">
        {activeWorkout ? (
          <Button variant="blue" block icon={<Play size={18} />} onClick={() => go(activeWorkout.id)}>
            Reprendre {activeWorkout.name}
          </Button>
        ) : planned ? (
          <Button variant="primary" block icon={<Play size={18} />} onClick={() => go(planned.id)}>
            {doneToday.some((w) => w.workoutId === planned.id) ? 'Refaire la séance' : 'Commencer la séance'}
          </Button>
        ) : (
          <>
            <Button block icon={<Activity size={18} />} onClick={goCardio}>
              Activité / cardio
            </Button>
            <Button block icon={<Dumbbell size={18} />} onClick={() => {
              setTrainingTab('session');
              navigate('training');
            }}>
              Séance
            </Button>
          </>
        )}
        {(planned || activeWorkout) && (
          <Button className="w-12 shrink-0 px-0" onClick={goCardio} aria-label="Ajouter une activité cardio">
            <Activity size={18} />
          </Button>
        )}
      </div>
    </Card>
  );
}

function WaterCard({ today, waterMl, goal }: { today: string; waterMl: number; goal: number }) {
  const addWater = useAppStore((s) => s.addWater);
  const setWaterGoal = useAppStore((s) => s.setWaterGoal);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(String(goal));
  const remaining = Math.max(0, goal - waterMl);
  const reached = waterMl >= goal;

  return (
    <Card id="water-card">
      <SectionTitle
        action={
          <button
            type="button"
            className="flex items-center gap-1 text-sm text-muted hover:text-fg"
            onClick={() => {
              setDraft(String(goal));
              setEditing(true);
            }}
          >
            Objectif {formatNumber(goal / 1000, 2)} L <Pencil size={14} />
          </button>
        }
      >
        Hydratation
      </SectionTitle>
      <div className="mb-3 flex items-baseline gap-2">
        <span className="tabular text-3xl font-bold text-water">{formatNumber(waterMl)} ml</span>
        <span className="text-sm text-muted">{reached ? 'Objectif atteint 💧' : `encore ${formatNumber(remaining)} ml`}</span>
      </div>
      <div className="mb-4 h-3 overflow-hidden rounded-full bg-surface-3">
        <div className="h-full rounded-full bg-water transition-all duration-500" style={{ width: `${Math.min(100, (waterMl / goal) * 100)}%` }} />
      </div>
      <div className="flex gap-2">
        <Button className="w-12 shrink-0 px-0" onClick={() => addWater(today, -250)} disabled={waterMl <= 0} aria-label="Retirer 250 ml">
          <Minus size={18} />
        </Button>
        <Button block onClick={() => addWater(today, 250)} className="border-water/30 bg-water/10 font-semibold text-water hover:bg-water/20">
          + 250 ml
        </Button>
        <Button block onClick={() => addWater(today, 500)} className="border-water/30 bg-water/10 font-semibold text-water hover:bg-water/20">
          + 500 ml
        </Button>
      </div>

      <Modal
        open={editing}
        onClose={() => setEditing(false)}
        title="Objectif d'hydratation"
        footer={
          <Button
            variant="primary"
            block
            onClick={() => {
              const n = Number(draft.replace(',', '.'));
              if (Number.isFinite(n) && n >= 250 && n <= 10000) {
                setWaterGoal(n);
                setEditing(false);
              }
            }}
          >
            Enregistrer
          </Button>
        }
      >
        <Field label="Objectif quotidien (ml)" hint="Entre 250 et 10 000 ml. S'applique dès aujourd'hui.">
          {(id) => <Input id={id} inputMode="numeric" value={draft} onChange={(e) => setDraft(e.target.value)} />}
        </Field>
        <div className="mt-3 flex flex-wrap gap-2">
          {[2000, 2500, 3000, 3500, 4000].map((v) => (
            <Button key={v} size="sm" onClick={() => setDraft(String(v))} variant={draft === String(v) ? 'blue' : 'secondary'}>
              {formatNumber(v / 1000)} L
            </Button>
          ))}
        </div>
      </Modal>
    </Card>
  );
}

function Rating({ value, onChange, label, icon }: { value?: number; onChange: (v: number | undefined) => void; label: string; icon: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="flex items-center gap-2 text-sm font-medium text-muted">
        {icon}
        {label}
      </span>
      <div className="flex gap-1" role="radiogroup" aria-label={label}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={value === n}
            aria-label={`${label} : ${n} sur 5`}
            onClick={() => onChange(value === n ? undefined : n)}
            className={cx(
              'tabular h-9 w-9 rounded-lg text-sm font-semibold transition',
              value !== undefined && n <= value ? 'bg-accent text-on-accent' : 'bg-surface-2 text-muted hover:bg-surface-3',
            )}
          >
            {n}
          </button>
        ))}
      </div>
    </div>
  );
}

function DayNoteCard({ today }: { today: string }) {
  const daily = useAppStore((s) => s.logs.daily[today]);
  const setDayNote = useAppStore((s) => s.setDayNote);
  const setDayRating = useAppStore((s) => s.setDayRating);
  return (
    <Card>
      <SectionTitle>Note du jour</SectionTitle>
      <div className="mb-3 flex flex-col gap-2">
        <Rating label="Énergie" icon={<Zap size={16} />} value={daily?.energy} onChange={(v) => setDayRating(today, 'energy', v)} />
        <Rating label="Sommeil" icon={<BedDouble size={16} />} value={daily?.sleep} onChange={(v) => setDayRating(today, 'sleep', v)} />
      </div>
      <Textarea
        aria-label="Note du jour"
        placeholder="Énergie, sommeil, courbatures, humeur, observations…"
        value={daily?.note ?? ''}
        onChange={(e) => setDayNote(today, e.target.value)}
        rows={3}
      />
      <p className="mt-1.5 text-xs text-muted">Enregistrement automatique.</p>
    </Card>
  );
}

function WeekStats({ today }: { today: string }) {
  const workouts = useAppStore((s) => s.logs.workouts);
  const body = useAppStore((s) => s.logs.body);
  const navigate = useUI((s) => s.navigate);
  const stats = useMemo(() => {
    const week = workouts.filter((w) => {
      const d = daysBetween(w.date, today);
      return d >= 0 && d < 7;
    }).length;
    const last = workouts[workouts.length - 1];
    const weights = body.filter((b) => b.weight !== undefined);
    const lastWeight = weights[weights.length - 1];
    const prevWeight = weights[weights.length - 2];
    return { week, last, lastWeight, delta: lastWeight && prevWeight ? lastWeight.weight! - prevWeight.weight! : null };
  }, [workouts, body, today]);

  return (
    <button type="button" onClick={() => navigate('progress')} className="text-left">
      <Card className="flex items-center gap-3 transition hover:border-muted/50">
        <Sparkles size={20} className="shrink-0 text-blue" />
        <div className="grid flex-1 grid-cols-3 gap-2 text-center">
          <div>
            <p className="tabular text-lg font-bold">{stats.week}</p>
            <p className="text-xs text-muted">séance{stats.week > 1 ? 's' : ''} / 7 j</p>
          </div>
          <div>
            <p className="truncate text-lg font-bold">{stats.last ? relativeDay(stats.last.date, today) : '—'}</p>
            <p className="text-xs text-muted">dernière séance</p>
          </div>
          <div>
            <p className="tabular text-lg font-bold">{stats.lastWeight ? `${formatNumber(stats.lastWeight.weight!)} kg` : '—'}</p>
            <p className="text-xs text-muted">
              {stats.delta !== null ? `${stats.delta > 0 ? '+' : ''}${formatNumber(stats.delta)} kg` : 'poids'}
            </p>
          </div>
        </div>
        <ChevronRight size={18} className="shrink-0 text-muted" />
      </Card>
    </button>
  );
}

function NutritionCard({ today }: { today: string }) {
  const plans = useAppStore((s) => s.plans);
  const daily = useAppStore((s) => s.logs.daily[today]);
  const navigate = useUI((s) => s.navigate);
  const setDietTab = useUI((s) => s.setDietTab);
  const totals = dayTotals(daily);
  const targets = resolveTargets(plans);
  return (
    <button
      type="button"
      className="text-left"
      onClick={() => {
        setDietTab('macros');
        navigate('diet');
      }}
    >
      <Card className="transition hover:border-muted/50">
        <SectionTitle action={<ChevronRight size={18} className="text-muted" />}>Calories & macros</SectionTitle>
        <div className="flex flex-col gap-2.5">
          <MacroBar label="Calories" value={totals.calories} target={targets.calories} color="var(--accent)" unit="kcal" />
          <MacroBar label="Protéines" value={totals.protein} target={targets.protein} color={MACRO_COLORS.protein} />
        </div>
        {totals.entries === 0 && <p className="mt-2 text-xs text-muted">Cochez vos repas ou ajoutez un aliment (code-barres, photo, saisie).</p>}
      </Card>
    </button>
  );
}
