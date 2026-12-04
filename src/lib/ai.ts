import type Anthropic from '@anthropic-ai/sdk';
import { findLastPerformance, summarizeSets } from './history';
import { parseImport, type PlanSection, type PlansImportResult } from './importExport';
import type { Logs, Plans } from './types';
import { formatNumber, weekdayOf, WEEKDAYS_FR } from './utils';

// ─────────────────────────────────────────────────────────────── Modèles ──

export type AIModel = 'claude-sonnet-5-5' | 'claude-haiku-5-5' | 'claude-opus-5-5';

export const AI_MODELS: { id: AIModel; label: string; hint: string; inPerM: number; outPerM: number }[] = [
  { id: 'claude-sonnet-5-5', label: 'Sonnet 5.5', hint: 'Recommandé — bon équilibre qualité / prix', inPerM: 2, outPerM: 10 },
  { id: 'claude-haiku-5-5', label: 'Haiku 5.5', hint: 'Le moins cher — plans plus simples', inPerM: 0.1, outPerM: 0.5 },
  { id: 'claude-opus-5-5', label: 'Opus 5.5', hint: 'Le plus poussé — plus cher', inPerM: 4, outPerM: 20 },
];

export const DEFAULT_MODEL: AIModel = 'claude-sonnet-5-5';

/** Coût en dollars d'un appel (tarifs publics par million de tokens, hors cache). */
export function estimateCostUsd(model: AIModel, inputTokens: number, outputTokens: number): number {
  const m = AI_MODELS.find((x) => x.id === model) ?? AI_MODELS[0];
  return (inputTokens * m.inPerM + outputTokens * m.outPerM) / 1_000_000;
}

export function formatUsd(v: number): string {
  if (v < 0.0005) return '< 0,001 $';
  if (v < 0.1) return `${formatNumber(v, 3)} $`;
  return `${formatNumber(v, 2)} $`;
}

// ───────────────────────────────────────────────────────────────── Profil ──

export type Goal = 'muscle' | 'fat_loss' | 'strength' | 'recomp' | 'health' | 'endurance';
export type Level = 'beginner' | 'intermediate' | 'advanced';
export type Equipment = 'gym' | 'home_dumbbells' | 'bodyweight' | 'custom';
export type DietType = 'omnivore' | 'vegetarian' | 'vegan' | 'pescatarian';
export type Sex = 'male' | 'female' | '';

export interface AIProfile {
  goal: Goal;
  level: Level;
  daysPerWeek: number;
  sessionMin: number;
  equipment: Equipment;
  equipmentNote: string;
  age: string;
  sex: Sex;
  heightCm: string;
  weightKg: string;
  injuries: string;
  trainingNotes: string;
  diet: DietType;
  mealsPerDay: number;
  calorieTarget: string;
  avoid: string;
  dietNotes: string;
}

export function defaultProfile(): AIProfile {
  return {
    goal: 'muscle',
    level: 'intermediate',
    daysPerWeek: 4,
    sessionMin: 60,
    equipment: 'gym',
    equipmentNote: '',
    age: '',
    sex: '',
    heightCm: '',
    weightKg: '',
    injuries: '',
    trainingNotes: '',
    diet: 'omnivore',
    mealsPerDay: 4,
    calorieTarget: '',
    avoid: '',
    dietNotes: '',
  };
}

export const GOAL_LABELS: Record<Goal, string> = {
  muscle: 'Prise de muscle (hypertrophie)',
  fat_loss: 'Perte de graisse',
  strength: 'Gain de force',
  recomp: 'Recomposition corporelle',
  health: 'Forme et santé générale',
  endurance: 'Endurance / cardio',
};
export const LEVEL_LABELS: Record<Level, string> = {
  beginner: 'Débutant (moins de 6 mois)',
  intermediate: 'Intermédiaire (6 mois à 2 ans)',
  advanced: 'Avancé (plus de 2 ans)',
};
export const EQUIPMENT_LABELS: Record<Equipment, string> = {
  gym: 'Salle de sport complète',
  home_dumbbells: 'Maison : haltères / barre et banc',
  bodyweight: 'Poids du corps uniquement',
  custom: 'Autre (préciser)',
};
export const DIET_LABELS: Record<DietType, string> = {
  omnivore: 'Omnivore (tout)',
  vegetarian: 'Végétarien',
  vegan: 'Végan',
  pescatarian: 'Pescétarien (poisson, pas de viande)',
};

