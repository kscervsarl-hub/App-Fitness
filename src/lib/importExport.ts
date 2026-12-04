import {
  type ActivityLog,
  type ActivityType,
  BACKUP_EXPORT_TYPE,
  DATA_VERSION,
  PLAN_EXPORT_TYPE,
  type BackupExport,
  type BodyMeasurement,
  type DailyLog,
  type Exercise,
  type ExerciseLog,
  type AIReview,
  type FoodEntry,
  type Habit,
  type HabitKind,
  type Logs,
  type MacroTargets,
  type Meal,
  type MuscleId,
  type MuscleTargets,
  type PhotoExport,
  type PhotoPose,
  type PlanExport,
  type Plans,
  type SetLog,
  type Settings,
  type Supplement,
  type TrainingPlan,
  type Weekday,
  type Workout,
  type WorkoutLog,
} from './types';
import { toISODate, uid } from './utils';
import { createDefaultHabits } from './defaults';
import { BODY_METRIC_KEYS } from './body';
import { ACTIVITY_TYPE_IDS } from './activities';
import { parseMuscleId } from './muscles';

// ──────────────────────────────────────────────────────────────── Export ──

export function buildPlanExport(plans: Plans): PlanExport {
  return {
    type: PLAN_EXPORT_TYPE,
    version: DATA_VERSION,
    exportedAt: new Date().toISOString(),
    plans,
  };
}

export function buildBackupExport(plans: Plans, logs: Logs, settings: Settings, photos?: PhotoExport[]): BackupExport {
  return {
    type: BACKUP_EXPORT_TYPE,
    version: DATA_VERSION,
    exportedAt: new Date().toISOString(),
    plans,
    logs,
    settings,
    ...(photos ? { photos } : {}),
  };
}

export function stringify(data: unknown): string {
  return JSON.stringify(data, null, 2);
}

/** Texte prêt à coller dans un assistant IA pour générer un nouveau cycle. */
export function buildAIPrompt(plans: Plans): string {
  return `Voici mon plan actuel d'entraînement, de diète et de supplémentation, au format JSON utilisé par mon application de suivi (FitTrack).

Merci de me proposer une version mise à jour en respectant STRICTEMENT ce format :
- Réponds uniquement avec un bloc JSON valide (pas de commentaires dans le JSON).
- Conserve "type": "${PLAN_EXPORT_TYPE}" et "version": ${DATA_VERSION}.
- plans.training : name (nom du cycle), workouts (séances), schedule (planning hebdomadaire).
  - Chaque séance : id (texte unique), name, focus (optionnel), exercises.
  - Chaque exercice : id (texte unique), name, sets (nombre de séries), repsMin, repsMax, restSec (repos en secondes), notes (optionnel), muscles (optionnel) : { primary: [...], secondary: [...] } avec les identifiants chest, front_delts, side_delts, rear_delts, traps, upper_back, lats, lower_back, biceps, triceps, forearms, abs, obliques, glutes, quads, hamstrings, adductors, calves.
  - N'invente pas de lien vidéo (videoUrl) : laisse ce champ tel quel ou absent.
  - schedule : clés "0" (dimanche) à "6" (samedi) ; valeur = id d'une séance, ou null pour un jour de repos.
  - Garde le même "name" pour un exercice que je continue, afin que l'historique des charges reste relié.
- plans.diet.targets (optionnel) : objectifs du jour { calories, protein, carbs, fat } (kcal et grammes).
- plans.diet.meals : id, name, time (optionnel), foods (description des aliments), calories, protein, carbs et fat (optionnels, nombres).
- plans.supplements : id, name, dosage (texte, ex. "5 g"), timing (moment de prise).
- plans.hydration.goalMl : objectif d'eau quotidien en millilitres.
- Tu peux omettre une section (training, diet, supplements ou hydration) si elle ne doit pas changer.

Plan actuel :
${stringify(buildPlanExport(plans))}
`;
}

// ──────────────────────────────────────────────────────────────── Import ──

export type ImportMode = 'plans' | 'backup';
export type PlanSection = 'training' | 'diet' | 'supplements' | 'hydration' | 'habits';
export const PLAN_SECTIONS: PlanSection[] = ['training', 'diet', 'supplements', 'hydration', 'habits'];

export interface PlansImportResult {
  ok: true;
  mode: 'plans';
  /** Sections présentes dans le fichier (les autres restent inchangées). */
  plans: Partial<Plans>;
  warnings: string[];
}

export interface BackupImportResult {
  ok: true;
  mode: 'backup';
  plans: Plans;
  logs: Logs;
  settings?: Settings;
  /** Présent seulement si le fichier contient des photos (sinon les photos actuelles sont gardées). */
  photos?: PhotoExport[];
  exportedAt?: string;
  warnings: string[];
}

export interface ImportError {
  ok: false;
  errors: string[];
}

export type ImportResult = PlansImportResult | BackupImportResult | ImportError;

type Obj = Record<string, unknown>;

class ValidationError extends Error {}

/** Collecte les erreurs et avertissements avec leur chemin dans le JSON. */
class Ctx {
  errors: string[] = [];
  warnings: string[] = [];
  error(path: string, msg: string) {
    this.errors.push(path ? `${path} : ${msg}` : msg);
  }
  warn(path: string, msg: string) {
    this.warnings.push(path ? `${path} : ${msg}` : msg);
  }
}

