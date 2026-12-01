import { AlertTriangle, ChevronDown, KeyRound, Loader2, RefreshCw, Sparkles, Wand2 } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Badge, Button, Card, cx, Field, Input, Modal, Select, Textarea } from '../../components/ui';
import {
  AIError,
  AI_MODELS,
  DIET_LABELS,
  EQUIPMENT_LABELS,
  GOAL_LABELS,
  LEVEL_LABELS,
  buildUserPrompt,
  formatUsd,
  generateText,
  parseGeneration,
  type AIProfile,
  type ChatMessage,
  type ParsedGeneration,
} from '../../lib/ai';
import { PLAN_SECTIONS, type PlanSection } from '../../lib/importExport';
import type { Plans } from '../../lib/types';
import { formatNumber } from '../../lib/utils';
import { useAI, usageThisMonth } from '../../store/useAI';
import { useAppStore } from '../../store/useAppStore';
import { toast } from '../../store/useToast';
import { useUI } from '../../store/useUI';
import { PlansPreview, SECTION_LABELS } from '../settings/PlansPreview';

export type GeneratorKind = 'training' | 'diet';

const KIND_SECTIONS: Record<GeneratorKind, PlanSection[]> = {
  training: ['training'],
  diet: ['diet', 'hydration'],
};

type Phase = 'form' | 'loading' | 'preview' | 'error';

