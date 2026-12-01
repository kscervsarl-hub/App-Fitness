import { Camera, ChevronLeft, ChevronRight, History, Loader2, PenLine, Pencil, ScanBarcode, UtensilsCrossed } from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';
import { Button, Card, cx, ProgressBar, SectionTitle } from '../../components/ui';
import { useToday } from '../../hooks/useToday';
import { calorieHistory, dayTotals, recentFoods, resolveTargets } from '../../lib/nutrition';
import { fetchProduct, FoodLookupError } from '../../lib/openFoodFacts';
import type { FoodEntry } from '../../lib/types';
import { addDays, formatDayMonth, formatNumber, parseISODate, relativeDay, WEEKDAYS_SHORT_FR } from '../../lib/utils';
import { useAppStore } from '../../store/useAppStore';
import { toast } from '../../store/useToast';
import { useUI } from '../../store/useUI';
import { BarcodeScanner } from './BarcodeScanner';
import { FoodQuantityModal, ManualFoodModal, TargetsModal, type QuantitySource } from './FoodForms';
import { MACRO_COLORS, MacroBar } from './MacroBar';
import { PhotoMeal } from './PhotoMeal';

type ModalState =
  | null
  | { kind: 'scan' }
  | { kind: 'photo' }
  | { kind: 'manual' }
  | { kind: 'targets' }
  | { kind: 'quantity'; food: QuantitySource; grams?: number; editId?: string }
  | { kind: 'edit-manual'; entry: FoodEntry };


const SOURCE_ICON: Record<FoodEntry['source'], ReactNode> = {
  barcode: <ScanBarcode size={15} />,
  photo: <Camera size={15} />,
  manual: <PenLine size={15} />,
  recent: <History size={15} />,
};

