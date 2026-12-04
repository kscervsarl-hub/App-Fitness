import { BedDouble, Beef, ChevronRight, Droplets, ChevronDown, ListChecks, Pill, Scale, Sparkles, UtensilsCrossed } from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';
import { Button, Card, cx, SectionTitle } from '../../components/ui';
import { dayRings, nextActions, type DayRing, type NextAction, type RingKey } from '../../lib/today';
import { useAI } from '../../store/useAI';
import { useAppStore } from '../../store/useAppStore';
import { useUI } from '../../store/useUI';

const RING_COLORS: Record<RingKey, string> = {
  training: 'var(--ring-1)',
  water: 'var(--ring-2)',
  nutrition: 'var(--ring-3)',
  habits: 'var(--ring-4)',
};

function useGo() {
  const navigate = useUI((s) => s.navigate);
  const setDietTab = useUI((s) => s.setDietTab);
  const setProgressTab = useUI((s) => s.setProgressTab);
  return {
    training: () => navigate('training'),
    water: () => document.getElementById('water-card')?.scrollIntoView({ behavior: 'smooth', block: 'center' }),
    nutrition: () => {
      setDietTab('macros');
      navigate('diet');
    },
    meals: () => {
      setDietTab('diet');
      navigate('diet');
    },
    supplements: () => {
      setDietTab('supplements');
      navigate('diet');
    },
    habits: () => navigate('habits'),
    body: () => {
      setProgressTab('body');
      navigate('progress');
    },
    journal: () => {
      setProgressTab('journal');
      navigate('progress');
    },
  };
}

/** Anneaux concentriques : un anneau par objectif du jour, du plus grand au plus petit. */
function Rings({ rings, size = 116 }: { rings: DayRing[]; size?: number }) {
  const stroke = 11;
  const gap = 3;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden>
      {rings.map((r, i) => {
        const radius = size / 2 - stroke / 2 - i * (stroke + gap);
        const c = 2 * Math.PI * radius;
        const v = r.active ? Math.max(0, Math.min(1, r.value)) : 0;
        return (
          <g key={r.key}>
            <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke={RING_COLORS[r.key]} strokeOpacity={0.16} strokeWidth={stroke} />
            {v > 0 && (
              <circle
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke={RING_COLORS[r.key]}
                strokeWidth={stroke}
                strokeLinecap="round"
                strokeDasharray={c}
                strokeDashoffset={c * (1 - v)}
                style={{ transition: 'stroke-dashoffset 0.7s cubic-bezier(0.2, 0.8, 0.2, 1)' }}
              />
            )}
          </g>
        );
      })}
    </svg>
  );
}

