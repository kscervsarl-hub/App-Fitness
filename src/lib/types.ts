/**
 * Modèle de données de l'application.
 *
 * Les données sont séparées en quatre blocs indépendants, chacun persisté
 * dans sa propre clé localStorage :
 *   1. `Plans`    — ce que l'on prévoit de faire (programme, repas types,
 *                   suppléments, objectif d'eau). Remplaçable à chaque cycle.
 *   2. `Logs`     — ce qui a réellement été fait (séances terminées, adhérence
 *                   quotidienne, mesures corporelles, notes). Jamais effacé
 *                   par une mise à jour de plan.
 *   3. `Settings` — préférences d'interface.
 *   4. `Session`  — brouillon de la séance en cours (non encore terminée).
 */

export type ID = string;
/** Date locale au format AAAA-MM-JJ. */
export type ISODate = string;
/** 0 = dimanche … 6 = samedi (convention JavaScript `Date#getDay`). */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

// ─────────────────────────────────────────────────────────────── Plans ──

/** Groupes musculaires affichés sur l'avatar. */
export type MuscleId =
  | 'chest'
  | 'front_delts'
  | 'side_delts'
  | 'rear_delts'
  | 'traps'
  | 'upper_back'
  | 'lats'
  | 'lower_back'
  | 'biceps'
  | 'triceps'
  | 'forearms'
  | 'abs'
  | 'obliques'
  | 'glutes'
  | 'quads'
  | 'hamstrings'
  | 'adductors'
  | 'calves';

export interface MuscleTargets {
  primary: MuscleId[];
  secondary: MuscleId[];
}

export interface Exercise {
  id: ID;
  name: string;
  sets: number;
  repsMin: number;
  repsMax: number;
  /** Temps de repos entre les séries, en secondes. */
  restSec: number;
  /** Notes techniques persistantes (ex. « banc au cran 3 »). */
  notes?: string;
  /** Muscles travaillés (sinon déduits du nom via la bibliothèque d'exercices). */
  muscles?: MuscleTargets;
  /** Vidéo de démonstration choisie par l'utilisateur (lien YouTube ou autre). */
  videoUrl?: string;
}

export interface Workout {
  id: ID;
  name: string;
  /** Sous-titre libre (ex. « Haut du corps — force »). */
  focus?: string;
  exercises: Exercise[];
}

export interface TrainingPlan {
  /** Nom du cycle (ex. « Cycle hypertrophie — automne »). */
  name: string;
  workouts: Workout[];
  /** Séance prévue pour chaque jour de la semaine (`null` = repos). */
  schedule: Record<Weekday, ID | null>;
}

export interface Meal {
  id: ID;
  name: string;
  /** Horaire ou moment indicatif (ex. « 07:30 » ou « Après la séance »). */
  time?: string;
  /** Description des aliments. */
  foods: string;
  calories?: number;
  protein?: number;
  carbs?: number;
  fat?: number;
}

/** Valeurs nutritionnelles (kcal et grammes). */
export interface Macros {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
}

/** Objectifs nutritionnels quotidiens (tous facultatifs). */
export interface MacroTargets {
  calories?: number;
  protein?: number;
  carbs?: number;
  fat?: number;
}

export interface Supplement {
  id: ID;
  name: string;
  /** Dosage libre (ex. « 5 g », « 1 scoop », « 2 gélules »). */
  dosage: string;
  /** Moment de prise (ex. « Au réveil », « Avant le coucher »). */
  timing: string;
}

export type HabitKind = 'check' | 'count' | 'duration';

/** Habitude suivie au quotidien (style de vie). */
export interface Habit {
  id: ID;
  name: string;
  /** Petit symbole affiché devant le nom. */
  emoji: string;
  /** check = oui/non ; count = compteur (ex. 5 fruits) ; duration = minutes. */
  kind: HabitKind;
  /** Objectif du jour : 1 pour oui/non, un nombre ou des minutes sinon. */
  target: number;
  /** Unité affichée pour un compteur (ex. « verres »). */
  unit?: string;
  /** Jours visés par semaine (7 = tous les jours). */
  timesPerWeek: number;
  createdAt: ISODate;
}

export interface Plans {
  training: TrainingPlan;
  diet: { meals: Meal[]; targets?: MacroTargets };
  supplements: Supplement[];
  hydration: { goalMl: number };
  habits: Habit[];
}

// ──────────────────────────────────────────────────────────────── Logs ──

export interface SetLog {
  weight: number | null;
  reps: number | null;
  done: boolean;
}

export interface ExerciseLog {
  exerciseId: ID;
  /** Nom copié au moment de la séance : l'historique survit aux changements de plan. */
  name: string;
  sets: SetLog[];
}

export interface WorkoutLog {
  id: ID;
  date: ISODate;
  startedAt?: string;
  completedAt: string;
  workoutId: ID;
  workoutName: string;
  /** Nom du cycle actif lors de la séance. */
  planName?: string;
  durationMin?: number;
  exercises: ExerciseLog[];
  note?: string;
}

export type FoodSource = 'barcode' | 'photo' | 'manual' | 'recent';

/** Aliment ajouté au journal du jour (en plus des repas du plan cochés). */
export interface FoodEntry {
  id: ID;
  name: string;
  brand?: string;
  source: FoodSource;
  /** Quantité consommée en grammes (si connue). */
  grams?: number;
  calories: number;
  protein: number;
  carbs?: number;
  fat?: number;
  /** Valeurs pour 100 g, pour pouvoir changer la quantité ou réajouter l'aliment. */
  per100?: Macros;
  barcode?: string;
  addedAt: string;
}

