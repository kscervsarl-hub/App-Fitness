import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Flame, Moon, Pencil, Plus, Settings2, Smile, Trash2 } from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';
import { confirm } from '../../components/Confirm';
import { Header } from '../../components/Header';
import { Button, Card, cx, EmptyState, Field, IconButton, Input, Modal, ProgressRing, SectionTitle, Segmented, Select } from '../../components/ui';
import { useToday } from '../../hooks/useToday';
import { HABIT_SUGGESTIONS } from '../../lib/defaults';
import {
  bestStreak,
  currentStreak,
  dayHabitsProgress,
  formatDuration,
  habitTargetLabel,
  habitValue,
  isDaily,
  isHabitDone,
  sleepMinutes,
  successRate,
  weekDoneCount,
} from '../../lib/habits';
import { weekStart } from '../../lib/training';
import type { Habit, HabitKind } from '../../lib/types';
import { addDays, formatDayMonth, formatLongDate, formatNumber, parseISODate, relativeDay, WEEKDAYS_SHORT_FR } from '../../lib/utils';
import { useAppStore } from '../../store/useAppStore';
import { toast } from '../../store/useToast';
import { HabitBadge, HabitInput } from './HabitControls';

export function HabitsPage() {
  const today = useToday();
  const [date, setDate] = useState(today);
  const [editMode, setEditMode] = useState(false);
  const [editing, setEditing] = useState<Habit | 'new' | null>(null);
  const [detail, setDetail] = useState<Habit | null>(null);
  const habits = useAppStore((s) => s.plans.habits);
  const logs = useAppStore((s) => s.logs);
  const moveHabit = useAppStore((s) => s.moveHabit);
  const upsertHabit = useAppStore((s) => s.upsertHabit);

  const progress = dayHabitsProgress(habits, logs, date);
  const dayLabel = date === today ? "Aujourd'hui" : relativeDay(date, today).replace(/^./, (c) => c.toUpperCase());
  const suggestions = HABIT_SUGGESTIONS.filter((s) => !habits.some((h) => h.name.toLowerCase() === s.name.toLowerCase()));

  return (
    <>
      <Header title="Habitudes" subtitle="Style de vie, sommeil et humeur" />
      <main className="mx-auto flex max-w-2xl flex-col gap-4 px-4 py-4">
        <div className="flex items-center justify-between">
          <button type="button" onClick={() => setDate(addDays(date, -1))} className="flex h-10 w-10 items-center justify-center rounded-xl text-muted hover:bg-surface-2 hover:text-fg" aria-label="Jour précédent">
            <ChevronLeft size={20} />
          </button>
          <p className="text-center font-semibold">
            {dayLabel}
            {date !== today && <span className="block text-xs font-normal text-muted">{formatDayMonth(date)}</span>}
          </p>
          <button type="button" onClick={() => setDate(addDays(date, 1))} disabled={date >= today} className="flex h-10 w-10 items-center justify-center rounded-xl text-muted hover:bg-surface-2 hover:text-fg disabled:opacity-30" aria-label="Jour suivant">
            <ChevronRight size={20} />
          </button>
        </div>

        <Card className="flex items-center gap-4">
          <ProgressRing value={progress.total ? progress.done / progress.total : 0} size={76} stroke={8} label={`Habitudes : ${progress.done} sur ${progress.total}`}>
            <span className="tabular text-lg font-bold">
              {progress.done}/{progress.total}
            </span>
          </ProgressRing>
          <div className="min-w-0 flex-1">
            <p className="font-semibold">{progress.total && progress.done === progress.total ? 'Toutes les habitudes du jour sont faites 🎉' : 'Habitudes du jour'}</p>
            <p className="text-sm text-muted">Touchez une habitude pour voir sa série et son historique.</p>
          </div>
          <IconButton
            label={editMode ? 'Terminer la modification' : 'Gérer les habitudes'}
            tone="secondary"
            onClick={() => setEditMode(!editMode)}
            className={cx('h-11 w-11', editMode && 'border-blue bg-blue text-white hover:bg-blue')}
          >
            <Settings2 size={20} />
          </IconButton>
        </Card>

        {habits.length === 0 && (
          <EmptyState icon={<Flame size={30} />} title="Aucune habitude suivie">
            Ajoutez des habitudes simples : marcher, s’étirer, dormir avant 23 h…
          </EmptyState>
        )}

        <div className="flex flex-col gap-2">
          {habits.map((h, i) => {
            const v = habitValue(logs, date, h.id);
            const streak = currentStreak(h, logs, today);
            const week = weekDoneCount(h, logs, date);
            return (
              <Card key={h.id} className={cx('flex items-center gap-3 py-3 transition', isHabitDone(h, v) && 'border-accent/50')}>
                <button type="button" className="flex min-w-0 flex-1 items-center gap-3 text-left" onClick={() => (editMode ? setEditing(h) : setDetail(h))}>
                  <HabitBadge habit={h} value={v} />
                  <span className="min-w-0">
                    <span className="line-clamp-2 block font-semibold leading-snug">{h.name}</span>
                    <span className="flex flex-wrap items-center gap-x-2 text-xs text-muted">
                      <span>{habitTargetLabel(h)}</span>
                      {!isDaily(h) && (
                        <span className={cx('tabular', week >= h.timesPerWeek && 'font-semibold text-accent-strong')}>
                          {week}/{h.timesPerWeek} cette semaine
                        </span>
                      )}
                      {streak > 0 && (
                        <span className="tabular flex items-center gap-0.5 font-semibold text-warning">
                          <Flame size={12} /> {streak} {isDaily(h) ? 'j' : 'sem.'}
                        </span>
                      )}
                    </span>
                    <WeekDots habit={h} end={date} />
                  </span>
                </button>
                {editMode ? (
                  <div className="flex shrink-0">
                    <IconButton label="Monter" onClick={() => moveHabit(h.id, -1)} disabled={i === 0}>
                      <ArrowUp size={17} />
                    </IconButton>
                    <IconButton label="Descendre" onClick={() => moveHabit(h.id, 1)} disabled={i === habits.length - 1}>
                      <ArrowDown size={17} />
                    </IconButton>
                    <IconButton label="Modifier" onClick={() => setEditing(h)}>
                      <Pencil size={17} />
                    </IconButton>
                  </div>
                ) : (
                  <HabitInput habit={h} value={v} date={date} />
                )}
              </Card>
            );
          })}
        </div>

        {editMode && (
          <div className="flex flex-col gap-3">
            <Button variant="primary" block icon={<Plus size={18} />} onClick={() => setEditing('new')}>
              Créer une habitude
            </Button>
            {suggestions.length > 0 && (
              <div>
                <SectionTitle>Idées à ajouter en un geste</SectionTitle>
                <div className="flex flex-wrap gap-2">
                  {suggestions.map((s) => (
                    <button
                      key={s.name}
                      type="button"
                      onClick={() => {
                        upsertHabit(s);
                        toast(`${s.emoji} ${s.name} ajoutée.`);
                      }}
                      className="rounded-full border border-line bg-surface px-3 py-1.5 text-sm transition hover:bg-surface-2"
                    >
                      {s.emoji} {s.name}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        <SleepCard date={date} />
        <MoodCard date={date} />
      </main>

      {editing && <HabitForm habit={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
      {detail && <HabitDetail habit={detail} onClose={() => setDetail(null)} onEdit={() => { setEditing(detail); setDetail(null); }} />}
    </>
  );
}

/** Les 7 derniers jours en pastilles (réussi / partiel / rien). */
function WeekDots({ habit, end }: { habit: Habit; end: string }) {
  const logs = useAppStore((s) => s.logs);
  return (
    <span className="mt-1.5 flex gap-1" aria-hidden="true">
      {Array.from({ length: 7 }, (_, i) => {
        const d = addDays(end, i - 6);
        const v = habitValue(logs, d, habit.id);
        const done = isHabitDone(habit, v);
        return (
          <span
            key={d}
            title={formatDayMonth(d)}
            className={cx('h-1.5 w-4 rounded-full', done ? 'bg-accent' : v > 0 ? 'bg-accent/40' : 'bg-surface-3', d < habit.createdAt && 'opacity-30')}
          />
        );
      })}
    </span>
  );
}

// ───────────────────────────────────────────────────────── Formulaire ──

const EMOJIS = ['✅', '🚶', '🏃', '🧘', '💧', '🥦', '🍎', '📖', '🧠', '🌙', '☀️', '📵', '🚫', '💊', '🛌', '✍️', '🙏', '🎯', '🧹', '💪'];

function HabitForm({ habit, onClose }: { habit: Habit | null; onClose: () => void }) {
  const upsert = useAppStore((s) => s.upsertHabit);
  const remove = useAppStore((s) => s.deleteHabit);
  const [name, setName] = useState(habit?.name ?? '');
  const [emoji, setEmoji] = useState(habit?.emoji ?? '✅');
  const [kind, setKind] = useState<HabitKind>(habit?.kind ?? 'check');
  const [target, setTarget] = useState(String(habit?.target ?? (kind === 'duration' ? 30 : 5)));
  const [unit, setUnit] = useState(habit?.unit ?? '');
  const [times, setTimes] = useState(habit?.timesPerWeek ?? 7);

  const save = () => {
    if (!name.trim()) return toast('Donnez un nom à l’habitude.', 'error');
    const t = kind === 'check' ? 1 : Math.round(Number(target.replace(',', '.')));
    if (!(t >= 1)) return toast('Indiquez un objectif valide.', 'error');
    upsert({ id: habit?.id, name: name.trim(), emoji: emoji.trim() || '✅', kind, target: t, ...(kind === 'count' && unit.trim() ? { unit: unit.trim() } : {}), timesPerWeek: times });
    toast(habit ? 'Habitude mise à jour.' : 'Habitude ajoutée.');
    onClose();
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={habit ? 'Modifier l’habitude' : 'Nouvelle habitude'}
      footer={
        <div className="flex gap-2">
          {habit && (
            <IconButton
              label="Supprimer l’habitude"
              tone="danger"
              onClick={async () => {
                const ok = await confirm({ title: `Supprimer « ${habit.name} » ?`, message: 'Elle disparaît de la liste. Son historique est conservé dans la sauvegarde.', confirmLabel: 'Supprimer', danger: true });
                if (ok) {
                  remove(habit.id);
                  onClose();
                }
              }}
            >
              <Trash2 size={18} />
            </IconButton>
          )}
          <Button variant="primary" block onClick={save}>
            Enregistrer
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        <Field label="Nom">{(id) => <Input id={id} value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex. : Méditation" />}</Field>
        <div>
          <p className="mb-1.5 text-sm font-medium text-muted">Symbole</p>
          <div className="flex flex-wrap gap-1.5">
            {EMOJIS.map((e) => (
              <button key={e} type="button" onClick={() => setEmoji(e)} className={cx('h-10 w-10 rounded-xl text-xl transition', emoji === e ? 'bg-accent/20 ring-2 ring-accent' : 'bg-surface-2 hover:bg-surface-3')} aria-label={`Symbole ${e}`} aria-pressed={emoji === e}>
                {e}
              </button>
            ))}
          </div>
        </div>
        <div>
          <p className="mb-1.5 text-sm font-medium text-muted">Type</p>
          <Segmented
            value={kind}
            onChange={setKind}
            options={[
              { value: 'check', label: 'Oui / non' },
              { value: 'count', label: 'Compteur' },
              { value: 'duration', label: 'Durée' },
            ]}
          />
        </div>
        {kind !== 'check' && (
          <div className="grid grid-cols-2 gap-3">
            <Field label={kind === 'duration' ? 'Objectif (minutes)' : 'Objectif'}>{(id) => <Input id={id} inputMode="numeric" value={target} onChange={(e) => setTarget(e.target.value)} />}</Field>
            {kind === 'count' && <Field label="Unité (optionnel)">{(id) => <Input id={id} value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="Ex. : verres" />}</Field>}
          </div>
        )}
        <Field label="Fréquence">
          {(id) => (
            <Select id={id} value={times} onChange={(e) => setTimes(Number(e.target.value))}>
              <option value={7}>Tous les jours</option>
              {[6, 5, 4, 3, 2, 1].map((n) => (
                <option key={n} value={n}>
                  {n} jour{n > 1 ? 's' : ''} par semaine
                </option>
              ))}
            </Select>
          )}
        </Field>
      </div>
    </Modal>
  );
}

// ───────────────────────────────────────────────────────────── Détail ──

function HabitDetail({ habit, onClose, onEdit }: { habit: Habit; onClose: () => void; onEdit: () => void }) {
  const today = useToday();
  const logs = useAppStore((s) => s.logs);
  const live = useAppStore((s) => s.plans.habits.find((h) => h.id === habit.id)) ?? habit;
  const unit = isDaily(live) ? 'jours' : 'semaines';
  const rate = successRate(live, logs, today, 30);
  // 6 semaines, du lundi au dimanche.
  const start = addDays(weekStart(today), -35);
  const days = Array.from({ length: 42 }, (_, i) => addDays(start, i));

  return (
    <Modal
      open
      onClose={onClose}
      title={`${live.emoji} ${live.name}`}
      footer={
        <Button block icon={<Pencil size={16} />} onClick={onEdit}>
          Modifier
        </Button>
      }
    >
      <div className="flex flex-col gap-4">
        <p className="text-sm text-muted">Objectif : {habitTargetLabel(live)}</p>
        <div className="grid grid-cols-3 gap-2 text-center">
          <Stat value={String(currentStreak(live, logs, today))} label={`${unit} d’affilée`} icon={<Flame size={14} className="text-warning" />} />
          <Stat value={String(bestStreak(live, logs, today))} label="meilleure série" />
          <Stat value={rate === null ? '—' : `${Math.round(rate * 100)} %`} label="réussite 30 j" />
        </div>
        <div>
          <p className="mb-2 text-sm font-semibold">6 dernières semaines</p>
          <div className="grid grid-cols-7 gap-1.5 text-center">
            {WEEKDAYS_SHORT_FR.slice(1)
              .concat(WEEKDAYS_SHORT_FR[0])
              .map((d) => (
                <span key={d} className="text-[11px] text-muted">
                  {d.charAt(0)}
                </span>
              ))}
            {days.map((d) => {
              const v = habitValue(logs, d, live.id);
              const done = isHabitDone(live, v);
              const future = d > today;
              return (
                <span
                  key={d}
                  title={`${formatLongDate(d)} : ${done ? 'réussi' : v > 0 ? `${formatNumber(v)} / ${live.target}` : '—'}`}
                  className={cx(
                    'tabular flex aspect-square items-center justify-center rounded-lg text-xs',
                    future ? 'opacity-25' : done ? 'bg-accent font-semibold text-on-accent' : v > 0 ? 'bg-accent/30' : 'bg-surface-2 text-muted',
                    d === today && 'ring-2 ring-blue',
                  )}
                >
                  {parseISODate(d).getDate()}
                </span>
              );
            })}
          </div>
        </div>
      </div>
    </Modal>
  );
}

function Stat({ value, label, icon }: { value: string; label: string; icon?: ReactNode }) {
  return (
    <div className="rounded-2xl bg-surface-2 p-3">
      <p className="tabular flex items-center justify-center gap-1 text-xl font-bold">
        {icon}
        {value}
      </p>
      <p className="text-[11px] text-muted">{label}</p>
    </div>
  );
}

// ──────────────────────────────────────────────────── Sommeil et humeur ──

function SleepCard({ date }: { date: string }) {
  const today = useToday();
  const daily = useAppStore((s) => s.logs.daily);
  const setSleep = useAppStore((s) => s.setSleepTimes);
  const setRating = useAppStore((s) => s.setDayRating);
  const d = daily[date];
  const mins = sleepMinutes(d?.bedTime, d?.wakeTime);
  const nights = useMemo(
    () =>
      Array.from({ length: 14 }, (_, i) => {
        const day = addDays(today, i - 13);
        return { day, mins: sleepMinutes(daily[day]?.bedTime, daily[day]?.wakeTime) };
      }),
    [daily, today],
  );
  const known = nights.filter((n) => n.mins !== null).map((n) => n.mins!);
  const avg = known.length ? Math.round(known.reduce((a, b) => a + b, 0) / known.length) : null;
  const MAX = 11 * 60;

  return (
    <Card>
      <SectionTitle action={avg !== null && <span className="tabular text-sm font-semibold">moy. {formatDuration(avg)}</span>}>
        <span className="flex items-center gap-2">
          <Moon size={15} /> Sommeil
        </span>
      </SectionTitle>
      <p className="mb-2 text-sm text-muted">Nuit qui se termine {date === today ? 'ce matin' : `le ${formatDayMonth(date)}`}</p>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Coucher">{(id) => <Input id={id} type="time" value={d?.bedTime ?? ''} onChange={(e) => setSleep(date, { bedTime: e.target.value || undefined })} />}</Field>
        <Field label="Lever">{(id) => <Input id={id} type="time" value={d?.wakeTime ?? ''} onChange={(e) => setSleep(date, { wakeTime: e.target.value || undefined })} />}</Field>
      </div>
      {mins !== null && (
        <p className="mt-2 text-sm">
          Durée : <span className="font-semibold">{formatDuration(mins)}</span>
          {mins < 7 * 60 && <span className="text-warning"> · sous les 7 h recommandées</span>}
        </p>
      )}
      <div className="mt-3">
        <RatingRow label="Qualité" value={d?.sleep} onChange={(v) => setRating(date, 'sleep', v)} />
      </div>
      {known.length > 1 && (
        <div className="mt-4">
          <div className="relative flex h-20 items-end gap-1">
            {/* Repère 7–9 h */}
            <div className="pointer-events-none absolute inset-x-0 bg-accent/8" style={{ bottom: `${((7 * 60) / MAX) * 100}%`, height: `${((2 * 60) / MAX) * 100}%` }} />
            {nights.map((n) => (
              <div
                key={n.day}
                className="relative flex-1 rounded-t-[4px] bg-blue"
                style={{ height: `${((n.mins ?? 0) / MAX) * 100}%`, opacity: n.day === date ? 1 : 0.7 }}
                title={`${formatDayMonth(n.day)} : ${n.mins === null ? 'non renseigné' : formatDuration(n.mins)}`}
              />
            ))}
          </div>
          <div className="mt-1 flex gap-1">
            {nights.map((n) => (
              <span key={n.day} className={cx('flex-1 text-center text-[10px]', n.day === today ? 'font-bold text-fg' : 'text-muted')}>
                {WEEKDAYS_SHORT_FR[parseISODate(n.day).getDay()].charAt(0)}
              </span>
            ))}
          </div>
          <p className="mt-1 text-xs text-muted">14 dernières nuits · zone verte : 7 à 9 h.</p>
        </div>
      )}
    </Card>
  );
}

const MOODS = ['😞', '🙁', '😐', '🙂', '😄'];

function MoodCard({ date }: { date: string }) {
  const d = useAppStore((s) => s.logs.daily[date]);
  const setRating = useAppStore((s) => s.setDayRating);
  return (
    <Card>
      <SectionTitle>
        <span className="flex items-center gap-2">
          <Smile size={15} /> Humeur et forme
        </span>
      </SectionTitle>
      <div className="mb-3">
        <p className="mb-1.5 text-sm font-medium text-muted">Humeur</p>
        <div className="flex gap-1.5" role="radiogroup" aria-label="Humeur">
          {MOODS.map((m, i) => (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={d?.mood === i + 1}
              aria-label={`Humeur ${i + 1} sur 5`}
              onClick={() => setRating(date, 'mood', d?.mood === i + 1 ? undefined : i + 1)}
              className={cx('flex h-11 flex-1 items-center justify-center rounded-xl text-2xl transition', d?.mood === i + 1 ? 'bg-accent/20 ring-2 ring-accent' : 'bg-surface-2 opacity-70 hover:opacity-100')}
            >
              {m}
            </button>
          ))}
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <RatingRow label="Énergie" value={d?.energy} onChange={(v) => setRating(date, 'energy', v)} />
        <RatingRow label="Stress" value={d?.stress} onChange={(v) => setRating(date, 'stress', v)} hint="1 = calme · 5 = très stressé" />
      </div>
      {d?.stress !== undefined && d.stress >= 4 && (
        <p className="mt-3 rounded-xl bg-warning/10 px-3 py-2 text-sm text-warning">Journée stressante : une marche ou quelques minutes de respiration lente peuvent aider.</p>
      )}
    </Card>
  );
}

function RatingRow({ label, value, onChange, hint }: { label: string; value?: number; onChange: (v: number | undefined) => void; hint?: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-sm font-medium text-muted">
        {label}
        {hint && <span className="block text-[11px] font-normal">{hint}</span>}
      </span>
      <div className="flex gap-1" role="radiogroup" aria-label={label}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={value === n}
            aria-label={`${label} : ${n} sur 5`}
            onClick={() => onChange(value === n ? undefined : n)}
            className={cx('tabular h-9 w-9 rounded-lg text-sm font-semibold transition', value !== undefined && n <= value ? 'bg-accent text-on-accent' : 'bg-surface-2 text-muted hover:bg-surface-3')}
          >
            {n}
          </button>
        ))}
      </div>
    </div>
  );
}