const num = (s: string): number | null => {
  const n = Number(s.trim().replace(',', '.'));
  return s.trim() && Number.isFinite(n) && n > 0 ? n : null;
};

/**
 * Dépense énergétique de maintien estimée (Mifflin-St Jeor × facteur d'activité
 * selon le nombre de séances). Sert de repère à l'IA, qui l'ajuste à l'objectif.
 */
export function estimateMaintenanceKcal(p: AIProfile): number | null {
  const age = num(p.age);
  const h = num(p.heightCm);
  const w = num(p.weightKg);
  if (!age || !h || !w) return null;
  const sexOffset = p.sex === 'male' ? 5 : p.sex === 'female' ? -161 : -78;
  const bmr = 10 * w + 6.25 * h - 5 * age + sexOffset;
  const factor = p.daysPerWeek <= 2 ? 1.375 : p.daysPerWeek <= 4 ? 1.5 : 1.65;
  return Math.round((bmr * factor) / 10) * 10;
}

// ────────────────────────────────────────────────────────────── Prompts ──

export const SYSTEM_PROMPT = `Tu es un coach sportif et nutritionnel expert, intégré à l'application personnelle FitTrack. Tu crées des plans réalistes, progressifs et sûrs, en français.

Tu réponds UNIQUEMENT par un objet JSON valide (aucun texte avant ou après, pas de commentaires dans le JSON), au format suivant. N'inclus dans "plans" que les sections demandées.

{
  "type": "fittrack-plan",
  "version": 1,
  "explanation": "3 à 6 phrases : logique du plan, progression prévue, points d'attention.",
  "plans": {
    "training": {
      "name": "Nom du cycle",
      "workouts": [
        { "id": "push", "name": "Push", "focus": "Pectoraux, épaules, triceps",
          "exercises": [
            { "id": "bench", "name": "Développé couché", "sets": 4, "repsMin": 6, "repsMax": 8, "restSec": 150, "notes": "Conseil technique court",
              "muscles": { "primary": ["chest"], "secondary": ["triceps", "front_delts"] } }
          ] }
      ],
      "schedule": { "0": null, "1": "push", "2": null, "3": null, "4": null, "5": null, "6": null }
    },
    "diet": {
      "targets": { "calories": 2800, "protein": 170, "carbs": 330, "fat": 85 },
      "meals": [ { "id": "breakfast", "name": "Petit-déjeuner", "time": "07:30", "foods": "Aliments avec quantités précises", "calories": 700, "protein": 40, "carbs": 85, "fat": 20 } ]
    },
    "supplements": [ { "id": "creatine", "name": "Créatine monohydrate", "dosage": "5 g", "timing": "Au réveil" } ],
    "hydration": { "goalMl": 3000 }
  }
}

Règles entraînement :
- schedule : clés "0" (dimanche) à "6" (samedi) ; valeur = id d'une séance ou null (repos). Le nombre de jours d'entraînement doit correspondre à la demande. Une même séance peut apparaître plusieurs jours. Chaque id du planning doit exister dans workouts.
- Les id sont courts, uniques, sans espaces. Noms d'exercices usuels en français, identiques d'un cycle à l'autre pour conserver l'historique de charges (réutilise exactement les noms du programme actuel quand tu gardes un exercice).
- Respecte le matériel disponible, la durée de séance (environ 5 à 7 exercices par heure) et les blessures : propose des alternatives sûres.
- Pour un exercice chronométré (gainage), repsMin/repsMax sont des secondes et le nom contient "(secondes)".
- Pour chaque exercice, renseigne "muscles" avec uniquement ces identifiants : chest, front_delts, side_delts, rear_delts, traps, upper_back, lats, lower_back, biceps, triceps, forearms, abs, obliques, glutes, quads, hamstrings, adductors, calves (1 à 3 principaux, 0 à 4 secondaires).
- Dans "notes", donne 1 ou 2 conseils techniques courts adaptés à un débutant. N'ajoute jamais de lien vidéo.
- Quand un programme actuel et des dernières performances sont fournis, fais progresser : ne repars pas de zéro.

Règles diète :
- Fixe les calories selon l'objectif à partir de l'estimation de maintien fournie (≈ +10 % pour la prise de muscle, −15 à −20 % pour la perte de graisse), sauf cible imposée. Ne descends pas sous 1 500 kcal/jour (femme) ou 1 800 kcal/jour (homme) et ne propose aucune restriction extrême.
- Protéines : environ 1,6 à 2,2 g/kg de poids de corps (jusqu'à 2,4 g/kg en déficit) ; lipides ≈ 0,8 à 1 g/kg ; glucides = le reste. Renseigne diet.targets (objectifs du jour) et, pour chaque repas, calories, protein, carbs et fat (en grammes). La somme des repas doit correspondre aux objectifs.
- Respecte le régime, les allergies et les aliments à éviter. Donne des quantités précises (grammes, cuillères).
- hydration.goalMl ≈ 30 à 40 ml par kg de poids de corps (arrondi à 250 ml).

Règles suppléments : uniquement des suppléments courants et bien documentés (créatine, whey, vitamine D, oméga-3, magnésium, caféine…), aux dosages usuels. Aucune substance dopante ni prohormone.

Sécurité : tu ne donnes pas d'avis médical. Si le profil évoque une pathologie, une grossesse, un trouble alimentaire ou un âge inférieur à 18 ans, reste prudent (pas de déficit calorique marqué) et recommande dans "explanation" d'en parler à un professionnel de santé.`;

