import { CirclePlay, Flame, History, NotebookPen, Plus, Shuffle, Target, Timer, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { NumberCell } from '../../components/NumberCell';
import { Badge, Card, CheckCircle, cx, Textarea } from '../../components/ui';
import { summarizeSets, type LastPerformance } from '../../lib/history';
import type { Exercise, SetLog } from '../../lib/types';
import { isTimed, suggestProgression } from '../../lib/progression';
import { ReplaceExercise } from './ReplaceExercise';
import { WarmupModal } from './WarmupModal';
import { MuscleMap } from '../../components/MuscleMap';
import { exerciseMuscles } from '../../lib/exerciseLibrary';
import { ExerciseInfo } from './ExerciseInfo';
import { formatNumber, formatRest, relativeDay } from '../../lib/utils';
import { useAppStore } from '../../store/useAppStore';
import { useTimer } from '../../store/useTimer';

interface Props {
  workoutId: string;
  /** Exercice affiché (éventuellement remplacé pour cette séance). */
  exercise: Exercise;
  /** Exercice d'origine du programme. */
  original: Exercise;
  /** Vrai si l'exercice est remplacé pour cette séance seulement. */
  substituted: boolean;
  index: number;
  entries: SetLog[] | undefined;
  last: LastPerformance | null;
  /** Garantit qu'une séance est active pour cette séance-type avant toute saisie. */
  ensureSession: () => Promise<boolean>;
  /** Vrai pour le tout dernier exercice de la séance (pas de minuteur après la dernière série). */
  isLastExercise: boolean;
}

const ACTION =
  'inline-flex h-8 items-center justify-center gap-1 rounded-lg bg-surface-2 px-1 text-xs font-semibold text-fg transition hover:bg-surface-3 active:scale-95 disabled:pointer-events-none disabled:opacity-35';

export function ExerciseLogger({ workoutId, exercise, original, substituted, index, entries, last, ensureSession, isLastExercise }: Props) {
  const updateSet = useAppStore((s) => s.updateSet);
  const addSet = useAppStore((s) => s.addSet);
  const removeSet = useAppStore((s) => s.removeSet);
  const updateExercise = useAppStore((s) => s.updateExercise);
  const autoRest = useAppStore((s) => s.settings.autoRestTimer);
  const startTimer = useTimer((s) => s.start);
  const [editingNotes, setEditingNotes] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const [replaceOpen, setReplaceOpen] = useState(false);
  const [warmupOpen, setWarmupOpen] = useState(false);
  const substitute = useAppStore((s) => s.substituteInSession);
  const muscles = useMemo(() => exerciseMuscles(exercise), [exercise]);

  const planned = exercise.sets;
  const rowCount = Math.max(planned, entries?.length ?? 0);
  const rows: SetLog[] = Array.from({ length: rowCount }, (_, i) => entries?.[i] ?? { weight: null, reps: null, done: false });
  const doneCount = rows.filter((r) => r.done).length;
  const allDone = doneCount >= rowCount && rowCount > 0;
  const target = exercise.repsMin === exercise.repsMax ? `${exercise.repsMin}` : `${exercise.repsMin}–${exercise.repsMax}`;

  const startRest = () => startTimer(exercise.restSec, `Repos · ${exercise.name}`);

  const patch = async (i: number, p: Partial<SetLog>) => {
    if (!(await ensureSession())) return;
    updateSet(exercise.id, i, p, planned);
  };

  // Objectif du jour (surcharge progressive) : sert d'indication et de préremplissage.
  const suggestion = useMemo(() => suggestProgression(exercise, last), [exercise, last]);
  const targetFor = (i: number) => {
    const prev = last?.sets[Math.min(i, (last?.sets.length ?? 1) - 1)];
    return {
      weight: suggestion ? suggestion.weight : (prev?.weight ?? null),
      reps: suggestion?.reps ?? prev?.reps ?? null,
    };
  };

  const toggleDone = async (i: number) => {
    if (!(await ensureSession())) return;
    const row = rows[i];
    const nowDone = !row.done;
    const t = targetFor(i);
    const p: Partial<SetLog> = { done: nowDone };
    // Valider une série vide reprend les valeurs affichées en gris (objectif du jour, sinon dernière fois).
    if (nowDone && row.weight === null && t.weight !== null) p.weight = t.weight;
    if (nowDone && row.reps === null) p.reps = t.reps ?? exercise.repsMin;
    updateSet(exercise.id, i, p, planned);
    const isFinalSet = isLastExercise && rows.every((r, j) => j === i || r.done);
    if (nowDone && autoRest && !isFinalSet) startRest();
  };

  return (
    <Card className={cx('transition', allDone && 'border-accent/50')}>
      <div className="flex items-start gap-3">
        <span className={cx('tabular flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-sm font-bold', allDone ? 'bg-accent text-on-accent' : 'bg-surface-2 text-muted')}>
          {index + 1}
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="text-lg font-semibold leading-snug">{exercise.name}</h3>
          {substituted && (
            <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-muted">
              <span>
                <Shuffle size={11} className="mr-1 inline" />
                Remplace {original.name} pour cette séance
              </span>
              <button type="button" className="font-medium text-blue-strong underline" onClick={() => substitute(original.id, null)}>
                Annuler
              </button>
            </p>
          )}
          <div className="mt-1 flex flex-wrap items-center gap-1.5">
            <Badge>
              {exercise.sets} × {target} reps
            </Badge>
            <button
              type="button"
              onClick={startRest}
              className="inline-flex items-center gap-1 rounded-full bg-blue/15 px-2 py-0.5 text-xs font-semibold text-blue-strong transition hover:bg-blue/25 active:scale-95"
              title="Lancer le minuteur de repos"
            >
              <Timer size={13} /> Repos {formatRest(exercise.restSec)}
            </button>

            {doneCount > 0 && (
              <Badge tone="accent">
                {doneCount}/{rowCount}
              </Badge>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={() => setInfoOpen(true)}
          className="-mr-1 -mt-1 shrink-0 rounded-xl p-1 transition hover:bg-surface-2"
          aria-label={`Muscles et technique : ${exercise.name}`}
        >
          <MuscleMap primary={muscles.primary} secondary={muscles.secondary} height={58} />
        </button>
      </div>
      {/* Actions de l'exercice : une seule ligne, pleine largeur */}
      <div className="mt-2 grid grid-cols-3 gap-1.5">
        <button type="button" onClick={() => setInfoOpen(true)} className={ACTION}>
          <CirclePlay size={14} /> Technique
        </button>
        <button type="button" onClick={() => setWarmupOpen(true)} className={ACTION} disabled={isTimed(exercise)}>
          <Flame size={14} /> Échauff.
        </button>
        <button type="button" onClick={() => setReplaceOpen(true)} className={ACTION}>
          <Shuffle size={14} /> Remplacer
        </button>
      </div>
      {infoOpen && <ExerciseInfo exercise={exercise} workoutId={substituted ? undefined : workoutId} onClose={() => setInfoOpen(false)} />}
      {replaceOpen && (
        <ReplaceExercise
          workoutId={workoutId}
          exercise={original}
          substitutedName={substituted ? exercise.name : undefined}
          allowSession
          ensureSession={ensureSession}
          onClose={() => setReplaceOpen(false)}
        />
      )}
      {warmupOpen && (
        <WarmupModal
          exerciseName={exercise.name}
          initialWeight={targetFor(0).weight ?? last?.sets.reduce<number | null>((m, x) => (x.weight !== null && (m === null || x.weight > m) ? x.weight : m), null) ?? null}
          onClose={() => setWarmupOpen(false)}
        />
      )}

      {/* Historique intelligent */}
      <div className="mt-3 flex items-start gap-2 rounded-xl bg-surface-2 px-3 py-2 text-sm">
        <History size={16} className="mt-0.5 shrink-0 text-accent-strong" />
        {last ? (
          <p>
            <span className="text-muted">Dernière fois : </span>
            <span className="font-semibold">{summarizeSets(last.sets)}</span>
            <span className="text-muted"> · {relativeDay(last.date)}</span>
          </p>
        ) : (
          <p className="text-muted">Première fois — aucun historique pour cet exercice.</p>
        )}
      </div>
      {suggestion && (
        <div className="mt-1.5 flex items-start gap-2 rounded-xl border border-accent/25 bg-accent/8 px-3 py-2 text-sm">
          <Target size={16} className="mt-0.5 shrink-0 text-accent-strong" />
          <p>
            <span className="font-semibold text-accent-strong">Objectif : </span>
            {suggestion.message}
          </p>
        </div>
      )}

      {/* Notes techniques (persistantes, liées au plan) */}
      {substituted ? null : editingNotes ? (
        <div className="mt-2">
          <Textarea
            autoFocus
            rows={2}
            className="min-h-0 text-sm"
            placeholder="Ex. : régler le banc au cran 3, prise serrée…"
            value={exercise.notes ?? ''}
            onChange={(e) => updateExercise(workoutId, exercise.id, { notes: e.target.value })}
            onBlur={() => setEditingNotes(false)}
          />
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setEditingNotes(true)}
          className="mt-2 flex w-full items-start gap-2 rounded-xl px-3 py-1.5 text-left text-sm text-muted transition hover:bg-surface-2"
        >
          <NotebookPen size={15} className="mt-0.5 shrink-0" />
          <span className={cx(exercise.notes ? 'text-fg/85' : 'italic')}>{exercise.notes || 'Ajouter une note technique…'}</span>
        </button>
      )}

      {/* Séries */}
      <div className="mt-3">
        <div className="grid grid-cols-[2rem_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_2.75rem] items-center gap-2 px-0.5 pb-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted">
          <span className="text-center">Série</span>
          <span className="text-center">Précéd.</span>
          <span className="text-center">kg</span>
          <span className="text-center">Reps</span>
          <span className="text-center">✓</span>
        </div>
        <div className="flex flex-col gap-1.5">
          {rows.map((row, i) => {
            const prev = last?.sets[i];
            const extra = i >= planned;
            return (
              <div
                key={i}
                className={cx(
                  'grid grid-cols-[2rem_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_2.75rem] items-center gap-2 rounded-xl p-0.5 transition',
                  row.done && 'bg-accent/10',
                )}
              >
                {extra ? (
                  <button
                    type="button"
                    onClick={async () => (await ensureSession()) && removeSet(exercise.id, i, planned)}
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-muted hover:bg-danger/10 hover:text-danger"
                    aria-label={`Supprimer la série ${i + 1}`}
                  >
                    <X size={16} />
                  </button>
                ) : (
                  <span className="tabular text-center text-sm font-semibold text-muted">{i + 1}</span>
                )}
                <span className="tabular truncate text-center text-xs text-muted">
                  {prev ? `${prev.weight === null ? 'PDC' : formatNumber(prev.weight, 2)}×${prev.reps ?? '?'}` : '—'}
                </span>
                <NumberCell
                  aria-label={`Charge série ${i + 1} (kg)`}
                  placeholder={targetFor(i).weight != null ? formatNumber(targetFor(i).weight!, 2) : 'kg'}
                  value={row.weight}
                  onCommit={(v) => patch(i, { weight: v })}
                  className={cx(row.done && 'border-accent/40')}
                />
                <NumberCell
                  aria-label={`Répétitions série ${i + 1}`}
                  placeholder={targetFor(i).reps != null ? String(targetFor(i).reps) : target}
                  value={row.reps}
                  decimals={0}
                  inputMode="numeric"
                  onCommit={(v) => patch(i, { reps: v === null ? null : Math.round(v) })}
                  className={cx(row.done && 'border-accent/40')}
                />
                <div className="flex justify-center">
                  <CheckCircle checked={row.done} onChange={() => toggleDone(i)} label={`Valider la série ${i + 1}`} size="sm" />
                </div>
              </div>
            );
          })}
        </div>
        <button
          type="button"
          onClick={async () => (await ensureSession()) && addSet(exercise.id, planned)}
          className="mt-2 flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-line text-sm text-muted transition hover:border-muted hover:text-fg"
        >
          <Plus size={16} /> Ajouter une série
        </button>
      </div>
    </Card>
  );
}
