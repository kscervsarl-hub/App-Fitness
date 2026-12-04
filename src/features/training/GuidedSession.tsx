import { Check, ChevronLeft, ChevronRight, Flag, Minus, Plus, SkipForward, Timer, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { MuscleMap } from '../../components/MuscleMap';
import { NumberCell } from '../../components/NumberCell';
import { Button, cx, ProgressBar } from '../../components/ui';
import { exerciseMuscles } from '../../lib/exerciseLibrary';
import { summarizeSets, type LastPerformance } from '../../lib/history';
import { isTimed, suggestProgression, weightIncrement } from '../../lib/progression';
import type { Exercise, SetLog } from '../../lib/types';
import { formatClock, formatNumber, formatRest } from '../../lib/utils';
import { useAppStore } from '../../store/useAppStore';
import { useTimer } from '../../store/useTimer';

interface Props {
  workoutName: string;
  /** Exercices affichés (avec les remplacements de la séance). */
  exercises: Exercise[];
  last: Map<string, LastPerformance | null>;
  ensureSession: () => Promise<boolean>;
  onFinish: () => void;
  onClose: () => void;
}

const EMPTY: SetLog = { weight: null, reps: null, done: false };

/** Séance guidée : un exercice à la fois, gros boutons, repos intégré. */
export function GuidedSession({ workoutName, exercises, last, ensureSession, onFinish, onClose }: Props) {
  const entries = useAppStore((s) => s.session.active?.entries) ?? {};
  const updateSet = useAppStore((s) => s.updateSet);
  const addSet = useAppStore((s) => s.addSet);
  const autoRest = useAppStore((s) => s.settings.autoRestTimer);
  const timer = useTimer();

  const rowsOf = (ex: Exercise): SetLog[] => {
    const e = entries[ex.id] ?? [];
    return Array.from({ length: Math.max(ex.sets, e.length) }, (_, i) => e[i] ?? EMPTY);
  };
  const firstOpen = () => {
    const i = exercises.findIndex((ex) => rowsOf(ex).some((r) => !r.done));
    return i < 0 ? exercises.length - 1 : i;
  };
  const [exIdx, setExIdx] = useState(firstOpen);
  const ex = exercises[exIdx];
  const rows = rowsOf(ex);
  const nextOpenSet = rows.findIndex((r) => !r.done);
  const [setIdx, setSetIdx] = useState(nextOpenSet < 0 ? rows.length - 1 : nextOpenSet);

  const lp = last.get(ex.id) ?? null;
  const suggestion = useMemo(() => suggestProgression(ex, lp), [ex, lp]);
  const muscles = useMemo(() => exerciseMuscles(ex), [ex]);
  const timed = isTimed(ex);

  // Valeurs proposées : saisie existante, sinon série précédente de la séance,
  // sinon objectif du jour, sinon dernière fois.
  const proposal = (i: number) => {
    const r = rows[i] ?? EMPTY;
    const before = [...rows.slice(0, i)].reverse().find((x) => x.done);
    const prev = lp?.sets[Math.min(i, (lp?.sets.length ?? 1) - 1)];
    return {
      weight: r.weight ?? before?.weight ?? (suggestion ? suggestion.weight : (prev?.weight ?? null)),
      reps: r.reps ?? before?.reps ?? suggestion?.reps ?? prev?.reps ?? ex.repsMin,
    };
  };
  const [weight, setWeight] = useState<number | null>(proposal(setIdx).weight);
  const [reps, setReps] = useState<number>(proposal(setIdx).reps);
  useEffect(() => {
    const p = proposal(setIdx);
    setWeight(p.weight);
    setReps(p.reps);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exIdx, setIdx]);

  const goTo = (i: number) => {
    const target = Math.max(0, Math.min(exercises.length - 1, i));
    setExIdx(target);
    const r = rowsOf(exercises[target]);
    const open = r.findIndex((x) => !x.done);
    setSetIdx(open < 0 ? r.length - 1 : open);
  };

  const totalSets = exercises.reduce((n, e) => n + rowsOf(e).length, 0);
  const doneSets = exercises.reduce((n, e) => n + rowsOf(e).filter((r) => r.done).length, 0);
  const allDone = doneSets >= totalSets && totalSets > 0;
  const exerciseDone = rows.every((r) => r.done);

  const validate = async () => {
    if (!(await ensureSession())) return;
    updateSet(ex.id, setIdx, { weight, reps, done: true }, ex.sets);
    const nextInEx = rows.findIndex((r, i) => i !== setIdx && !r.done);
    const isLastOverall = doneSets + 1 >= totalSets;
    if (autoRest && !isLastOverall) timer.start(ex.restSec, `Repos · ${ex.name}`);
    if (nextInEx >= 0) setSetIdx(nextInEx);
    else if (exIdx < exercises.length - 1) goTo(exIdx + 1);
  };

  // Le reste de l'app devient inactif (clavier, lecteurs d'écran) pendant le mode guidé.
  useEffect(() => {
    const root = document.getElementById('root');
    root?.setAttribute('inert', '');
    return () => root?.removeAttribute('inert');
  }, []);

  const wStep = weight !== null ? weightIncrement(weight) : 2.5;
  const resting = timer.status === 'running' || timer.status === 'paused';

  return createPortal(
    <div className="fixed inset-0 z-50 flex flex-col bg-bg" role="dialog" aria-modal="true" aria-label={`Séance guidée : ${workoutName}`}>
      {/* En-tête */}
      <div className="pt-safe border-b border-line/60">
        <div className="mx-auto flex max-w-2xl items-center gap-3 px-4 py-3">
          <button type="button" onClick={onClose} className="flex h-10 w-10 items-center justify-center rounded-xl text-muted hover:bg-surface-2" aria-label="Quitter le mode guidé">
            <X size={22} />
          </button>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">{workoutName}</p>
            <p className="tabular text-xs text-muted">
              Exercice {exIdx + 1}/{exercises.length} · {doneSets}/{totalSets} séries
            </p>
          </div>
        </div>
        <ProgressBar value={totalSets ? doneSets / totalSets : 0} className="h-1 rounded-none" />
      </div>

      <div className="flex-1 overflow-y-auto">
        <div className="mx-auto flex max-w-2xl flex-col gap-4 px-4 py-4">
          {/* Exercice */}
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1">
              <h2 className="text-2xl font-bold leading-tight">{ex.name}</h2>
              <p className="mt-1 text-sm text-muted">
                {ex.sets} × {ex.repsMin === ex.repsMax ? ex.repsMin : `${ex.repsMin}–${ex.repsMax}`} {timed ? 's' : 'reps'} · repos {formatRest(ex.restSec)}
              </p>
              {lp && <p className="mt-1 text-sm">Dernière fois : <span className="font-semibold">{summarizeSets(lp.sets)}</span></p>}
              {suggestion && <p className="mt-1 text-sm text-accent-strong">🎯 {suggestion.message}</p>}
            </div>
            <MuscleMap primary={muscles.primary} secondary={muscles.secondary} height={84} className="shrink-0" />
          </div>

          {/* Séries de l'exercice */}
          <div className="flex flex-wrap gap-2" role="tablist" aria-label="Séries">
            {rows.map((r, i) => (
              <button
                key={i}
                type="button"
                role="tab"
                aria-selected={i === setIdx}
                onClick={() => setSetIdx(i)}
                className={cx(
                  'tabular flex h-12 min-w-16 flex-col items-center justify-center rounded-xl border px-2 text-xs transition',
                  i === setIdx ? 'border-accent ring-1 ring-accent' : 'border-line',
                  r.done ? 'bg-accent/15' : 'bg-surface',
                )}
              >
                <span className="font-semibold">Série {i + 1}</span>
                <span className="text-muted">{r.done ? `${r.weight === null ? 'PDC' : formatNumber(r.weight, 2)} × ${r.reps ?? '?'}` : '—'}</span>
              </button>
            ))}
            <button
              type="button"
              onClick={async () => (await ensureSession()) && addSet(ex.id, ex.sets)}
              className="flex h-12 w-12 items-center justify-center rounded-xl border border-dashed border-line text-muted hover:text-fg"
              aria-label="Ajouter une série"
            >
              <Plus size={18} />
            </button>
          </div>

          {resting ? (
            <RestPanel />
          ) : (
            <>
              {/* Saisie de la série */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {!timed && (
                  <Stepper
                    label="Charge"
                    unit="kg"
                    value={weight}
                    decimals={2}
                    placeholder="—"
                    onChange={setWeight}
                    onMinus={() => setWeight(weight === null ? null : Math.max(0, Math.round((weight - wStep) * 4) / 4))}
                    onPlus={() => setWeight(Math.round(((weight ?? 0) + wStep) * 4) / 4)}
                  />
                )}
                <Stepper
                  label={timed ? 'Durée' : 'Répétitions'}
                  unit={timed ? 's' : 'reps'}
                  value={reps}
                  decimals={0}
                  onChange={(v) => setReps(Math.max(0, Math.round(v ?? 0)))}
                  onMinus={() => setReps(Math.max(0, reps - (timed ? 5 : 1)))}
                  onPlus={() => setReps(reps + (timed ? 5 : 1))}
                />
              </div>
              <Button variant="primary" size="lg" block className="h-16 text-xl" icon={<Check size={26} strokeWidth={3} />} onClick={validate}>
                {rows[setIdx]?.done ? 'Mettre à jour la série' : `Valider la série ${setIdx + 1}`}
              </Button>
              {exerciseDone && !allDone && <p className="text-center text-sm font-medium text-accent-strong">Exercice terminé ✓ Passez au suivant.</p>}
            </>
          )}
        </div>
      </div>

      {/* Pied : navigation et fin de séance */}
      <div className="border-t border-line/60 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3">
        <div className="mx-auto flex max-w-2xl gap-2 px-4">
          <Button icon={<ChevronLeft size={18} />} onClick={() => goTo(exIdx - 1)} disabled={exIdx === 0} aria-label="Exercice précédent">
            Préc.
          </Button>
          {allDone ? (
            <Button variant="primary" block icon={<Flag size={18} />} onClick={onFinish}>
              Terminer la séance
            </Button>
          ) : (
            <Button block variant="ghost" className="text-muted" icon={<Flag size={16} />} onClick={onFinish}>
              Terminer
            </Button>
          )}
          <Button onClick={() => goTo(exIdx + 1)} disabled={exIdx === exercises.length - 1} aria-label="Exercice suivant">
            Suiv. <ChevronRight size={18} />
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

/** Valeur modifiable au clavier (toucher le nombre) et ajustable avec −/+. */
function Stepper({
  label,
  unit,
  value,
  decimals,
  placeholder,
  onChange,
  onMinus,
  onPlus,
}: {
  label: string;
  unit: string;
  value: number | null;
  decimals: number;
  placeholder?: string;
  onChange: (v: number | null) => void;
  onMinus: () => void;
  onPlus: () => void;
}) {
  return (
    <div className="rounded-2xl border border-line bg-surface p-3">
      <p className="mb-2 text-center text-sm font-medium text-muted">
        {label} <span className="text-xs">({unit})</span>
      </p>
      <div className="flex items-center justify-between gap-2">
        <button type="button" onClick={onMinus} className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-surface-2 active:scale-95" aria-label={`Diminuer ${label.toLowerCase()}`}>
          <Minus size={24} />
        </button>
        <NumberCell
          value={value}
          onCommit={onChange}
          decimals={decimals}
          placeholder={placeholder}
          inputMode={decimals ? 'decimal' : 'numeric'}
          aria-label={`${label} (${unit})`}
          className="h-14! border-transparent! bg-transparent! text-4xl! font-bold focus:bg-surface-2!"
        />
        <button type="button" onClick={onPlus} className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-accent/15 text-accent-strong active:scale-95" aria-label={`Augmenter ${label.toLowerCase()}`}>
          <Plus size={24} />
        </button>
      </div>
    </div>
  );
}

function RestPanel() {
  const { status, remainingMs, durationSec, adjust, pause, resume, stop } = useTimer();
  const remaining = Math.ceil(remainingMs / 1000);
  const progress = durationSec ? 1 - remainingMs / (durationSec * 1000) : 0;
  return (
    <div className="flex flex-col items-center gap-4 rounded-3xl border border-blue/30 bg-blue/5 p-6" role="timer" aria-live="off">
      <p className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-blue-strong">
        <Timer size={16} /> Repos
      </p>
      <p className="tabular text-7xl font-bold">{formatClock(remaining)}</p>
      <ProgressBar value={progress} color="var(--blue)" className="h-2 w-full" />
      <div className="grid w-full grid-cols-4 gap-2">
        <Button onClick={() => adjust(-15)}>−15</Button>
        <Button onClick={() => adjust(15)}>+15</Button>
        <Button onClick={status === 'paused' ? resume : pause}>{status === 'paused' ? 'Repr.' : 'Pause'}</Button>
        <Button variant="blue" icon={<SkipForward size={16} />} onClick={stop} aria-label="Passer le repos">
          Go
        </Button>
      </div>
    </div>
  );
}