export function AIGenerator({ kind, onClose, initialExtra = '' }: { kind: GeneratorKind; onClose: () => void; initialExtra?: string }) {
  const apiKey = useAI((s) => s.apiKey);
  const model = useAI((s) => s.model);
  const profile = useAI((s) => s.profile);
  const patchProfile = useAI((s) => s.patchProfile);
  const recordUsage = useAI((s) => s.recordUsage);
  const savePreviousPlans = useAI((s) => s.savePreviousPlans);
  const monthly = useAI((s) => usageThisMonth(s.usage));
  const plans = useAppStore((s) => s.plans);
  const logs = useAppStore((s) => s.logs);
  const replacePlans = useAppStore((s) => s.replacePlans);
  const navigate = useUI((s) => s.navigate);

  const [sections, setSections] = useState<PlanSection[]>(KIND_SECTIONS[kind]);
  const [withSupplements, setWithSupplements] = useState(false);
  const [useCurrent, setUseCurrent] = useState(logs.workouts.length > 0 || plans.training.workouts.length > 0);
  const [extra, setExtra] = useState(initialExtra);
  const [refinement, setRefinement] = useState('');
  const [phase, setPhase] = useState<Phase>('form');
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string[]>([]);
  const [result, setResult] = useState<ParsedGeneration | null>(null);
  const [selected, setSelected] = useState<Set<PlanSection>>(new Set());
  const [lastCost, setLastCost] = useState(0);
  const [totalCost, setTotalCost] = useState(0);
  const history = useRef<ChatMessage[]>([]);
  const abort = useRef<AbortController | null>(null);

  const requested: PlanSection[] = useMemo(() => {
    const s = new Set<PlanSection>(sections);
    if (withSupplements) s.add('supplements');
    return PLAN_SECTIONS.filter((x) => s.has(x));
  }, [sections, withSupplements]);

  const wantsTraining = requested.includes('training');
  const wantsDiet = requested.includes('diet');

  // Pré-remplit le poids depuis la dernière mesure corporelle si le profil n'en a pas.
  useEffect(() => {
    if (!profile.weightKg) {
      const last = [...logs.body].reverse().find((b) => b.weight !== undefined);
      if (last) patchProfile({ weightKg: String(last.weight) });
    }
    return () => abort.current?.abort();
  }, []);

  const toggleSection = (s: PlanSection) => {
    setSections((cur) => (cur.includes(s) ? cur.filter((x) => x !== s) : [...cur, s]));
  };

  const run = async (messages: ChatMessage[]) => {
    setPhase('loading');
    setProgress(0);
    setError([]);
    const controller = new AbortController();
    abort.current = controller;
    try {
      const out = await generateText({ apiKey, model, messages, signal: controller.signal, onProgress: setProgress });
      recordUsage(out.costUsd);
      setLastCost(out.costUsd);
      setTotalCost((c) => c + out.costUsd);
      const parsed = parseGeneration(out.text, requested);
      if (!parsed.ok) {
        setError(['La réponse de l’IA n’est pas utilisable :', ...parsed.errors]);
        setPhase('error');
        return;
      }
      history.current = [...messages, { role: 'assistant', content: out.text }];
      setResult(parsed);
      setSelected(new Set(Object.keys(parsed.plans) as PlanSection[]));
      setRefinement('');
      setPhase('preview');
    } catch (e) {
      if (e instanceof AIError && e.kind === 'aborted') {
        setPhase(result ? 'preview' : 'form');
        return;
      }
      setError([e instanceof Error ? e.message : String(e)]);
      setPhase('error');
    }
  };

  const generate = () => {
    if (!requested.length) return toast('Choisissez au moins une section à générer.', 'error');
    const prompt = buildUserPrompt({ sections: requested, profile, plans, logs, useCurrent, extra });
    history.current = [];
    setResult(null);
    setTotalCost(0);
    void run([{ role: 'user', content: prompt }]);
  };

  const refine = () => {
    if (!refinement.trim()) return;
    void run([...history.current, { role: 'user', content: `Modifie le plan selon cette demande, puis renvoie le JSON complet à jour : ${refinement.trim()}` }]);
  };

  const apply = () => {
    if (!result) return;
    const partial: Partial<Plans> = {};
    for (const k of PLAN_SECTIONS) if (selected.has(k) && result.plans[k]) (partial as Record<string, unknown>)[k] = result.plans[k];
    const keys = Object.keys(partial) as PlanSection[];
    if (!keys.length) return toast('Sélectionnez au moins une section à appliquer.', 'error');
    savePreviousPlans(useAppStore.getState().plans);
    replacePlans(partial);
    toast(`Plan appliqué : ${keys.map((k) => SECTION_LABELS[k]).join(', ')}. Historique conservé.`);
    onClose();
  };

  const close = () => {
    abort.current?.abort();
    onClose();
  };

  // ───────────────────────────────────────────────────────── Sans clé API
  if (!apiKey) {
    return (
      <Modal open onClose={close} title="Générer avec l'IA">
        <div className="flex flex-col items-center gap-3 py-4 text-center">
          <KeyRound size={36} className="text-blue" />
          <p className="font-semibold">Ajoutez d’abord votre clé API Anthropic</p>
          <p className="text-sm text-muted">
            La génération utilise l’API Claude avec votre propre clé. Comptez environ 4 centimes par plan, sans abonnement. Elle reste enregistrée sur cet appareil uniquement.
          </p>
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

  const modelInfo = AI_MODELS.find((m) => m.id === model)!;

  return (
    <Modal
      open
      onClose={close}
      title={phase === 'preview' ? 'Plan proposé par l’IA' : "Générer avec l'IA"}
      size="lg"
      footer={
        phase === 'form' ? (
          <Button variant="primary" block size="lg" icon={<Sparkles size={20} />} onClick={generate} disabled={!requested.length}>
            Générer
          </Button>
        ) : phase === 'preview' ? (
          <div className="flex gap-2">
            <Button onClick={() => setPhase('form')}>Retour</Button>
            <Button variant="primary" block onClick={apply}>
              Appliquer le plan
            </Button>
          </div>
        ) : phase === 'error' ? (
          <div className="flex gap-2">
            <Button onClick={() => setPhase('form')}>Retour</Button>
            <Button variant="primary" block icon={<RefreshCw size={17} />} onClick={generate}>
              Réessayer
            </Button>
          </div>
        ) : undefined
      }
    >
      {phase === 'form' && (
        <FormView
          kind={kind}
          profile={profile}
          patch={patchProfile}
          sections={sections}
          toggleSection={toggleSection}
          withSupplements={withSupplements}
          setWithSupplements={setWithSupplements}
          wantsTraining={wantsTraining}
          wantsDiet={wantsDiet}
          useCurrent={useCurrent}
          setUseCurrent={setUseCurrent}
          hasCurrent={plans.training.workouts.length > 0}
          extra={extra}
          setExtra={setExtra}
          modelLabel={modelInfo.label}
          monthlyCost={monthly.costUsd}
        />
      )}

      {phase === 'loading' && (
        <div className="flex flex-col items-center gap-4 py-10 text-center" role="status" aria-live="polite">
          <Loader2 size={40} className="animate-spin text-accent" />
          <div>
            <p className="text-lg font-semibold">L’IA prépare votre plan…</p>
            <p className="text-sm text-muted">Compter 20 à 90 secondes. Gardez l’application ouverte.</p>
            {progress > 0 && <p className="tabular mt-2 text-xs text-muted">{formatNumber(progress)} caractères reçus</p>}
          </div>
          <Button onClick={() => abort.current?.abort()}>Annuler</Button>
        </div>
      )}

      {phase === 'error' && (
        <div className="rounded-2xl border border-danger/40 bg-danger/10 p-4" role="alert">
          <p className="mb-2 flex items-center gap-2 font-semibold text-danger">
            <AlertTriangle size={18} /> La génération a échoué
          </p>
          <ul className="flex flex-col gap-1 text-sm">
            {error.map((e, i) => (
              <li key={i}>{e}</li>
            ))}
          </ul>
        </div>
      )}

      {phase === 'preview' && result && (
        <div className="flex flex-col gap-4">
          {result.explanation && (
            <Card className="border-blue/30 bg-blue/5">
              <p className="mb-1 flex items-center gap-2 text-sm font-semibold text-blue-strong">
                <Sparkles size={16} /> L’avis du coach
              </p>
              <p className="text-sm leading-relaxed">{result.explanation}</p>
            </Card>
          )}
          {result.warnings.length > 0 && (
            <div className="rounded-xl bg-warning/10 p-2.5 text-sm">
              <p className="mb-1 flex items-center gap-1.5 font-medium text-warning">
                <AlertTriangle size={15} /> Ajustements automatiques
              </p>
              <ul className="flex list-disc flex-col gap-0.5 pl-5 text-muted">
                {result.warnings.slice(0, 6).map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
            </div>
          )}
          <PlansPreview
            incoming={result.plans}
            current={plans}
            logs={logs}
            selected={selected}
            onToggle={(k) => {
              const n = new Set(selected);
              if (n.has(k)) n.delete(k);
              else n.add(k);
              setSelected(n);
            }}
          />
          <div className="flex flex-col gap-2 rounded-2xl border border-line p-3">
            <label htmlFor="refine" className="text-sm font-semibold">
              Un ajustement ?
            </label>
            <Textarea
              id="refine"
              rows={2}
              value={refinement}
              onChange={(e) => setRefinement(e.target.value)}
              placeholder="Ex. : remplace le squat par la presse, ajoute du travail d’abdos, 3 jours seulement…"
            />
            <Button icon={<Wand2 size={17} />} onClick={refine} disabled={!refinement.trim()}>
              Modifier le plan
            </Button>
          </div>
          <p className="text-center text-xs text-muted">
            Coût de cette génération : {formatUsd(lastCost)}
            {totalCost > lastCost && ` · total de la session : ${formatUsd(totalCost)}`} · Conseils généraux, pas un avis médical.
          </p>
        </div>
      )}
    </Modal>
  );
}

// ──────────────────────────────────────────────────────────── Formulaire ──

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={active}
      onClick={onClick}
      className={cx(
        'h-10 rounded-full border px-4 text-sm font-medium transition',
        active ? 'border-accent bg-accent text-on-accent' : 'border-line bg-surface-2 text-muted hover:text-fg',
      )}
    >
      {children}
    </button>
  );
}

interface FormProps {
  kind: GeneratorKind;
  profile: AIProfile;
  patch: (p: Partial<AIProfile>) => void;
  sections: PlanSection[];
  toggleSection: (s: PlanSection) => void;
  withSupplements: boolean;
  setWithSupplements: (v: boolean) => void;
  wantsTraining: boolean;
  wantsDiet: boolean;
  useCurrent: boolean;
  setUseCurrent: (v: boolean) => void;
  hasCurrent: boolean;
  extra: string;
  setExtra: (v: string) => void;
  modelLabel: string;
  monthlyCost: number;
}

function FormView(p: FormProps) {
  const { profile, patch } = p;
  const [bodyOpen, setBodyOpen] = useState(false);
  const opts = <T extends string>(labels: Record<T, string>) =>
    (Object.keys(labels) as T[]).map((k) => (
      <option key={k} value={k}>
        {labels[k]}
      </option>
    ));

  return (
    <div className="flex flex-col gap-4">
      <div>
        <p className="mb-2 text-sm font-medium text-muted">Que voulez-vous générer ?</p>
        <div className="flex flex-wrap gap-2">
          <Chip active={p.sections.includes('training')} onClick={() => p.toggleSection('training')}>
            Entraînement
          </Chip>
          <Chip active={p.sections.includes('diet')} onClick={() => p.toggleSection('diet')}>
            Diète + hydratation
          </Chip>
          <Chip active={p.withSupplements} onClick={() => p.setWithSupplements(!p.withSupplements)}>
            Suppléments
          </Chip>
        </div>
        <p className="mt-2 text-xs text-muted">
          Seules les sections cochées seront remplacées : le reste de votre plan et tout l’historique restent intacts.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label="Objectif">{(id) => <Select id={id} value={profile.goal} onChange={(e) => patch({ goal: e.target.value as AIProfile['goal'] })}>{opts(GOAL_LABELS)}</Select>}</Field>
        <Field label="Niveau">{(id) => <Select id={id} value={profile.level} onChange={(e) => patch({ level: e.target.value as AIProfile['level'] })}>{opts(LEVEL_LABELS)}</Select>}</Field>
      </div>

      {p.wantsTraining && (
        <fieldset className="flex flex-col gap-3 rounded-2xl border border-line p-3">
          <legend className="px-1 text-sm font-semibold">Entraînement</legend>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Séances / semaine">
              {(id) => (
                <Select id={id} value={profile.daysPerWeek} onChange={(e) => patch({ daysPerWeek: Number(e.target.value) })}>
                  {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            <Field label="Durée d'une séance">
              {(id) => (
                <Select id={id} value={profile.sessionMin} onChange={(e) => patch({ sessionMin: Number(e.target.value) })}>
                  {[30, 45, 60, 75, 90, 120].map((n) => (
                    <option key={n} value={n}>
                      {n} min
                    </option>
                  ))}
                </Select>
              )}
            </Field>
          </div>
          <Field label="Matériel">
            {(id) => <Select id={id} value={profile.equipment} onChange={(e) => patch({ equipment: e.target.value as AIProfile['equipment'] })}>{opts(EQUIPMENT_LABELS)}</Select>}
          </Field>
          {profile.equipment === 'custom' && (
            <Field label="Précisez le matériel">{(id) => <Input id={id} value={profile.equipmentNote} onChange={(e) => patch({ equipmentNote: e.target.value })} placeholder="Ex. : barre, kettlebells, élastiques" />}</Field>
          )}
          <Field label="Préférences (optionnel)">
            {(id) => <Input id={id} value={profile.trainingNotes} onChange={(e) => patch({ trainingNotes: e.target.value })} placeholder="Ex. : split push/pull/legs, beaucoup de dos, pas de burpees" />}
          </Field>
          {p.hasCurrent && (
            <label className="flex cursor-pointer items-start gap-3 text-sm">
              <input type="checkbox" checked={p.useCurrent} onChange={(e) => p.setUseCurrent(e.target.checked)} className="mt-1 h-4 w-4 accent-[var(--accent)]" />
              <span>
                <span className="font-medium">Partir de mon programme actuel et de mes dernières charges</span>
                <span className="block text-muted">L’IA fait évoluer votre cycle au lieu de repartir de zéro et garde les mêmes noms d’exercices.</span>
              </span>
            </label>
          )}
        </fieldset>
      )}

      {p.wantsDiet && (
        <fieldset className="flex flex-col gap-3 rounded-2xl border border-line p-3">
          <legend className="px-1 text-sm font-semibold">Diète</legend>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Régime">{(id) => <Select id={id} value={profile.diet} onChange={(e) => patch({ diet: e.target.value as AIProfile['diet'] })}>{opts(DIET_LABELS)}</Select>}</Field>
            <Field label="Repas par jour">
              {(id) => (
                <Select id={id} value={profile.mealsPerDay} onChange={(e) => patch({ mealsPerDay: Number(e.target.value) })}>
                  {[2, 3, 4, 5, 6].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
          </div>
          <Field label="Cible de calories (optionnel)" hint="Laissez vide pour que l'IA la calcule à partir de votre profil et de votre objectif.">
            {(id) => <Input id={id} inputMode="numeric" value={profile.calorieTarget} onChange={(e) => patch({ calorieTarget: e.target.value })} placeholder="Ex. : 2800" />}
          </Field>
          <Field label="Allergies / aliments à éviter">
            {(id) => <Input id={id} value={profile.avoid} onChange={(e) => patch({ avoid: e.target.value })} placeholder="Ex. : lactose, arachides, pas de porc" />}
          </Field>
          <Field label="Préférences alimentaires (optionnel)">
            {(id) => <Input id={id} value={profile.dietNotes} onChange={(e) => patch({ dietNotes: e.target.value })} placeholder="Ex. : repas faciles à préparer en lot, budget serré" />}
          </Field>
        </fieldset>
      )}

      <div className="rounded-2xl border border-line">
        <button type="button" onClick={() => setBodyOpen(!bodyOpen)} className="flex w-full items-center justify-between px-3 py-3 text-left" aria-expanded={bodyOpen}>
          <span>
            <span className="font-semibold">Mon profil physique</span>
            <span className="block text-xs text-muted">Âge, taille, poids, blessures — améliore la précision</span>
          </span>
          <ChevronDown size={18} className={cx('shrink-0 text-muted transition', bodyOpen && 'rotate-180')} />
        </button>
        {bodyOpen && (
          <div className="animate-fade flex flex-col gap-3 border-t border-line p-3">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Field label="Âge">{(id) => <Input id={id} inputMode="numeric" value={profile.age} onChange={(e) => patch({ age: e.target.value })} />}</Field>
              <Field label="Sexe">
                {(id) => (
                  <Select id={id} value={profile.sex} onChange={(e) => patch({ sex: e.target.value as AIProfile['sex'] })}>
                    <option value="">—</option>
                    <option value="male">Homme</option>
                    <option value="female">Femme</option>
                  </Select>
                )}
              </Field>
              <Field label="Taille (cm)">{(id) => <Input id={id} inputMode="numeric" value={profile.heightCm} onChange={(e) => patch({ heightCm: e.target.value })} />}</Field>
              <Field label="Poids (kg)">{(id) => <Input id={id} inputMode="decimal" value={profile.weightKg} onChange={(e) => patch({ weightKg: e.target.value })} />}</Field>
            </div>
            <Field label="Blessures, douleurs, contraintes">
              {(id) => <Input id={id} value={profile.injuries} onChange={(e) => patch({ injuries: e.target.value })} placeholder="Ex. : épaule droite sensible, mal de dos" />}
            </Field>
          </div>
        )}
      </div>

      <Field label="Demande supplémentaire (optionnel)">
        {(id) => <Textarea id={id} rows={2} value={p.extra} onChange={(e) => p.setExtra(e.target.value)} placeholder="Tout ce qui peut aider : compétition prévue, vacances, matériel manquant…" />}
      </Field>

      <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
        <Badge tone="blue">{p.modelLabel}</Badge>
        <span>Coût estimé : quelques centimes · dépensé ce mois-ci via l’app : {formatUsd(p.monthlyCost)}</span>
      </div>
    </div>
  );
}
