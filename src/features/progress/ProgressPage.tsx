import { BookOpen, ChevronDown, Dumbbell, LineChart as LineIcon, NotebookPen, Plus, Ruler, Scale, Trash2, TrendingUp, Trophy } from 'lucide-react';
import { useMemo, useState } from 'react';
import { confirm } from '../../components/Confirm';
import { Header } from '../../components/Header';
import { ChartLegend, TrendChart, type Series } from '../../components/TrendChart';
import { Badge, Button, Card, cx, EmptyState, Field, IconButton, Input, Modal, SectionTitle, Segmented, Select } from '../../components/ui';
import { useToday } from '../../hooks/useToday';
import { countDoneSets, effectiveSets, exerciseProgression, listLoggedExercises, summarizeSets, workoutVolume } from '../../lib/history';
import type { BodyMeasurement, DailyLog, ISODate, WorkoutLog } from '../../lib/types';
import { addDays, formatLongDate, formatNumber, formatShortDate, normalizeName, parseISODate, parseNumberInput } from '../../lib/utils';
import { useAppStore } from '../../store/useAppStore';
import { toast } from '../../store/useToast';
import { useUI } from '../../store/useUI';

export function ProgressPage() {
  const tab = useUI((s) => s.progressTab);
  const setTab = useUI((s) => s.setProgressTab);
  return (
    <>
      <Header title="Progression & Notes" subtitle="Mesures, charges et journal" />
      <main className="mx-auto flex max-w-2xl flex-col gap-4 px-4 py-4">
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { value: 'body', label: <><Scale size={16} /> Corps</> },
            { value: 'loads', label: <><TrendingUp size={16} /> Charges</> },
            { value: 'journal', label: <><BookOpen size={16} /> Journal</> },
          ]}
        />
        {tab === 'body' && <BodyTab />}
        {tab === 'loads' && <LoadsTab />}
        {tab === 'journal' && <JournalTab />}
      </main>
    </>
  );
}

type Range = '30' | '90' | '365' | 'all';
const RANGES: { value: Range; label: string }[] = [
  { value: '30', label: '30 j' },
  { value: '90', label: '3 mois' },
  { value: '365', label: '1 an' },
  { value: 'all', label: 'Tout' },
];

function inRange(date: ISODate, range: Range, today: ISODate) {
  return range === 'all' || date >= addDays(today, -Number(range));
}

function RangePicker({ value, onChange }: { value: Range; onChange: (r: Range) => void }) {
  return (
    <div className="flex gap-1">
      {RANGES.map((r) => (
        <button
          key={r.value}
          type="button"
          onClick={() => onChange(r.value)}
          className={cx('h-8 rounded-lg px-2.5 text-xs font-semibold transition', value === r.value ? 'bg-surface-3 text-fg' : 'text-muted hover:text-fg')}
        >
          {r.label}
        </button>
      ))}
    </div>
  );
}

function StatTile({ label, value, delta, goodWhen }: { label: string; value: string; delta?: number | null; goodWhen?: 'up' | 'down' }) {
  const tone = delta === null || delta === undefined || delta === 0 || !goodWhen ? 'text-muted' : (delta > 0) === (goodWhen === 'up') ? 'text-accent-strong' : 'text-warning';
  return (
    <div className="rounded-2xl border border-line bg-surface p-3">
      <p className="truncate text-xs text-muted">{label}</p>
      <p className="mt-0.5 truncate text-xl font-semibold">{value}</p>
      {delta !== undefined && delta !== null && (
        <p className={cx('tabular text-xs font-medium', tone)}>
          {delta > 0 ? '+' : ''}
          {formatNumber(delta, 1)} depuis le début
        </p>
      )}
    </div>
  );
}

// ───────────────────────────────────────────────────────────────── Corps ──

