import { AlertTriangle, Calculator, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Badge, Button, Field, IconButton, Input, Modal } from '../../components/ui';
import { kcalFromMacros, scaleMacros, suggestTargets } from '../../lib/nutrition';
import type { FoodEntry, MacroTargets, Macros } from '../../lib/types';
import { formatNumber, parseNumberInput } from '../../lib/utils';
import { useAI } from '../../store/useAI';
import { toast } from '../../store/useToast';

export interface QuantitySource {
  name: string;
  brand?: string;
  barcode?: string;
  per100: Macros;
  servingG?: number;
  imageUrl?: string;
  incomplete?: boolean;
  source: FoodEntry['source'];
}

function MacroLine({ m }: { m: Macros }) {
  return (
    <div className="grid grid-cols-4 gap-2 text-center">
      {[
        ['kcal', formatNumber(m.calories, 0)],
        ['Prot.', `${formatNumber(m.protein)} g`],
        ['Gluc.', `${formatNumber(m.carbs)} g`],
        ['Lip.', `${formatNumber(m.fat)} g`],
      ].map(([label, value]) => (
        <div key={label} className="rounded-xl bg-surface-2 px-1 py-2">
          <p className="tabular text-base font-bold">{value}</p>
          <p className="text-[11px] text-muted">{label}</p>
        </div>
      ))}
    </div>
  );
}

/** Choix de la quantité d'un produit (valeurs pour 100 g connues). */
export function FoodQuantityModal({
  food,
  initialGrams,
  onConfirm,
  onClose,
  onDelete,
  title = 'Ajouter au journal',
}: {
  food: QuantitySource;
  initialGrams?: number;
  onConfirm: (entry: Omit<FoodEntry, 'id' | 'addedAt'>) => void;
  onClose: () => void;
  onDelete?: () => void;
  title?: string;
}) {
  const [grams, setGrams] = useState(String(initialGrams ?? food.servingG ?? 100));
  const g = parseNumberInput(grams);
  const valid = g !== null && g > 0 && g <= 5000;
  const m = scaleMacros(food.per100, valid ? g : 0);
  const presets = [...new Set([food.servingG, 30, 50, 100, 150, 200].filter((x): x is number => !!x))];

  return (
    <Modal
      open
      onClose={onClose}
      title={title}
      footer={
        <div className="flex gap-2">
          {onDelete && (
            <IconButton label="Supprimer du journal" tone="danger" onClick={onDelete}>
              <Trash2 size={18} />
            </IconButton>
          )}
          <Button
            variant="primary"
            block
            disabled={!valid}
            onClick={() =>
              onConfirm({
                name: food.name,
                brand: food.brand,
                barcode: food.barcode,
                source: food.source,
                grams: g!,
                per100: food.per100,
                ...m,
              })
            }
          >
            {onDelete ? 'Enregistrer' : 'Ajouter'}
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-3">
          {food.imageUrl && <img src={food.imageUrl} alt="" className="h-16 w-16 shrink-0 rounded-xl bg-white object-contain" />}
          <div className="min-w-0">
            <p className="font-semibold leading-snug">{food.name}</p>
            {food.brand && <p className="text-sm text-muted">{food.brand}</p>}
            <p className="mt-1 text-xs text-muted">
              Pour 100 g : {formatNumber(food.per100.calories, 0)} kcal · P {formatNumber(food.per100.protein)} g · G {formatNumber(food.per100.carbs)} g · L {formatNumber(food.per100.fat)} g
            </p>
          </div>
        </div>
        {food.incomplete && (
          <p className="flex items-start gap-2 rounded-xl bg-warning/10 p-2.5 text-sm text-warning">
            <AlertTriangle size={16} className="mt-0.5 shrink-0" /> Valeurs incomplètes dans Open Food Facts : vérifiez l’emballage.
          </p>
        )}
        <Field label="Quantité consommée (g ou ml)">
          {(id) => <Input id={id} inputMode="decimal" value={grams} onChange={(e) => setGrams(e.target.value)} className="tabular text-lg font-semibold" />}
        </Field>
        <div className="-mt-1 flex flex-wrap gap-1.5">
          {presets.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setGrams(String(p))}
              className={`rounded-full px-3 py-1.5 text-sm transition ${g === p ? 'bg-blue text-white' : 'bg-surface-2 text-muted hover:text-fg'}`}
            >
              {p === food.servingG ? `1 portion (${p} g)` : `${p} g`}
            </button>
          ))}
        </div>
        <MacroLine m={m} />
      </div>
    </Modal>
  );
}