export interface PromptInput {
  sections: PlanSection[];
  profile: AIProfile;
  plans: Plans;
  logs: Logs;
  /** Partir du programme actuel et de l'historique pour faire progresser. */
  useCurrent: boolean;
  extra: string;
}

const SECTION_NAMES: Record<PlanSection, string> = {
  training: 'entraînement (training)',
  diet: 'diète (diet, repas)',
  supplements: 'suppléments (supplements)',
  hydration: "objectif d'hydratation (hydration)",
  habits: 'habitudes (habits)',
};

export function buildUserPrompt(input: PromptInput): string {
  const { sections, profile: p, plans, logs, useCurrent, extra } = input;
  const has = (s: PlanSection) => sections.includes(s);
  const lines: string[] = [];

  lines.push(`Sections à produire : ${sections.map((s) => SECTION_NAMES[s]).join(', ')}.`);

  lines.push('', '## Profil');
  lines.push(`- Objectif : ${GOAL_LABELS[p.goal]}`);
  lines.push(`- Niveau : ${LEVEL_LABELS[p.level]}`);
  const bio = [
    p.age && `${p.age} ans`,
    p.sex === 'male' ? 'homme' : p.sex === 'female' ? 'femme' : '',
    p.heightCm && `${p.heightCm} cm`,
    p.weightKg && `${p.weightKg} kg`,
  ].filter(Boolean);
  if (bio.length) lines.push(`- Profil physique : ${bio.join(', ')}`);
  if (p.injuries.trim()) lines.push(`- Blessures / contraintes : ${p.injuries.trim()}`);

  if (has('training')) {
    lines.push('', '## Entraînement');
    lines.push(`- ${p.daysPerWeek} séance(s) par semaine, environ ${p.sessionMin} minutes chacune`);
    lines.push(`- Matériel : ${EQUIPMENT_LABELS[p.equipment]}${p.equipmentNote.trim() ? ` — ${p.equipmentNote.trim()}` : ''}`);
    if (p.trainingNotes.trim()) lines.push(`- Préférences : ${p.trainingNotes.trim()}`);
  }

  if (has('diet') || has('hydration') || has('supplements')) {
    lines.push('', '## Nutrition');
    lines.push(`- Régime : ${DIET_LABELS[p.diet]}`);
    if (has('diet')) {
      lines.push(`- ${p.mealsPerDay} repas par jour`);
      const target = num(p.calorieTarget);
      const maintenance = estimateMaintenanceKcal(p);
      if (target) lines.push(`- Cible calorique imposée : ${Math.round(target)} kcal/jour`);
      else if (maintenance) lines.push(`- Maintien estimé : environ ${maintenance} kcal/jour (Mifflin-St Jeor, à ajuster selon l'objectif)`);
      else lines.push('- Calories : à estimer toi-même à partir du profil');
    }
    if (p.avoid.trim()) lines.push(`- Allergies / aliments à éviter : ${p.avoid.trim()}`);
    if (p.dietNotes.trim()) lines.push(`- Préférences alimentaires : ${p.dietNotes.trim()}`);
  }

  const lastWeight = [...logs.body].reverse().find((b) => b.weight !== undefined);
  if (lastWeight && !p.weightKg) lines.push('', `Poids mesuré dernièrement : ${formatNumber(lastWeight.weight!)} kg (${lastWeight.date}).`);

  if (useCurrent && has('training') && plans.training.workouts.length) {
    lines.push('', `## Programme actuel (à adapter) — « ${plans.training.name} »`);
    for (const w of plans.training.workouts) {
      lines.push(`- ${w.name}${w.focus ? ` (${w.focus})` : ''} :`);
      for (const e of w.exercises) {
        const reps = e.repsMin === e.repsMax ? e.repsMin : `${e.repsMin}-${e.repsMax}`;
        const last = findLastPerformance(logs.workouts, e.id, e.name);
        lines.push(`    • ${e.name} — ${e.sets}×${reps}, repos ${e.restSec}s${last ? ` — dernière fois : ${summarizeSets(last.sets)}` : ''}`);
      }
    }
    const days = Object.entries(plans.training.schedule)
      .filter(([, id]) => id)
      .map(([d, id]) => `${WEEKDAYS_FR[Number(d)]} : ${plans.training.workouts.find((w) => w.id === id)?.name ?? id}`);
    if (days.length) lines.push(`Planning actuel : ${days.join(' ; ')}`);
    const recent = logs.workouts.slice(-1)[0];
    if (recent) lines.push(`Dernière séance enregistrée : ${recent.date} (jour : ${WEEKDAYS_FR[weekdayOf(recent.date)]}).`);
  }

  if (extra.trim()) lines.push('', '## Demande supplémentaire', extra.trim());

  lines.push('', 'Réponds uniquement avec le JSON.');
  return lines.join('\n');
}

