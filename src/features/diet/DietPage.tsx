import { ArrowDown, ArrowUp, Beef, Clock, Flame, MessageSquareText, Pencil, PieChart, Pill, Plus, Settings2, Sparkles, Trash2, UtensilsCrossed } from 'lucide-react';
import { useMemo, useState } from 'react';
import { confirm } from '../../components/Confirm';
import { Header } from '../../components/Header';
import { Badge, Button, Card, CheckCircle, cx, EmptyState, Field, IconButton, Input, Modal, ProgressBar, SectionTitle, Segmented, Textarea } from '../../components/ui';
import { useToday } from '../../hooks/useToday';
import { SUPPLEMENT_TIMINGS } from '../../lib/defaults';
import { adherenceRange, average } from '../../lib/history';
import type { Meal, Supplement } from '../../lib/types';
import { formatNumber, parseISODate, parseNumberInput, WEEKDAYS_SHORT_FR } from '../../lib/utils';
import { useAppStore } from '../../store/useAppStore';
import { toast } from '../../store/useToast';
import { useUI } from '../../store/useUI';
import { AIGenerator } from '../ai/AIGenerator';
import { NutritionTab } from '../nutrition/NutritionTab';

export function DietPage() {
  const tab = useUI((s) => s.dietTab);
  const setTab = useUI((s) => s.setDietTab);
  const [editMode, setEditMode] = useState(false);
  return (
    <>
      <Header title="Diète & Suppléments" subtitle="Repas, calories, macros et suppléments" />
      <main className="mx-auto flex max-w-2xl flex-col gap-4 px-4 py-4">
        <div className="flex items-center gap-2">
          <Segmented
            className="flex-1"
            value={tab}
            onChange={setTab}
            options={[
              { value: 'diet', label: <><UtensilsCrossed size={16} className="hidden min-[400px]:block" /> Diète</> },
              { value: 'macros', label: <><PieChart size={16} className="hidden min-[400px]:block" /> Macros</> },
              { value: 'supplements', label: <><Pill size={16} className="hidden min-[400px]:block" /> Suppl.</> },
            ]}
          />
          {tab !== 'macros' && (
          <IconButton
            label={editMode ? 'Terminer la modification du plan' : 'Modifier le plan'}
            tone="secondary"
            onClick={() => setEditMode(!editMode)}
            className={cx('h-11 w-11', editMode && 'border-blue bg-blue text-white hover:bg-blue')}
          >
            <Settings2 size={20} />
          </IconButton>
          )}
        </div>
        {editMode && tab !== 'macros' && (
          <p className="animate-fade rounded-xl border border-blue/30 bg-blue/10 px-3 py-2 text-sm text-blue-strong">
            Mode édition du plan : ajoutez, modifiez, réordonnez ou supprimez. L’historique d’adhérence n’est pas affecté.
          </p>
        )}
        {tab === 'macros' ? (
          <NutritionTab />
        ) : (
          <>
            <AIButton />
            {tab === 'diet' ? <DietTab editMode={editMode} /> : <SupplementsTab editMode={editMode} />}
          </>
        )}
      </main>
    </>
  );
}

function AIButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="blue" block icon={<Sparkles size={18} />} onClick={() => setOpen(true)}>
        Générer diète et suppléments avec l'IA
      </Button>
      {open && <AIGenerator kind="diet" onClose={() => setOpen(false)} />}
    </>
  );
}

// ──────────────────────────────────────────────────────────────── Diète ──

