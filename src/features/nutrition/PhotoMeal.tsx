import { AlertTriangle, Camera, ImagePlus, KeyRound, Loader2, Plus, Sparkles, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { NumberCell } from '../../components/NumberCell';
import { Badge, Button, Input, Modal, Textarea } from '../../components/ui';
import { AIError, analyzeMealPhoto, formatUsd, type MealPhotoItem, type MealPhotoResult } from '../../lib/ai';
import { resizeImage, type ResizedImage } from '../../lib/image';
import { formatNumber } from '../../lib/utils';
import { useAI } from '../../store/useAI';
import { useAppStore } from '../../store/useAppStore';
import { toast } from '../../store/useToast';
import { useUI } from '../../store/useUI';

type Phase = 'pick' | 'ready' | 'loading' | 'result' | 'error';

/** Photo d'une assiette → estimation des aliments, calories et macros par l'IA. */
export function PhotoMeal({ date, onClose }: { date: string; onClose: () => void }) {
  const apiKey = useAI((s) => s.apiKey);
  const model = useAI((s) => s.model);
  const recordUsage = useAI((s) => s.recordUsage);
  const addFood = useAppStore((s) => s.addFood);
  const navigate = useUI((s) => s.navigate);

  const [phase, setPhase] = useState<Phase>('pick');
  const [image, setImage] = useState<ResizedImage | null>(null);
  const [hint, setHint] = useState('');
  const [result, setResult] = useState<MealPhotoResult | null>(null);
  const [items, setItems] = useState<MealPhotoItem[]>([]);
  const [cost, setCost] = useState(0);
  const [error, setError] = useState('');
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);
  const abort = useRef<AbortController | null>(null);

  useEffect(() => () => abort.current?.abort(), []);

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      setImage(await resizeImage(file, 1024, 0.8));
      setPhase('ready');
    } catch {
      toast('Impossible de lire cette image.', 'error');
    }
  };

  const analyze = async () => {
    if (!image) return;
    setPhase('loading');
    const controller = new AbortController();
    abort.current = controller;
    try {
      const r = await analyzeMealPhoto({ apiKey, model, base64: image.base64, mediaType: image.mediaType, hint, signal: controller.signal });
      recordUsage(r.costUsd);
      setCost(r.costUsd);
      setResult(r);
      setItems(r.items);
      setPhase('result');
    } catch (e) {
      if (e instanceof AIError && e.kind === 'aborted') return setPhase('ready');
      setError(e instanceof Error ? e.message : String(e));
      setPhase('error');
    }
  };

  const total = items.reduce(
    (t, i) => ({ calories: t.calories + i.calories, protein: t.protein + i.protein, carbs: t.carbs + i.carbs, fat: t.fat + i.fat }),
    { calories: 0, protein: 0, carbs: 0, fat: 0 },
  );

  const update = (idx: number, patch: Partial<MealPhotoItem>) => {
    setItems(items.map((it, i) => {
      if (i !== idx) return it;
      // Changer la quantité recalcule les valeurs au prorata.
      if (patch.grams !== undefined && it.grams > 0 && patch.grams > 0) {
        const f = patch.grams / it.grams;
        const r1 = (n: number) => Math.round(n * f * 10) / 10;
        return { ...it, grams: patch.grams, calories: Math.round(it.calories * f), protein: r1(it.protein), carbs: r1(it.carbs), fat: r1(it.fat) };
      }
      return { ...it, ...patch };
    }));
  };

  const save = () => {
    const valid = items.filter((i) => i.name.trim());
    if (!valid.length) return toast('Aucun aliment à ajouter.', 'error');
    for (const i of valid) {
      addFood(date, { name: i.name.trim(), source: 'photo', grams: i.grams || undefined, calories: i.calories, protein: i.protein, carbs: i.carbs, fat: i.fat });
    }
    toast(`${valid.length} aliment${valid.length > 1 ? 's' : ''} ajouté${valid.length > 1 ? 's' : ''} au journal (${formatNumber(total.calories)} kcal).`);
    onClose();
  };

  if (!apiKey) {
    return (
      <Modal open onClose={onClose} title="Photo de repas">
        <div className="flex flex-col items-center gap-3 py-4 text-center">
          <KeyRound size={36} className="text-blue" />
          <p className="font-semibold">Cette fonction utilise l’IA</p>
          <p className="text-sm text-muted">Ajoutez votre clé API Anthropic dans les réglages (environ 1 centime par photo).</p>
          <Button
            variant="primary"
            onClick={() => {
              onClose();
              navigate('settings');
            }}
          >
            Ouvrir les réglages
          </Button>
        </div>
      </Modal>
    );
  }

  return (
    <Modal
      open
      onClose={onClose}
      title="Photo de repas"
      footer={
        phase === 'ready' ? (
          <Button variant="primary" block size="lg" icon={<Sparkles size={20} />} onClick={analyze}>
            Analyser la photo
          </Button>
        ) : phase === 'result' ? (
          <div className="flex gap-2">
            <Button onClick={() => setPhase('ready')}>Retour</Button>
            <Button variant="primary" block onClick={save} disabled={!items.length}>
              Ajouter au journal
            </Button>
          </div>
        ) : phase === 'error' ? (
          <div className="flex gap-2">
            <Button onClick={() => setPhase('ready')}>Retour</Button>
            <Button variant="primary" block onClick={analyze}>
              Réessayer
            </Button>
          </div>
        ) : undefined
      }
    >
      <input ref={cameraRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} aria-label="Prendre une photo" />
      <input ref={galleryRef} type="file" accept="image/*" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} aria-label="Choisir une photo" data-testid="meal-photo-input" />

      {phase === 'pick' && (
        <div className="flex flex-col gap-3 py-2">
          <p className="text-sm text-muted">Photographiez votre assiette d’en haut, en entier et bien éclairée. L’IA estime les aliments, les quantités, les calories et les macros. Vous pourrez corriger avant d’ajouter.</p>
          <Button variant="primary" size="lg" block icon={<Camera size={20} />} onClick={() => cameraRef.current?.click()}>
            Prendre une photo
          </Button>
          <Button block icon={<ImagePlus size={18} />} onClick={() => galleryRef.current?.click()}>
            Choisir dans la galerie
          </Button>
          <p className="text-xs text-muted">La photo est envoyée à l’IA pour l’analyse puis n’est pas conservée dans l’app. Coût ≈ 1 centime.</p>
        </div>
      )}

      {image && phase !== 'pick' && (
        <img src={image.dataUrl} alt="Repas à analyser" className="mb-3 max-h-56 w-full rounded-2xl object-cover" />
      )}

      {phase === 'ready' && (
        <div className="flex flex-col gap-2">
          <Textarea rows={2} value={hint} onChange={(e) => setHint(e.target.value)} placeholder="Précisions utiles (optionnel) : « 200 g de riz », « cuit à l’huile d’olive », « sauce à part »…" aria-label="Précisions" />
          <Button variant="ghost" size="sm" onClick={() => galleryRef.current?.click()}>
            Changer de photo
          </Button>
        </div>
      )}

      {phase === 'loading' && (
        <div className="flex flex-col items-center gap-3 py-6 text-center" role="status">
          <Loader2 size={34} className="animate-spin text-accent" />
          <p className="font-semibold">Analyse du repas…</p>
          <p className="text-sm text-muted">Quelques secondes.</p>
          <Button onClick={() => abort.current?.abort()}>Annuler</Button>
        </div>
      )}

      {phase === 'error' && (
        <p className="flex items-start gap-2 rounded-2xl border border-danger/40 bg-danger/10 p-3 text-sm" role="alert">
          <AlertTriangle size={18} className="mt-0.5 shrink-0 text-danger" /> {error}
        </p>
      )}

      {phase === 'result' && result && (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={result.confidence === 'bonne' ? 'accent' : result.confidence === 'faible' ? 'warning' : 'blue'}>Fiabilité : {result.confidence}</Badge>
            <Badge tone="warning">{formatNumber(total.calories)} kcal</Badge>
            <Badge tone="danger">P {formatNumber(total.protein)} g</Badge>
            <Badge>G {formatNumber(total.carbs)} g · L {formatNumber(total.fat)} g</Badge>
          </div>
          {result.notes && <p className="text-sm text-muted">{result.notes}</p>}
          {items.length === 0 && <p className="text-sm">Aucun aliment reconnu. Ajoutez-les à la main ci-dessous.</p>}
          <div className="flex flex-col gap-2">
            {items.map((it, i) => (
              <div key={i} className="rounded-2xl border border-line p-2.5">
                <div className="mb-2 flex items-center gap-2">
                  <Input value={it.name} onChange={(e) => update(i, { name: e.target.value })} aria-label={`Aliment ${i + 1}`} className="h-9 text-sm" />
                  <button type="button" onClick={() => setItems(items.filter((_, j) => j !== i))} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-danger/10 hover:text-danger" aria-label={`Retirer ${it.name}`}>
                    <Trash2 size={16} />
                  </button>
                </div>
                <div className="grid grid-cols-5 gap-1.5 text-[11px] text-muted">
                  {(
                    [
                      ['grams', 'Qté (g)', 'Quantité en grammes'],
                      ['calories', 'kcal', 'Calories'],
                      ['protein', 'Prot.', 'Protéines'],
                      ['carbs', 'Gluc.', 'Glucides'],
                      ['fat', 'Lip.', 'Lipides'],
                    ] as const
                  ).map(([k, label, full]) => (
                    <label key={k} className="flex flex-col items-center gap-1">
                      <NumberCell value={it[k]} decimals={k === 'grams' || k === 'calories' ? 0 : 1} onCommit={(v) => update(i, { [k]: v ?? 0 })} className="h-9 text-sm" aria-label={`${full} — ${it.name || `aliment ${i + 1}`}`} />
                      {label}
                    </label>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <Button size="sm" icon={<Plus size={16} />} onClick={() => setItems([...items, { name: '', grams: 0, calories: 0, protein: 0, carbs: 0, fat: 0 }])}>
            Ajouter un aliment
          </Button>
          <p className="text-center text-xs text-muted">Estimation approximative · coût {formatUsd(cost)}. Modifier les grammes recalcule les valeurs.</p>
        </div>
      )}
    </Modal>
  );
}