// ──────────────────────────────────────────────────────────── Réponse IA ──

/** Isole l'objet JSON d'une réponse (tolère un bloc ```json ou du texte autour). */
export function extractJsonText(text: string): string {
  const t = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  const start = t.indexOf('{');
  const end = t.lastIndexOf('}');
  return start >= 0 && end > start ? t.slice(start, end + 1) : t;
}

export interface ParsedGeneration {
  ok: true;
  plans: PlansImportResult['plans'];
  explanation?: string;
  warnings: string[];
}

export function parseGeneration(text: string, requested: PlanSection[]): ParsedGeneration | { ok: false; errors: string[] } {
  const json = extractJsonText(text);
  const result = parseImport(json, 'plans');
  if (!result.ok) return { ok: false, errors: result.errors };
  if (result.mode !== 'plans') return { ok: false, errors: ['Réponse inattendue.'] };

  const plans: PlansImportResult['plans'] = {};
  const missing: string[] = [];
  for (const s of requested) {
    if (result.plans[s]) (plans as Record<string, unknown>)[s] = result.plans[s];
    else missing.push(SECTION_NAMES[s]);
  }
  if (missing.length) return { ok: false, errors: [`L'IA n'a pas fourni : ${missing.join(', ')}.`] };

  let explanation: string | undefined;
  try {
    const raw = JSON.parse(json) as { explanation?: unknown };
    if (typeof raw.explanation === 'string' && raw.explanation.trim()) explanation = raw.explanation.trim();
  } catch {
    /* déjà validé par parseImport */
  }
  return { ok: true, plans, explanation, warnings: result.warnings };
}

// ─────────────────────────────────────────────────────────────── Appel API ──

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface CallOptions {
  apiKey: string;
  model: AIModel;
  system: string;
  messages: Anthropic.MessageParam[];
  maxTokens?: number;
  effort?: 'low' | 'medium' | 'high';
  signal?: AbortSignal;
  onProgress?: (chars: number) => void;
}

export interface GenerateOptions {
  apiKey: string;
  model: AIModel;
  messages: ChatMessage[];
  signal?: AbortSignal;
  onProgress?: (chars: number) => void;
}

export interface GenerateOutput {
  text: string;
  inputTokens: number;
  outputTokens: number;
  costUsd: number;
}

export class AIError extends Error {
  constructor(
    message: string,
    readonly kind: 'auth' | 'credit' | 'rate' | 'network' | 'refusal' | 'truncated' | 'aborted' | 'other' = 'other',
  ) {
    super(message);
  }
}

