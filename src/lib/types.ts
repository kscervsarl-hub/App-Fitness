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
}

export interface Supplement {
  id: ID;
  name: string;
  /** Dosage libre (ex. « 5 g », « 1 scoop », « 2 gélules »). */
  dosage: string;
  /** Moment de prise (ex. « Au réveil », « Avant le coucher »). */
  timing: string;
}

export interface Plans {
  training: TrainingPlan;
  diet: { meals: Meal[] };
  supplements: Supplement[];
  hydration: { goalMl: number };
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

export interface DailyLog {
  date: ISODate;
  /** Repas validés et notes d'écart, par identifiant de repas. */
  meals: Record<ID, { done: boolean; note?: string; name: string }>;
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
}

export interface Logs {
  workouts: WorkoutLog[];
  daily: Record<ISODate, DailyLog>;
  body: BodyMeasurement[];
}

// ──────────────────────────────────────────────────── Settings & session ──

export type ThemeMode = 'dark' | 'light' | 'system';

export interface Settings {
  theme: ThemeMode;
  timerSound: boolean;
  timerVibrate: boolean;
  /** Lance automatiquement le minuteur de repos quand une série est validée. */
  autoRestTimer: boolean;
}

export interface ActiveSession {
  workoutId: ID;
  date: ISODate;
  startedAt: string;
  /** Saisies par exercice (clé = identifiant d'exercice du plan). */
  entries: Record<ID, SetLog[]>;
  /** Note libre sur la séance (ressenti, conditions…). */
  note?: string;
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

export interface BackupExport {
  type: typeof BACKUP_EXPORT_TYPE;
  version: number;
  exportedAt: string;
  plans: Plans;
  logs: Logs;
  settings?: Settings;
}
