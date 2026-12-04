import { BookOpen, Camera, ChevronDown, Dumbbell, LineChart as LineIcon, NotebookPen, Plus, Ruler, Scale, Trash2, TrendingUp, Trophy } from 'lucide-react';
import { useMemo, useState } from 'react';
import { confirm } from '../../components/Confirm';
import { Header } from '../../components/Header';
import { ChartLegend, TrendChart, type Series, type TrendPoint } from '../../components/TrendChart';
import { Badge, Button, Card, cx, EmptyState, Field, IconButton, Input, Modal, SectionTitle, Segmented, Select } from '../../components/ui';
import { useToday } from '../../hooks/useToday';
import { countDoneSets, effectiveSets, exerciseProgression, listLoggedExercises, summarizeSets, workoutVolume } from '../../lib/history';
import { BODY_METRICS, bodyMetric } from '../../lib/body';
import type { BodyMeasurement, BodyMetricKey, DailyLog, ISODate, WorkoutLog, ActivityLog } from '../../lib/types';
import { addDays, formatLongDate, formatNumber, formatShortDate, normalizeName, parseISODate, parseNumberInput } from '../../lib/utils';
import { useAppStore } from '../../store/useAppStore';
import { toast } from '../../store/useToast';
import { useUI } from '../../store/useUI';
import { PhotosTab } from './PhotosTab';
import { WeeklyReview } from './WeeklyReview';
import { activityDetail, activityInfo, activityLabel } from '../../lib/activities';
import { MuscleBalance } from './MuscleBalance';
import { PersonalRecords } from './PersonalRecords';
import { TrainingCalendar } from './TrainingCalendar';

