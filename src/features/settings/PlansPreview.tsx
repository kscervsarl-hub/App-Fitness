import { History, ShieldCheck } from 'lucide-react';
import { useMemo, type ReactNode } from 'react';
import { cx } from '../../components/ui';
import { PLAN_SECTIONS, type PlanSection } from '../../lib/importExport';
import type { Logs, Plans } from '../../lib/types';
import { formatNumber, normalizeName } from '../../lib/utils';

export const SECTION_LABELS: Record<PlanSection, string> = {
  training: 'Entraînement',
  diet: 'Diète',
  supplements: 'Suppléments',
  hydration: 'Hydratation',
  habits: 'Habitudes',
};

export function Diff({ before, after }: { before: string; after: string }) {
  return (
    <span className="text-sm">
      <span className="text-muted line-through decoration-muted/50">{before}</span> → <span className="font-semibold">{after}</span>
    </span>
  );
}

export function PlansPreview({
  incoming,
  current,
  logs,
  selected,
  onToggle,
}: {
  incoming: Partial<Plans>;
  current: Plans;
  logs: Logs;
  selected: Set<PlanSection>;
  onToggle: (k: PlanSection) => void;
}) {
  const linked = useMemo(() => {
    if (!incoming.training) return null;
    const logged = new Set(logs.workouts.flatMap((w) => w.exercises.map((e) => normalizeName(e.name))));
    const all = incoming.training.workouts.flatMap((w) => w.exercises);
    return { total: all.length, linked: all.filter((e) => logged.has(normalizeName(e.name))).length };
  }, [incoming.training, logs.workouts]);

  const count = (n: number, one: string, many = `${one}s`) => `${n} ${n > 1 ? many : one}`;
  const exCount = (p: Plans['training']) => p.workouts.reduce((n, w) => n + w.exercises.length, 0);

  const rows: { key: PlanSection; content: ReactNode }[] = [];
  if (incoming.training) {
    const t = incoming.training;
    rows.push({
      key: 'training',
      content: (
        <>
          <p className="font-medium">« {t.name} »</p>
          <Diff
            before={`${count(current.training.workouts.length, 'séance')}, ${count(exCount(current.training), 'exercice')}`}
            after={`${count(t.workouts.length, 'séance')}, ${count(exCount(t), 'exercice')}`}
          />
          <ul className="mt-1.5 flex flex-col gap-0.5 text-xs text-muted">
            {t.workouts.map((w) => (
              <li key={w.id}>
                <span className="font-semibold text-fg">{w.name}</span> : {w.exercises.map((e) => e.name).join(', ') || 'aucun exercice'}
              </li>
            ))}
          </ul>
          {linked && linked.total > 0 && logs.workouts.length > 0 && (
            <p className="mt-1.5 flex items-center gap-1.5 text-xs text-accent-strong">
              <History size={13} /> {linked.linked}/{linked.total} exercices reliés à votre historique de charges (même nom).
            </p>
          )}
        </>
      ),
    });
  }
  if (incoming.diet) {
    rows.push({
      key: 'diet',
      content: (
        <>
          <Diff before={count(current.diet.meals.length, 'repas', 'repas')} after={count(incoming.diet.meals.length, 'repas', 'repas')} />
          <p className="mt-1 text-xs text-muted">{incoming.diet.meals.map((m) => m.name).join(' · ') || 'Aucun repas'}</p>
          {incoming.diet.targets && (
            <p className="mt-1 text-xs">
              Objectifs :{' '}
              {[
                incoming.diet.targets.calories && `${formatNumber(incoming.diet.targets.calories)} kcal`,
                incoming.diet.targets.protein && `P ${incoming.diet.targets.protein} g`,
                incoming.diet.targets.carbs && `G ${incoming.diet.targets.carbs} g`,
                incoming.diet.targets.fat && `L ${incoming.diet.targets.fat} g`,
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
          )}
        </>
      ),
    });
  }
  if (incoming.supplements) {
    rows.push({
      key: 'supplements',
      content: (
        <>
          <Diff before={count(current.supplements.length, 'supplément')} after={count(incoming.supplements.length, 'supplément')} />
          <p className="mt-1 text-xs text-muted">{incoming.supplements.map((s) => `${s.name}${s.dosage ? ` (${s.dosage})` : ''}`).join(' · ') || 'Aucun supplément'}</p>
        </>
      ),
    });
  }
  if (incoming.habits) {
    rows.push({
      key: 'habits',
      content: (
        <>
          <Diff before={count(current.habits.length, 'habitude')} after={count(incoming.habits.length, 'habitude')} />
          <p className="mt-1 text-xs text-muted">{incoming.habits.map((h) => `${h.emoji} ${h.name}`).join(' · ') || 'Aucune habitude'}</p>
        </>
      ),
    });
  }
  if (incoming.hydration) {
    rows.push({
      key: 'hydration',
      content: <Diff before={`${formatNumber(current.hydration.goalMl)} ml`} after={`${formatNumber(incoming.hydration.goalMl)} ml / jour`} />,
    });
  }

  return (
    <>
      <div className="flex flex-col gap-2">
        {rows.map((r) => (
          <label key={r.key} className={cx('flex cursor-pointer items-start gap-3 rounded-xl border bg-surface p-3 transition', selected.has(r.key) ? 'border-accent/50' : 'border-line opacity-60')}>
            <input type="checkbox" checked={selected.has(r.key)} onChange={() => onToggle(r.key)} className="mt-1 h-4 w-4 accent-[var(--accent)]" />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">{SECTION_LABELS[r.key]}</p>
              {r.content}
            </div>
          </label>
        ))}
      </div>
      {PLAN_SECTIONS.filter((k) => !incoming[k]).length > 0 && (
        <p className="text-xs text-muted">
          Non incluses (inchangées) : {PLAN_SECTIONS.filter((k) => !incoming[k]).map((k) => SECTION_LABELS[k]).join(', ')}.
        </p>
      )}
      <p className="flex items-start gap-2 text-sm text-muted">
        <ShieldCheck size={16} className="mt-0.5 shrink-0 text-accent" />
        Historique conservé : {logs.workouts.length} séance(s), {Object.keys(logs.daily).length} jour(s) de journal, {logs.body.length} mesure(s).
      </p>
    </>
  );
}