/** Saisie libre (ou modification d'une entrée sans valeurs pour 100 g). */
export function ManualFoodModal({
  entry,
  onConfirm,
  onClose,
  onDelete,
}: {
  entry?: FoodEntry;
  onConfirm: (entry: Omit<FoodEntry, 'id' | 'addedAt'>) => void;
  onClose: () => void;
  onDelete?: () => void;
}) {
  const [name, setName] = useState(entry?.name ?? '');
  const [grams, setGrams] = useState(entry?.grams?.toString() ?? '');
  const [kcal, setKcal] = useState(entry ? String(entry.calories) : '');
  const [prot, setProt] = useState(entry ? String(entry.protein) : '');
  const [carbs, setCarbs] = useState(entry?.carbs?.toString() ?? '');
  const [fat, setFat] = useState(entry?.fat?.toString() ?? '');

  const p = parseNumberInput(prot) ?? 0;
  const c = parseNumberInput(carbs) ?? 0;
  const f = parseNumberInput(fat) ?? 0;
  const computed = kcalFromMacros(p, c, f);

  const save = () => {
    if (!name.trim()) return toast('Donnez un nom à l’aliment.', 'error');
    const calories = parseNumberInput(kcal) ?? (computed > 0 ? computed : null);
    if (calories === null || calories < 0 || calories > 10000) return toast('Indiquez les calories (ou les macros pour les calculer).', 'error');
    const g = parseNumberInput(grams);
    onConfirm({
      name: name.trim(),
      source: entry?.source === 'photo' ? 'photo' : 'manual',
      calories: Math.round(calories),
      protein: p,
      ...(carbs.trim() ? { carbs: c } : {}),
      ...(fat.trim() ? { fat: f } : {}),
      ...(g !== null && g > 0 ? { grams: g } : {}),
    });
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={entry ? 'Modifier l’aliment' : 'Saisie manuelle'}
      footer={
        <div className="flex gap-2">
          {onDelete && (
            <IconButton label="Supprimer du journal" tone="danger" onClick={onDelete}>
              <Trash2 size={18} />
            </IconButton>
          )}
          <Button variant="primary" block onClick={save}>
            {entry ? 'Enregistrer' : 'Ajouter'}
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-3">
        <Field label="Aliment ou plat">{(id) => <Input id={id} value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex. : Pizza margherita (1/2)" />}</Field>
        <Field label="Quantité en grammes (optionnel)">{(id) => <Input id={id} inputMode="decimal" value={grams} onChange={(e) => setGrams(e.target.value)} />}</Field>
        <p className="text-sm font-medium text-muted">Valeurs pour la quantité consommée</p>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Calories (kcal)">
            {(id) => <Input id={id} inputMode="numeric" value={kcal} onChange={(e) => setKcal(e.target.value)} placeholder={computed > 0 ? `≈ ${computed}` : ''} />}
          </Field>
          <Field label="Protéines (g)">{(id) => <Input id={id} inputMode="decimal" value={prot} onChange={(e) => setProt(e.target.value)} />}</Field>
          <Field label="Glucides (g)">{(id) => <Input id={id} inputMode="decimal" value={carbs} onChange={(e) => setCarbs(e.target.value)} />}</Field>
          <Field label="Lipides (g)">{(id) => <Input id={id} inputMode="decimal" value={fat} onChange={(e) => setFat(e.target.value)} />}</Field>
        </div>
        <p className="text-xs text-muted">Calories vides : calculées depuis les macros (4 kcal/g protéines et glucides, 9 kcal/g lipides).</p>
      </div>
    </Modal>
  );
}

/** Objectifs quotidiens de calories et macros. */
export function TargetsModal({ targets, onSave, onClose }: { targets?: MacroTargets; onSave: (t: MacroTargets | undefined) => void; onClose: () => void }) {
  const profile = useAI((s) => s.profile);
  const [v, setV] = useState({
    calories: targets?.calories?.toString() ?? '',
    protein: targets?.protein?.toString() ?? '',
    carbs: targets?.carbs?.toString() ?? '',
    fat: targets?.fat?.toString() ?? '',
  });
  const suggestion = suggestTargets(profile);
  const parsed = (s: string) => {
    const n = parseNumberInput(s);
    return n !== null && n > 0 ? Math.round(n) : undefined;
  };
  const p = parsed(v.protein) ?? 0;
  const c = parsed(v.carbs) ?? 0;
  const f = parsed(v.fat) ?? 0;
  const fromMacros = kcalFromMacros(p, c, f);

  return (
    <Modal
      open
      onClose={onClose}
      title="Objectifs du jour"
      footer={
        <div className="flex gap-2">
          {targets && (
            <Button
              onClick={() => {
                onSave(undefined);
                onClose();
              }}
            >
              Effacer
            </Button>
          )}
          <Button
            variant="primary"
            block
            onClick={() => {
              onSave({ calories: parsed(v.calories), protein: parsed(v.protein), carbs: parsed(v.carbs), fat: parsed(v.fat) });
              onClose();
            }}
          >
            Enregistrer
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-3">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Calories (kcal)">{(id) => <Input id={id} inputMode="numeric" value={v.calories} onChange={(e) => setV({ ...v, calories: e.target.value })} />}</Field>
          <Field label="Protéines (g)">{(id) => <Input id={id} inputMode="numeric" value={v.protein} onChange={(e) => setV({ ...v, protein: e.target.value })} />}</Field>
          <Field label="Glucides (g)">{(id) => <Input id={id} inputMode="numeric" value={v.carbs} onChange={(e) => setV({ ...v, carbs: e.target.value })} />}</Field>
          <Field label="Lipides (g)">{(id) => <Input id={id} inputMode="numeric" value={v.fat} onChange={(e) => setV({ ...v, fat: e.target.value })} />}</Field>
        </div>
        {fromMacros > 0 && (
          <p className="text-xs text-muted">
            Les macros saisies représentent ≈ {formatNumber(fromMacros)} kcal
            {parsed(v.calories) && Math.abs(fromMacros - parsed(v.calories)!) > 150 ? ' (écart important avec l’objectif calorique).' : '.'}
          </p>
        )}
        {suggestion ? (
          <div className="rounded-2xl border border-line p-3">
            <p className="mb-2 flex items-center gap-2 text-sm font-semibold">
              <Calculator size={16} /> Suggestion selon votre profil
            </p>
            <div className="mb-3 flex flex-wrap gap-1.5">
              <Badge tone="warning">{formatNumber(suggestion.calories)} kcal</Badge>
              <Badge tone="danger">P {suggestion.protein} g</Badge>
              <Badge tone="blue">G {suggestion.carbs} g</Badge>
              <Badge>L {suggestion.fat} g</Badge>
            </div>
            <Button size="sm" onClick={() => setV({ calories: String(suggestion.calories), protein: String(suggestion.protein), carbs: String(suggestion.carbs), fat: String(suggestion.fat) })}>
              Utiliser cette suggestion
            </Button>
          </div>
        ) : (
          <p className="text-xs text-muted">
            Astuce : renseignez âge, taille, poids et objectif dans « Générer avec l’IA › Mon profil physique » pour obtenir une suggestion calculée.
          </p>
        )}
        <p className="text-xs text-muted">Sans objectif saisi, l’app utilise la somme des repas de votre plan.</p>
      </div>
    </Modal>
  );
}