/** Appel à l'API Claude directement depuis l'appareil (clé de l'utilisateur, jamais dans le code). */
export async function callClaude(opts: CallOptions): Promise<GenerateOutput> {
  const { default: AnthropicClient } = await import('@anthropic-ai/sdk');
  const client = new AnthropicClient({ apiKey: opts.apiKey, dangerouslyAllowBrowser: true, maxRetries: 1 });
  try {
    const stream = client.messages.stream(
      {
        model: opts.model,
        max_tokens: opts.maxTokens ?? 16000,
        system: opts.system,
        messages: opts.messages,
        output_config: { effort: opts.effort ?? 'medium' },
      },
      { signal: opts.signal },
    );
    stream.on('text', (_delta, snapshot) => opts.onProgress?.(snapshot.length));
    const message = await stream.finalMessage();

    if (message.stop_reason === 'refusal') {
      throw new AIError("L'IA a refusé cette demande. Reformulez-la (sans détails médicaux sensibles) et réessayez.", 'refusal');
    }
    if (message.stop_reason === 'max_tokens') {
      throw new AIError('La réponse a été coupée car trop longue. Simplifiez la demande et réessayez.', 'truncated');
    }
    const text = message.content.map((b) => (b.type === 'text' ? b.text : '')).join('');
    const inputTokens = message.usage.input_tokens;
    const outputTokens = message.usage.output_tokens;
    return { text, inputTokens, outputTokens, costUsd: estimateCostUsd(opts.model, inputTokens, outputTokens) };
  } catch (e) {
    throw await toAIError(e);
  }
}

/** Génération de plan (conversation texte). */
export async function generateText(opts: GenerateOptions, system = SYSTEM_PROMPT, maxTokens = 16000): Promise<GenerateOutput> {
  return callClaude({ ...opts, system, maxTokens });
}

async function toAIError(e: unknown): Promise<AIError> {
  if (e instanceof AIError) return e;
  const { default: Anthropic } = await import('@anthropic-ai/sdk');
  const msg = e instanceof Error ? e.message : String(e);
  if (e instanceof DOMException && e.name === 'AbortError') return new AIError('Génération annulée.', 'aborted');
  if (e instanceof Anthropic.APIUserAbortError) {
    return new AIError('Génération annulée.', 'aborted');
  }
  if (e instanceof Anthropic.AuthenticationError) {
    return new AIError('Clé API refusée. Vérifiez-la dans Réglages › Intelligence artificielle.', 'auth');
  }
  if (e instanceof Anthropic.PermissionDeniedError) {
    return new AIError("Accès refusé par l'API (clé sans autorisation pour ce modèle ?).", 'auth');
  }
  if (e instanceof Anthropic.RateLimitError) {
    return new AIError('Trop de requêtes en peu de temps. Patientez une minute puis réessayez.', 'rate');
  }
  if (e instanceof Anthropic.BadRequestError && /credit balance/i.test(msg)) {
    return new AIError('Crédits API épuisés. Ajoutez des crédits sur console.anthropic.com (Plans & Billing).', 'credit');
  }
  if (e instanceof Anthropic.APIConnectionError) {
    return new AIError('Connexion impossible. Vérifiez votre réseau (l’IA nécessite internet).', 'network');
  }
  if (e instanceof Anthropic.APIError) {
    return new AIError(`Erreur de l'API (${e.status ?? '?'}) : ${msg}`, 'other');
  }
  return new AIError(msg, 'other');
}

/** Petit appel peu coûteux pour vérifier qu'une clé fonctionne. */
export async function testApiKey(apiKey: string): Promise<GenerateOutput> {
  return generateText(
    { apiKey, model: 'claude-haiku-5-5', messages: [{ role: 'user', content: 'Réponds simplement : OK' }] },
    'Réponds en un mot.',
    512,
  );
}

// ─────────────────────────────────────────────────────── Photo de repas ──

export interface MealPhotoItem {
  name: string;
  grams: number;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
}

export interface MealPhotoResult {
  items: MealPhotoItem[];
  confidence: 'faible' | 'moyenne' | 'bonne';
  notes: string;
}

export const MEAL_PHOTO_PROMPT = `Tu es nutritionniste. On te montre la photo d'un repas. Identifie chaque aliment visible, estime sa quantité en grammes (taille de l'assiette, des couverts et des contenants comme repères) et ses valeurs nutritionnelles.

Réponds UNIQUEMENT par un objet JSON valide, sans texte autour :
{
  "items": [ { "name": "Riz basmati cuit", "grams": 180, "calories": 234, "protein": 5, "carbs": 51, "fat": 0.5 } ],
  "confidence": "moyenne",
  "notes": "Une phrase en français : hypothèses importantes (huile de cuisson, sauce, portion cachée…)."
}

Règles : noms en français ; protein, carbs et fat en grammes ; calories en kcal. Compte l'huile ou le beurre de cuisson probables et les sauces. confidence vaut "faible", "moyenne" ou "bonne". Si la photo ne montre pas de nourriture, renvoie "items": [] et explique-le dans "notes".`;