const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const has = (o: Obj, k: string) => Object.prototype.hasOwnProperty.call(o, k) && o[k] !== undefined;

function pick(o: Obj, ...keys: string[]): unknown {
  for (const k of keys) if (has(o, k)) return o[k];
  return undefined;
}

function toNum(v: unknown): number | undefined {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string' && v.trim() !== '') {
    const n = Number(v.trim().replace(',', '.'));
    if (Number.isFinite(n)) return n;
  }
  return undefined;
}

function reqString(ctx: Ctx, o: Obj, path: string, ...keys: string[]): string {
  const v = pick(o, ...keys);
  if (typeof v === 'string' && v.trim()) return v.trim();
  if (typeof v === 'number') return String(v);
  ctx.error(path, `le champ « ${keys[0]} » est obligatoire (texte non vide).`);
  return '';
}

function optString(ctx: Ctx, o: Obj, path: string, ...keys: string[]): string | undefined {
  const v = pick(o, ...keys);
  if (v === undefined || v === null || v === '') return undefined;
  if (typeof v === 'string') return v.trim() || undefined;
  if (typeof v === 'number') return String(v);
  if (Array.isArray(v) && v.every((x) => typeof x === 'string')) return v.join(', ');
  ctx.warn(path, `« ${keys[0]} » ignoré (doit être un texte).`);
  return undefined;
}

function optNumber(
  ctx: Ctx,
  o: Obj,
  path: string,
  key: string | string[],
  { min = -Infinity, max = Infinity } = {},
): number | undefined {
  const keys = Array.isArray(key) ? key : [key];
  const raw = pick(o, ...keys);
  if (raw === undefined || raw === null || raw === '') return undefined;
  const n = toNum(raw);
  if (n === undefined) {
    ctx.error(path, `« ${keys[0]} » doit être un nombre (reçu : ${JSON.stringify(raw)}).`);
    return undefined;
  }
  if (n < min || n > max) {
    ctx.error(path, `« ${keys[0]} » doit être compris entre ${min} et ${max} (reçu : ${n}).`);
    return undefined;
  }
  return n;
}

function takeId(ctx: Ctx, o: Obj, path: string, seen: Set<string>, prefix: string): string {
  const raw = o.id;
  let id = typeof raw === 'string' && raw.trim() ? raw.trim() : typeof raw === 'number' ? String(raw) : '';
  if (id && seen.has(id)) {
    ctx.warn(path, `identifiant « ${id} » en double, un nouvel identifiant a été généré.`);
    id = '';
  }
  if (!id) id = uid(prefix);
  seen.add(id);
  return id;
}

function asArray(ctx: Ctx, v: unknown, path: string): unknown[] | null {
  if (Array.isArray(v)) return v;
  ctx.error(path, 'doit être une liste (tableau JSON).');
  return null;
}

/** Accepte 10, "10", "8-12", "8–12", "8 à 12". */
function parseReps(ctx: Ctx, o: Obj, path: string): { repsMin: number; repsMax: number } {
  let min = toNum(pick(o, 'repsMin', 'minReps'));
  let max = toNum(pick(o, 'repsMax', 'maxReps'));
  const reps = pick(o, 'reps', 'repetitions', 'répétitions');
  if ((min === undefined || max === undefined) && reps !== undefined) {
    if (typeof reps === 'number') {
      min ??= reps;
      max ??= reps;
    } else if (typeof reps === 'string') {
      const m = reps.match(/(\d+)\s*(?:-|–|—|à|a|to)\s*(\d+)/i);
      if (m) {
        min ??= Number(m[1]);
        max ??= Number(m[2]);
      } else if (toNum(reps) !== undefined) {
        min ??= toNum(reps);
        max ??= toNum(reps);
      }
    }
  }
  if (min === undefined && max === undefined) {
    ctx.error(path, 'indiquez les répétitions (« repsMin » et « repsMax », ou « reps » comme "8-12").');
    return { repsMin: 8, repsMax: 12 };
  }
  min ??= max!;
  max ??= min;
  if (min < 1 || max < 1 || min > 1000 || max > 1000) {
    ctx.error(path, `répétitions invalides (${min}–${max}).`);
  }
  if (min > max) [min, max] = [max, min];
  return { repsMin: Math.round(min), repsMax: Math.round(max) };
}

/** Accepte 90, "90", "90s", "1:30", "2 min", "1 min 30". */
function parseRest(ctx: Ctx, o: Obj, path: string): number {
  const raw = pick(o, 'restSec', 'rest', 'repos', 'restSeconds');
  if (raw === undefined || raw === null || raw === '') {
    ctx.warn(path, 'temps de repos absent, 90 s par défaut.');
    return 90;
  }
  const n = toNum(raw);
  if (n !== undefined) return clampRest(ctx, path, n);
  if (typeof raw === 'string') {
    const s = raw.toLowerCase().replace(',', '.').trim();
    const mmss = s.match(/^(\d+):(\d{1,2})$/);
    if (mmss) return clampRest(ctx, path, Number(mmss[1]) * 60 + Number(mmss[2]));
    // « 90s », « 2 min », « 1 min 30 », « 2m30s »…
    const m = s.match(/^(?:(\d+(?:\.\d+)?)\s*(?:minutes?|min|mn|m)(?![a-z]))?\s*(?:(\d+)\s*(?:secondes?|sec|s)?)?$/);
    if (m && (m[1] || m[2])) {
      return clampRest(ctx, path, (m[1] ? Number(m[1]) * 60 : 0) + (m[2] ? Number(m[2]) : 0));
    }
  }
  ctx.error(path, `temps de repos illisible (${JSON.stringify(raw)}). Utilisez un nombre de secondes.`);
  return 90;
}

