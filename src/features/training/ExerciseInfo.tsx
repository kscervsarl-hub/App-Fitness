import { CirclePlay, ExternalLink, Info, Link2, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { MuscleLegend, MuscleMap } from '../../components/MuscleMap';
import { Button, buttonClasses, Input, Modal, SectionTitle } from '../../components/ui';
import { exerciseMuscles, findLibraryEntry, isHttpUrl, youtubeEmbedUrl, youtubeSearchUrl } from '../../lib/exerciseLibrary';
import { MUSCLE_LABELS } from '../../lib/muscles';
import type { Exercise } from '../../lib/types';
import { useAppStore } from '../../store/useAppStore';
import { toast } from '../../store/useToast';

/** Fiche d'un exercice : muscles travaillés, points clés et vidéo de démonstration. */
export function ExerciseInfo({ exercise, workoutId, onClose }: { exercise: Exercise; workoutId?: string; onClose: () => void }) {
  const updateExercise = useAppStore((s) => s.updateExercise);
  // Relit l'exercice dans le plan pour refléter une vidéo enregistrée à l'instant.
  const live = useAppStore((s) => (workoutId ? s.plans.training.workouts.find((w) => w.id === workoutId)?.exercises.find((e) => e.id === exercise.id) : undefined)) ?? exercise;
  const muscles = exerciseMuscles(live);
  const entry = findLibraryEntry(live.name);
  const embed = live.videoUrl ? youtubeEmbedUrl(live.videoUrl) : null;
  const [link, setLink] = useState('');
  const canEdit = !!workoutId;

  const saveLink = () => {
    const url = link.trim();
    if (!isHttpUrl(url)) return toast('Collez un lien valide (commençant par https://).', 'error');
    updateExercise(workoutId!, live.id, { videoUrl: url });
    setLink('');
    toast(youtubeEmbedUrl(url) ? 'Vidéo enregistrée : elle s’affiche dans la fiche.' : 'Lien enregistré.');
  };

  return (
    <Modal open onClose={onClose} title={live.name} size="lg" autoFocus={false}>
      <div className="flex flex-col gap-5">
        <section>
          <div className="flex justify-center rounded-2xl bg-surface-2/60 py-3">
            <MuscleMap primary={muscles.primary} secondary={muscles.secondary} height={230} labels />
          </div>
          <div className="mt-3">
            {muscles.source ? (
              <MuscleLegend primary={muscles.primary} secondary={muscles.secondary} labels={MUSCLE_LABELS} />
            ) : (
              <p className="text-sm text-muted">Muscles non renseignés pour cet exercice. Indiquez-les dans Entraînement › Programme › modifier l’exercice.</p>
            )}
            {muscles.source === 'library' && (
              <p className="mt-2 flex items-start gap-1.5 text-xs text-muted">
                <Info size={13} className="mt-0.5 shrink-0" /> Muscles déduits du nom de l’exercice. Vous pouvez les modifier dans le programme.
              </p>
            )}
          </div>
        </section>

        {(entry || live.notes) && (
          <section>
            <SectionTitle>Points clés</SectionTitle>
            {entry && (
              <ol className="flex list-decimal flex-col gap-1.5 pl-5 text-sm leading-relaxed">
                {entry.cues.map((c) => (
                  <li key={c}>{c}</li>
                ))}
              </ol>
            )}
            {live.notes && (
              <p className="mt-2 rounded-xl bg-surface-2 px-3 py-2 text-sm">
                <span className="font-semibold">Votre note : </span>
                {live.notes}
              </p>
            )}
            <p className="mt-2 text-xs text-muted">Conseils généraux. Commencez léger pour apprendre le mouvement et arrêtez en cas de douleur.</p>
          </section>
        )}

        <section>
          <SectionTitle>Vidéo de démonstration</SectionTitle>
          {embed && (
            <div className="mb-3 overflow-hidden rounded-2xl bg-black">
              <iframe
                src={embed}
                title={`Vidéo : ${live.name}`}
                className="aspect-video w-full"
                loading="lazy"
                allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                allowFullScreen
                referrerPolicy="strict-origin-when-cross-origin"
              />
            </div>
          )}
          <div className="flex flex-col gap-2">
            {live.videoUrl && !embed && (
              <a href={live.videoUrl} target="_blank" rel="noopener noreferrer" className={buttonClasses('primary', 'md', true)}>
                <CirclePlay size={18} /> Ouvrir ma vidéo
              </a>
            )}
            <a href={youtubeSearchUrl(live.name)} target="_blank" rel="noopener noreferrer" className={buttonClasses(live.videoUrl ? 'secondary' : 'primary', 'md', true)}>
              <CirclePlay size={18} />
              {live.videoUrl ? 'Chercher d’autres vidéos sur YouTube' : 'Voir la technique sur YouTube'}
              <ExternalLink size={14} className="opacity-70" />
            </a>
          </div>

          {canEdit && (
            <div className="mt-3 rounded-2xl border border-line p-3">
              {live.videoUrl ? (
                <div className="flex items-center justify-between gap-2">
                  <p className="min-w-0 truncate text-sm text-muted">
                    <Link2 size={14} className="mr-1 inline" />
                    {live.videoUrl}
                  </p>
                  <Button size="sm" variant="ghost" className="shrink-0 text-muted" icon={<Trash2 size={15} />} onClick={() => updateExercise(workoutId!, live.id, { videoUrl: undefined })}>
                    Retirer
                  </Button>
                </div>
              ) : (
                <>
                  <p className="mb-2 text-sm">
                    <span className="font-semibold">Gardez votre vidéo préférée</span>
                    <span className="block text-xs text-muted">Sur YouTube : Partager › Copier le lien, puis collez-le ici. Elle s’affichera directement dans cette fiche.</span>
                  </p>
                  <div className="flex gap-2">
                    <Input value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://youtu.be/…" aria-label="Lien de la vidéo" inputMode="url" className="h-10 text-sm" />
                    <Button className="h-10 shrink-0" onClick={saveLink} disabled={!link.trim()}>
                      Enregistrer
                    </Button>
                  </div>
                </>
              )}
            </div>
          )}
        </section>
      </div>
    </Modal>
  );
}
