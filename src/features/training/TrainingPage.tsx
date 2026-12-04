import { CalendarDays, CheckCheck, Clock, Dumbbell, Flag, ListChecks, Play, Plus, Trophy, Trash2, Maximize2 } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { confirm } from '../../components/Confirm';
import { Header } from '../../components/Header';
import { Badge, Button, Card, cx, EmptyState, Modal, ProgressBar, Segmented, Textarea } from '../../components/ui';
import { useToday } from '../../hooks/useToday';
import { countDoneSets, effectiveSets, findLastPerformance, workoutVolume } from '../../lib/history';
import type { WorkoutLog } from '../../lib/types';
import { formatNumber, normalizeName, weekdayOf, WEEKDAYS_SHORT_FR, WEEK_ORDER } from '../../lib/utils';
import { useAppStore } from '../../store/useAppStore';
import { useTimer } from '../../store/useTimer';
import { toast } from '../../store/useToast';
import { useUI } from '../../store/useUI';
import { ExerciseLogger } from './ExerciseLogger';
import { GuidedSession } from './GuidedSession';
import { MuscleMap } from '../../components/MuscleMap';
import { exerciseMuscles } from '../../lib/exerciseLibrary';
import { MUSCLE_LABELS, mergeTargets } from '../../lib/muscles';
import { ProgramEditor } from './ProgramEditor';

const EMPTY_SUBS: Record<string, { name: string }> = {};

export function TrainingPage() {
  const [mode, setMode] = useState<'session' | 'program'>('session');
  const planName = useAppStore((s) => s.plans.training.name);
  return (
    <>
      <Header title="Entraînement" subtitle={planName} />
      <main className="mx-auto flex max-w-2xl flex-col gap-4 px-4 py-4">
        <Segmented
          value={mode}
          onChange={setMode}
          options={[
            { value: 'session', label: <><Dumbbell size={16} /> Séance</> },
            { value: 'program', label: <><ListChecks size={16} /> Programme</> },
          ]}
        />
        {mode === 'session' ? <SessionView onEditProgram={() => setMode('program')} /> : <ProgramEditor />}
      </main>
    </>
  );
}

function useNow(intervalMs = 30_000) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);
  return now;
}