function clampRest(ctx: Ctx, path: string, n: number): number {
  if (n < 0 || n > 3600) {
    ctx.error(path, `temps de repos hors limites (${n} s).`);
    return 90;
  }
  return Math.round(n);
}

function normalizeExercise(ctx: Ctx, raw: unknown, path: string, seen: Set<string>): Exercise | null {
  if (!isObj(raw)) {
    ctx.error(path, 'chaque exercice doit être un objet.');
    return null;
  }
  const name = reqString(ctx, raw, path, 'name', 'nom');
  const setsRaw = pick(raw, 'sets', 'series', 'séries');
  let sets = toNum(setsRaw);
  if (setsRaw === undefined) {
    ctx.warn(path, 'nombre de séries absent, 3 par défaut.');
    sets = 3;
  } else if (sets === undefined || sets < 1 || sets > 20) {
    ctx.error(path, `« sets » doit être un nombre entre 1 et 20 (reçu : ${JSON.stringify(setsRaw)}).`);
    sets = 3;
  }
  const { repsMin, repsMax } = parseReps(ctx, raw, path);
  return {
    id: takeId(ctx, raw, path, seen, 'ex'),
    name,
    sets: Math.round(sets!),
    repsMin,
    repsMax,
    restSec: parseRest(ctx, raw, path),
    notes: optString(ctx, raw, path, 'notes', 'note', 'technique'),
    ...optMuscles(ctx, raw, path),
    ...optVideo(ctx, raw, path),
  };
}

/** Muscles : { primary: [...], secondary: [...] } (noms français ou anglais acceptés). */
function optMuscles(ctx: Ctx, raw: Obj, path: string): { muscles?: MuscleTargets } {
  const m = pick(raw, 'muscles', 'muscleGroups');
  if (m === undefined || m === null) return {};
  const toIds = (v: unknown, label: string): MuscleId[] => {
    const list = Array.isArray(v) ? v : typeof v === 'string' ? v.split(',') : [];
    const out: MuscleId[] = [];
    for (const item of list) {
      if (typeof item !== 'string') continue;
      const id = parseMuscleId(item);
      if (id) {
        if (!out.includes(id)) out.push(id);
      } else ctx.warn(path, `muscle « ${item} » non reconnu (${label}), ignoré.`);
    }
    return out;
  };
  let primary: MuscleId[] = [];
  let secondary: MuscleId[] = [];
  if (Array.isArray(m) || typeof m === 'string') primary = toIds(m, 'principal');
  else if (isObj(m)) {
    primary = toIds(pick(m, 'primary', 'principaux', 'main'), 'principal');
    secondary = toIds(pick(m, 'secondary', 'secondaires'), 'secondaire').filter((x) => !primary.includes(x));
  }
  return primary.length || secondary.length ? { muscles: { primary, secondary } } : {};
}

function optVideo(ctx: Ctx, raw: Obj, path: string): { videoUrl?: string } {
  const v = pick(raw, 'videoUrl', 'video', 'videoURL');
  if (typeof v !== 'string' || !v.trim()) return {};
  try {
    const u = new URL(v.trim());
    if (u.protocol === 'https:' || u.protocol === 'http:') return { videoUrl: u.toString() };
  } catch {
    /* lien invalide */
  }
  ctx.warn(path, 'lien vidéo invalide, ignoré.');
  return {};
}

function normalizeWorkout(
  ctx: Ctx,
  raw: unknown,
  path: string,
  seenW: Set<string>,
  seenEx: Set<string>,
): Workout | null {
  if (!isObj(raw)) {
    ctx.error(path, 'chaque séance doit être un objet.');
    return null;
  }
  const name = reqString(ctx, raw, path, 'name', 'nom');
  const exRaw = pick(raw, 'exercises', 'exercices') ?? [];
  const list = asArray(ctx, exRaw, `${path}.exercises`) ?? [];
  const exercises = list
    .map((e, i) => normalizeExercise(ctx, e, `${path}.exercises[${i}]`, seenEx))
    .filter((e): e is Exercise => !!e);
  return {
    id: takeId(ctx, raw, path, seenW, 'w'),
    name,
    focus: optString(ctx, raw, path, 'focus', 'description', 'subtitle'),
    exercises,
  };
}

const DAY_ALIASES: Record<string, Weekday> = {
  dimanche: 0, sunday: 0, dim: 0, sun: 0,
  lundi: 1, monday: 1, lun: 1, mon: 1,
  mardi: 2, tuesday: 2, mar: 2, tue: 2,
  mercredi: 3, wednesday: 3, mer: 3, wed: 3,
  jeudi: 4, thursday: 4, jeu: 4, thu: 4,
  vendredi: 5, friday: 5, ven: 5, fri: 5,
  samedi: 6, saturday: 6, sam: 6, sat: 6,
};