const METRICS: { key: keyof Omit<BodyMeasurement, 'id' | 'date'>; label: string; unit: string; goodWhen?: 'up' | 'down' }[] = [
  { key: 'weight', label: 'Poids', unit: 'kg' },
  { key: 'bodyFat', label: 'Masse grasse', unit: '%', goodWhen: 'down' },
  { key: 'waist', label: 'Tour de taille', unit: 'cm', goodWhen: 'down' },
  { key: 'arm', label: 'Bras', unit: 'cm', goodWhen: 'up' },
  { key: 'chest', label: 'Poitrine', unit: 'cm', goodWhen: 'up' },
  { key: 'thigh', label: 'Cuisse', unit: 'cm', goodWhen: 'up' },
];

function BodyTab() {
  const today = useToday();
  const body = useAppStore((s) => s.logs.body);
  const deleteBody = useAppStore((s) => s.deleteBodyMeasurement);
  const [metric, setMetric] = useState<(typeof METRICS)[number]['key']>('weight');
  const [range, setRange] = useState<Range>('90');
  const [formOpen, setFormOpen] = useState(false);
  const [showAll, setShowAll] = useState(false);

  const m = METRICS.find((x) => x.key === metric)!;
  const points = useMemo(
    () =>
      body
        .filter((b) => b[metric] !== undefined && inRange(b.date, range, today))
        .map((b) => ({ t: parseISODate(b.date).getTime(), [metric]: b[metric]! })),
    [body, metric, range, today],
  );
  const series: Series[] = [{ key: metric, name: m.label, color: 'var(--accent)', unit: m.unit, area: true }];

  const latest = (k: (typeof METRICS)[number]['key']) => {
    const withK = body.filter((b) => b[k] !== undefined);
    if (!withK.length) return null;
    return { value: withK[withK.length - 1][k]!, delta: withK.length > 1 ? withK[withK.length - 1][k]! - withK[0][k]! : null };
  };
  const w = latest('weight');
  const bf = latest('bodyFat');
  const waist = latest('waist');
  const list = [...body].reverse();

  return (
    <>
      <Button variant="primary" block icon={<Plus size={18} />} onClick={() => setFormOpen(true)}>
        Enregistrer une mesure
      </Button>

      <div className="grid grid-cols-3 gap-2">
        <StatTile label="Poids" value={w ? `${formatNumber(w.value)} kg` : '—'} delta={w?.delta} />
        <StatTile label="Masse grasse" value={bf ? `${formatNumber(bf.value)} %` : '—'} delta={bf?.delta} goodWhen="down" />
        <StatTile label="Tour de taille" value={waist ? `${formatNumber(waist.value)} cm` : '—'} delta={waist?.delta} goodWhen="down" />
      </div>

      <Card>
        <div className="scrollbar-none -mx-1 mb-3 flex gap-1.5 overflow-x-auto px-1">
          {METRICS.map((x) => (
            <button
              key={x.key}
              type="button"
              onClick={() => setMetric(x.key)}
              className={cx('h-8 shrink-0 rounded-full px-3 text-sm font-medium transition', metric === x.key ? 'bg-accent text-on-accent' : 'bg-surface-2 text-muted hover:text-fg')}
            >
              {x.label}
            </button>
          ))}
        </div>
        <div className="mb-2 flex items-center justify-between gap-2">
          <h3 className="font-semibold">
            {m.label} <span className="font-normal text-muted">({m.unit})</span>
          </h3>
          <RangePicker value={range} onChange={setRange} />
        </div>
        {points.length >= 2 ? (
          <TrendChart data={points} series={series} />
        ) : (
          <EmptyState icon={<LineIcon size={28} />} title={points.length ? 'Encore une mesure pour tracer la courbe' : 'Pas encore de données'}>
            Enregistrez au moins deux mesures ({m.label.toLowerCase()}) sur la période pour voir l’évolution.
          </EmptyState>
        )}
      </Card>

      <div>
        <SectionTitle>Historique des mesures ({body.length})</SectionTitle>
        {list.length === 0 ? (
          <p className="py-2 text-center text-sm text-muted">Aucune mesure enregistrée.</p>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-line bg-surface">
            <table className="w-full text-sm">
              <thead className="bg-surface-2 text-xs text-muted">
                <tr>
                  <th className="px-3 py-2 text-left font-semibold">Date</th>
                  <th className="px-2 py-2 text-right font-semibold">Poids</th>
                  <th className="px-2 py-2 text-right font-semibold">MG</th>
                  <th className="hidden px-2 py-2 text-right font-semibold sm:table-cell">Taille</th>
                  <th className="hidden px-2 py-2 text-right font-semibold sm:table-cell">Bras</th>
                  <th className="hidden px-2 py-2 text-right font-semibold sm:table-cell">Poitr.</th>
                  <th className="hidden px-2 py-2 text-right font-semibold sm:table-cell">Cuisse</th>
                  <th className="w-10" />
                </tr>
              </thead>
              <tbody className="tabular">
                {(showAll ? list : list.slice(0, 10)).map((b) => (
                  <tr key={b.id} className="border-t border-line">
                    <td className="px-3 py-2">
                      {formatShortDate(b.date)}
                      <span className="block text-xs text-muted sm:hidden">
                        {[b.waist && `T ${formatNumber(b.waist)}`, b.arm && `B ${formatNumber(b.arm)}`, b.chest && `P ${formatNumber(b.chest)}`, b.thigh && `C ${formatNumber(b.thigh)}`]
                          .filter(Boolean)
                          .join(' · ')}
                      </span>
                    </td>
                    <td className="px-2 py-2 text-right font-semibold">{b.weight !== undefined ? formatNumber(b.weight) : '—'}</td>
                    <td className="px-2 py-2 text-right">{b.bodyFat !== undefined ? `${formatNumber(b.bodyFat)} %` : '—'}</td>
                    {(['waist', 'arm', 'chest', 'thigh'] as const).map((k) => (
                      <td key={k} className="hidden px-2 py-2 text-right sm:table-cell">
                        {b[k] !== undefined ? formatNumber(b[k]!) : '—'}
                      </td>
                    ))}
                    <td className="pr-1">
                      <IconButton
                        label="Supprimer la mesure"
                        tone="danger"
                        className="h-8 w-8"
                        onClick={async () => {
                          if (await confirm({ title: 'Supprimer cette mesure ?', message: formatLongDate(b.date), confirmLabel: 'Supprimer', danger: true })) deleteBody(b.id);
                        }}
                      >
                        <Trash2 size={15} />
                      </IconButton>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {list.length > 10 && (
              <button type="button" onClick={() => setShowAll(!showAll)} className="w-full border-t border-line py-2 text-sm text-muted hover:text-fg">
                {showAll ? 'Réduire' : `Afficher les ${list.length} mesures`}
              </button>
            )}
          </div>
        )}
      </div>

      {formOpen && <BodyForm onClose={() => setFormOpen(false)} />}
    </>
  );
}

function BodyForm({ onClose }: { onClose: () => void }) {
  const today = useToday();
  const body = useAppStore((s) => s.logs.body);
  const add = useAppStore((s) => s.addBodyMeasurement);
  const last = body[body.length - 1];
  const [date, setDate] = useState(today);
  const [values, setValues] = useState<Record<string, string>>({});

  const save = () => {
    const m: Omit<BodyMeasurement, 'id'> = { date };
    for (const x of METRICS) {
      const n = parseNumberInput(values[x.key] ?? '');
      if (n !== null) {
        if (n <= 0 || n > 500) return toast(`${x.label} : valeur invalide.`, 'error');
        m[x.key] = n;
      }
    }
    if (Object.keys(m).length === 1) return toast('Saisissez au moins une valeur.', 'error');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return toast('Date invalide.', 'error');
    add(m);
    toast('Mesure enregistrée.');
    onClose();
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="Nouvelle mesure"
      footer={
        <Button variant="primary" block onClick={save}>
          Enregistrer
        </Button>
      }
    >
      <div className="flex flex-col gap-3">
        <Field label="Date">{(id) => <Input id={id} type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} />}</Field>
        <div className="grid grid-cols-2 gap-3">
          {METRICS.map((x) => (
            <Field key={x.key} label={`${x.label} (${x.unit})${x.key === 'weight' ? '' : ' — opt.'}`}>
              {(id) => (
                <Input
                  id={id}
                  inputMode="decimal"
                  placeholder={last?.[x.key] !== undefined ? formatNumber(last[x.key]!) : ''}
                  value={values[x.key] ?? ''}
                  onChange={(e) => setValues({ ...values, [x.key]: e.target.value })}
                />
              )}
            </Field>
          ))}
        </div>
        <p className="flex items-center gap-2 text-xs text-muted">
          <Ruler size={14} /> Mesurez toujours au même moment (ex. le matin à jeun) pour des comparaisons fiables.
        </p>
      </div>
    </Modal>
  );
}

// ─────────────────────────────────────────────────────────────── Charges ──

function LoadsTab() {
  const today = useToday();
  const workouts = useAppStore((s) => s.logs.workouts);
  const planWorkouts = useAppStore((s) => s.plans.training.workouts);
  const options = useMemo(() => listLoggedExercises(workouts), [workouts]);
  const planKeys = useMemo(() => new Set(planWorkouts.flatMap((w) => w.exercises.map((e) => normalizeName(e.name)))), [planWorkouts]);
  const inPlan = options.filter((o) => planKeys.has(o.key));
  const others = options.filter((o) => !planKeys.has(o.key));
  const [selected, setSelected] = useState<string | null>(null);
  const [range, setRange] = useState<Range>('all');
  const key = selected && options.some((o) => o.key === selected) ? selected : (inPlan[0] ?? options[0])?.key;

  const allPoints = useMemo(() => (key ? exerciseProgression(workouts, key) : []), [workouts, key]);
  const points = allPoints.filter((p) => inRange(p.date, range, today));
  const chartData = points.map((p) => ({ t: parseISODate(p.date).getTime(), maxWeight: p.maxWeight, est1RM: p.est1RM }));
  const series: Series[] = [
    { key: 'maxWeight', name: 'Charge max', color: 'var(--accent)', unit: 'kg' },
    { key: 'est1RM', name: '1RM estimé', color: 'var(--blue)', unit: 'kg' },
  ];

  if (!options.length) {
    return (
      <EmptyState icon={<Dumbbell size={30} />} title="Aucune charge enregistrée">
        Terminez une séance avec des charges saisies pour suivre la progression de vos exercices clés.
      </EmptyState>
    );
  }

  const best = allPoints.length ? Math.max(...allPoints.map((p) => p.maxWeight)) : 0;
  const best1RM = allPoints.length ? Math.max(...allPoints.map((p) => p.est1RM)) : 0;
  const delta = allPoints.length > 1 ? allPoints[allPoints.length - 1].maxWeight - allPoints[0].maxWeight : null;

  return (
    <>
      <Field label="Exercice">
        {(id) => (
          <Select id={id} value={key} onChange={(e) => setSelected(e.target.value)}>
            {inPlan.length > 0 && (
              <optgroup label="Programme actuel">
                {inPlan.map((o) => (
                  <option key={o.key} value={o.key}>
                    {o.name} ({o.count})
                  </option>
                ))}
              </optgroup>
            )}
            {others.length > 0 && (
              <optgroup label="Anciens cycles">
                {others.map((o) => (
                  <option key={o.key} value={o.key}>
                    {o.name} ({o.count})
                  </option>
                ))}
              </optgroup>
            )}
          </Select>
        )}
      </Field>

      <div className="grid grid-cols-3 gap-2">
        <StatTile label="Record charge" value={`${formatNumber(best, 2)} kg`} />
        <StatTile label="Meilleur 1RM est." value={`${formatNumber(best1RM, 1)} kg`} />
        <StatTile label="Évolution charge max" value={delta === null ? '—' : `${delta > 0 ? '+' : ''}${formatNumber(delta, 2)} kg`} />
      </div>

      <Card>
        <div className="mb-2 flex items-center justify-between gap-2">
          <h3 className="font-semibold">
            Progression <span className="font-normal text-muted">(kg)</span>
          </h3>
          <RangePicker value={range} onChange={setRange} />
        </div>
        <ChartLegend series={series} />
        {chartData.length >= 2 ? (
          <TrendChart data={chartData} series={series} />
        ) : (
          <EmptyState icon={<LineIcon size={28} />} title="Pas assez de séances sur la période">
            Il faut au moins deux séances avec cet exercice pour tracer une courbe.
          </EmptyState>
        )}
        <p className="mt-2 text-xs text-muted">1RM estimé avec la formule d’Epley : charge × (1 + reps / 30).</p>
      </Card>

      <div>
        <SectionTitle>Séances ({allPoints.length})</SectionTitle>
        <div className="overflow-hidden rounded-2xl border border-line bg-surface">
          {[...allPoints].reverse().slice(0, 30).map((p, i) => (
            <div key={`${p.date}-${i}`} className={cx('flex items-center justify-between gap-3 px-3 py-2.5 text-sm', i > 0 && 'border-t border-line')}>
              <span className="shrink-0 text-muted">{formatShortDate(p.date)}</span>
              <span className="min-w-0 flex-1 truncate text-right font-medium">{p.summary}</span>
              {p.maxWeight === best && <Trophy size={15} className="shrink-0 text-warning" aria-label="Record" />}
            </div>
          ))}
        </div>
      </div>
    </>
  );
}

// ─────────────────────────────────────────────────────────────── Journal ──

type JournalFilter = 'all' | 'workouts' | 'notes';

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

interface DayEntry {
  date: ISODate;
  workouts: WorkoutLog[];
  daily?: DailyLog;
  body?: BodyMeasurement[];
}

function JournalTab() {
  const workouts = useAppStore((s) => s.logs.workouts);
  const daily = useAppStore((s) => s.logs.daily);
  const body = useAppStore((s) => s.logs.body);
  const [filter, setFilter] = useState<JournalFilter>('all');
  const [limit, setLimit] = useState(20);

  const days = useMemo(() => {
    const map = new Map<ISODate, DayEntry>();
    const get = (d: ISODate) => {
      let e = map.get(d);
      if (!e) map.set(d, (e = { date: d, workouts: [] }));
      return e;
    };
    if (filter !== 'notes') for (const w of workouts) get(w.date).workouts.push(w);
    if (filter !== 'workouts') {
      for (const d of Object.values(daily)) {
        const hasNote = d.note.trim() || d.energy || d.sleep || Object.values(d.meals).some((m) => m.note);
        if (hasNote) get(d.date).daily = d;
      }
    }
    if (filter === 'all') for (const b of body) (get(b.date).body ??= []).push(b);
    return [...map.values()].sort((a, b) => b.date.localeCompare(a.date));
  }, [workouts, daily, body, filter]);

  return (
    <>
      <Segmented
        value={filter}
        onChange={(f) => {
          setFilter(f);
          setLimit(20);
        }}
        options={[
          { value: 'all', label: 'Tout' },
          { value: 'workouts', label: 'Séances' },
          { value: 'notes', label: 'Notes' },
        ]}
      />
      {days.length === 0 && (
        <EmptyState icon={<NotebookPen size={30} />} title="Le journal est vide">
          Vos séances terminées et notes du jour apparaîtront ici, de la plus récente à la plus ancienne.
        </EmptyState>
      )}
      {days.slice(0, limit).map((d) => (
        <div key={d.date}>
          <p className="mb-2 text-sm font-semibold text-muted">{capitalize(formatLongDate(d.date))}</p>
          <div className="flex flex-col gap-2">
            {d.workouts.map((w) => (
              <WorkoutEntry key={w.id} log={w} />
            ))}
            {d.daily && <NoteEntry daily={d.daily} />}
            {d.body?.map((b) => (
              <Card key={b.id} className="flex items-center gap-3 py-3">
                <Scale size={18} className="shrink-0 text-accent" />
                <p className="text-sm">
                  Mesure :{' '}
                  {METRICS.filter((x) => b[x.key] !== undefined)
                    .map((x) => `${x.label.toLowerCase()} ${formatNumber(b[x.key]!)}\u00a0${x.unit}`)
                    .join(' · ')}
                </p>
              </Card>
            ))}
          </div>
        </div>
      ))}
      {days.length > limit && (
        <Button block onClick={() => setLimit(limit + 20)}>
          Afficher plus
        </Button>
      )}
    </>
  );
}

function WorkoutEntry({ log }: { log: WorkoutLog }) {
  const [open, setOpen] = useState(false);
  const deleteLog = useAppStore((s) => s.deleteWorkoutLog);
  return (
    <Card className="py-3">
      <button type="button" onClick={() => setOpen(!open)} className="flex w-full items-center gap-3 text-left" aria-expanded={open}>
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent/15 text-accent-strong">
          <Dumbbell size={20} />
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{log.workoutName}</p>
          <p className="truncate text-xs text-muted">
            {[log.durationMin && `${log.durationMin} min`, `${countDoneSets(log)} séries`, `${formatNumber(workoutVolume(log) / 1000, 1)} t`, log.planName].filter(Boolean).join(' · ')}
          </p>
        </div>
        <ChevronDown size={18} className={cx('shrink-0 text-muted transition', open && 'rotate-180')} />
      </button>
      {open && (
        <div className="animate-fade mt-3 border-t border-line pt-3">
          <ul className="flex flex-col gap-1.5 text-sm">
            {log.exercises.map((e) => (
              <li key={e.exerciseId + e.name} className="flex justify-between gap-3">
                <span className="text-muted">{e.name}</span>
                <span className="text-right font-medium">{effectiveSets(e.sets).length ? summarizeSets(e.sets) : '—'}</span>
              </li>
            ))}
          </ul>
          {log.note && <p className="mt-3 rounded-xl bg-surface-2 px-3 py-2 text-sm italic">« {log.note} »</p>}
          <Button
            variant="danger"
            size="sm"
            className="mt-3"
            icon={<Trash2 size={15} />}
            onClick={async () => {
              const ok = await confirm({
                title: 'Supprimer cette séance de l’historique ?',
                message: `${log.workoutName} du ${formatLongDate(log.date)}. Les graphiques et « Dernière fois » seront recalculés.`,
                confirmLabel: 'Supprimer',
                danger: true,
              });
              if (ok) {
                deleteLog(log.id);
                toast('Séance supprimée de l’historique.');
              }
            }}
          >
            Supprimer
          </Button>
        </div>
      )}
    </Card>
  );
}

function NoteEntry({ daily }: { daily: DailyLog }) {
  const deviations = Object.values(daily.meals).filter((m) => m.note);
  return (
    <Card className="py-3">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue/15 text-blue-strong">
          <NotebookPen size={19} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap gap-1.5">
            {daily.energy && <Badge tone="accent">Énergie {daily.energy}/5</Badge>}
            {daily.sleep && <Badge tone="blue">Sommeil {daily.sleep}/5</Badge>}
          </div>
          {daily.note.trim() && <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed">{daily.note}</p>}
          {deviations.length > 0 && (
            <ul className="mt-2 flex flex-col gap-0.5 text-sm text-muted">
              {deviations.map((m, i) => (
                <li key={i}>
                  <span className="font-medium text-fg">{m.name || 'Repas'}</span> — écart : {m.note}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </Card>
  );
}