export function parseMealPhoto(text: string): MealPhotoResult | null {
  try {
    const raw = JSON.parse(extractJsonText(text)) as Record<string, unknown>;
    const n = (v: unknown) => {
      const x = typeof v === 'string' ? Number(v.replace(',', '.')) : v;
      return typeof x === 'number' && Number.isFinite(x) && x >= 0 ? Math.round(x * 10) / 10 : 0;
    };
    const items = (Array.isArray(raw.items) ? raw.items : [])
      .filter((i): i is Record<string, unknown> => typeof i === 'object' && i !== null && typeof (i as { name?: unknown }).name === 'string')
      .map((i) => ({ name: String(i.name), grams: Math.round(n(i.grams)), calories: Math.round(n(i.calories)), protein: n(i.protein), carbs: n(i.carbs), fat: n(i.fat) }));
    const c = raw.confidence;
    return {
      items,
      confidence: c === 'faible' || c === 'bonne' ? c : 'moyenne',
      notes: typeof raw.notes === 'string' ? raw.notes : '',
    };
  } catch {
    return null;
  }
}

export async function analyzeMealPhoto(opts: {
  apiKey: string;
  model: AIModel;
  base64: string;
  mediaType: 'image/jpeg' | 'image/png' | 'image/webp';
  hint?: string;
  signal?: AbortSignal;
}): Promise<MealPhotoResult & { costUsd: number }> {
  const out = await callClaude({
    apiKey: opts.apiKey,
    model: opts.model,
    system: MEAL_PHOTO_PROMPT,
    maxTokens: 4000,
    effort: 'low',
    signal: opts.signal,
    messages: [
      {
        role: 'user',
        content: [
          { type: 'image', source: { type: 'base64', media_type: opts.mediaType, data: opts.base64 } },
          { type: 'text', text: opts.hint?.trim() ? `Précisions de l'utilisateur : ${opts.hint.trim()}` : 'Analyse ce repas.' },
        ],
      },
    ],
  });
  const parsed = parseMealPhoto(out.text);
  if (!parsed) throw new AIError("La réponse de l'IA est illisible. Réessayez avec une photo plus nette.", 'other');
  return { ...parsed, costUsd: out.costUsd };
}

// ──────────────────────────────────────────────────── Bilan hebdomadaire ──

export const REVIEW_PROMPT = `Tu es un coach sportif et nutritionnel bienveillant mais franc. On te donne les données d'une semaine d'un utilisateur de l'application FitTrack (séances, charges, cardio et activités, nutrition, hydratation, poids, mesures, habitudes, sommeil, humeur et ressentis). Analyse-les et fais un bilan utile, concret et chiffré, en français, en tutoyant l'utilisateur.

Réponds UNIQUEMENT par un objet JSON valide, sans texte autour :
{
  "summary": "3 à 5 phrases : bilan global de la semaine par rapport à l'objectif.",
  "positives": ["2 à 4 points forts précis, avec chiffres"],
  "improvements": ["2 à 4 points à améliorer, précis"],
  "recommendations": ["3 à 5 actions concrètes pour la semaine prochaine (charges, séances, calories, protéines, sommeil…)"]
}

Règles : appuie-toi uniquement sur les données fournies ; si une donnée manque (ex. aucune nutrition saisie), dis-le brièvement sans inventer. Compare aux objectifs et à la semaine précédente quand c'est possible. Tu ne donnes pas d'avis médical : en cas de douleur, fatigue anormale ou perte de poids rapide, conseille d'en parler à un professionnel de santé.`;

export interface ReviewContent {
  summary: string;
  positives: string[];
  improvements: string[];
  recommendations: string[];
}

export function parseReview(text: string): ReviewContent | null {
  try {
    const raw = JSON.parse(extractJsonText(text)) as Record<string, unknown>;
    const list = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && x.trim() !== '').map((x) => x.trim()) : []);
    if (typeof raw.summary !== 'string' || !raw.summary.trim()) return null;
    return { summary: raw.summary.trim(), positives: list(raw.positives), improvements: list(raw.improvements), recommendations: list(raw.recommendations) };
  } catch {
    return null;
  }
}
