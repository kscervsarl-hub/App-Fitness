import { ArrowDown, ArrowUp, Copy, Pencil, Plus, Sparkles, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { confirm } from '../../components/Confirm';
import { NumberCell } from '../../components/NumberCell';
import { Button, Card, Field, IconButton, Input, Modal, SectionTitle, Select, Textarea } from '../../components/ui';
import type { Exercise, Weekday } from '../../lib/types';
import { formatRest, WEEKDAYS_FR, WEEK_ORDER } from '../../lib/utils';
import { useAppStore } from '../../store/useAppStore';
import { toast } from '../../store/useToast';
import { AIGenerator } from '../ai/AIGenerator';

export function ProgramEditor() {
  const training = useAppStore((s) => s.plans.training);
  const setTrainingName = useAppStore((s) => s.setTrainingName);
  const setSchedule = useAppStore((s) => s.setSchedule);
  const addWorkout = useAppStore((s) => s.addWorkout);
  const moveWorkout = useAppStore((s) => s.moveWorkout);
  const duplicateWorkout = useAppStore((s) => s.duplicateWorkout);
  const deleteWorkout = useAppStore((s) => s.deleteWorkout);
  const [editing, setEditing] = useState<string | null>(null);
  const [aiOpen, setAiOpen] = useState(false);

  const remove = async (id: string, name: string) => {
    const ok = await confirm({
      title: `Supprimer « ${name} » ?`,
      message: 'La séance est retirée du programme et du planning. Les séances déjà effectuées restent dans votre historique.',
      confirmLabel: 'Supprimer',
      danger: true,
    });
    if (ok) {
      deleteWorkout(id);
      toast(`« ${name} » supprimée du programme.`);
    }
  };

  return (
    <>
      <Button variant="blue" block size="lg" icon={<Sparkles size={20} />} onClick={() => setAiOpen(true)}>
        Générer un programme avec l'IA
      </Button>
      {aiOpen && <AIGenerator kind="training" onClose={() => setAiOpen(false)} />}

      <Card>
        <Field label="Nom du cycle / programme" hint="Ex. : « Hypertrophie — bloc 2 ». Il est enregistré avec chaque séance terminée.">
          {(id) => <Input id={id} value={training.name} onChange={(e) => setTrainingName(e.target.value)} />}
        </Field>
      </Card>

      <Card>
        <SectionTitle>Planning hebdomadaire</SectionTitle>
        <div className="flex flex-col gap-2">
          {WEEK_ORDER.map((d) => (
            <div key={d} className="flex items-center gap-3">
              <span className="w-24 shrink-0 text-sm font-medium">{WEEKDAYS_FR[d]}</span>
              <Select
                aria-label={`Séance du ${WEEKDAYS_FR[d]}`}
                value={training.schedule[d as Weekday] ?? ''}
                onChange={(e) => setSchedule(d as Weekday, e.target.value || null)}
                className="h-10"
              >
                <option value="">Repos</option>
                {training.workouts.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </Select>
            </div>
          ))}
        </div>
      </Card>

      <div>
        <SectionTitle
          action={
            <Button size="sm" variant="primary" icon={<Plus size={16} />} onClick={() => setEditing(addWorkout())}>
              Séance
            </Button>
          }
        >
          Séances ({training.workouts.length})
        </SectionTitle>
        <div className="flex flex-col gap-2">
          {training.workouts.map((w, i) => (
            <Card key={w.id} className="flex items-center gap-2 py-3">
              <button type="button" className="min-w-0 flex-1 text-left" onClick={() => setEditing(w.id)}>
                <p className="truncate font-semibold">{w.name}</p>
                <p className="truncate text-sm text-muted">
                  {[w.focus, `${w.exercises.length} exercice${w.exercises.length > 1 ? 's' : ''}`].filter(Boolean).join(' · ')}
                </p>
              </button>
              <IconButton label="Monter" onClick={() => moveWorkout(w.id, -1)} disabled={i === 0}>
                <ArrowUp size={18} />
              </IconButton>
              <IconButton label="Descendre" onClick={() => moveWorkout(w.id, 1)} disabled={i === training.workouts.length - 1}>
                <ArrowDown size={18} />
              </IconButton>
              <IconButton label="Modifier" onClick={() => setEditing(w.id)}>
                <Pencil size={18} />
              </IconButton>
            </Card>
          ))}
          {training.workouts.length === 0 && <p className="py-4 text-center text-sm text-muted">Aucune séance. Ajoutez-en une ou importez un plan JSON.</p>}
        </div>
      </div>

      {editing && (
        <WorkoutEditor
          workoutId={editing}
          onClose={() => setEditing(null)}
          onDuplicate={() => {
            const id = duplicateWorkout(editing);
            if (id) {
              setEditing(id);
              toast('Séance dupliquée.');
            }
          }}
          onDelete={async () => {
            const w = training.workouts.find((x) => x.id === editing);
            if (!w) return;
            await remove(w.id, w.name);
            if (!useAppStore.getState().plans.training.workouts.some((x) => x.id === w.id)) setEditing(null);
          }}
        />
      )}
    </>
  );
}

function WorkoutEditor({
  workoutId,
  onClose,
  onDuplicate,
  onDelete,
}: {
  workoutId: string;
  onClose: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
}) {
  const workout = useAppStore((s) => s.plans.training.workouts.find((w) => w.id === workoutId));
  const updateWorkout = useAppStore((s) => s.updateWorkout);
  const addExercise = useAppStore((s) => s.addExercise);
  const [openEx, setOpenEx] = useState<string | null>(null);
  if (!workout) return null;

  return (
    <Modal
      open
      onClose={onClose}
      title="Modifier la séance"
      size="lg"
      footer={
        <div className="flex gap-2">
          <IconButton label="Supprimer la séance" tone="danger" onClick={onDelete}>
            <Trash2 size={18} />
          </IconButton>
          <IconButton label="Dupliquer la séance" onClick={onDuplicate}>
            <Copy size={18} />
          </IconButton>
          <Button variant="primary" block onClick={onClose}>
            Terminé
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-3">
        <Field label="Nom">{(id) => <Input id={id} value={workout.name} onChange={(e) => updateWorkout(workout.id, { name: e.target.value })} />}</Field>
        <Field label="Objectif / description (optionnel)">
          {(id) => (
            <Input id={id} value={workout.focus ?? ''} placeholder="Ex. : Haut du corps — force" onChange={(e) => updateWorkout(workout.id, { focus: e.target.value || undefined })} />
          )}
        </Field>
      </div>

      <SectionTitle className="mt-5">Exercices ({workout.exercises.length})</SectionTitle>
      <div className="flex flex-col gap-2">
        {workout.exercises.map((ex, i) => (
          <ExerciseRow
            key={ex.id}
            workoutId={workout.id}
            exercise={ex}
            index={i}
            count={workout.exercises.length}
            open={openEx === ex.id}
            onToggle={() => setOpenEx(openEx === ex.id ? null : ex.id)}
          />
        ))}
      </div>
      <Button
        block
        className="mt-3 border-dashed"
        icon={<Plus size={18} />}
        onClick={() => {
          const id = addExercise(workout.id);
          setOpenEx(id);
        }}
      >
        Ajouter un exercice
      </Button>
      <p className="mt-3 text-xs text-muted">
        Astuce : gardez exactement le même nom d’exercice d’un cycle à l’autre pour conserver le lien avec l’historique des charges.
      </p>
    </Modal>
  );
}

function ExerciseRow({
  workoutId,
  exercise: ex,
  index,
  count,
  open,
  onToggle,
}: {
  workoutId: string;
  exercise: Exercise;
  index: number;
  count: number;
  open: boolean;
  onToggle: () => void;
}) {
  const updateExercise = useAppStore((s) => s.updateExercise);
  const moveExercise = useAppStore((s) => s.moveExercise);
  const deleteExercise = useAppStore((s) => s.deleteExercise);
  const up = (patch: Partial<Exercise>) => updateExercise(workoutId, ex.id, patch);

  return (
    <div className="rounded-2xl border border-line bg-surface-2/60">
      <div className="flex items-center gap-1 p-2">
        <button type="button" onClick={onToggle} className="min-w-0 flex-1 px-2 text-left" aria-expanded={open}>
          <p className="truncate font-medium">
            <span className="tabular mr-1.5 text-muted">{index + 1}.</span>
            {ex.name || 'Sans nom'}
          </p>
          <p className="text-xs text-muted">
            {ex.sets} × {ex.repsMin === ex.repsMax ? ex.repsMin : `${ex.repsMin}–${ex.repsMax}`} · repos {formatRest(ex.restSec)}
          </p>
        </button>
        <IconButton label="Monter l'exercice" onClick={() => moveExercise(workoutId, ex.id, -1)} disabled={index === 0}>
          <ArrowUp size={17} />
        </IconButton>
        <IconButton label="Descendre l'exercice" onClick={() => moveExercise(workoutId, ex.id, 1)} disabled={index === count - 1}>
          <ArrowDown size={17} />
        </IconButton>
        <IconButton label="Modifier l'exercice" onClick={onToggle}>
          <Pencil size={17} />
        </IconButton>
      </div>
      {open && (
        <div className="animate-fade flex flex-col gap-3 border-t border-line p-3">
          <Field label="Nom de l'exercice">{(id) => <Input id={id} value={ex.name} onChange={(e) => up({ name: e.target.value })} />}</Field>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Field label="Séries">
              {(id) => <IntInput id={id} value={ex.sets} min={1} max={20} onCommit={(v) => up({ sets: v })} />}
            </Field>
            <Field label="Reps min">
              {(id) => <IntInput id={id} value={ex.repsMin} min={1} max={1000} onCommit={(v) => up({ repsMin: v, repsMax: Math.max(v, ex.repsMax) })} />}
            </Field>
            <Field label="Reps max">
              {(id) => <IntInput id={id} value={ex.repsMax} min={1} max={1000} onCommit={(v) => up({ repsMax: v, repsMin: Math.min(v, ex.repsMin) })} />}
            </Field>
            <Field label="Repos (s)">
              {(id) => <IntInput id={id} value={ex.restSec} min={0} max={3600} onCommit={(v) => up({ restSec: v })} />}
            </Field>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {[60, 90, 120, 150, 180].map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => up({ restSec: s })}
                className={`rounded-full px-2.5 py-1 text-xs font-medium transition ${ex.restSec === s ? 'bg-blue text-white' : 'bg-surface-3 text-muted hover:text-fg'}`}
              >
                {formatRest(s)}
              </button>
            ))}
          </div>
          <Field label="Notes techniques">
            {(id) => <Textarea id={id} rows={2} value={ex.notes ?? ''} placeholder="Ex. : régler le banc au cran 3" onChange={(e) => up({ notes: e.target.value || undefined })} />}
          </Field>
          <Button
            variant="danger"
            size="sm"
            icon={<Trash2 size={16} />}
            onClick={async () => {
              const ok = await confirm({
                title: `Supprimer « ${ex.name} » ?`,
                message: 'L’exercice est retiré de la séance. Son historique de charges est conservé.',
                confirmLabel: 'Supprimer',
                danger: true,
              });
              if (ok) deleteExercise(workoutId, ex.id);
            }}
          >
            Supprimer l'exercice
          </Button>
        </div>
      )}
    </div>
  );
}

/** Entier borné : un champ vidé pendant la frappe garde l'ancienne valeur. */
function IntInput({ id, value, min, max, onCommit }: { id: string; value: number; min: number; max: number; onCommit: (v: number) => void }) {
  return (
    <NumberCell
      id={id}
      value={value}
      decimals={0}
      inputMode="numeric"
      className="px-3 text-left font-normal"
      onCommit={(v) => {
        if (v === null) return;
        const n = Math.min(max, Math.max(min, Math.round(v)));
        if (n !== value) onCommit(n);
      }}
    />
  );
}
