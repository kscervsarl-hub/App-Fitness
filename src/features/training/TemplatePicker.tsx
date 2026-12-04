import { CalendarDays, ChevronDown, Clock, Dumbbell } from 'lucide-react';
import { useState } from 'react';
import { confirm } from '../../components/Confirm';
import { MuscleMap } from '../../components/MuscleMap';
import { Badge, Button, cx, Modal } from '../../components/ui';
import { exerciseMuscles } from '../../lib/exerciseLibrary';
import { mergeTargets } from '../../lib/muscles';
import { EQUIPMENT_SHORT, PROGRAM_TEMPLATES, type ProgramTemplate } from '../../lib/programTemplates';
import { WEEK_ORDER, WEEKDAYS_SHORT_FR } from '../../lib/utils';
import { useAI } from '../../store/useAI';
import { useAppStore } from '../../store/useAppStore';
import { toast } from '../../store/useToast';

/** Applique un programme modèle (l'ancien plan reste restaurable depuis les réglages IA). */
export function applyTemplate(t: ProgramTemplate) {
  useAI.getState().savePreviousPlans(useAppStore.getState().plans);
  useAppStore.getState().replacePlans({ training: t.build() });
  toast(`Programme « ${t.name} » appliqué. Votre historique est conservé.`);
}

export function TemplateCard({ template: t, recommended, selected, onSelect, actionLabel = 'Choisir' }: { template: ProgramTemplate; recommended?: boolean; selected?: boolean; onSelect: () => void; actionLabel?: string }) {
  const [open, setOpen] = useState(false);
  const plan = t.build();
  const muscles = mergeTargets(plan.workouts.flatMap((w) => w.exercises.map((e) => exerciseMuscles(e))));
  const days = WEEK_ORDER.filter((d) => plan.schedule[d]).map((d) => WEEKDAYS_SHORT_FR[d]);
  return (
    <div className={cx('rounded-2xl border bg-surface p-3 transition', selected ? 'border-accent ring-1 ring-accent' : recommended ? 'border-accent/60' : 'border-line')}>
      <div className="flex items-start gap-3">
        <MuscleMap primary={muscles.primary} secondary={muscles.secondary} height={64} className="shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-2 font-semibold">
            {t.name}
            {recommended && <Badge tone="accent">Recommandé</Badge>}
          </p>
          <div className="mt-1 flex flex-wrap gap-1.5">
            <Badge>
              <CalendarDays size={11} /> {t.daysPerWeek} j/sem.
            </Badge>
            <Badge>
              <Clock size={11} /> ~{t.sessionMin} min
            </Badge>
            <Badge>
              <Dumbbell size={11} /> {EQUIPMENT_SHORT[t.equipment]}
            </Badge>
            <Badge>{t.level}</Badge>
          </div>
        </div>
      </div>
      <p className="mt-2 text-sm leading-relaxed text-muted">{t.description}</p>
      <button type="button" onClick={() => setOpen(!open)} className="mt-1 flex items-center gap-1 text-sm font-medium text-blue-strong" aria-expanded={open}>
        Voir le détail <ChevronDown size={15} className={cx('transition', open && 'rotate-180')} />
      </button>
      {open && (
        <div className="animate-fade mt-2 flex flex-col gap-2 rounded-xl bg-surface-2 p-2.5 text-sm">
          <p className="text-xs text-muted">Jours : {days.join(', ')}</p>
          {plan.workouts.map((w) => (
            <div key={w.id}>
              <p className="font-semibold">{w.name}</p>
              <ul className="text-xs text-muted">
                {w.exercises.map((e) => (
                  <li key={e.id}>
                    {e.name} — {e.sets} × {e.repsMin === e.repsMax ? e.repsMin : `${e.repsMin}–${e.repsMax}`}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
      <Button variant={selected || recommended ? 'primary' : 'secondary'} block size="sm" className="mt-3" onClick={onSelect}>
        {actionLabel}
      </Button>
    </div>
  );
}

export function TemplatePicker({ onClose }: { onClose: () => void }) {
  const hasHistory = useAppStore((s) => s.logs.workouts.length > 0);
  const choose = async (t: ProgramTemplate) => {
    const ok = await confirm({
      title: `Utiliser « ${t.name} » ?`,
      message: `Votre programme d’entraînement actuel sera remplacé${hasHistory ? ' (votre historique de séances est conservé)' : ''}. Vous pourrez le restaurer depuis Réglages › Intelligence artificielle.`,
      confirmLabel: 'Utiliser ce programme',
    });
    if (!ok) return;
    applyTemplate(t);
    onClose();
  };
  return (
    <Modal open onClose={onClose} title="Programmes prêts à l’emploi" size="lg" autoFocus={false}>
      <div className="flex flex-col gap-3">
        <p className="text-sm text-muted">Des programmes éprouvés pour débuter, sans IA. Vous pourrez tout modifier ensuite (exercices, séries, jours).</p>
        {PROGRAM_TEMPLATES.map((t) => (
          <TemplateCard key={t.id} template={t} onSelect={() => choose(t)} actionLabel="Utiliser ce programme" />
        ))}
      </div>
    </Modal>
  );
}
