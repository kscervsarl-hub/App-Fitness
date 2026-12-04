import { exerciseMuscles } from './exerciseLibrary';
import { effectiveSets, estimate1RM } from './history';
import { MUSCLE_IDS } from './muscles';
import { isTimed } from './progression';
import type { Exercise, ExerciseLog, ISODate, MuscleId, Plans, WorkoutLog } from './types';
import { addDays, daysBetween, normalizeName, parseISODate, toISODate } from './utils';

// ─────────────────────────────────────────────────── Volume par muscle ──

/** Muscles d'un exercice enregistré : réglage du plan si c'est bien le même exercice, sinon bibliothèque. */
export function loggedExerciseMuscles(log: ExerciseLog, planExercises: Map<string, Exercise>) {
  const planEx = planExercises.get(log.exerciseId);
  if (planEx && normalizeName(planEx.name) === normalizeName(log.name)) return exerciseMuscles(planEx);
  return exerciseMuscles({ name: log.name });
}

export function planExerciseIndex(plans: Plans): Map<string, Exercise> {
  return new Map(plans.training.workouts.flatMap((w) => w.exercises.map((e) => [e.id, e] as const)));
}

/**
 * Séries effectuées par muscle entre deux dates incluses :
 * 1 série pour un muscle principal, ½ pour un muscle secondaire (convention courante).
 */
export function muscleVolume(workouts: WorkoutLog[], plans: Plans, start: ISODate, end: ISODate): Record<MuscleId, number> {
  const out = Object.fromEntries(MUSCLE_IDS.map((m) => [m, 0])) as Record<MuscleId, number>;
  const index = planExerciseIndex(plans);
  for (const w of workouts) {
    if (w.date < start || w.date > end) continue;
    for (const e of w.exercises) {
      const n = effectiveSets(e.sets).length;
      if (!n) continue;
      const m = loggedExerciseMuscles(e, index);
      m.primary.forEach((id) => (out[id] += n));
      m.secondary.forEach((id) => (out[id] += n * 0.5));
    }
  }
  return out;
}

/** Repère indicatif de séries hebdomadaires par muscle pour progresser. */
export const WEEKLY_SETS_TARGET = { min: 10, max: 20 };

export type VolumeLevel = 'none' | 'low' | 'moderate' | 'target' | 'high';

export function volumeLevel(sets: number): VolumeLevel {
  if (sets <= 0) return 'none';
  if (sets < 5) return 'low';
  if (sets < WEEKLY_SETS_TARGET.min) return 'moderate';
  if (sets <= WEEKLY_SETS_TARGET.max) return 'target';
  return 'high';
}

export const VOLUME_LABELS: Record<VolumeLevel, string> = {
  none: 'Pas travaillé',
  low: 'Peu travaillé',
  moderate: 'Modéré',
  target: 'Dans la zone',
  high: 'Volume élevé',
};

// ──────────────────────────────────────────────────────────── Records ──

export interface PersonalRecord {
  key: string;
  name: string;
  timed: boolean;
  /** Charge la plus lourde (série effectuée) et ses répétitions. */
  bestWeight?: { weight: number; reps: number; date: ISODate };
  /** Meilleur 1RM estimé (Epley). */
  best1RM?: { value: number; date: ISODate };
  /** Plus de répétitions (ou secondes) en une série, utile au poids du corps. */
  bestReps?: { reps: number; weight: number | null; date: ISODate };
  sessions: number;
  lastDate: ISODate;
}

export function personalRecords(workouts: WorkoutLog[]): PersonalRecord[] {
  const map = new Map<string, PersonalRecord>();
  for (const w of workouts) {
    for (const e of w.exercises) {
      const sets = effectiveSets(e.sets).filter((s) => s.reps !== null && s.reps > 0);
      if (!sets.length) continue;
      const key = normalizeName(e.name);
      let r = map.get(key);
      if (!r) map.set(key, (r = { key, name: e.name, timed: isTimed(e), sessions: 0, lastDate: w.date }));
      r.name = e.name;
      r.sessions++;
      if (w.date > r.lastDate) r.lastDate = w.date;
      for (const s of sets) {
        const reps = s.reps!;
        if (s.weight !== null && s.weight > 0) {
          if (!r.bestWeight || s.weight > r.bestWeight.weight || (s.weight === r.bestWeight.weight && reps > r.bestWeight.reps)) {
            r.bestWeight = { weight: s.weight, reps, date: w.date };
          }
          const est = Math.round(estimate1RM(s.weight, reps) * 10) / 10;
          if (!r.timed && (!r.best1RM || est > r.best1RM.value)) r.best1RM = { value: est, date: w.date };
        }
        if (!r.bestReps || reps > r.bestReps.reps) r.bestReps = { reps, weight: s.weight, date: w.date };
      }
    }
  }
  return [...map.values()].sort((a, b) => b.lastDate.localeCompare(a.lastDate) || a.name.localeCompare(b.name));
}