function DietTab({ editMode }: { editMode: boolean }) {
  const today = useToday();
  const meals = useAppStore((s) => s.plans.diet.meals);
  const daily = useAppStore((s) => s.logs.daily[today]);
  const toggleMeal = useAppStore((s) => s.toggleMeal);
  const moveMeal = useAppStore((s) => s.moveMeal);
  const [editing, setEditing] = useState<Meal | 'new' | null>(null);
  const [noteOpen, setNoteOpen] = useState<string | null>(null);

  const totals = useMemo(() => {
    let kcal = 0, prot = 0, kcalDone = 0, protDone = 0;
    for (const m of meals) {
      kcal += m.calories ?? 0;
      prot += m.protein ?? 0;
      if (daily?.meals[m.id]?.done) {
        kcalDone += m.calories ?? 0;
        protDone += m.protein ?? 0;
      }
    }
    return { kcal, prot, kcalDone, protDone };
  }, [meals, daily]);

  const doneCount = meals.filter((m) => daily?.meals[m.id]?.done).length;

  return (
    <>
      <Card>
        <div className="mb-3 flex items-end justify-between">
          <div>
            <p className="text-sm text-muted">Repas validés aujourd'hui</p>
            <p className="tabular text-2xl font-bold">
              {doneCount}
              <span className="text-muted">/{meals.length}</span>
            </p>
          </div>
          <div className="flex flex-col items-end gap-1 text-sm">
            {totals.kcal > 0 && (
              <span className="tabular flex items-center gap-1">
                <Flame size={14} className="text-warning" /> {formatNumber(totals.kcalDone)} / {formatNumber(totals.kcal)} kcal
              </span>
            )}
            {totals.prot > 0 && (
              <span className="tabular flex items-center gap-1">
                <Beef size={14} className="text-danger" /> {formatNumber(totals.protDone)} / {formatNumber(totals.prot)} g prot.
              </span>
            )}
          </div>
        </div>
        <ProgressBar value={meals.length ? doneCount / meals.length : 0} />
      </Card>

      {meals.length === 0 && (
        <EmptyState icon={<UtensilsCrossed size={30} />} title="Aucun repas dans le plan">
          Ajoutez vos repas types (petit-déjeuner, déjeuner, collation…).
        </EmptyState>
      )}

      {meals.map((m, i) => {
        const entry = daily?.meals[m.id];
        const done = !!entry?.done;
        const showNote = noteOpen === m.id || !!entry?.note;
        return (
          <Card key={m.id} className={cx('transition', done && 'border-accent/50')}>
            <div className="flex items-start gap-3">
              {!editMode && <CheckCircle checked={done} onChange={() => toggleMeal(today, m.id)} label={`Valider ${m.name}`} />}
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className={cx('text-lg font-semibold', done && 'text-accent-strong')}>{m.name}</h3>
                  {m.time && (
                    <Badge>
                      <Clock size={11} /> {m.time}
                    </Badge>
                  )}
                </div>
                {m.foods && <p className="mt-1 text-sm leading-relaxed text-muted">{m.foods}</p>}
                {(m.calories !== undefined || m.protein !== undefined) && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {m.calories !== undefined && <Badge tone="warning">{formatNumber(m.calories)} kcal</Badge>}
                    {m.protein !== undefined && <Badge tone="danger">{formatNumber(m.protein)} g protéines</Badge>}
                    {(m.carbs !== undefined || m.fat !== undefined) && (
                      <Badge>
                        {[m.carbs !== undefined && `G ${formatNumber(m.carbs)} g`, m.fat !== undefined && `L ${formatNumber(m.fat)} g`].filter(Boolean).join(' · ')}
                      </Badge>
                    )}
                  </div>
                )}
              </div>
              {editMode ? (
                <div className="flex shrink-0 flex-col">
                  <IconButton label="Monter" onClick={() => moveMeal(m.id, -1)} disabled={i === 0}>
                    <ArrowUp size={17} />
                  </IconButton>
                  <IconButton label="Descendre" onClick={() => moveMeal(m.id, 1)} disabled={i === meals.length - 1}>
                    <ArrowDown size={17} />
                  </IconButton>
                  <IconButton label="Modifier" onClick={() => setEditing(m)}>
                    <Pencil size={17} />
                  </IconButton>
                </div>
              ) : (
                !showNote && (
                  <IconButton label="Noter un écart ou une substitution" onClick={() => setNoteOpen(m.id)}>
                    <MessageSquareText size={18} />
                  </IconButton>
                )
              )}
            </div>
            {!editMode && showNote && <MealNote date={today} mealId={m.id} autoFocus={noteOpen === m.id && !entry?.note} onDone={() => setNoteOpen(null)} />}
          </Card>
        );
      })}

      {editMode && (
        <Button block variant="primary" icon={<Plus size={18} />} onClick={() => setEditing('new')}>
          Ajouter un repas
        </Button>
      )}

      <AdherenceStrip kind="meals" />

      {editing && <MealForm meal={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
    </>
  );
}

function MealNote({ date, mealId, autoFocus, onDone }: { date: string; mealId: string; autoFocus: boolean; onDone: () => void }) {
  const note = useAppStore((s) => s.logs.daily[date]?.meals[mealId]?.note ?? '');
  const setMealNote = useAppStore((s) => s.setMealNote);
  return (
    <div className="mt-3">
      <Input
        autoFocus={autoFocus}
        aria-label="Écart ou substitution"
        placeholder="Écart / substitution (ex. : riz remplacé par pâtes)"
        value={note}
        onChange={(e) => setMealNote(date, mealId, e.target.value)}
        onBlur={onDone}
        className="h-10 text-sm"
      />
    </div>
  );
}

function MealForm({ meal, onClose }: { meal: Meal | null; onClose: () => void }) {
  const upsertMeal = useAppStore((s) => s.upsertMeal);
  const deleteMeal = useAppStore((s) => s.deleteMeal);
  const [name, setName] = useState(meal?.name ?? '');
  const [time, setTime] = useState(meal?.time ?? '');
  const [foods, setFoods] = useState(meal?.foods ?? '');
  const [kcal, setKcal] = useState(meal?.calories?.toString() ?? '');
  const [prot, setProt] = useState(meal?.protein?.toString() ?? '');
  const [carbs, setCarbs] = useState(meal?.carbs?.toString() ?? '');
  const [fat, setFat] = useState(meal?.fat?.toString() ?? '');

  const save = () => {
    if (!name.trim()) return toast('Donnez un nom au repas.', 'error');
    const calories = parseNumberInput(kcal);
    const protein = parseNumberInput(prot);
    upsertMeal({
      id: meal?.id,
      name: name.trim(),
      time: time.trim() || undefined,
      foods: foods.trim(),
      calories: calories ?? undefined,
      protein: protein ?? undefined,
      carbs: parseNumberInput(carbs) ?? undefined,
      fat: parseNumberInput(fat) ?? undefined,
    });
    toast(meal ? 'Repas mis à jour.' : 'Repas ajouté au plan.');
    onClose();
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={meal ? 'Modifier le repas' : 'Nouveau repas'}
      footer={
        <div className="flex gap-2">
          {meal && (
            <IconButton
              label="Supprimer le repas"
              tone="danger"
              onClick={async () => {
                const ok = await confirm({
                  title: `Supprimer « ${meal.name} » ?`,
                  message: 'Le repas est retiré du plan. L’historique d’adhérence des jours passés est conservé.',
                  confirmLabel: 'Supprimer',
                  danger: true,
                });
                if (ok) {
                  deleteMeal(meal.id);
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
      <div className="flex flex-col gap-3">
        <Field label="Nom du repas">{(id) => <Input id={id} value={name} placeholder="Ex. : Pré-entraînement" onChange={(e) => setName(e.target.value)} />}</Field>
        <Field label="Heure ou moment (optionnel)">{(id) => <Input id={id} value={time} placeholder="Ex. : 16:30 ou 1 h avant la séance" onChange={(e) => setTime(e.target.value)} />}</Field>
        <Field label="Aliments">
          {(id) => <Textarea id={id} rows={3} value={foods} placeholder="Ex. : 100 g riz, 150 g poulet, légumes…" onChange={(e) => setFoods(e.target.value)} />}
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Calories (kcal)">{(id) => <Input id={id} inputMode="numeric" value={kcal} placeholder="Optionnel" onChange={(e) => setKcal(e.target.value)} />}</Field>
          <Field label="Protéines (g)">{(id) => <Input id={id} inputMode="decimal" value={prot} placeholder="Optionnel" onChange={(e) => setProt(e.target.value)} />}</Field>
          <Field label="Glucides (g)">{(id) => <Input id={id} inputMode="decimal" value={carbs} placeholder="Optionnel" onChange={(e) => setCarbs(e.target.value)} />}</Field>
          <Field label="Lipides (g)">{(id) => <Input id={id} inputMode="decimal" value={fat} placeholder="Optionnel" onChange={(e) => setFat(e.target.value)} />}</Field>
        </div>
        <p className="text-xs text-muted">Ces valeurs s’ajoutent à l’onglet Macros quand vous cochez le repas.</p>
      </div>
    </Modal>
  );
}

// ─────────────────────────────────────────────────────────── Suppléments ──

function SupplementsTab({ editMode }: { editMode: boolean }) {
  const today = useToday();
  const supplements = useAppStore((s) => s.plans.supplements);
  const daily = useAppStore((s) => s.logs.daily[today]);
  const toggleSupplement = useAppStore((s) => s.toggleSupplement);
  const moveSupplement = useAppStore((s) => s.moveSupplement);
  const [editing, setEditing] = useState<Supplement | 'new' | null>(null);

  const groups = useMemo(() => {
    const map = new Map<string, Supplement[]>();
    for (const s of supplements) {
      const k = s.timing || 'Sans moment précis';
      map.set(k, [...(map.get(k) ?? []), s]);
    }
    return [...map.entries()];
  }, [supplements]);

  const doneCount = supplements.filter((s) => daily?.supplements[s.id]?.done).length;

  return (
    <>
      <Card>
        <div className="mb-3 flex items-end justify-between">
          <div>
            <p className="text-sm text-muted">Prises validées aujourd'hui</p>
            <p className="tabular text-2xl font-bold">
              {doneCount}
              <span className="text-muted">/{supplements.length}</span>
            </p>
          </div>
          {doneCount === supplements.length && supplements.length > 0 && <Badge tone="blue">Tout est pris ✓</Badge>}
        </div>
        <ProgressBar value={supplements.length ? doneCount / supplements.length : 0} color="var(--blue)" />
      </Card>

      {supplements.length === 0 && (
        <EmptyState icon={<Pill size={30} />} title="Aucun supplément dans le plan">
          Ajoutez vos suppléments avec leur dosage et leur moment de prise.
        </EmptyState>
      )}

      {editMode ? (
        <div className="flex flex-col gap-2">
          {supplements.map((s, i) => (
            <Card key={s.id} className="flex items-center gap-2 py-3">
              <button type="button" className="min-w-0 flex-1 text-left" onClick={() => setEditing(s)}>
                <p className="truncate font-semibold">{s.name}</p>
                <p className="truncate text-sm text-muted">{[s.dosage, s.timing].filter(Boolean).join(' · ')}</p>
              </button>
              <IconButton label="Monter" onClick={() => moveSupplement(s.id, -1)} disabled={i === 0}>
                <ArrowUp size={17} />
              </IconButton>
              <IconButton label="Descendre" onClick={() => moveSupplement(s.id, 1)} disabled={i === supplements.length - 1}>
                <ArrowDown size={17} />
              </IconButton>
              <IconButton label="Modifier" onClick={() => setEditing(s)}>
                <Pencil size={17} />
              </IconButton>
            </Card>
          ))}
          <Button block variant="primary" icon={<Plus size={18} />} onClick={() => setEditing('new')}>
            Ajouter un supplément
          </Button>
        </div>
      ) : (
        groups.map(([timing, items]) => (
          <div key={timing}>
            <SectionTitle>{timing}</SectionTitle>
            <div className="flex flex-col gap-2">
              {items.map((s) => {
                const done = !!daily?.supplements[s.id]?.done;
                return (
                  <Card key={s.id} className={cx('flex items-center gap-3 py-3 transition', done && 'border-blue/50')}>
                    <CheckCircle checked={done} onChange={() => toggleSupplement(today, s.id)} label={`Valider ${s.name}`} tone="blue" />
                    <button type="button" onClick={() => toggleSupplement(today, s.id)} className="min-w-0 flex-1 text-left">
                      <p className={cx('font-semibold', done && 'text-blue-strong')}>{s.name}</p>
                      {s.dosage && <p className="text-sm text-muted">{s.dosage}</p>}
                    </button>
                  </Card>
                );
              })}
            </div>
          </div>
        ))
      )}

      <AdherenceStrip kind="supplements" />

      {editing && <SupplementForm supplement={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
    </>
  );
}

function SupplementForm({ supplement, onClose }: { supplement: Supplement | null; onClose: () => void }) {
  const upsert = useAppStore((s) => s.upsertSupplement);
  const remove = useAppStore((s) => s.deleteSupplement);
  const [name, setName] = useState(supplement?.name ?? '');
  const [dosage, setDosage] = useState(supplement?.dosage ?? '');
  const [timing, setTiming] = useState(supplement?.timing ?? SUPPLEMENT_TIMINGS[0]);

  const save = () => {
    if (!name.trim()) return toast('Donnez un nom au supplément.', 'error');
    upsert({ id: supplement?.id, name: name.trim(), dosage: dosage.trim(), timing: timing.trim() });
    toast(supplement ? 'Supplément mis à jour.' : 'Supplément ajouté au plan.');
    onClose();
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={supplement ? 'Modifier le supplément' : 'Nouveau supplément'}
      footer={
        <div className="flex gap-2">
          {supplement && (
            <IconButton
              label="Supprimer le supplément"
              tone="danger"
              onClick={async () => {
                const ok = await confirm({
                  title: `Supprimer « ${supplement.name} » ?`,
                  message: 'Le supplément est retiré du plan. L’historique des jours passés est conservé.',
                  confirmLabel: 'Supprimer',
                  danger: true,
                });
                if (ok) {
                  remove(supplement.id);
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
      <div className="flex flex-col gap-3">
        <Field label="Nom">{(id) => <Input id={id} value={name} placeholder="Ex. : Oméga-3" onChange={(e) => setName(e.target.value)} />}</Field>
        <Field label="Dosage">{(id) => <Input id={id} value={dosage} placeholder="Ex. : 5 g, 1 scoop, 2 gélules" onChange={(e) => setDosage(e.target.value)} />}</Field>
        <Field label="Moment de prise">{(id) => <Input id={id} value={timing} onChange={(e) => setTiming(e.target.value)} list="supp-timings" />}</Field>
        <datalist id="supp-timings">
          {SUPPLEMENT_TIMINGS.map((t) => (
            <option key={t} value={t} />
          ))}
        </datalist>
        <div className="flex flex-wrap gap-1.5">
          {SUPPLEMENT_TIMINGS.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTiming(t)}
              className={cx('rounded-full px-3 py-1.5 text-sm transition', timing === t ? 'bg-blue text-white' : 'bg-surface-2 text-muted hover:text-fg')}
            >
              {t}
            </button>
          ))}
        </div>
      </div>
    </Modal>
  );
}

// ───────────────────────────────────────────────────── Historique d'adhérence ──

function AdherenceStrip({ kind }: { kind: 'meals' | 'supplements' }) {
  const today = useToday();
  const daily = useAppStore((s) => s.logs.daily);
  const days = useMemo(() => adherenceRange(daily, today, 14), [daily, today]);
  const values = days.map((d) => d[kind]);
  const avg7 = average(values.slice(-7));
  const color = kind === 'meals' ? 'var(--accent)' : 'var(--blue)';

  return (
    <Card>
      <SectionTitle action={<span className="tabular text-sm font-semibold">{avg7 === null ? '—' : `${Math.round(avg7 * 100)} % sur 7 j`}</span>}>
        Adhérence — 14 derniers jours
      </SectionTitle>
      <div className="flex h-24 items-end gap-1">
        {days.map((d) => {
          const v = d[kind];
          const isToday = d.date === today;
          return (
            <div key={d.date} className="flex h-full flex-1 flex-col items-center justify-end gap-1" title={`${d.date} : ${v === null ? 'aucune donnée' : Math.round(v * 100) + ' %'}`}>
              <div className="relative flex w-full flex-1 items-end overflow-hidden rounded-md bg-surface-2">
                <div className="w-full rounded-md transition-all duration-500" style={{ height: `${(v ?? 0) * 100}%`, background: color, opacity: isToday ? 1 : 0.75 }} />
              </div>
              <span className={cx('text-[10px]', isToday ? 'font-bold text-fg' : 'text-muted')}>{WEEKDAYS_SHORT_FR[parseISODate(d.date).getDay()].charAt(0)}</span>
            </div>
          );
        })}
      </div>
      <p className="mt-2 text-xs text-muted">Chaque jour est conservé dans l’historique, même après la remise à zéro de minuit ou un changement de plan.</p>
    </Card>
  );
}
