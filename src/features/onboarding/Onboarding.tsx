import { ArrowLeft, ArrowRight, Check, Dumbbell, Leaf, PieChart, ShieldCheck, Sparkles } from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';
import { Button, Card, cx, Field, Input, Select } from '../../components/ui';
import { GOAL_LABELS, LEVEL_LABELS, type AIProfile } from '../../lib/ai';
import { HABIT_SUGGESTIONS } from '../../lib/defaults';
import { suggestTargets } from '../../lib/nutrition';
import { PROGRAM_TEMPLATES, recommendTemplate } from '../../lib/programTemplates';
import { formatNumber } from '../../lib/utils';
import { useAI } from '../../store/useAI';
import { useAppStore } from '../../store/useAppStore';
import { useUI } from '../../store/useUI';
import { AIGenerator } from '../ai/AIGenerator';
import { celebrate } from '../../components/Celebration';
import { applyTemplate, TemplateCard } from '../training/TemplatePicker';

type ProgramChoice = { kind: 'template'; id: string } | { kind: 'keep' } | { kind: 'ai' };

const GOALS: { value: AIProfile['goal']; emoji: string }[] = [
  { value: 'muscle', emoji: '💪' },
  { value: 'fat_loss', emoji: '🔥' },
  { value: 'strength', emoji: '🏋️' },
  { value: 'recomp', emoji: '⚖️' },
  { value: 'health', emoji: '❤️' },
  { value: 'endurance', emoji: '🏃' },
];

const EQUIPMENTS: { value: AIProfile['equipment']; label: string; emoji: string }[] = [
  { value: 'gym', label: 'Salle de sport', emoji: '🏋️' },
  { value: 'home_dumbbells', label: 'Maison, haltères', emoji: '🏠' },
  { value: 'bodyweight', label: 'Sans matériel', emoji: '🤸' },
];

const STEPS = ['Bienvenue', 'Profil', 'Programme', 'Nutrition', 'Habitudes', 'Prêt'];