function emptySchedule(): Record<Weekday, string | null> {
  return { 0: null, 1: null, 2: null, 3: null, 4: null, 5: null, 6: null };
}

function normalizeSchedule(
  ctx: Ctx,
  raw: unknown,
  path: string,
  workouts: Workout[],
): Record<Weekday, string | null> {
  const schedule = emptySchedule();
  if (raw === undefined || raw === null) {
    if (workouts.length) ctx.warn(path, 'aucun planning hebdomadaire : tous les jours sont en repos (modifiable dans l’onglet Entraînement).');
    return schedule;
  }
  if (!isObj(raw)) {
    ctx.error(path, 'doit être un objet { "0": idSéance | null, … "6": … }.');
    return schedule;
  }
  const byName = new Map(workouts.map((w) => [w.name.toLowerCase(), w.id]));
  const ids = new Set(workouts.map((w) => w.id));
  for (const [k, v] of Object.entries(raw)) {
    const key = k.trim().toLowerCase();
    const day: Weekday | undefined = /^[0-6]$/.test(key) ? (Number(key) as Weekday) : DAY_ALIASES[key];
    if (day === undefined) {
      ctx.warn(path, `jour « ${k} » non reconnu (utilisez 0 = dimanche … 6 = samedi).`);
      continue;
    }
    if (v === null || v === '' || (typeof v === 'string' && /^(repos|rest|off|null)$/i.test(v.trim()))) {
      schedule[day] = null;
    } else if (typeof v === 'string' && ids.has(v.trim())) {
      schedule[day] = v.trim();
    } else if (typeof v === 'string' && byName.has(v.trim().toLowerCase())) {
      schedule[day] = byName.get(v.trim().toLowerCase())!;
    } else {
      ctx.warn(path, `jour ${k} : séance « ${String(v)} » introuvable, jour mis en repos.`);
    }
  }
  return schedule;
}

function normalizeTraining(ctx: Ctx, raw: unknown, path: string): TrainingPlan | undefined {
  if (Array.isArray(raw)) raw = { workouts: raw };
  if (!isObj(raw)) {
    ctx.error(path, 'doit être un objet { name, workouts, schedule }.');
    return undefined;
  }
  const wRaw = pick(raw, 'workouts', 'seances', 'séances', 'sessions');
  if (wRaw === undefined) {
    ctx.error(path, 'le champ « workouts » (liste des séances) est obligatoire.');
    return undefined;
  }
  const list = asArray(ctx, wRaw, `${path}.workouts`) ?? [];
  const seenW = new Set<string>();
  const seenEx = new Set<string>();
  const workouts = list
    .map((w, i) => normalizeWorkout(ctx, w, `${path}.workouts[${i}]`, seenW, seenEx))
    .filter((w): w is Workout => !!w);
  return {
    name: optString(ctx, raw, path, 'name', 'nom') ?? 'Programme importé',
    workouts,
    schedule: normalizeSchedule(ctx, pick(raw, 'schedule', 'planning'), `${path}.schedule`, workouts),
  };
}

function normalizeTargets(ctx: Ctx, raw: unknown, path: string): MacroTargets | undefined {
  if (raw === undefined || raw === null) return undefined;
  if (!isObj(raw)) {
    ctx.warn(path, 'objectifs ignorés (objet attendu : { calories, protein, carbs, fat }).');
    return undefined;
  }
  const t: MacroTargets = {};
  const c = optNumber(ctx, raw, path, ['calories', 'kcal'], { min: 500, max: 10000 });
  const p = optNumber(ctx, raw, path, ['protein', 'proteins', 'proteines', 'protéines'], { min: 0, max: 1000 });
  const g = optNumber(ctx, raw, path, ['carbs', 'glucides', 'carbohydrates'], { min: 0, max: 2000 });
  const f = optNumber(ctx, raw, path, ['fat', 'lipides', 'fats'], { min: 0, max: 1000 });
  if (c !== undefined) t.calories = Math.round(c);
  if (p !== undefined) t.protein = Math.round(p);
  if (g !== undefined) t.carbs = Math.round(g);
  if (f !== undefined) t.fat = Math.round(f);
  return Object.keys(t).length ? t : undefined;
}

function normalizeMeals(ctx: Ctx, raw: unknown, path: string): { meals: Meal[]; targets?: MacroTargets } | undefined {
  let targets: MacroTargets | undefined;
  if (isObj(raw)) {
    targets = normalizeTargets(ctx, pick(raw, 'targets', 'objectifs'), `${path}.targets`);
    const m = pick(raw, 'meals', 'repas');
    if (m === undefined) {
      ctx.error(path, 'le champ « meals » (liste des repas) est obligatoire.');
      return undefined;
    }
    raw = m;
    path = `${path}.meals`;
  }
  const list = asArray(ctx, raw, path);
  if (!list) return undefined;
  const seen = new Set<string>();
  const meals: Meal[] = [];
  list.forEach((m, i) => {
    const p = `${path}[${i}]`;
    if (!isObj(m)) return ctx.error(p, 'chaque repas doit être un objet.');
    meals.push({
      id: takeId(ctx, m, p, seen, 'm'),
      name: reqString(ctx, m, p, 'name', 'nom'),
      time: optString(ctx, m, p, 'time', 'heure', 'moment'),
      foods: optString(ctx, m, p, 'foods', 'aliments', 'description', 'items') ?? '',
      calories: optNumber(ctx, m, p, ['calories', 'kcal'], { min: 0, max: 10000 }),
      protein: optNumber(ctx, m, p, ['protein', 'proteins', 'proteines', 'protéines'], { min: 0, max: 1000 }),
      carbs: optNumber(ctx, m, p, ['carbs', 'glucides', 'carbohydrates'], { min: 0, max: 2000 }),
      fat: optNumber(ctx, m, p, ['fat', 'lipides', 'fats'], { min: 0, max: 1000 }),
    });
  });
  return targets ? { meals, targets } : { meals };
}