export function ProgressPage() {
  const tab = useUI((s) => s.progressTab);
  const setTab = useUI((s) => s.setProgressTab);
  return (
    <>
      <Header title="Progression & Notes" subtitle="Mesures, charges, photos et journal" />
      <main className="mx-auto flex max-w-2xl flex-col gap-4 px-4 py-4">
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { value: 'body', label: <><Scale size={16} className="hidden min-[430px]:block" /> Corps</> },
            { value: 'loads', label: <><TrendingUp size={16} className="hidden min-[430px]:block" /> Charges</> },
            { value: 'photos', label: <><Camera size={16} className="hidden min-[430px]:block" /> Photos</> },
            { value: 'journal', label: <><BookOpen size={16} className="hidden min-[430px]:block" /> Journal</> },
          ]}
        />
        {tab === 'body' && <BodyTab />}
        {tab === 'loads' && <LoadsTab />}
        {tab === 'photos' && <PhotosTab />}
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
    <div className="flex shrink-0 gap-1">
      {RANGES.map((r) => (
        <button
          key={r.value}
          type="button"
          onClick={() => onChange(r.value)}
          className={cx('h-8 whitespace-nowrap rounded-lg px-2 text-xs font-semibold transition', value === r.value ? 'bg-surface-3 text-fg' : 'text-muted hover:text-fg')}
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

const COMPARE_COLORS = ['var(--series-1)', 'var(--series-2)', 'var(--series-3)', 'var(--series-4)'];

function latestValue(body: BodyMeasurement[], k: BodyMetricKey) {
  const withK = body.filter((b) => b[k] !== undefined);
  if (!withK.length) return null;
  return { value: withK[withK.length - 1][k]!, delta: withK.length > 1 ? withK[withK.length - 1][k]! - withK[0][k]! : null };
}

function BodyTab() {
  const today = useToday();
  const body = useAppStore((s) => s.logs.body);
  const deleteBody = useAppStore((s) => s.deleteBodyMeasurement);
  const [metric, setMetric] = useState<BodyMetricKey>('weight');
  const [compare, setCompare] = useState(false);
  const [compared, setCompared] = useState<BodyMetricKey[]>(['weight', 'waist']);
  const [range, setRange] = useState<Range>('90');
  const [formOpen, setFormOpen] = useState(false);
  const [showAll, setShowAll] = useState(false);

  // Mesures renseignées au moins une fois, d'abord ; les autres restent accessibles.
  const withData = useMemo(() => new Set(BODY_METRICS.filter((m) => body.some((b) => b[m.key] !== undefined)).map((m) => m.key)), [body]);
  const ordered = useMemo(() => [...BODY_METRICS].sort((a, b) => Number(withData.has(b.key)) - Number(withData.has(a.key))), [withData]);
  const inPeriod = useMemo(() => body.filter((b) => inRange(b.date, range, today)), [body, range, today]);

  const m = bodyMetric(metric);
  const single = useMemo(
    () => inPeriod.filter((b) => b[metric] !== undefined).map((b) => ({ t: parseISODate(b.date).getTime(), [metric]: b[metric]! })),
    [inPeriod, metric],
  );

  // Comparaison : variation en % depuis la première valeur de la période (une seule échelle).
  const compareData = useMemo(() => {
    const first: Partial<Record<BodyMetricKey, number>> = {};
    for (const k of compared) first[k] = inPeriod.find((b) => b[k] !== undefined)?.[k];
    return inPeriod
      .filter((b) => compared.some((k) => b[k] !== undefined))
      .map((b) => {
        const p: TrendPoint = { t: parseISODate(b.date).getTime() };
        for (const k of compared) {
          const v = b[k];
          const f = first[k];
          p[k] = v !== undefined && f ? Math.round(((v - f) / f) * 1000) / 10 : null;
        }
        return p;
      });
  }, [inPeriod, compared]);
  const compareSeries: Series[] = compared.map((k, i) => ({ key: k, name: bodyMetric(k).label, color: COMPARE_COLORS[i], unit: '%', signed: true }));
  const comparable = compared.filter((k) => compareData.filter((d) => d[k] !== null && d[k] !== undefined).length >= 2).length;

  const toggleCompared = (k: BodyMetricKey) => {
    if (compared.includes(k)) setCompared(compared.filter((x) => x !== k));
    else if (compared.length >= 4) toast('4 mesures maximum dans la comparaison.', 'info');
    else setCompared([...compared, k]);
  };

  const w = latestValue(body, 'weight');
  const bf = latestValue(body, 'bodyFat');
  const waist = latestValue(body, 'waist');
  const list = [...body].reverse();
  const cmMetrics = BODY_METRICS.filter((x) => x.unit === 'cm');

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
        <div className="mb-3 flex items-center justify-between gap-2">
          <Segmented
            className="flex-1"
            value={compare ? 'compare' : 'single'}
            onChange={(v) => setCompare(v === 'compare')}
            options={[
              { value: 'single', label: 'Une mesure' },
              { value: 'compare', label: 'Comparer' },
            ]}
          />
        </div>
        <div className="scrollbar-none -mx-1 mb-3 flex gap-1.5 overflow-x-auto px-1">
          {ordered.map((x) => {
            const active = compare ? compared.includes(x.key) : metric === x.key;
            const color = compare && active ? COMPARE_COLORS[compared.indexOf(x.key)] : undefined;
            return (
              <button
                key={x.key}
                type="button"
                aria-pressed={active}
                onClick={() => (compare ? toggleCompared(x.key) : setMetric(x.key))}
                className={cx(
                  'flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-sm font-medium transition',
                  active ? (compare ? 'bg-surface-3 text-fg ring-1 ring-line' : 'bg-accent text-on-accent') : 'bg-surface-2 text-muted hover:text-fg',
                  !withData.has(x.key) && !active && 'opacity-60',
                )}
              >
                {color && <span className="h-0.5 w-3 rounded-full" style={{ background: color }} />}
                {x.label}
              </button>
            );
          })}
        </div>
        <div className="mb-2 flex items-center justify-between gap-2">
          <h3 className="min-w-0 truncate font-semibold">
            {compare ? (
              <>
                Évolution <span className="font-normal text-muted">(%)</span>
              </>
            ) : (
              <>
                {m.label} <span className="font-normal text-muted">({m.unit})</span>
              </>
            )}
          </h3>
          <RangePicker value={range} onChange={setRange} />
        </div>
        {compare ? (
          comparable >= 1 ? (
            <>
              <ChartLegend series={compareSeries} />
              <TrendChart data={compareData} series={compareSeries} endLabels={false} />
              <p className="mt-2 text-xs text-muted">Variation en % depuis la première mesure de la période : permet de suivre ensemble des mesures d’unités différentes (kg, cm, %). Valeurs exactes dans l’historique ci-dessous.</p>
            </>
          ) : (
            <EmptyState icon={<LineIcon size={28} />} title="Pas assez de données à comparer">
              Choisissez jusqu’à 4 mesures ayant au moins deux relevés sur la période.
            </EmptyState>
          )
        ) : single.length >= 2 ? (
          <TrendChart data={single} series={[{ key: metric, name: m.label, color: 'var(--accent)', unit: m.unit, area: true }]} />
        ) : (
          <EmptyState icon={<LineIcon size={28} />} title={single.length ? 'Encore une mesure pour tracer la courbe' : 'Pas encore de données'}>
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
                  <th className="px-3 py-2 text-left font-semibold">Date et mensurations (cm)</th>
                  <th className="px-2 py-2 text-right font-semibold">Poids</th>
                  <th className="px-2 py-2 text-right font-semibold">MG</th>
                  <th className="w-10" />
                </tr>
              </thead>
              <tbody className="tabular">
                {(showAll ? list : list.slice(0, 10)).map((b) => {
                  const cm = cmMetrics.filter((x) => b[x.key] !== undefined).map((x) => `${x.short} ${formatNumber(b[x.key]!)}`);
                  return (
                    <tr key={b.id} className="border-t border-line align-top">
                      <td className="px-3 py-2">
                        {formatShortDate(b.date)}
                        {cm.length > 0 && <span className="block text-xs leading-relaxed text-muted">{cm.join(' · ')}</span>}
                      </td>
                      <td className="px-2 py-2 text-right font-semibold">{b.weight !== undefined ? formatNumber(b.weight) : '—'}</td>
                      <td className="whitespace-nowrap px-2 py-2 text-right">{b.bodyFat !== undefined ? `${formatNumber(b.bodyFat)} %` : '—'}</td>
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
                  );
                })}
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
  const [date, setDate] = useState(today);
  const [values, setValues] = useState<Record<string, string>>({});

  const save = () => {
    const m: Omit<BodyMeasurement, 'id'> = { date };
    for (const x of BODY_METRICS) {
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

  const input = (x: (typeof BODY_METRICS)[number]) => {
    const last = latestValue(body, x.key);
    return (
      <Field key={x.key} label={`${x.label} (${x.unit})`}>
        {(id) => (
          <Input
            id={id}
            inputMode="decimal"
            placeholder={last ? formatNumber(last.value) : ''}
            value={values[x.key] ?? ''}
            onChange={(e) => setValues({ ...values, [x.key]: e.target.value })}
          />
        )}
      </Field>
    );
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
      <div className="flex flex-col gap-4">
        <Field label="Date">{(id) => <Input id={id} type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} />}</Field>
        <p className="-mt-2 text-xs text-muted">Tous les champs sont facultatifs : remplissez seulement ce que vous mesurez. En gris, votre dernière valeur.</p>
        <div className="grid grid-cols-2 gap-3">{BODY_METRICS.filter((x) => x.unit !== 'cm').map(input)}</div>
        <div>
          <p className="mb-2 text-sm font-semibold">Mensurations</p>
          <div className="grid grid-cols-2 gap-3">{BODY_METRICS.filter((x) => x.unit === 'cm').map(input)}</div>
        </div>
        <p className="flex items-center gap-2 text-xs text-muted">
          <Ruler size={14} /> Mesurez au même moment (le matin à jeun), au même endroit du muscle, ruban à plat sans serrer.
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
    { key: 'est1RM', name: '1RM estimé', color: 'var(--chart-2)', unit: 'kg' },
  ];

  if (!options.length) {
    return (
      <>
        <MuscleBalance />
        <EmptyState icon={<Dumbbell size={30} />} title="Aucune charge enregistrée">
          Terminez une séance avec des charges saisies pour suivre la progression de vos exercices clés.
        </EmptyState>
      </>
    );
  }

  const best = allPoints.length ? Math.max(...allPoints.map((p) => p.maxWeight)) : 0;
  const best1RM = allPoints.length ? Math.max(...allPoints.map((p) => p.est1RM)) : 0;
  const delta = allPoints.length > 1 ? allPoints[allPoints.length - 1].maxWeight - allPoints[0].maxWeight : null;

  return (
    <>
      <MuscleBalance />
      <PersonalRecords onSelect={(k) => setSelected(k)} selectedKey={key} />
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
  activities?: ActivityLog[];
  daily?: DailyLog;
  body?: BodyMeasurement[];
}

function JournalTab() {
  const workouts = useAppStore((s) => s.logs.workouts);
  const daily = useAppStore((s) => s.logs.daily);
  const body = useAppStore((s) => s.logs.body);
  const activities = useAppStore((s) => s.logs.activities);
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
    if (filter !== 'notes') for (const a of activities) (get(a.date).activities ??= []).push(a);
    if (filter !== 'workouts') {
      for (const d of Object.values(daily)) {
        const hasNote = d.note.trim() || d.energy || d.sleep || Object.values(d.meals).some((m) => m.note);
        if (hasNote) get(d.date).daily = d;
      }
    }
    if (filter === 'all') for (const b of body) (get(b.date).body ??= []).push(b);
    return [...map.values()].sort((a, b) => b.date.localeCompare(a.date));
  }, [workouts, activities, daily, body, filter]);

  return (
    <>
      <WeeklyReview />
      <TrainingCalendar />
      <Segmented
        value={filter}
        onChange={(f) => {
          setFilter(f);
          setLimit(20);
        }}
        options={[
          { value: 'all', label: 'Tout' },
          { value: 'workouts', label: 'Sport' },
          { value: 'notes', label: 'Notes' },
        ]}
      />
      {days.length === 0 && (
        <EmptyState icon={<NotebookPen size={30} />} title="Le journal est vide">
          Vos séances, activités cardio et notes du jour apparaîtront ici, de la plus récente à la plus ancienne.
        </EmptyState>
      )}
      {days.slice(0, limit).map((d) => (
        <div key={d.date}>
          <p className="mb-2 text-sm font-semibold text-muted">{capitalize(formatLongDate(d.date))}</p>
          <div className="flex flex-col gap-2">
            {d.workouts.map((w) => (
              <WorkoutEntry key={w.id} log={w} />
            ))}
            {d.activities?.map((a) => (
              <Card key={a.id} className="flex items-center gap-3 py-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-ring-1/15 text-xl" aria-hidden>
                  {activityInfo(a.type).emoji}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{activityLabel(a)}</p>
                  <p className="truncate text-xs text-muted">{activityDetail(a)}</p>
                  {a.note && <p className="mt-1 text-sm italic text-muted">« {a.note} »</p>}
                </div>
              </Card>
            ))}
            {d.daily && <NoteEntry daily={d.daily} />}
            {d.body?.map((b) => (
              <Card key={b.id} className="flex items-center gap-3 py-3">
                <Scale size={18} className="shrink-0 text-accent" />
                <p className="text-sm">
                  Mesure :{' '}
                  {BODY_METRICS.filter((x) => b[x.key] !== undefined)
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