/** Parcours du premier lancement : profil → programme → objectifs → habitudes. */
export function Onboarding() {
  const profile = useAI((s) => s.profile);
  const patch = useAI((s) => s.patchProfile);
  const apiKey = useAI((s) => s.apiKey);
  const habits = useAppStore((s) => s.plans.habits);
  const [step, setStep] = useState(0);
  const recommended = recommendTemplate(profile);
  const [choice, setChoice] = useState<ProgramChoice | null>(null);
  const [aiOpen, setAiOpen] = useState(false);
  const [aiApplied, setAiApplied] = useState(false);
  const [useTargets, setUseTargets] = useState(true);
  const [keptHabits, setKeptHabits] = useState<Set<string>>(() => new Set(habits.map((h) => h.id)));
  const [addedHabits, setAddedHabits] = useState<Set<string>>(new Set());
  const targets = useMemo(() => suggestTargets(profile), [profile]);
  const water = useMemo(() => {
    const w = Number(profile.weightKg.replace(',', '.'));
    return w > 30 ? Math.round((w * 35) / 250) * 250 : null;
  }, [profile.weightKg]);
  const effectiveChoice: ProgramChoice = choice ?? { kind: 'template', id: recommended.id };

  const finish = (apply: boolean) => {
    const app = useAppStore.getState();
    if (apply) {
      if (effectiveChoice.kind === 'template') applyTemplate(PROGRAM_TEMPLATES.find((t) => t.id === effectiveChoice.id)!);
      if (useTargets && targets) app.setDietTargets(targets);
      if (useTargets && water) app.setWaterGoal(water);
      for (const h of app.plans.habits) if (!keptHabits.has(h.id)) app.deleteHabit(h.id);
      for (const s of HABIT_SUGGESTIONS) if (addedHabits.has(s.name)) app.upsertHabit(s);
    }
    app.updateSettings({ onboarded: true });
    useUI.getState().setOnboardingForced(false);
    if (apply) celebrate({ emoji: '🚀', title: 'C’est parti !', subtitle: 'Votre programme est prêt.' });
    useUI.getState().navigate('today');
  };

  const next = () => setStep((s) => Math.min(STEPS.length - 1, s + 1));
  const back = () => setStep((s) => Math.max(0, s - 1));

  return (
    <div className="animate-fade fixed inset-0 z-50 flex flex-col bg-bg" role="dialog" aria-modal="true" aria-label="Bienvenue dans FitTrack">
      <div className="pt-safe border-b border-line/60">
        <div className="mx-auto flex max-w-2xl items-center gap-3 px-4 py-3">
          <div className="flex flex-1 gap-1.5" aria-label={`Étape ${step + 1} sur ${STEPS.length}`}>
            {STEPS.map((s, i) => (
              <span key={s} className={cx('h-1.5 flex-1 rounded-full transition', i <= step ? 'bg-accent' : 'bg-surface-3')} />
            ))}
          </div>
          {step < STEPS.length - 1 && (
            <button type="button" onClick={() => finish(false)} className="text-sm text-muted hover:text-fg">
              Passer
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto">
        <div className="mx-auto flex max-w-2xl flex-col gap-4 px-4 py-5">
          {step === 0 && (
            <>
              <div className="flex flex-col items-center gap-3 pt-6 text-center">
                <img src="./icons/icon.svg" alt="" className="h-20 w-20 rounded-3xl" />
                <h1 className="text-3xl font-bold tracking-tight">Bienvenue dans FitTrack</h1>
                <p className="text-muted">Votre carnet d’entraînement, de nutrition et d’habitudes. Quelques questions pour tout préparer — 1 minute.</p>
              </div>
              <div className="flex flex-col gap-2">
                <Feature icon={<Dumbbell size={20} />} title="Entraînement guidé" text="Programme adapté, charges à battre, minuteur de repos, vidéos." />
                <Feature icon={<PieChart size={20} />} title="Nutrition simple" text="Repas à cocher, calories et protéines, code-barres et photo." />
                <Feature icon={<Leaf size={20} />} title="Habitudes et sommeil" text="Petites routines, séries de jours, humeur et énergie." />
                <Feature icon={<ShieldCheck size={20} />} title="Vos données restent chez vous" text="Tout est enregistré sur ce téléphone, sans compte." />
              </div>
            </>
          )}

          {step === 1 && (
            <>
              <StepTitle title="Votre objectif" subtitle="Il oriente le programme et les objectifs nutritionnels." />
              <div className="grid grid-cols-2 gap-2">
                {GOALS.map((g) => (
                  <Choice key={g.value} selected={profile.goal === g.value} onClick={() => patch({ goal: g.value })}>
                    <span className="text-2xl">{g.emoji}</span>
                    <span className="text-sm font-medium leading-snug">{GOAL_LABELS[g.value]}</span>
                  </Choice>
                ))}
              </div>
              <StepTitle title="Où vous entraînez-vous ?" />
              <div className="grid grid-cols-3 gap-2">
                {EQUIPMENTS.map((e) => (
                  <Choice key={e.value} selected={profile.equipment === e.value} onClick={() => patch({ equipment: e.value })}>
                    <span className="text-2xl">{e.emoji}</span>
                    <span className="text-xs font-medium leading-snug">{e.label}</span>
                  </Choice>
                ))}
              </div>
              <StepTitle title="Combien de séances par semaine ?" />
              <div className="flex gap-2">
                {[2, 3, 4, 5, 6].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => patch({ daysPerWeek: n })}
                    aria-pressed={profile.daysPerWeek === n}
                    className={cx('tabular h-12 flex-1 rounded-xl text-lg font-bold transition', profile.daysPerWeek === n ? 'bg-accent text-on-accent' : 'bg-surface-2 hover:bg-surface-3')}
                  >
                    {n}
                  </button>
                ))}
              </div>
              <Field label="Votre niveau">
                {(id) => (
                  <Select id={id} value={profile.level} onChange={(e) => patch({ level: e.target.value as AIProfile['level'] })}>
                    {(Object.keys(LEVEL_LABELS) as AIProfile['level'][]).map((l) => (
                      <option key={l} value={l}>
                        {LEVEL_LABELS[l]}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
              <StepTitle title="Votre profil (facultatif)" subtitle="Pour calculer vos calories et protéines." />
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <Field label="Sexe">
                  {(id) => (
                    <Select id={id} value={profile.sex} onChange={(e) => patch({ sex: e.target.value as AIProfile['sex'] })}>
                      <option value="">—</option>
                      <option value="male">Homme</option>
                      <option value="female">Femme</option>
                    </Select>
                  )}
                </Field>
                <Field label="Âge">{(id) => <Input id={id} inputMode="numeric" value={profile.age} onChange={(e) => patch({ age: e.target.value })} />}</Field>
                <Field label="Taille (cm)">{(id) => <Input id={id} inputMode="numeric" value={profile.heightCm} onChange={(e) => patch({ heightCm: e.target.value })} />}</Field>
                <Field label="Poids (kg)">{(id) => <Input id={id} inputMode="decimal" value={profile.weightKg} onChange={(e) => patch({ weightKg: e.target.value })} />}</Field>
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <StepTitle title="Votre programme" subtitle="Un programme prêt à l’emploi, adapté à vos réponses. Tout reste modifiable." />
              <TemplateCard
                template={recommended}
                recommended
                selected={effectiveChoice.kind === 'template' && effectiveChoice.id === recommended.id}
                onSelect={() => setChoice({ kind: 'template', id: recommended.id })}
                actionLabel={effectiveChoice.kind === 'template' && effectiveChoice.id === recommended.id ? '✓ Sélectionné' : 'Choisir celui-ci'}
              />
              <details className="group">
                <summary className="cursor-pointer py-2 text-sm font-medium text-blue-strong">Voir les autres programmes</summary>
                <div className="flex flex-col gap-3 pt-2">
                  {PROGRAM_TEMPLATES.filter((t) => t.id !== recommended.id).map((t) => (
                    <TemplateCard
                      key={t.id}
                      template={t}
                      selected={effectiveChoice.kind === 'template' && effectiveChoice.id === t.id}
                      onSelect={() => setChoice({ kind: 'template', id: t.id })}
                      actionLabel={effectiveChoice.kind === 'template' && effectiveChoice.id === t.id ? '✓ Sélectionné' : 'Choisir'}
                    />
                  ))}
                </div>
              </details>
              <Card className={cx('flex items-center gap-3', effectiveChoice.kind === 'ai' && 'border-blue ring-1 ring-blue')}>
                <Sparkles size={22} className="shrink-0 text-blue" />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">Programme sur mesure par l’IA</p>
                  <p className="text-sm text-muted">{apiKey ? (aiApplied ? 'Programme généré et appliqué ✓' : 'Quelques centimes, selon tout votre profil.') : 'Possible plus tard avec une clé API (Réglages).'}</p>
                </div>
                <Button
                  size="sm"
                  variant="blue"
                  disabled={!apiKey}
                  onClick={() => {
                    setChoice({ kind: 'ai' });
                    setAiOpen(true);
                  }}
                >
                  {aiApplied ? 'Refaire' : 'Créer'}
                </Button>
              </Card>
              <button type="button" onClick={() => setChoice({ kind: 'keep' })} className={cx('text-sm', effectiveChoice.kind === 'keep' ? 'font-semibold text-fg' : 'text-muted underline')}>
                {effectiveChoice.kind === 'keep' ? '✓ Je garde le programme actuel' : 'Garder le programme actuel'}
              </button>
            </>
          )}

          {step === 3 && (
            <>
              <StepTitle title="Vos objectifs nutritionnels" subtitle="Un point de départ calculé, à ajuster selon vos résultats." />
              {targets ? (
                <Card>
                  <div className="grid grid-cols-2 gap-2 text-center">
                    <Big value={`${formatNumber(targets.calories)}`} label="kcal / jour" />
                    <Big value={`${targets.protein} g`} label="protéines" />
                    <Big value={`${targets.carbs} g`} label="glucides" />
                    <Big value={`${targets.fat} g`} label="lipides" />
                  </div>
                  {water && <p className="mt-3 text-center text-sm text-muted">Eau : {formatNumber(water / 1000, 2)} L par jour</p>}
                  <label className="mt-4 flex cursor-pointer items-center gap-3 text-sm">
                    <input type="checkbox" checked={useTargets} onChange={(e) => setUseTargets(e.target.checked)} className="h-4 w-4 accent-[var(--accent)]" />
                    Utiliser ces objectifs
                  </label>
                </Card>
              ) : (
                <Card>
                  <p className="text-sm text-muted">Renseignez sexe, âge, taille et poids à l’étape précédente pour obtenir un calcul. Vous pourrez aussi définir vos objectifs plus tard (Diète › Macros › Objectifs).</p>
                </Card>
              )}
              <p className="text-xs text-muted">Estimation générale (formule de Mifflin-St Jeor), pas un avis médical.</p>
            </>
          )}

          {step === 4 && (
            <>
              <StepTitle title="Vos habitudes" subtitle="Commencez petit : 3 à 5 habitudes suffisent." />
              <div className="flex flex-col gap-2">
                {habits.map((h) => (
                  <Toggleable key={h.id} checked={keptHabits.has(h.id)} onToggle={() => setKeptHabits(toggle(keptHabits, h.id))} label={`${h.emoji} ${h.name}`} />
                ))}
              </div>
              <p className="text-sm font-semibold">Autres idées</p>
              <div className="flex flex-wrap gap-2">
                {HABIT_SUGGESTIONS.map((s) => (
                  <button
                    key={s.name}
                    type="button"
                    aria-pressed={addedHabits.has(s.name)}
                    onClick={() => setAddedHabits(toggle(addedHabits, s.name))}
                    className={cx('rounded-full border px-3 py-1.5 text-sm transition', addedHabits.has(s.name) ? 'border-accent bg-accent/15' : 'border-line bg-surface hover:bg-surface-2')}
                  >
                    {addedHabits.has(s.name) && '✓ '}
                    {s.emoji} {s.name}
                  </button>
                ))}
              </div>
            </>
          )}

          {step === 5 && (
            <>
              <div className="flex flex-col items-center gap-3 pt-6 text-center">
                <span className="flex h-16 w-16 items-center justify-center rounded-full bg-accent text-on-accent">
                  <Check size={34} strokeWidth={3} />
                </span>
                <h1 className="text-2xl font-bold">Tout est prêt !</h1>
              </div>
              <Card className="flex flex-col gap-2 text-sm">
                <Summary label="Programme">
                  {effectiveChoice.kind === 'template'
                    ? PROGRAM_TEMPLATES.find((t) => t.id === effectiveChoice.id)!.name
                    : effectiveChoice.kind === 'ai'
                      ? aiApplied
                        ? 'Généré par l’IA'
                        : 'Programme actuel'
                      : 'Programme actuel'}
                </Summary>
                <Summary label="Nutrition">{useTargets && targets ? `${formatNumber(targets.calories)} kcal · ${targets.protein} g de protéines` : 'À définir plus tard'}</Summary>
                <Summary label="Habitudes">{`${keptHabits.size + addedHabits.size} habitude${keptHabits.size + addedHabits.size > 1 ? 's' : ''}`}</Summary>
              </Card>
              <div className="flex flex-col gap-2 text-sm text-muted">
                <p>💡 Installez l’app sur l’écran d’accueil (menu ⋮ du navigateur › Installer).</p>
                <p>💡 Pendant la séance, essayez le <span className="font-semibold text-fg">mode guidé</span> : un exercice à la fois, gros boutons.</p>
                <p>💡 Sauvegardez vos données de temps en temps (Réglages › Envoyer).</p>
              </div>
            </>
          )}
        </div>
      </div>

      <div className="border-t border-line/60 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3">
        <div className="mx-auto flex max-w-2xl gap-2 px-4">
          {step > 0 && (
            <Button icon={<ArrowLeft size={18} />} onClick={back} aria-label="Étape précédente">
              Retour
            </Button>
          )}
          {step < STEPS.length - 1 ? (
            <Button variant="primary" block size="lg" onClick={next}>
              {step === 0 ? 'Commencer' : 'Continuer'} <ArrowRight size={18} />
            </Button>
          ) : (
            <Button variant="primary" block size="lg" onClick={() => finish(true)}>
              C’est parti !
            </Button>
          )}
        </div>
      </div>

      {aiOpen && (
        <AIGenerator
          kind="training"
          onClose={() => {
            setAiOpen(false);
            // Le générateur applique lui-même le plan : on le détecte au nom du cycle.
            const applied = useAI.getState().previousPlans?.savedAt;
            if (applied && Date.now() - Date.parse(applied) < 60_000) setAiApplied(true);
            else if (!aiApplied) setChoice(null);
          }}
        />
      )}
    </div>
  );
}

function toggle(set: Set<string>, key: string) {
  const n = new Set(set);
  if (n.has(key)) n.delete(key);
  else n.add(key);
  return n;
}

function StepTitle({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div>
      <h2 className="text-xl font-bold">{title}</h2>
      {subtitle && <p className="text-sm text-muted">{subtitle}</p>}
    </div>
  );
}

function Feature({ icon, title, text }: { icon: ReactNode; title: string; text: string }) {
  return (
    <Card className="flex items-start gap-3 py-3">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent/15 text-accent-strong">{icon}</span>
      <span>
        <span className="block font-semibold">{title}</span>
        <span className="block text-sm text-muted">{text}</span>
      </span>
    </Card>
  );
}

function Choice({ selected, onClick, children }: { selected: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={cx('flex min-h-20 flex-col items-center justify-center gap-1 rounded-2xl border p-2 text-center transition', selected ? 'border-accent bg-accent/12' : 'border-line bg-surface hover:bg-surface-2')}
    >
      {children}
    </button>
  );
}

function Toggleable({ checked, onToggle, label }: { checked: boolean; onToggle: () => void; label: string }) {
  return (
    <button type="button" onClick={onToggle} aria-pressed={checked} className={cx('flex items-center gap-3 rounded-2xl border p-3 text-left transition', checked ? 'border-accent/60 bg-surface' : 'border-line bg-surface opacity-60')}>
      <span className={cx('flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2', checked ? 'border-accent bg-accent text-on-accent' : 'border-line')}>{checked && <Check size={14} strokeWidth={3} />}</span>
      <span className="font-medium">{label}</span>
    </button>
  );
}

function Big({ value, label }: { value: string; label: string }) {
  return (
    <div className="rounded-xl bg-surface-2 py-3">
      <p className="tabular text-xl font-bold">{value}</p>
      <p className="text-xs text-muted">{label}</p>
    </div>
  );
}

function Summary({ label, children }: { label: string; children: ReactNode }) {
  return (
    <p className="flex justify-between gap-3">
      <span className="text-muted">{label}</span>
      <span className="text-right font-semibold">{children}</span>
    </p>
  );
}