function normalizeSupplements(ctx: Ctx, raw: unknown, path: string): Supplement[] | undefined {
  if (isObj(raw)) {
    const s = pick(raw, 'items', 'supplements', 'list');
    if (s === undefined) {
      ctx.error(path, 'doit être une liste de suppléments.');
      return undefined;
    }
    raw = s;
  }
  const list = asArray(ctx, raw, path);
  if (!list) return undefined;
  const seen = new Set<string>();
  const out: Supplement[] = [];
  list.forEach((s, i) => {
    const p = `${path}[${i}]`;
    if (!isObj(s)) return ctx.error(p, 'chaque supplément doit être un objet.');
    out.push({
      id: takeId(ctx, s, p, seen, 's'),
      name: reqString(ctx, s, p, 'name', 'nom'),
      dosage: optString(ctx, s, p, 'dosage', 'dose') ?? '',
      timing: optString(ctx, s, p, 'timing', 'moment', 'time', 'when') ?? '',
    });
  });
  return out;
}

function normalizeHydration(ctx: Ctx, raw: unknown, path: string): { goalMl: number } | undefined {
  const v = isObj(raw) ? pick(raw, 'goalMl', 'goal', 'objectifMl') : raw;
  const n = toNum(v);
  if (n === undefined || n < 250 || n > 10000) {
    ctx.error(path, `« goalMl » doit être un nombre de millilitres entre 250 et 10000 (reçu : ${JSON.stringify(v)}).`);
    return undefined;
  }
  return { goalMl: Math.round(n) };
}

/** Normalise les sections présentes ; retourne aussi la liste des sections trouvées. */
function normalizePlanSections(ctx: Ctx, raw: Obj, path: string): Partial<Plans> {
  const out: Partial<Plans> = {};
  const p = (k: string) => (path ? `${path}.${k}` : k);
  const training = pick(raw, 'training', 'entrainement', 'entraînement') ?? (has(raw, 'workouts') ? { workouts: raw.workouts, schedule: raw.schedule, name: raw.name } : undefined);
  if (training !== undefined) {
    const t = normalizeTraining(ctx, training, p('training'));
    if (t) out.training = t;
  }
  const diet = pick(raw, 'diet', 'diete', 'diète', 'nutrition') ?? (has(raw, 'meals') ? raw.meals : undefined);
  if (diet !== undefined) {
    const d = normalizeMeals(ctx, diet, p('diet'));
    if (d) out.diet = d;
  }
  const supps = pick(raw, 'supplements', 'supplementation', 'suppléments');
  if (supps !== undefined) {
    const s = normalizeSupplements(ctx, supps, p('supplements'));
    if (s) out.supplements = s;
  }
  const hyd = pick(raw, 'hydration', 'hydratation', 'water');
  if (hyd !== undefined) {
    const h = normalizeHydration(ctx, hyd, p('hydration'));
    if (h) out.hydration = h;
  }
  const habits = pick(raw, 'habits', 'habitudes');
  if (habits !== undefined) {
    const h = normalizeHabits(ctx, habits, p('habits'));
    if (h) out.habits = h;
  }
  return out;
}

const HABIT_KINDS: HabitKind[] = ['check', 'count', 'duration'];

function normalizeHabits(ctx: Ctx, raw: unknown, path: string): Habit[] | undefined {
  const list = asArray(ctx, raw, path);
  if (!list) return undefined;
  const seen = new Set<string>();
  const out: Habit[] = [];
  list.forEach((h, i) => {
    const p = `${path}[${i}]`;
    if (!isObj(h)) return ctx.error(p, 'chaque habitude doit être un objet.');
    const kind = (HABIT_KINDS.includes(h.kind as HabitKind) ? h.kind : 'check') as HabitKind;
    const target = kind === 'check' ? 1 : (optNumber(ctx, h, p, ['target', 'objectif'], { min: 1, max: 100000 }) ?? 1);
    const times = optNumber(ctx, h, p, ['timesPerWeek', 'parSemaine', 'frequency'], { min: 1, max: 7 }) ?? 7;
    out.push({
      id: takeId(ctx, h, p, seen, 'h'),
      name: reqString(ctx, h, p, 'name', 'nom'),
      emoji: optString(ctx, h, p, 'emoji', 'icon') ?? '✅',
      kind,
      target: Math.round(target),
      ...(optString(ctx, h, p, 'unit', 'unite') ? { unit: optString(ctx, h, p, 'unit', 'unite') } : {}),
      timesPerWeek: Math.round(times),
      createdAt: typeof h.createdAt === 'string' && DATE_RE.test(h.createdAt) ? h.createdAt : toISODate(),
    });
  });
  return out;
}

