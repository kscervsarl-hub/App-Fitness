import { Activity, HeartPulse, Pencil, Plus, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { celebrate } from '../../components/Celebration';
import { confirm } from '../../components/Confirm';
import { Button, Card, cx, EmptyState, Field, Input, Modal, ProgressBar, SectionTitle, Textarea } from '../../components/ui';
import { useToday } from '../../hooks/useToday';
import {
  ACTIVITY_TYPES,
  activityDetail,
  activityInfo,
  activityLabel,
  DEFAULT_WEIGHT_KG,
  estimateCalories,
  formatPace,
  INTENSITY_HINTS,
  INTENSITY_LABELS,
  latestWeight,
  summarizeActivities,
  WEEKLY_ACTIVE_TARGET,
} from '../../lib/activities';
import { formatDuration } from '../../lib/habits';
import { weekStart } from '../../lib/training';
import type { ActivityLog, ActivityType, Intensity } from '../../lib/types';
import { addDays, formatLongDate, formatNumber, relativeDay } from '../../lib/utils';
import { useAppStore } from '../../store/useAppStore';
import { toast } from '../../store/useToast';

const DAY_LETTERS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

export function CardioTab() {
  const today = useToday();
  const activities = useAppStore((s) => s.logs.activities);
  const [editing, setEditing] = useState<ActivityLog | 'new' | null>(null);
  const [showAll, setShowAll] = useState(false);
  const recent = useMemo(() => [...activities].reverse(), [activities]);
  const shown = showAll ? recent : recent.slice(0, 15);

  return (
    <>
      <WeekSummary today={today} />
      <Button variant="primary" block icon={<Plus size={18} />} onClick={() => setEditing('new')}>
        Ajouter une activité
      </Button>
      {recent.length === 0 ? (
        <EmptyState
          icon={<Activity size={30} />}
          title="Aucune activité pour l’instant"
        >
          Course, vélo, natation, marche, sport… Notez la durée et l’intensité : les calories sont estimées automatiquement.
        </EmptyState>
      ) : (
        <Card>
          <SectionTitle>Historique</SectionTitle>
          <ul className="flex flex-col gap-1" aria-label="Activités enregistrées">
            {shown.map((a) => (
              <li key={a.id}>
                <button type="button" onClick={() => setEditing(a)} className="flex w-full items-center gap-3 rounded-xl px-1 py-2 text-left transition hover:bg-surface-2">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-2 text-xl" aria-hidden>
                    {activityInfo(a.type).emoji}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className="truncate font-semibold">{activityLabel(a)}</span>
                      <span className="shrink-0 text-xs text-muted">{relativeDay(a.date, today)}</span>
                    </span>
                    <span className="tabular block truncate text-xs text-muted">
                      {activityDetail(a)} · {INTENSITY_LABELS[a.intensity].toLowerCase()}
                    </span>
                  </span>
                  <Pencil size={15} className="shrink-0 text-muted" />
                </button>
              </li>
            ))}
          </ul>
          {recent.length > shown.length && (
            <Button variant="ghost" block size="sm" className="mt-1" onClick={() => setShowAll(true)}>
              Tout afficher ({recent.length})
            </Button>
          )}
        </Card>
      )}
      <ActivityForm key={editing === 'new' ? 'new' : (editing?.id ?? 'none')} open={editing !== null} activity={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />
    </>
  );
}

function WeekSummary({ today }: { today: string }) {
  const activities = useAppStore((s) => s.logs.activities);
  const start = weekStart(today);
  const end = addDays(start, 6);
  const sum = useMemo(() => summarizeActivities(activities, start, end), [activities, start, end]);
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const byDay = useMemo(() => {
    const m = new Map<string, ActivityLog[]>();
    for (const a of activities) if (a.date >= start && a.date <= end) m.set(a.date, [...(m.get(a.date) ?? []), a]);
    return m;
  }, [activities, start, end]);
  const pct = Math.min(1, sum.activeMinutes / WEEKLY_ACTIVE_TARGET);

  return (
    <Card>
      <SectionTitle>Cette semaine</SectionTitle>
      <div className="mb-3 grid grid-cols-4 gap-2 text-center">
        {[
          { v: String(sum.count), l: sum.count > 1 ? 'activités' : 'activité' },
          { v: sum.minutes ? formatDuration(sum.minutes) : '0 min', l: 'durée' },
          { v: `${formatNumber(sum.distanceKm)} km`, l: 'distance' },
          { v: formatNumber(sum.calories), l: 'kcal' },
        ].map((x) => (
          <div key={x.l} className="rounded-xl bg-surface-2 px-1 py-2">
            <p className="tabular truncate text-base font-bold">{x.v}</p>
            <p className="text-[11px] text-muted">{x.l}</p>
          </div>
        ))}
      </div>
      <div className="mb-1 flex items-baseline justify-between text-sm">
        <span className="font-medium">Activité modérée à intense</span>
        <span className="tabular text-muted">
          <span className="font-semibold text-fg">{sum.activeMinutes}</span> / {WEEKLY_ACTIVE_TARGET} min
        </span>
      </div>
      <div role="progressbar" aria-label="Minutes actives de la semaine" aria-valuemin={0} aria-valuemax={WEEKLY_ACTIVE_TARGET} aria-valuenow={sum.activeMinutes}>
        <ProgressBar value={pct} color="var(--ring-1)" />
      </div>
      <p className="mt-1.5 text-xs text-muted">Repère OMS : 150 min par semaine ; une minute intense compte double, l’activité légère n’est pas comptée.</p>
      <div className="mt-3 grid grid-cols-7 gap-1 text-center" aria-label="Activités par jour">
        {days.map((d, i) => {
          const list = byDay.get(d) ?? [];
          return (
            <div key={d} className="flex flex-col items-center gap-1">
              <span className={cx('text-[11px] font-semibold', d === today ? 'text-accent' : 'text-muted')}>{DAY_LETTERS[i]}</span>
              <span
                className={cx('flex h-9 w-9 items-center justify-center rounded-full text-base', list.length ? 'bg-ring-1/20' : 'bg-surface-2', d > today && 'opacity-40')}
                title={list.map((a) => activityLabel(a)).join(', ')}
                aria-label={`${formatLongDate(d)} : ${list.length ? list.map((a) => `${activityLabel(a)} ${a.durationMin} min`).join(', ') : 'aucune activité'}`}
              >
                {list.length ? activityInfo(list[0].type).emoji : ''}
              </span>
            </div>
          );
        })}
      </div>
    </Card>
  );
}

const num = (v: string): number | undefined => {
  const n = Number(v.replace(',', '.').trim());
  return v.trim() && Number.isFinite(n) && n > 0 ? n : undefined;
};

function ActivityForm({ open, activity, onClose }: { open: boolean; activity: ActivityLog | null; onClose: () => void }) {
  const today = useToday();
  const body = useAppStore((s) => s.logs.body);
  const addActivity = useAppStore((s) => s.addActivity);
  const updateActivity = useAppStore((s) => s.updateActivity);
  const deleteActivity = useAppStore((s) => s.deleteActivity);

  const [type, setType] = useState<ActivityType>(activity?.type ?? 'run');
  const [name, setName] = useState(activity?.name ?? '');
  const [date, setDate] = useState(activity?.date ?? today);
  const [duration, setDuration] = useState(activity ? String(activity.durationMin) : '30');
  const [distance, setDistance] = useState(activity?.distanceKm ? String(activity.distanceKm).replace('.', ',') : '');
  const [intensity, setIntensity] = useState<Intensity>(activity?.intensity ?? 2);
  const [hr, setHr] = useState(activity?.avgHr ? String(activity.avgHr) : '');
  const [kcal, setKcal] = useState(activity?.calories && !activity.caloriesEstimated ? String(activity.calories) : '');
  const [note, setNote] = useState(activity?.note ?? '');

  const info = activityInfo(type);
  const weight = latestWeight(body);
  const draft = { type, intensity, durationMin: num(duration) ?? 0, distanceKm: info.distance ? num(distance) : undefined };
  const estimate = estimateCalories(draft, weight ?? DEFAULT_WEIGHT_KG);
  const pace = formatPace(draft);
  const valid = draft.durationMin > 0 && draft.durationMin <= 1440 && date <= today;

  const save = () => {
    if (!valid) return;
    const manual = num(kcal);
    const data: Omit<ActivityLog, 'id' | 'createdAt'> = {
      date,
      type,
      durationMin: Math.round(draft.durationMin),
      intensity,
      ...(name.trim() ? { name: name.trim() } : {}),
      ...(draft.distanceKm ? { distanceKm: Math.round(draft.distanceKm * 100) / 100 } : {}),
      ...(num(hr) ? { avgHr: Math.round(num(hr)!) } : {}),
      ...(manual ? { calories: Math.round(manual) } : estimate ? { calories: estimate, caloriesEstimated: true } : {}),
      ...(note.trim() ? { note: note.trim() } : {}),
    };
    if (activity) {
      // Les champs vidés doivent disparaître : on repart d'un objet propre.
      updateActivity(activity.id, { name: undefined, distanceKm: undefined, avgHr: undefined, calories: undefined, caloriesEstimated: undefined, note: undefined, ...data });
      toast('Activité modifiée', 'success');
      onClose();
      return;
    }
    const before = summarizeActivities(useAppStore.getState().logs.activities, weekStart(today), addDays(weekStart(today), 6)).activeMinutes;
    addActivity(data);
    const after = summarizeActivities(useAppStore.getState().logs.activities, weekStart(today), addDays(weekStart(today), 6)).activeMinutes;
    if (before < WEEKLY_ACTIVE_TARGET && after >= WEEKLY_ACTIVE_TARGET) {
      celebrate({ emoji: '🏅', title: '150 minutes cette semaine !', subtitle: 'Recommandation OMS atteinte. Bravo !' });
    } else {
      celebrate({ emoji: info.emoji, title: 'Activité enregistrée', subtitle: `${activityLabel(data)} · ${data.durationMin} min` });
    }
    onClose();
  };

  const remove = async () => {
    if (!activity) return;
    const ok = await confirm({ title: 'Supprimer cette activité ?', message: `${activityLabel(activity)} du ${formatLongDate(activity.date)}.`, confirmLabel: 'Supprimer', danger: true });
    if (!ok) return;
    deleteActivity(activity.id);
    toast('Activité supprimée');
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={activity ? 'Modifier l’activité' : 'Nouvelle activité'}
      autoFocus={false}
      footer={
        <div className="flex gap-2">
          {activity && (
            <Button variant="danger" className="shrink-0" icon={<Trash2 size={18} />} onClick={remove} aria-label="Supprimer l’activité" />
          )}
          <Button variant="primary" block onClick={save} disabled={!valid}>
            Enregistrer
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        <div>
          <p className="mb-1.5 text-sm font-medium text-muted">Type d’activité</p>
          <div className="grid grid-cols-3 gap-1.5" role="radiogroup" aria-label="Type d’activité">
            {ACTIVITY_TYPES.map((t) => (
              <button
                key={t.id}
                type="button"
                role="radio"
                aria-checked={type === t.id}
                onClick={() => setType(t.id)}
                className={cx(
                  'flex min-h-16 flex-col items-center justify-center gap-0.5 rounded-xl border px-1 py-1.5 text-center text-xs leading-tight transition',
                  type === t.id ? 'border-accent bg-accent/10 font-semibold' : 'border-line hover:bg-surface-2',
                )}
              >
                <span className="text-xl" aria-hidden>
                  {t.emoji}
                </span>
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Durée (min)">
            {(id) => <Input id={id} inputMode="numeric" value={duration} onChange={(e) => setDuration(e.target.value)} />}
          </Field>
          {info.distance ? (
            <Field label="Distance (km)" hint={pace ? `Allure : ${pace}` : undefined}>
              {(id) => <Input id={id} inputMode="decimal" placeholder="facultatif" value={distance} onChange={(e) => setDistance(e.target.value)} />}
            </Field>
          ) : (
            <Field label="Date">{(id) => <Input id={id} type="date" max={today} value={date} onChange={(e) => setDate(e.target.value || today)} />}</Field>
          )}
        </div>
        <div className="-mt-2 flex flex-wrap gap-1.5">
          {[15, 20, 30, 45, 60, 90].map((m) => (
            <Button key={m} size="sm" variant={duration === String(m) ? 'blue' : 'secondary'} onClick={() => setDuration(String(m))}>
              {m} min
            </Button>
          ))}
        </div>

        <div>
          <p className="mb-1.5 text-sm font-medium text-muted">Intensité ressentie</p>
          <div className="grid grid-cols-3 gap-1.5" role="radiogroup" aria-label="Intensité">
            {([1, 2, 3] as Intensity[]).map((i) => (
              <button
                key={i}
                type="button"
                role="radio"
                aria-checked={intensity === i}
                onClick={() => setIntensity(i)}
                className={cx(
                  'flex flex-col items-center rounded-xl border px-1 py-2 text-center transition',
                  intensity === i ? 'border-accent bg-accent/10' : 'border-line hover:bg-surface-2',
                )}
              >
                <span className="text-sm font-semibold">{INTENSITY_LABELS[i]}</span>
                <span className="text-[11px] leading-tight text-muted">{INTENSITY_HINTS[i]}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          {info.distance && <Field label="Date">{(id) => <Input id={id} type="date" max={today} value={date} onChange={(e) => setDate(e.target.value || today)} />}</Field>}
          <Field label="FC moyenne (bpm)">
            {(id) => <Input id={id} inputMode="numeric" placeholder="facultatif" value={hr} onChange={(e) => setHr(e.target.value)} />}
          </Field>
          <Field label="Calories (kcal)">
            {(id) => <Input id={id} inputMode="numeric" placeholder={estimate ? `≈ ${estimate}` : 'facultatif'} value={kcal} onChange={(e) => setKcal(e.target.value)} />}
          </Field>
        </div>
        <p className="-mt-2 flex items-start gap-1.5 text-xs text-muted">
          <HeartPulse size={14} className="mt-px shrink-0" />
          <span>
            {estimate ? `Estimation : ≈ ${formatNumber(estimate)} kcal` : 'Indiquez la durée pour estimer les calories'} (MET × poids × durée, pour{' '}
            {weight ? `${formatNumber(weight)} kg, votre dernière pesée` : `${DEFAULT_WEIGHT_KG} kg faute de pesée`}). Saisissez la valeur de votre montre pour la remplacer.
          </span>
        </p>

        <Field label="Nom (facultatif)">
          {(id) => <Input id={id} placeholder={`ex. ${type === 'sport' ? 'Foot entre amis' : type === 'run' ? 'Sortie longue' : info.label}`} value={name} onChange={(e) => setName(e.target.value)} />}
        </Field>
        <Field label="Note">{(id) => <Textarea id={id} rows={2} placeholder="Parcours, sensations, météo…" value={note} onChange={(e) => setNote(e.target.value)} />}</Field>
      </div>
    </Modal>
  );
}