/** Date du record le plus récent d'un exercice (pour signaler les nouveautés). */
export function latestRecordDate(r: PersonalRecord): ISODate {
  return [r.bestWeight?.date, r.best1RM?.date, r.bestReps?.date].filter((d): d is ISODate => !!d).sort().pop() ?? r.lastDate;
}

// ───────────────────────────────────────────── Échauffement et disques ──

export const DEFAULT_PLATES = [25, 20, 15, 10, 5, 2.5, 1.25];

const roundTo = (v: number, step: number) => Math.round(v / step) * step;

export interface WarmupSet {
  weight: number;
  reps: number;
  label: string;
}

/**
 * Séries d'échauffement progressives vers la charge de travail
 * (barre à vide, puis environ 40 %, 60 % et 80 %), arrondies à 2,5 kg.
 */
export function warmupSets(workWeight: number, barWeight: number): WarmupSet[] {
  if (!(workWeight > 0)) return [];
  const step = workWeight >= 20 ? 2.5 : 1;
  const plan: [number, number][] = workWeight >= 40 ? [[0.4, 8], [0.6, 5], [0.8, 3]] : [[0.5, 10], [0.75, 5]];
  const out: WarmupSet[] = [];
  if (barWeight > 0 && barWeight < workWeight * 0.6) out.push({ weight: barWeight, reps: 10, label: 'Barre à vide' });
  for (const [pct, reps] of plan) {
    const w = Math.max(barWeight, roundTo(workWeight * pct, step));
    if (w >= workWeight) continue;
    if (out.length && w <= out[out.length - 1].weight) continue;
    out.push({ weight: w, reps, label: `≈ ${Math.round(pct * 100)} %` });
  }
  return out;
}

export interface PlateLoad {
  /** Disques à mettre de chaque côté, du plus lourd au plus léger. */
  perSide: number[];
  /** Charge réellement obtenue avec ces disques. */
  achieved: number;
  /** Écart restant si la charge exacte est impossible avec les disques disponibles. */
  remainder: number;
}

export function platesPerSide(total: number, barWeight: number, plates: number[] = DEFAULT_PLATES): PlateLoad {
  let side = Math.max(0, (total - barWeight) / 2);
  const perSide: number[] = [];
  for (const p of [...plates].sort((a, b) => b - a)) {
    while (side >= p - 1e-9) {
      perSide.push(p);
      side = Math.round((side - p) * 1000) / 1000;
    }
  }
  const achieved = barWeight + perSide.reduce((a, b) => a + b, 0) * 2;
  return { perSide, achieved, remainder: Math.round((total - achieved) * 100) / 100 };
}

// ───────────────────────────────────────────────── Calendrier et régularité ──

/** Lundi de la semaine d'une date. */
export function weekStart(d: ISODate): ISODate {
  const day = parseISODate(d).getDay();
  return addDays(d, -((day + 6) % 7));
}

/**
 * Semaines consécutives (lundi → dimanche) avec au moins une séance, jusqu'à aujourd'hui.
 * La semaine en cours compte si elle contient déjà une séance, sans casser la série sinon.
 */
export function weeklyStreak(workouts: WorkoutLog[], today: ISODate): number {
  const weeks = new Set(workouts.map((w) => weekStart(w.date)));
  let cur = weekStart(today);
  if (!weeks.has(cur)) cur = addDays(cur, -7);
  let n = 0;
  while (weeks.has(cur)) {
    n++;
    cur = addDays(cur, -7);
  }
  return n;
}

/** Cases d'un mois pour un calendrier commençant le lundi (null = case vide). */
export function monthGrid(year: number, month: number): (ISODate | null)[] {
  const first = new Date(year, month, 1);
  const lead = (first.getDay() + 6) % 7;
  const days = new Date(year, month + 1, 0).getDate();
  const cells: (ISODate | null)[] = Array.from({ length: lead }, () => null);
  for (let d = 1; d <= days; d++) cells.push(toISODate(new Date(year, month, d)));
  while (cells.length % 7) cells.push(null);
  return cells;
}

export function daysSince(date: string | undefined, today: ISODate): number | null {
  if (!date) return null;
  return daysBetween(toISODate(new Date(date)), today);
}

/** Records de charge battus par une séance (par rapport aux séances précédentes du même exercice). */
export function sessionRecords(log: WorkoutLog, history: WorkoutLog[]): { name: string; weight: number }[] {
  const before = history.filter((w) => w.id !== log.id && w.completedAt < log.completedAt);
  const out: { name: string; weight: number }[] = [];
  for (const e of log.exercises) {
    const weights = effectiveSets(e.sets).map((s) => s.weight).filter((w): w is number => w !== null);
    if (!weights.length) continue;
    const max = Math.max(...weights);
    const key = normalizeName(e.name);
    let prevMax = -Infinity;
    let seen = false;
    for (const w of before) {
      for (const pe of w.exercises) {
        if (normalizeName(pe.name) !== key) continue;
        for (const s of effectiveSets(pe.sets)) {
          if (s.weight !== null) {
            seen = true;
            prevMax = Math.max(prevMax, s.weight);
          }
        }
      }
    }
    if (seen && max > prevMax) out.push({ name: e.name, weight: max });
  }
  return out;
}