// ─────────────────────────────────────────────────────────── Historique ──

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function nullableNum(v: unknown): number | null {
  const n = toNum(v);
  return n === undefined ? null : n;
}

function normalizeLogs(ctx: Ctx, raw: unknown): Logs | undefined {
  if (!isObj(raw)) {
    ctx.error('logs', 'doit être un objet { workouts, daily, body }.');
    return undefined;
  }
  const logs: Logs = { workouts: [], activities: [], daily: {}, body: [], reviews: [], habits: {} };

  const wl = asArray(ctx, raw.workouts ?? [], 'logs.workouts') ?? [];
  wl.forEach((w, i) => {
    const p = `logs.workouts[${i}]`;
    if (!isObj(w) || typeof w.date !== 'string' || !DATE_RE.test(w.date)) {
      return ctx.error(p, 'séance invalide (champ « date » AAAA-MM-JJ obligatoire).');
    }
    const exs = (Array.isArray(w.exercises) ? w.exercises : []).filter(isObj).map(
      (e): ExerciseLog => ({
        exerciseId: String(e.exerciseId ?? uid('ex')),
        name: String(e.name ?? 'Exercice'),
        sets: (Array.isArray(e.sets) ? e.sets : []).filter(isObj).map(
          (s): SetLog => ({ weight: nullableNum(s.weight), reps: nullableNum(s.reps), done: !!s.done }),
        ),
      }),
    );
    const log: WorkoutLog = {
      id: typeof w.id === 'string' ? w.id : uid('log'),
      date: w.date,
      completedAt: typeof w.completedAt === 'string' ? w.completedAt : `${w.date}T12:00:00.000Z`,
      workoutId: String(w.workoutId ?? ''),
      workoutName: String(w.workoutName ?? 'Séance'),
      exercises: exs,
    };
    if (typeof w.startedAt === 'string') log.startedAt = w.startedAt;
    if (typeof w.planName === 'string') log.planName = w.planName;
    if (toNum(w.durationMin) !== undefined) log.durationMin = toNum(w.durationMin);
    if (typeof w.note === 'string' && w.note) log.note = w.note;
    logs.workouts.push(log);
  });

  if (raw.daily !== undefined) {
    if (!isObj(raw.daily)) ctx.error('logs.daily', 'doit être un objet indexé par date.');
    else {
      for (const [date, d] of Object.entries(raw.daily)) {
        const p = `logs.daily.${date}`;
        if (!DATE_RE.test(date) || !isObj(d)) {
          ctx.warn(p, 'entrée ignorée (date ou format invalide).');
          continue;
        }
        const meals: DailyLog['meals'] = {};
        if (isObj(d.meals)) {
          for (const [id, m] of Object.entries(d.meals)) {
            if (!isObj(m)) continue;
            const entry: DailyLog['meals'][string] = { done: !!m.done, name: String(m.name ?? '') };
            if (typeof m.note === 'string' && m.note) entry.note = m.note;
            for (const k of ['calories', 'protein', 'carbs', 'fat'] as const) {
              const n = toNum(m[k]);
              if (n !== undefined) entry[k] = n;
            }
            meals[id] = entry;
          }
        }
        const supplements: DailyLog['supplements'] = {};
        if (isObj(d.supplements)) {
          for (const [id, s] of Object.entries(d.supplements)) {
            if (isObj(s)) supplements[id] = { done: !!s.done, name: String(s.name ?? '') };
          }
        }
        const entry: DailyLog = {
          date,
          meals,
          supplements,
          waterMl: toNum(d.waterMl) ?? 0,
          mealsPlanned: toNum(d.mealsPlanned) ?? Object.keys(meals).length,
          supplementsPlanned: toNum(d.supplementsPlanned) ?? Object.keys(supplements).length,
          waterGoalMl: toNum(d.waterGoalMl) ?? 2500,
          note: typeof d.note === 'string' ? d.note : '',
        };
        const foods = normalizeFoods(d.foods);
        if (foods.length) entry.foods = foods;
        for (const k of ['energy', 'sleep', 'mood', 'stress'] as const) {
          const n = toNum(d[k]);
          if (n !== undefined) entry[k] = n;
        }
        for (const k of ['bedTime', 'wakeTime'] as const) {
          if (typeof d[k] === 'string' && /^\d{2}:\d{2}$/.test(d[k] as string)) entry[k] = d[k] as string;
        }
        logs.daily[date] = entry;
      }
    }
  }

  const bl = asArray(ctx, raw.body ?? [], 'logs.body') ?? [];
  bl.forEach((b, i) => {
    const p = `logs.body[${i}]`;
    if (!isObj(b) || typeof b.date !== 'string' || !DATE_RE.test(b.date)) {
      return ctx.error(p, 'mesure invalide (champ « date » AAAA-MM-JJ obligatoire).');
    }
    const m: BodyMeasurement = { id: typeof b.id === 'string' ? b.id : uid('body'), date: b.date };
    for (const k of BODY_METRIC_KEYS) {
      const n = toNum(b[k]);
      if (n !== undefined) m[k] = n;
    }
    logs.body.push(m);
  });

  const al = asArray(ctx, raw.activities ?? [], 'logs.activities') ?? [];
  al.forEach((a, i) => {
    const p = `logs.activities[${i}]`;
    const duration = isObj(a) ? toNum(a.durationMin) : undefined;
    if (!isObj(a) || typeof a.date !== 'string' || !DATE_RE.test(a.date) || duration === undefined || duration <= 0) {
      return ctx.error(p, 'activité invalide (« date » AAAA-MM-JJ et « durationMin » obligatoires).');
    }
    const type = typeof a.type === 'string' && (ACTIVITY_TYPE_IDS as string[]).includes(a.type) ? (a.type as ActivityType) : 'other';
    const intensity = toNum(a.intensity);
    const act: ActivityLog = {
      id: typeof a.id === 'string' ? a.id : uid('act'),
      date: a.date,
      type,
      durationMin: duration,
      intensity: intensity === 1 || intensity === 3 ? intensity : 2,
      createdAt: typeof a.createdAt === 'string' ? a.createdAt : new Date().toISOString(),
    };
    if (typeof a.name === 'string' && a.name.trim()) act.name = a.name.trim();
    if (typeof a.note === 'string' && a.note.trim()) act.note = a.note;
    for (const k of ['distanceKm', 'avgHr', 'calories'] as const) {
      const n = toNum(a[k]);
      if (n !== undefined && n > 0) act[k] = n;
    }
    if (a.caloriesEstimated === true && act.calories !== undefined) act.caloriesEstimated = true;
    logs.activities.push(act);
  });

  if (isObj(raw.habits)) {
    for (const [date, values] of Object.entries(raw.habits)) {
      if (!DATE_RE.test(date) || !isObj(values)) continue;
      const day: Record<string, number> = {};
      for (const [id, v] of Object.entries(values)) {
        const n = toNum(v);
        if (n !== undefined && n >= 0) day[id] = n;
      }
      if (Object.keys(day).length) logs.habits[date] = day;
    }
  }

  const rl = Array.isArray(raw.reviews) ? raw.reviews : [];
  for (const r of rl) {
    if (!isObj(r) || typeof r.summary !== 'string') continue;
    const strings = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
    const review: AIReview = {
      id: typeof r.id === 'string' ? r.id : uid('rev'),
      createdAt: typeof r.createdAt === 'string' ? r.createdAt : new Date().toISOString(),
      periodStart: typeof r.periodStart === 'string' ? r.periodStart : '',
      periodEnd: typeof r.periodEnd === 'string' ? r.periodEnd : '',
      model: typeof r.model === 'string' ? r.model : '',
      summary: r.summary,
      positives: strings(r.positives),
      improvements: strings(r.improvements),
      recommendations: strings(r.recommendations),
    };
    if (toNum(r.costUsd) !== undefined) review.costUsd = toNum(r.costUsd);
    logs.reviews.push(review);
  }

  logs.workouts.sort((a, b) => a.completedAt.localeCompare(b.completedAt));
  logs.activities.sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt));
  logs.body.sort((a, b) => a.date.localeCompare(b.date));
  return logs;
}