/** Repas du plan coché ce jour-là, avec un instantané de ses valeurs nutritionnelles. */
export interface DailyMealEntry {
  done: boolean;
  note?: string;
  name: string;
  calories?: number;
  protein?: number;
  carbs?: number;
  fat?: number;
}

export interface DailyLog {
  date: ISODate;
  /** Repas validés et notes d'écart, par identifiant de repas. */
  meals: Record<ID, DailyMealEntry>;
  /** Aliments ajoutés (code-barres, photo, saisie manuelle). */
  foods?: FoodEntry[];
  supplements: Record<ID, { done: boolean; name: string }>;
  waterMl: number;
  /** Instantanés du plan au moment de la saisie, pour calculer l'adhérence passée. */
  mealsPlanned: number;
  supplementsPlanned: number;
  waterGoalMl: number;
  note: string;
  /** Ressentis notés de 1 à 5. */
  energy?: number;
  sleep?: number;
  mood?: number;
  stress?: number;
  /** Nuit qui se termine ce matin-là : heure de coucher et de lever (HH:MM). */
  bedTime?: string;
  wakeTime?: string;
}

export interface BodyMeasurement {
  id: ID;
  date: ISODate;
  weight?: number;
  bodyFat?: number;
  waist?: number;
  arm?: number;
  chest?: number;
  thigh?: number;
  calf?: number;
  hips?: number;
  shoulders?: number;
  neck?: number;
  forearm?: number;
}

export type BodyMetricKey = Exclude<keyof BodyMeasurement, 'id' | 'date'>;

/** Bilan hebdomadaire généré par l'IA, conservé dans l'historique. */
export interface AIReview {
  id: ID;
  createdAt: string;
  periodStart: ISODate;
  periodEnd: ISODate;
  model: string;
  summary: string;
  positives: string[];
  improvements: string[];
  recommendations: string[];
  costUsd?: number;
}

export type ActivityType = 'run' | 'walk' | 'hike' | 'bike' | 'swim' | 'rowing' | 'elliptical' | 'hiit' | 'sport' | 'yoga' | 'other';
/** 1 = léger, 2 = modéré, 3 = intense. */
export type Intensity = 1 | 2 | 3;

/** Activité cardio ou sportive (hors séance de musculation). */
export interface ActivityLog {
  id: ID;
  date: ISODate;
  type: ActivityType;
  /** Nom libre (ex. « Foot avec les collègues »), facultatif. */
  name?: string;
  durationMin: number;
  distanceKm?: number;
  intensity: Intensity;
  /** Fréquence cardiaque moyenne (bpm). */
  avgHr?: number;
  calories?: number;
  /** Vrai si les calories viennent de l'estimation automatique. */
  caloriesEstimated?: boolean;
  note?: string;
  createdAt: string;
}

export interface Logs {
  workouts: WorkoutLog[];
  /** Cardio et autres activités. */
  activities: ActivityLog[];
  daily: Record<ISODate, DailyLog>;
  body: BodyMeasurement[];
  reviews: AIReview[];
  /** Valeurs des habitudes par jour : 1/0 pour oui/non, nombre ou minutes sinon. */
  habits: Record<ISODate, Record<ID, number>>;
}

// ──────────────────────────────────────────────────── Settings & session ──

export type ThemeMode = 'dark' | 'light' | 'system';
export type AccentColor = 'emerald' | 'blue' | 'violet' | 'orange';

export interface Settings {
  theme: ThemeMode;
  timerSound: boolean;
  timerVibrate: boolean;
  /** Lance automatiquement le minuteur de repos quand une série est validée. */
  autoRestTimer: boolean;
  /** Poids de la barre utilisée pour les échauffements et le calcul des disques (kg). */
  barWeightKg: number;
  /** Date de la dernière sauvegarde complète exportée (ISO). */
  lastBackupAt?: string;
  /** Rappel de sauvegarde reporté jusqu'à cette date (ISO). */
  backupSnoozeUntil?: string;
  /** Parcours d'accueil terminé (ou passé). */
  onboarded?: boolean;
  /** Couleur d'accent de l'interface. */
  accent?: AccentColor;
}

export interface ActiveSession {
  workoutId: ID;
  date: ISODate;
  startedAt: string;
  /** Saisies par exercice (clé = identifiant d'exercice du plan). */
  entries: Record<ID, SetLog[]>;
  /** Note libre sur la séance (ressenti, conditions…). */
  note?: string;
  /** Exercices remplacés pour cette séance seulement (clé = identifiant de l'exercice du plan). */
  substitutions?: Record<ID, { name: string }>;
}

export interface Session {
  active: ActiveSession | null;
}

// ─────────────────────────────────────────────────────── Import/Export ──

export const PLAN_EXPORT_TYPE = 'fittrack-plan';
export const BACKUP_EXPORT_TYPE = 'fittrack-backup';
export const DATA_VERSION = 1;

export interface PlanExport {
  type: typeof PLAN_EXPORT_TYPE;
  version: number;
  exportedAt: string;
  plans: Plans;
}

export type PhotoPose = 'front' | 'side' | 'back' | 'other';

/** Photo de progression telle qu'exportée dans une sauvegarde complète. */
export interface PhotoExport {
  id: ID;
  date: ISODate;
  pose: PhotoPose;
  note?: string;
  /** Image encodée (data:image/jpeg;base64,…). */
  dataUrl: string;
}

export interface BackupExport {
  type: typeof BACKUP_EXPORT_TYPE;
  version: number;
  exportedAt: string;
  plans: Plans;
  logs: Logs;
  settings?: Settings;
  /** Photos de progression (facultatif : stockées à part, dans IndexedDB). */
  photos?: PhotoExport[];
}