export function NutritionTab() {
  const today = useToday();
  const [date, setDate] = useState(today);
  const plans = useAppStore((s) => s.plans);
  const daily = useAppStore((s) => s.logs.daily);
  const addFood = useAppStore((s) => s.addFood);
  const updateFood = useAppStore((s) => s.updateFood);
  const deleteFood = useAppStore((s) => s.deleteFood);
  const setDietTargets = useAppStore((s) => s.setDietTargets);
  const setDietTab = useUI((s) => s.setDietTab);
  const [modal, setModal] = useState<ModalState>(null);
  const [lookingUp, setLookingUp] = useState(false);

  const day = daily[date];
  const totals = dayTotals(day);
  const targets = resolveTargets(plans);
  const recents = useMemo(() => recentFoods(daily), [daily]);
  const foods = [...(day?.foods ?? [])].sort((a, b) => a.addedAt.localeCompare(b.addedAt));
  const checkedMeals = plans.diet.meals
    .map((m) => ({ meal: m, entry: day?.meals[m.id] }))
    .filter((x) => x.entry?.done);

  const onBarcode = async (code: string) => {
    setModal(null);
    setLookingUp(true);
    try {
      const p = await fetchProduct(code);
      if (!p) {
        toast(`Produit ${code} introuvable dans Open Food Facts. Saisissez-le à la main.`, 'info');
        setModal({ kind: 'manual' });
        return;
      }
      setModal({ kind: 'quantity', food: { ...p, barcode: p.code, source: 'barcode' } });
    } catch (e) {
      toast(e instanceof FoodLookupError ? e.message : 'Recherche impossible pour le moment.', 'error');
    } finally {
      setLookingUp(false);
    }
  };

  const openEntry = (f: FoodEntry) => {
    if (f.per100) setModal({ kind: 'quantity', food: { name: f.name, brand: f.brand, barcode: f.barcode, per100: f.per100, source: f.source }, grams: f.grams, editId: f.id });
    else setModal({ kind: 'edit-manual', entry: f });
  };

  const addRecent = (f: FoodEntry) => {
    if (f.per100) {
      setModal({ kind: 'quantity', food: { name: f.name, brand: f.brand, barcode: f.barcode, per100: f.per100, source: 'recent' }, grams: f.grams });
    } else {
      addFood(date, { name: f.name, source: 'recent', grams: f.grams, calories: f.calories, protein: f.protein, carbs: f.carbs, fat: f.fat });
      toast(`${f.name} ajouté.`);
    }
  };

  const dayLabel = date === today ? "Aujourd'hui" : relativeDay(date, today).replace(/^./, (c) => c.toUpperCase());

  return (
    <>
      {/* Navigation entre les jours (pour compléter un oubli) */}
      <div className="flex items-center justify-between">
        <button type="button" onClick={() => setDate(addDays(date, -1))} className="flex h-10 w-10 items-center justify-center rounded-xl text-muted hover:bg-surface-2 hover:text-fg" aria-label="Jour précédent">
          <ChevronLeft size={20} />
        </button>
        <p className="text-center font-semibold">
          {dayLabel}
          {date !== today && <span className="block text-xs font-normal text-muted">{formatDayMonth(date)}</span>}
        </p>
        <button
          type="button"
          onClick={() => setDate(addDays(date, 1))}
          disabled={date >= today}
          className="flex h-10 w-10 items-center justify-center rounded-xl text-muted hover:bg-surface-2 hover:text-fg disabled:opacity-30"
          aria-label="Jour suivant"
        >
          <ChevronRight size={20} />
        </button>
      </div>

      <DaySummary totals={totals} targets={targets} onEditTargets={() => setModal({ kind: 'targets' })} />

      <div className="grid grid-cols-3 gap-2">
        <AddButton icon={<ScanBarcode size={22} />} label="Code-barres" onClick={() => setModal({ kind: 'scan' })} />
        <AddButton icon={<Camera size={22} />} label="Photo IA" onClick={() => setModal({ kind: 'photo' })} />
        <AddButton icon={<PenLine size={22} />} label="Saisie" onClick={() => setModal({ kind: 'manual' })} />
      </div>

      {lookingUp && (
        <Card className="flex items-center gap-3 py-3" aria-live="polite">
          <Loader2 size={18} className="animate-spin text-accent" /> Recherche du produit dans Open Food Facts…
        </Card>
      )}

      {recents.length > 0 && (
        <div>
          <SectionTitle>Ajout rapide</SectionTitle>
          <div className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
            {recents.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => addRecent(f)}
                className="flex shrink-0 flex-col items-start rounded-2xl border border-line bg-surface px-3 py-2 text-left transition hover:bg-surface-2"
              >
                <span className="max-w-40 truncate text-sm font-medium">{f.name}</span>
                <span className="tabular text-xs text-muted">
                  {f.grams ? `${formatNumber(f.grams)} g · ` : ''}
                  {formatNumber(f.calories)} kcal
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      <Card>
        <SectionTitle>Repas du plan cochés</SectionTitle>
        {checkedMeals.length === 0 ? (
          <p className="text-sm text-muted">
            Aucun pour ce jour. Cochez vos repas dans l’onglet{' '}
            <button type="button" className="font-medium text-blue-strong underline" onClick={() => setDietTab('diet')}>
              Diète
            </button>{' '}
            : leurs valeurs s’ajoutent automatiquement ici.
          </p>
        ) : (
          <ul className="flex flex-col divide-y divide-line">
            {checkedMeals.map(({ meal, entry }) => (
              <li key={meal.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                <span className="flex min-w-0 items-center gap-2">
                  <UtensilsCrossed size={15} className="shrink-0 text-accent" />
                  <span className="truncate">{entry?.name ?? meal.name}</span>
                </span>
                <span className="tabular shrink-0 text-muted">
                  {entry?.calories !== undefined ? `${formatNumber(entry.calories)} kcal` : 'kcal non renseignées'}
                  {entry?.protein !== undefined && ` · P ${formatNumber(entry.protein)} g`}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card>
        <SectionTitle>Aliments ajoutés ({foods.length})</SectionTitle>
        {foods.length === 0 ? (
          <p className="text-sm text-muted">Scannez un produit, photographiez une assiette ou saisissez un aliment.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-line">
            {foods.map((f) => (
              <li key={f.id}>
                <button type="button" onClick={() => openEntry(f)} className="flex w-full items-center gap-3 py-2.5 text-left">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface-2 text-muted">{SOURCE_ICON[f.source]}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{f.name}</span>
                    <span className="block truncate text-xs text-muted">
                      {[f.brand, f.grams ? `${formatNumber(f.grams)} g` : null, `P ${formatNumber(f.protein)} g`, f.carbs !== undefined && `G ${formatNumber(f.carbs)} g`, f.fat !== undefined && `L ${formatNumber(f.fat)} g`]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  </span>
                  <span className="tabular shrink-0 text-sm font-semibold">{formatNumber(f.calories)} kcal</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <CalorieHistory end={today} target={targets.calories} />

      {/* Fenêtres */}
      {modal?.kind === 'scan' && <BarcodeScanner onDetected={onBarcode} onClose={() => setModal(null)} />}
      {modal?.kind === 'photo' && <PhotoMeal date={date} onClose={() => setModal(null)} />}
      {modal?.kind === 'manual' && (
        <ManualFoodModal
          onClose={() => setModal(null)}
          onConfirm={(e) => {
            addFood(date, e);
            toast(`${e.name} ajouté (${formatNumber(e.calories)} kcal).`);
            setModal(null);
          }}
        />
      )}
      {modal?.kind === 'edit-manual' && (
        <ManualFoodModal
          entry={modal.entry}
          onClose={() => setModal(null)}
          onDelete={() => {
            deleteFood(date, modal.entry.id);
            setModal(null);
          }}
          onConfirm={(e) => {
            updateFood(date, modal.entry.id, e);
            setModal(null);
          }}
        />
      )}
      {modal?.kind === 'quantity' && (
        <FoodQuantityModal
          food={modal.food}
          initialGrams={modal.grams}
          title={modal.editId ? 'Modifier la quantité' : 'Ajouter au journal'}
          onClose={() => setModal(null)}
          onDelete={
            modal.editId
              ? () => {
                  deleteFood(date, modal.editId!);
                  setModal(null);
                }
              : undefined
          }
          onConfirm={(e) => {
            if (modal.editId) updateFood(date, modal.editId, { ...e, source: modal.food.source });
            else {
              addFood(date, e);
              toast(`${e.name} ajouté (${formatNumber(e.calories)} kcal).`);
            }
            setModal(null);
          }}
        />
      )}
      {modal?.kind === 'targets' && <TargetsModal targets={plans.diet.targets} onSave={setDietTargets} onClose={() => setModal(null)} />}
    </>
  );
}

function AddButton({ icon, label, onClick }: { icon: ReactNode; label: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex flex-col items-center gap-1.5 rounded-2xl border border-line bg-surface py-3 text-sm font-medium transition hover:bg-surface-2 active:scale-[0.98]">
      <span className="text-accent-strong">{icon}</span>
      {label}
    </button>
  );
}

function DaySummary({
  totals,
  targets,
  onEditTargets,
}: {
  totals: ReturnType<typeof dayTotals>;
  targets: ReturnType<typeof resolveTargets>;
  onEditTargets: () => void;
}) {
  const goal = targets.calories;
  const diff = goal ? goal - totals.calories : null;
  const over = diff !== null && diff < 0;
  return (
    <Card>
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <p className="text-sm text-muted">Calories</p>
          <p className="tabular text-3xl font-bold leading-tight">
            {formatNumber(totals.calories)}
            {goal && <span className="text-lg font-semibold text-muted"> / {formatNumber(goal)} kcal</span>}
          </p>
          {diff !== null && (
            <p className={cx('text-sm', over ? 'text-warning' : 'text-muted')}>
              {over ? `${formatNumber(-diff)} kcal au-dessus de l’objectif` : `Reste ${formatNumber(diff)} kcal`}
            </p>
          )}
        </div>
        <Button size="sm" icon={<Pencil size={14} />} onClick={onEditTargets}>
          Objectifs
        </Button>
      </div>
      <ProgressBar value={goal ? totals.calories / goal : 0} color={over ? 'var(--warning)' : 'var(--accent)'} className="mb-4 h-2.5" />
      <div className="flex flex-col gap-3">
        <MacroBar label="Protéines" value={totals.protein} target={targets.protein} color={MACRO_COLORS.protein} />
        <MacroBar label="Glucides" value={totals.carbs} target={targets.carbs} color={MACRO_COLORS.carbs} />
        <MacroBar label="Lipides" value={totals.fat} target={targets.fat} color={MACRO_COLORS.fat} />
      </div>
      {targets.derived && (
        <p className="mt-3 text-xs text-muted">
          {goal ? 'Objectifs = somme des repas de votre plan. ' : 'Aucun objectif défini. '}
          <button type="button" onClick={onEditTargets} className="font-medium text-blue-strong underline">
            Définir mes objectifs
          </button>
        </p>
      )}
    </Card>
  );
}

function CalorieHistory({ end, target }: { end: string; target?: number }) {
  const daily = useAppStore((s) => s.logs.daily);
  const days = useMemo(() => calorieHistory(daily, end, 14), [daily, end]);
  const values = days.map((d) => d.calories).filter((v): v is number => v !== null);
  if (!values.length) return null;
  const max = Math.max(...values, target ?? 0) * 1.1;
  const last7 = days.slice(-7).map((d) => d.calories).filter((v): v is number => v !== null);
  const avg = last7.length ? Math.round(last7.reduce((a, b) => a + b, 0) / last7.length) : null;
  const prot7 = days.slice(-7).map((d) => d.protein).filter((v): v is number => v !== null);
  const avgP = prot7.length ? Math.round(prot7.reduce((a, b) => a + b, 0) / prot7.length) : null;

  return (
    <Card>
      <SectionTitle action={avg !== null && <span className="tabular text-sm font-semibold">{formatNumber(avg)} kcal / j sur 7 j</span>}>Calories — 14 jours</SectionTitle>
      <div className="mt-5 flex flex-col gap-1">
        {/* Zone des barres : la ligne d'objectif est positionnée dans la même échelle. */}
        <div className="relative flex h-24 items-end gap-1">
          {target && (
            <div className="pointer-events-none absolute inset-x-0 border-t border-muted/70" style={{ bottom: `${(target / max) * 100}%` }}>
              <span className="tabular absolute -top-4 right-0 text-[10px] text-muted">objectif {formatNumber(target)}</span>
            </div>
          )}
          {days.map((d) => (
            <div
              key={d.date}
              className="flex-1 rounded-t-[4px]"
              style={{ height: `${((d.calories ?? 0) / max) * 100}%`, background: 'var(--accent)', opacity: d.date === end ? 1 : 0.75 }}
              title={`${d.date} : ${d.calories === null ? 'aucune saisie' : `${d.calories} kcal`}`}
            />
          ))}
        </div>
        <div className="flex gap-1">
          {days.map((d) => (
            <span key={d.date} className={cx('flex-1 text-center text-[10px]', d.date === end ? 'font-bold text-fg' : 'text-muted')}>
              {WEEKDAYS_SHORT_FR[parseISODate(d.date).getDay()].charAt(0)}
            </span>
          ))}
        </div>
      </div>
      {avgP !== null && <p className="mt-2 text-xs text-muted">Protéines : {formatNumber(avgP)} g / jour en moyenne sur 7 jours (jours saisis uniquement).</p>}
    </Card>
  );
}