export function DayRingsCard({ today }: { today: string }) {
  const plans = useAppStore((s) => s.plans);
  const logs = useAppStore((s) => s.logs);
  const active = useAppStore((s) => s.session.active);
  const go = useGo();
  const rings = useMemo(() => dayRings(plans, logs, active, today), [plans, logs, active, today]);
  const counted = rings.filter((r) => r.active);
  const score = counted.length ? counted.reduce((a, r) => a + Math.min(1, r.value), 0) / counted.length : 0;
  const closed = counted.filter((r) => r.value >= 1).length;

  return (
    <Card>
      <SectionTitle
        action={
          <span className="tabular text-sm text-muted">
            <span className="font-semibold text-fg">{Math.round(score * 100)} %</span> · {closed}/{counted.length} bouclé{closed > 1 ? 's' : ''}
          </span>
        }
      >
        Ma journée
      </SectionTitle>
      <div className="flex items-center gap-3">
        <div className="shrink-0" role="img" aria-label={`Journée accomplie à ${Math.round(score * 100)} %`}>
          <Rings rings={rings} />
        </div>
        <ul className="flex min-w-0 flex-1 flex-col gap-1">
          {rings.map((r) => (
            <li key={r.key}>
              <button
                type="button"
                onClick={go[r.key]}
                className="flex w-full items-center gap-2 rounded-xl px-1.5 py-1 text-left transition hover:bg-surface-2"
                aria-label={`${r.label} : ${r.detail}, ${Math.round(Math.min(1, r.value) * 100)} %`}
              >
                <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: RING_COLORS[r.key], opacity: r.active ? 1 : 0.35 }} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1 text-sm font-semibold leading-tight">
                    {r.label}
                    {r.active && r.value >= 1 && <span className="text-xs" style={{ color: RING_COLORS[r.key] }} aria-hidden>✓</span>}
                  </span>
                  <span className="tabular block truncate text-xs text-muted">{r.detail}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </Card>
  );
}

const ACTION_ICONS: Record<NextAction['kind'], { icon: ReactNode; tone: string }> = {
  supplement: { icon: <Pill size={18} />, tone: 'bg-blue/15 text-blue-strong' },
  meal: { icon: <UtensilsCrossed size={18} />, tone: 'bg-ring-3/15 text-ring-3' },
  water: { icon: <Droplets size={18} />, tone: 'bg-water/15 text-water' },
  protein: { icon: <Beef size={18} />, tone: 'bg-ring-3/15 text-ring-3' },
  habits: { icon: <ListChecks size={18} />, tone: 'bg-ring-4/15 text-ring-4' },
  sleep: { icon: <BedDouble size={18} />, tone: 'bg-ring-4/15 text-ring-4' },
  weigh: { icon: <Scale size={18} />, tone: 'bg-accent/15 text-accent-strong' },
  review: { icon: <Sparkles size={18} />, tone: 'bg-accent/15 text-accent-strong' },
};

const VISIBLE = 4;

export function NextActionsCard({ today }: { today: string }) {
  const plans = useAppStore((s) => s.plans);
  const logs = useAppStore((s) => s.logs);
  const toggleSupplement = useAppStore((s) => s.toggleSupplement);
  const toggleMeal = useAppStore((s) => s.toggleMeal);
  const addWater = useAppStore((s) => s.addWater);
  const hasAiKey = useAI((s) => !!s.apiKey);
  const go = useGo();
  const [showAll, setShowAll] = useState(false);
  const hour = new Date().getHours();
  const actions = useMemo(() => nextActions({ plans, logs, today, hour, hasAiKey }), [plans, logs, today, hour, hasAiKey]);
  const shown = showAll ? actions : actions.slice(0, VISIBLE);

  const quick = (a: NextAction): { label: string; run: () => void } | null => {
    if (a.kind === 'supplement') return { label: 'Pris', run: () => toggleSupplement(today, a.id) };
    if (a.kind === 'meal') return { label: 'Mangé', run: () => toggleMeal(today, a.id) };
    if (a.kind === 'water') return { label: '+250 ml', run: () => addWater(today, 250) };
    return null;
  };
  const open = (a: NextAction) => {
    const map: Record<NextAction['kind'], () => void> = {
      supplement: go.supplements,
      meal: go.meals,
      water: go.water,
      protein: go.nutrition,
      habits: go.habits,
      sleep: go.habits,
      weigh: go.body,
      review: go.journal,
    };
    map[a.kind]();
  };

  return (
    <Card>
      <SectionTitle action={actions.length > 0 ? <span className="tabular text-sm text-muted">{actions.length}</span> : undefined}>À faire maintenant</SectionTitle>
      {actions.length === 0 ? (
        <p className="flex items-center gap-2 rounded-xl bg-surface-2 px-3 py-3 text-sm">
          <span aria-hidden>👌</span> Tout est à jour pour le moment. Profitez-en !
        </p>
      ) : (
        <ul className="flex flex-col gap-1" aria-label="Actions à faire">
          {shown.map((a) => {
            const q = quick(a);
            const look = ACTION_ICONS[a.kind];
            const key = 'id' in a ? `${a.kind}-${a.id}` : a.kind;
            return (
              <li key={key} className="flex items-center gap-2">
                <button type="button" onClick={() => open(a)} className="flex min-w-0 flex-1 items-center gap-3 rounded-xl px-1 py-1.5 text-left transition hover:bg-surface-2">
                  <span className={cx('flex h-9 w-9 shrink-0 items-center justify-center rounded-xl', look.tone)}>{look.icon}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{a.title}</span>
                    <span className="block truncate text-xs text-muted">{a.detail}</span>
                  </span>
                  {!q && <ChevronRight size={18} className="shrink-0 text-muted" />}
                </button>
                {q && (
                  <Button size="sm" onClick={q.run} className="shrink-0" aria-label={`${q.label} : ${a.title}`}>
                    {q.label}
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {actions.length > VISIBLE && (
        <button type="button" onClick={() => setShowAll((v) => !v)} className="mt-2 flex w-full items-center justify-center gap-1 rounded-xl py-2 text-sm font-medium text-muted hover:bg-surface-2 hover:text-fg">
          <ChevronDown size={14} className={cx('transition', showAll && 'rotate-180')} /> {showAll ? 'Afficher moins' : `Tout afficher (${actions.length})`}
        </button>
      )}
    </Card>
  );
}