function normalizeFoods(raw: unknown): FoodEntry[] {
  if (!Array.isArray(raw)) return [];
  const sources = ['barcode', 'photo', 'manual', 'recent'];
  const out: FoodEntry[] = [];
  for (const f of raw) {
    if (!isObj(f) || typeof f.name !== 'string') continue;
    const e: FoodEntry = {
      id: typeof f.id === 'string' ? f.id : uid('food'),
      name: f.name,
      source: (sources.includes(f.source as string) ? f.source : 'manual') as FoodEntry['source'],
      calories: toNum(f.calories) ?? 0,
      protein: toNum(f.protein) ?? 0,
      addedAt: typeof f.addedAt === 'string' ? f.addedAt : new Date().toISOString(),
    };
    if (typeof f.brand === 'string' && f.brand) e.brand = f.brand;
    if (typeof f.barcode === 'string' && f.barcode) e.barcode = f.barcode;
    for (const k of ['grams', 'carbs', 'fat'] as const) {
      const n = toNum(f[k]);
      if (n !== undefined) e[k] = n;
    }
    if (isObj(f.per100)) {
      const p = f.per100;
      e.per100 = { calories: toNum(p.calories) ?? 0, protein: toNum(p.protein) ?? 0, carbs: toNum(p.carbs) ?? 0, fat: toNum(p.fat) ?? 0 };
    }
    out.push(e);
  }
  return out;
}

const POSES: PhotoPose[] = ['front', 'side', 'back', 'other'];

function normalizePhotos(ctx: Ctx, raw: unknown): PhotoExport[] | undefined {
  if (raw === undefined) return undefined;
  if (!Array.isArray(raw)) {
    ctx.warn('photos', 'ignorées (liste attendue).');
    return undefined;
  }
  const out: PhotoExport[] = [];
  raw.forEach((p, i) => {
    if (!isObj(p) || typeof p.dataUrl !== 'string' || !/^data:image\/(jpeg|png|webp);base64,/.test(p.dataUrl) || typeof p.date !== 'string' || !DATE_RE.test(p.date)) {
      ctx.warn(`photos[${i}]`, 'photo ignorée (format invalide).');
      return;
    }
    out.push({
      id: typeof p.id === 'string' ? p.id : uid('ph'),
      date: p.date,
      pose: POSES.includes(p.pose as PhotoPose) ? (p.pose as PhotoPose) : 'other',
      ...(typeof p.note === 'string' && p.note ? { note: p.note } : {}),
      dataUrl: p.dataUrl,
    });
  });
  return out;
}

