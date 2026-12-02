import { Shuffle, Undo2 } from 'lucide-react';
import { useState } from 'react';
import { MuscleMap } from '../../components/MuscleMap';
import { Badge, Button, Input, Modal, Segmented } from '../../components/ui';
import { findAlternatives } from '../../lib/exerciseLibrary';
import type { Exercise } from '../../lib/types';
import { useAppStore } from '../../store/useAppStore';
import { toast } from '../../store/useToast';

export type ReplaceScope = 'session' | 'program';

/**
 * Propose des exercices qui travaillent les mêmes muscles.
 * « Cette séance » : remplacement temporaire (le programme ne change pas).
 * « Dans le programme » : l'exercice est renommé pour les prochaines séances.
 */
export function ReplaceExercise({
  workoutId,
  exercise,
  substitutedName,
  allowSession,
  ensureSession,
  onClose,
}: {
  workoutId: string;
  /** Exercice d'origine, tel qu'il est dans le programme. */
  exercise: Exercise;
  /** Nom de remplacement déjà utilisé pour cette séance, s'il y en a un. */
  substitutedName?: string;
  allowSession: boolean;
  ensureSession?: () => Promise<boolean>;
  onClose: () => void;
}) {
  const updateExercise = useAppStore((s) => s.updateExercise);
  const substitute = useAppStore((s) => s.substituteInSession);
  const [scope, setScope] = useState<ReplaceScope>(allowSession ? 'session' : 'program');
  const [custom, setCustom] = useState('');
  const alternatives = findAlternatives(exercise);

  const apply = async (name: string) => {
    const clean = name.trim();
    if (!clean) return;
    if (scope === 'session') {
      if (ensureSession && !(await ensureSession())) return;
      substitute(exercise.id, clean);
      toast(`${clean} remplace ${exercise.name} pour cette séance.`);
    } else {
      // Les réglages propres à l'ancien exercice (muscles, notes, vidéo) ne s'appliquent plus.
      updateExercise(workoutId, exercise.id, { name: clean, muscles: undefined, notes: undefined, videoUrl: undefined });
      toast(`Programme mis à jour : ${clean} remplace ${exercise.name}. L’historique de ${exercise.name} est conservé.`);
    }
    onClose();
  };

  return (
    <Modal open onClose={onClose} title={`Remplacer : ${substitutedName ?? exercise.name}`} size="lg" autoFocus={false}>
      <div className="flex flex-col gap-4">
        {allowSession && (
          <Segmented
            value={scope}
            onChange={setScope}
            options={[
              { value: 'session', label: 'Cette séance' },
              { value: 'program', label: 'Dans le programme' },
            ]}
          />
        )}
        <p className="text-sm text-muted">
          {scope === 'session'
            ? 'Remplacement pour aujourd’hui seulement (machine occupée, matériel absent…). Le programme ne change pas.'
            : 'L’exercice est remplacé pour toutes les prochaines séances. Séries, répétitions et repos sont conservés.'}
        </p>

        {substitutedName && scope === 'session' && (
          <Button
            icon={<Undo2 size={16} />}
            onClick={() => {
              substitute(exercise.id, null);
              toast(`Retour à ${exercise.name}.`);
              onClose();
            }}
          >
            Revenir à {exercise.name}
          </Button>
        )}

        {alternatives.length > 0 ? (
          <div>
            <p className="mb-2 text-sm font-semibold">Mêmes muscles travaillés</p>
            <ul className="flex flex-col divide-y divide-line rounded-2xl border border-line">
              {alternatives.map((a) => (
                <li key={a.entry.key}>
                  <button type="button" onClick={() => apply(a.name)} className="flex w-full items-center gap-3 p-2.5 text-left transition hover:bg-surface-2">
                    <MuscleMap primary={a.entry.primary} secondary={a.entry.secondary} height={52} className="shrink-0" />
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium">{a.name}</span>
                      <Badge className="mt-1">{a.equip}</Badge>
                    </span>
                    <Shuffle size={16} className="shrink-0 text-muted" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <p className="rounded-xl bg-surface-2 px-3 py-2 text-sm text-muted">
            Aucune alternative connue : les muscles de cet exercice ne sont pas renseignés. Indiquez un autre exercice ci-dessous.
          </p>
        )}

        <div>
          <p className="mb-2 text-sm font-semibold">Autre exercice</p>
          <div className="flex gap-2">
            <Input value={custom} onChange={(e) => setCustom(e.target.value)} placeholder="Nom de l’exercice" aria-label="Autre exercice" className="h-10 text-sm" onKeyDown={(e) => e.key === 'Enter' && apply(custom)} />
            <Button className="h-10 shrink-0" onClick={() => apply(custom)} disabled={!custom.trim()}>
              Utiliser
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