function SessionView({ onEditProgram }: { onEditProgram: () => void }) {
  const today = useToday();
  const training = useAppStore((s) => s.plans.training);
  const active = useAppStore((s) => s.session.active);
  const history = useAppStore((s) => s.logs.workouts);
  const startSession = useAppStore((s) => s.startSession);
  const cancelSession = useAppStore((s) => s.cancelSession);
  const finishSession = useAppStore((s) => s.finishSession);
  const setSessionNote = useAppStore((s) => s.setSessionNote);
  const selectedId = useUI((s) => s.selectedWorkoutId);
  const selectWorkout = useUI((s) => s.selectWorkout);
  const stopTimer = useTimer((s) => s.stop);
  const now = useNow();
  const [summary, setSummary] = useState<WorkoutLog | null>(null);
  const [guided, setGuided] = useState(false);

  const plannedId = training.schedule[weekdayOf(today)];
  const workout =
    training.workouts.find((w) => w.id === selectedId) ??
    training.workouts.find((w) => w.id === active?.workoutId) ??
    training.workouts.find((w) => w.id === plannedId) ??
    training.workouts[0];

  const isActive = !!active && active.workoutId === workout?.id;
  const activeOther = active && !isActive ? training.workouts.find((w) => w.id === active.workoutId) : undefined;

  const ensureSession = useCallback(async () => {
    if (!workout) return false;
    const a = useAppStore.getState().session.active;
    if (a?.workoutId === workout.id) return true;
    if (a) {
      const other = useAppStore.getState().plans.training.workouts.find((w) => w.id === a.workoutId);
      const hasData = Object.values(a.entries).some((sets) => effectiveSets(sets).length > 0);
      if (hasData) {
        const ok = await confirm({
          title: 'Une autre séance est en cours',
          message: `« ${other?.name ?? 'Séance'} » contient des séries non enregistrées. Commencer « ${workout.name} » abandonnera ces saisies.`,
          confirmLabel: `Commencer ${workout.name}`,
          danger: true,
        });
        if (!ok) return false;
      }
    }
    startSession(workout.id);
    return true;
  }, [workout, startSession]);

  // Exercices remplacés pour cette séance : nom de remplacement, sans les réglages de l'exercice d'origine.
  const subs = (active && active.workoutId === workout?.id ? active.substitutions : undefined) ?? EMPTY_SUBS;
  const effective = useMemo(
    () => (workout?.exercises ?? []).map((e) => (subs[e.id] ? { ...e, name: subs[e.id].name, muscles: undefined, notes: undefined, videoUrl: undefined } : e)),
    [workout, subs],
  );
  const workoutMuscles = useMemo(() => mergeTargets(effective.map((e) => exerciseMuscles(e))), [effective]);

  const lastByExercise = useMemo(() => {
    const map = new Map<string, ReturnType<typeof findLastPerformance>>();
    for (const e of effective) map.set(e.id, findLastPerformance(history, subs[e.id] ? `${e.id}~sub` : e.id, e.name));
    return map;
  }, [effective, subs, history]);

  if (!training.workouts.length || !workout) {
    return (
      <EmptyState icon={<Dumbbell size={32} />} title="Aucune séance dans le programme">
        <p className="mb-3">Créez vos séances (Séance A, B, C…) ou importez un plan JSON depuis les réglages.</p>
        <Button variant="primary" icon={<Plus size={18} />} onClick={onEditProgram}>
          Créer une séance
        </Button>
      </EmptyState>
    );
  }

  const totalSets = workout.exercises.reduce((n, e) => n + Math.max(e.sets, isActive ? active!.entries[e.id]?.length ?? 0 : 0), 0);
  const doneSets = isActive ? workout.exercises.reduce((n, e) => n + (active!.entries[e.id]?.filter((s) => s.done).length ?? 0), 0) : 0;
  const elapsedMin = isActive ? Math.max(0, Math.round((now - Date.parse(active!.startedAt)) / 60000)) : 0;

  const finish = async () => {
    const a = useAppStore.getState().session.active;
    const sets = a ? Object.values(a.entries).reduce((n, s) => n + effectiveSets(s).length, 0) : 0;
    if (!a || sets === 0) {
      toast('Aucune série saisie : validez au moins une série avant de terminer.', 'error');
      return;
    }
    const remaining = totalSets - doneSets;
    const ok = await confirm({
      title: 'Terminer la séance ?',
      message: (
        <>
          <p>
            {doneSets} série{doneSets > 1 ? 's' : ''} validée{doneSets > 1 ? 's' : ''} sur {totalSets}.
            {remaining > 0 && ' Les séries non saisies ne seront pas enregistrées.'}
          </p>
          <p className="mt-2">La séance sera ajoutée à votre historique avec la date du jour.</p>
        </>
      ),
      confirmLabel: 'Enregistrer',
    });
    if (!ok) return;
    const log = finishSession();
    stopTimer();
    if (log) {
      setSummary(log);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const abandon = async () => {
    const ok = await confirm({
      title: 'Abandonner la séance ?',
      message: 'Les séries saisies pour cette séance seront effacées. L’historique existant n’est pas touché.',
      confirmLabel: 'Abandonner',
      danger: true,
    });
    if (ok) {
      cancelSession();
      stopTimer();
    }
  };

  return (
    <>
      {/* Sélecteur de séance */}
      <div className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
        {training.workouts.map((w) => {
          const selected = w.id === workout.id;
          return (
            <button
              key={w.id}
              type="button"
              onClick={() => selectWorkout(w.id)}
              className={cx(
                'relative flex h-10 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-semibold transition',
                selected ? 'border-accent bg-accent text-on-accent' : 'border-line bg-surface text-fg hover:bg-surface-2',
              )}
            >
              {w.name}
              {w.id === plannedId && (
                <span className={cx('rounded-full px-1.5 text-[10px] font-bold uppercase', selected ? 'bg-on-accent/15' : 'bg-accent/15 text-accent-strong')}>Auj.</span>
              )}
              {active?.workoutId === w.id && <span className="h-2 w-2 rounded-full bg-blue" aria-label="en cours" />}
            </button>
          );
        })}
      </div>

      {activeOther && (
        <button type="button" onClick={() => selectWorkout(activeOther.id)} className="text-left">
          <Card className="flex items-center gap-3 border-blue/40 bg-blue/5 py-3">
            <Play size={18} className="text-blue" />
            <p className="flex-1 text-sm">
              <span className="font-semibold">{activeOther.name}</span> est en cours. Toucher pour la reprendre.
            </p>
          </Card>
        </button>
      )}

      {/* En-tête de séance */}
      <Card>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="truncate text-2xl font-bold">{workout.name}</h2>
            {workout.focus && <p className="text-sm text-muted">{workout.focus}</p>}
            <p className="mt-1 flex items-center gap-1.5 text-xs text-muted">
              <CalendarDays size={13} />
              {WEEK_ORDER.filter((d) => training.schedule[d] === workout.id)
                .map((d) => WEEKDAYS_SHORT_FR[d])
                .join(', ') || 'Non planifiée dans la semaine'}
            </p>
          </div>
          {isActive ? (
            <Badge tone="blue" className="shrink-0">
              <Clock size={12} /> {elapsedMin} min
            </Badge>
          ) : (
            <Badge className="shrink-0">Non démarrée</Badge>
          )}
        </div>
        {workoutMuscles.primary.length > 0 && (
          <div className="mt-3 flex items-center gap-3 rounded-xl bg-surface-2/60 p-2">
            <MuscleMap primary={workoutMuscles.primary} secondary={workoutMuscles.secondary} height={84} />
            <p className="text-xs leading-relaxed text-muted">
              <span className="block font-semibold uppercase tracking-wide">Muscles de la séance</span>
              {workoutMuscles.primary.map((m) => MUSCLE_LABELS[m]).join(', ')}
            </p>
          </div>
        )}
        {isActive ? (
          <div className="mt-3">
            <div className="mb-1.5 flex justify-between text-xs text-muted">
              <span>Progression</span>
              <span className="tabular">
                {doneSets}/{totalSets} séries
              </span>
            </div>
            <ProgressBar value={totalSets ? doneSets / totalSets : 0} />
            <Button variant="blue" block className="mt-3" icon={<Maximize2 size={18} />} onClick={() => setGuided(true)}>
              Mode guidé
            </Button>
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-2 gap-2">
            <Button variant="primary" icon={<Play size={18} />} onClick={ensureSession} disabled={!workout.exercises.length}>
              Démarrer
            </Button>
            <Button
              variant="blue"
              icon={<Maximize2 size={18} />}
              disabled={!workout.exercises.length}
              onClick={async () => {
                if (await ensureSession()) setGuided(true);
              }}
            >
              Mode guidé
            </Button>
          </div>
        )}
      </Card>
      {guided && isActive && (
        <GuidedSession
          workoutName={workout.name}
          exercises={effective}
          last={lastByExercise}
          ensureSession={ensureSession}
          onClose={() => setGuided(false)}
          onFinish={async () => {
            await finish();
            if (!useAppStore.getState().session.active) setGuided(false);
          }}
        />
      )}

      {workout.exercises.length === 0 && (
        <EmptyState icon={<ListChecks size={28} />} title="Cette séance n'a pas encore d'exercice">
          <Button className="mt-2" icon={<Plus size={16} />} onClick={onEditProgram}>
            Ajouter des exercices
          </Button>
        </EmptyState>
      )}

      {effective.map((ex, i) => (
        <ExerciseLogger
          key={ex.id}
          workoutId={workout.id}
          exercise={ex}
          original={workout.exercises[i]}
          substituted={!!subs[ex.id]}
          index={i}
          entries={isActive ? active!.entries[ex.id] : undefined}
          last={lastByExercise.get(ex.id) ?? null}
          ensureSession={ensureSession}
          isLastExercise={i === workout.exercises.length - 1}
        />
      ))}

      {isActive && (
        <Card>
          <label htmlFor="session-note" className="mb-2 block text-sm font-semibold uppercase tracking-wider text-muted">
            Note de séance
          </label>
          <Textarea
            id="session-note"
            rows={2}
            placeholder="Ressenti, forme, salle bondée, douleur…"
            value={active!.note ?? ''}
            onChange={(e) => setSessionNote(e.target.value)}
          />
          <Button variant="primary" size="lg" block className="mt-4" icon={<Flag size={20} />} onClick={finish}>
            Terminer la séance
          </Button>
          <Button variant="ghost" block className="mt-2 text-muted" icon={<Trash2 size={16} />} onClick={abandon}>
            Abandonner
          </Button>
        </Card>
      )}

      <SessionSummary log={summary} onClose={() => setSummary(null)} />
    </>
  );
}

/** Bilan affiché après « Terminer la séance », avec détection des records. */
function SessionSummary({ log, onClose }: { log: WorkoutLog | null; onClose: () => void }) {
  const history = useAppStore((s) => s.logs.workouts);
  const records = useMemo(() => {
    if (!log) return [];
    const before = history.filter((w) => w.id !== log.id && w.completedAt < log.completedAt);
    const out: { name: string; weight: number }[] = [];
    for (const e of log.exercises) {
      const weights = effectiveSets(e.sets).map((s) => s.weight).filter((w): w is number => w !== null);
      if (!weights.length) continue;
      const max = Math.max(...weights);
      const key = normalizeName(e.name);
      let prevMax = -Infinity;
      let seen = false;
      for (const w of before) {
        for (const pe of w.exercises) {
          if (normalizeName(pe.name) !== key) continue;
          for (const s of effectiveSets(pe.sets)) {
            if (s.weight !== null) {
              seen = true;
              prevMax = Math.max(prevMax, s.weight);
            }
          }
        }
      }
      if (seen && max > prevMax) out.push({ name: e.name, weight: max });
    }
    return out;
  }, [log, history]);

  if (!log) return null;
  return (
    <Modal
      open
      onClose={onClose}
      title="Séance enregistrée 💪"
      footer={
        <Button variant="primary" block onClick={onClose}>
          Fermer
        </Button>
      }
    >
      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="rounded-2xl bg-surface-2 p-3">
          <p className="tabular text-2xl font-bold">{log.durationMin ?? '—'}</p>
          <p className="text-xs text-muted">minutes</p>
        </div>
        <div className="rounded-2xl bg-surface-2 p-3">
          <p className="tabular text-2xl font-bold">{countDoneSets(log)}</p>
          <p className="text-xs text-muted">séries</p>
        </div>
        <div className="rounded-2xl bg-surface-2 p-3">
          <p className="tabular text-2xl font-bold">{formatNumber(workoutVolume(log) / 1000, 1)} t</p>
          <p className="text-xs text-muted">volume</p>
        </div>
      </div>
      {records.length > 0 && (
        <div className="mt-4 rounded-2xl border border-warning/40 bg-warning/10 p-3">
          <p className="mb-1 flex items-center gap-2 font-semibold text-warning">
            <Trophy size={18} /> Nouveau{records.length > 1 ? 'x' : ''} record{records.length > 1 ? 's' : ''} de charge
          </p>
          <ul className="text-sm">
            {records.map((r) => (
              <li key={r.name}>
                {r.name} : <span className="font-semibold">{formatNumber(r.weight, 2)} kg</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <p className="mt-4 flex items-center gap-2 text-sm text-muted">
        <CheckCheck size={16} className="text-accent" />
        Retrouvez cette séance dans Progression › Journal.
      </p>
    </Modal>
  );
}