function normalizeSettings(raw: unknown): Settings | undefined {
  if (!isObj(raw)) return undefined;
  return {
    theme: raw.theme === 'light' || raw.theme === 'system' ? raw.theme : 'dark',
    timerSound: raw.timerSound !== false,
    timerVibrate: raw.timerVibrate !== false,
    autoRestTimer: raw.autoRestTimer !== false,
    barWeightKg: toNum(raw.barWeightKg) !== undefined && toNum(raw.barWeightKg)! >= 0 && toNum(raw.barWeightKg)! <= 50 ? toNum(raw.barWeightKg)! : 20,
    ...(typeof raw.lastBackupAt === 'string' ? { lastBackupAt: raw.lastBackupAt } : {}),
    onboarded: true,
    ...(['emerald', 'blue', 'violet', 'orange'].includes(raw.accent as string) ? { accent: raw.accent as Settings['accent'] } : {}),
  };
}

// ────────────────────────────────────────────────────────── Point d'entrée ──

function parseJSON(text: string): { value?: unknown; error?: string } {
  const trimmed = text
    .trim()
    // Tolère un bloc de code Markdown copié depuis une IA.
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '');
  if (!trimmed) return { error: 'Le contenu est vide : collez un JSON ou choisissez un fichier.' };
  try {
    return { value: JSON.parse(trimmed) };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    const posMatch = msg.match(/position (\d+)/i);
    let where = '';
    if (posMatch) {
      const pos = Number(posMatch[1]);
      const before = trimmed.slice(0, pos);
      const line = before.split('\n').length;
      const col = pos - before.lastIndexOf('\n');
      where = ` (ligne ${line}, colonne ${col})`;
    }
    return { error: `JSON mal formaté${where} : ${msg}. Vérifiez les virgules, guillemets et accolades.` };
  }
}

export function parseImport(text: string, mode: ImportMode): ImportResult {
  const { value, error } = parseJSON(text);
  if (error) return { ok: false, errors: [error] };
  if (!isObj(value)) return { ok: false, errors: ['Le JSON doit être un objet (commençant par « { »).'] };

  const ctx = new Ctx();
  const type = typeof value.type === 'string' ? value.type : undefined;

  try {
    if (mode === 'plans') {
      let source: Obj = value;
      if (type === BACKUP_EXPORT_TYPE) {
        ctx.warn('', 'Fichier de sauvegarde complète détecté : seuls les plans seront importés, votre historique est conservé.');
      }
      if (isObj(value.plans)) source = value.plans;
      const plans = normalizePlanSections(ctx, source, isObj(value.plans) ? 'plans' : '');
      if (!ctx.errors.length && Object.keys(plans).length === 0) {
        ctx.error('', 'Aucune section de plan reconnue. Attendu : « training », « diet », « supplements » et/ou « hydration » (éventuellement dans « plans »).');
      }
      if (ctx.errors.length) throw new ValidationError();
      return { ok: true, mode: 'plans', plans, warnings: ctx.warnings };
    }

    // Restauration complète
    if (type === PLAN_EXPORT_TYPE || (!has(value, 'logs') && (has(value, 'plans') || has(value, 'training')))) {
      ctx.error('', 'Ce fichier ne contient que des plans (pas d’historique). Utilisez l’option « Mettre à jour uniquement les plans ».');
      throw new ValidationError();
    }
    if (!isObj(value.plans)) ctx.error('plans', 'section obligatoire pour une sauvegarde complète.');
    if (!isObj(value.logs)) ctx.error('logs', 'section obligatoire pour une sauvegarde complète.');
    if (ctx.errors.length) throw new ValidationError();

    const partial = normalizePlanSections(ctx, value.plans as Obj, 'plans');
    for (const k of ['training', 'diet', 'supplements'] as const) {
      if (!partial[k] && !ctx.errors.some((e) => e.startsWith(`plans.${k}`))) {
        ctx.error(`plans.${k}`, 'section obligatoire pour une sauvegarde complète.');
      }
    }
    const logs = normalizeLogs(ctx, value.logs);
    if (ctx.errors.length || !logs) throw new ValidationError();
    const plans: Plans = {
      training: partial.training!,
      diet: partial.diet!,
      supplements: partial.supplements!,
      hydration: partial.hydration ?? { goalMl: 2500 },
      habits: partial.habits ?? createDefaultHabits(),
    };
    return {
      ok: true,
      mode: 'backup',
      plans,
      logs,
      settings: normalizeSettings(value.settings),
      photos: normalizePhotos(ctx, value.photos),
      exportedAt: typeof value.exportedAt === 'string' ? value.exportedAt : undefined,
      warnings: ctx.warnings,
    };
  } catch (e) {
    if (e instanceof ValidationError) return { ok: false, errors: ctx.errors };
    throw e;
  }
}

/**
 * Détecte le type d'un JSON pour présélectionner le bon mode d'import.
 * Retourne `null` si le texte n'est pas un JSON exploitable.
 */
export function detectImportMode(text: string): ImportMode | null {
  const { value } = parseJSON(text);
  if (!isObj(value)) return null;
  if (value.type === BACKUP_EXPORT_TYPE || (isObj(value.logs) && isObj(value.plans))) return 'backup';
  return 'plans';
}
