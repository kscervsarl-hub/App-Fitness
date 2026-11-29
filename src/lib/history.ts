import type { DailyLog, ExerciseLog, ISODate, Logs, Plans, SetLog, WorkoutLog } from './types';
import { addDays, formatNumber, normalizeName } from './utils';

/** Une série « compte » si elle est validée ou si des répétitions ont été saisies. */
export function effectiveSets(sets: SetLog[]): SetLog[] {
  return sets.filter((s) => s.done || (s.reps !== null && s.reps > 0));
}

export function exerciseMatches(log: ExerciseLog, exerciseId: string, name: string): boolean {
  return log.exerciseId === exerciseId || normalizeName(log.name) === normalizeName(name);
}

export interface LastPerformance {
  date: ISODate;
  workoutName: string;
  sets: SetLog[];
}

/**
 * Dernière réalisation d'un exercice, tous plans confondus.
 * La correspondance se fait par identifiant OU par nom normalisé, afin que
 * l'historique reste disponible après l'import d'un nouveau cycle.
 */
export function findLastPerformance(
  workouts: WorkoutLog[],
  exerciseId: string,
  name: string,
): LastPerformance | null {
  for (let i = workouts.length - 1; i >= 0; i--) {
    const w = workouts[i];
    const ex = w.exercises.find((e) => exerciseMatches(e, exerciseId, name));
    if (ex) {
      const sets = effectiveSets(ex.sets);
      if (sets.length) return { date: w.date, workoutName: w.workoutName, sets };
    }
  }
  return null;
}

const kg = (w: number | null) => (w === null ? 'PDC' : `${formatNumber(w, 2)} kg`);

/**
 * Résumé lisible d'une liste de séries :
 *   « 3×10 à 40 kg », « 3 séries à 40 kg (10, 9, 8) », « 40 kg×10 · 42,5 kg×8 ».
 */
export function summarizeSets(sets: SetLog[]): string {
  const s = effectiveSets(sets);
  if (!s.length) return '—';
  const weights = new Set(s.map((x) => x.weight));
  const reps = new Set(s.map((x) => x.reps));
  if (weights.size === 1) {
    const w = s[0].weight;
    const suffix = w === null ? ' (poids du corps)' : ` à ${kg(w)}`;
    if (reps.size === 1) return `${s.length}×${s[0].reps ?? '?'}${suffix}`;
    return `${s.length} séries${suffix} (${s.map((x) => x.reps ?? '?').join(', ')})`;
  }
  return s.map((x) => `${kg(x.weight)}×${x.reps ?? '?'}`).join(' · ');
}

/** 1RM estimé (formule d'Epley). */
export function estimate1RM(weight: number, reps: number): number {
  if (reps <= 1) return weight;
  return weight * (1 + reps / 30);
}

export function workoutVolume(w: WorkoutLog): number {
  let v = 0;
  for (const e of w.exercises) for (const s of effectiveSets(e.sets)) v += (s.weight ?? 0) * (s.reps ?? 0);
  return v;
}

export function countDoneSets(w: WorkoutLog): number {
  return w.exercises.reduce((n, e) => n + effectiveSets(e.sets).length, 0);
}

// ─────────────────────────────────────────────────── Graphique des charges ──

export interface ExerciseOption {
  key: string;
  name: string;
  count: number;
}

/** Exercices présents dans l'historique, du plus fréquent au moins fréquent. */
export function listLoggedExercises(workouts: WorkoutLog[]): ExerciseOption[] {
  const map = new Map<string, ExerciseOption>();
  for (const w of workouts) {
    for (const e of w.exercises) {
      if (!effectiveSets(e.sets).some((s) => s.weight !== null)) continue;
      const key = normalizeName(e.name);
      const cur = map.get(key);
      if (cur) {
        cur.count++;
        cur.name = e.name; // garde l'orthographe la plus récente
      } else map.set(key, { key, name: e.name, count: 1 });
    }
  }
  return [...map.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

export interface LoadPoint {
  date: ISODate;
  maxWeight: number;
  est1RM: number;
  volume: number;
  summary: string;
}

export function exerciseProgression(workouts: WorkoutLog[], key: string): LoadPoint[] {
  const points: LoadPoint[] = [];
  for (const w of workouts) {
    const e = w.exercises.find((x) => normalizeName(x.name) === key);
    if (!e) continue;
    const sets = effectiveSets(e.sets).filter((s) => s.weight !== null);
    if (!sets.length) continue;
    const maxWeight = Math.max(...sets.map((s) => s.weight!));
    const est = Math.max(...sets.map((s) => estimate1RM(s.weight!, s.reps ?? 1)));
    const volume = sets.reduce((v, s) => v + s.weight! * (s.reps ?? 0), 0);
    points.push({
      date: w.date,
      maxWeight,
      est1RM: Math.round(est * 10) / 10,
      volume: Math.round(volume),
      summary: summarizeSets(e.sets),
    });
  }
  return points;
}

// ───────────────────────────────────────────────────────────── Adhérence ──

export interface DayAdherence {
  date: ISODate;
  meals: number | null;
  supplements: number | null;
  water: number | null;
}

export function dayAdherence(d: DailyLog | undefined, date: ISODate): DayAdherence {
  if (!d) return { date, meals: null, supplements: null, water: null };
  const mealsDone = Object.values(d.meals).filter((m) => m.done).length;
  const suppDone = Object.values(d.supplements).filter((s) => s.done).length;
  return {
    date,
    meals: d.mealsPlanned ? Math.min(1, mealsDone / d.mealsPlanned) : null,
    supplements: d.supplementsPlanned ? Math.min(1, suppDone / d.supplementsPlanned) : null,
    water: d.waterGoalMl ? Math.min(1, d.waterMl / d.waterGoalMl) : null,
  };
}

export function adherenceRange(daily: Logs['daily'], end: ISODate, days: number): DayAdherence[] {
  const out: DayAdherence[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const date = addDays(end, -i);
    out.push(dayAdherence(daily[date], date));
  }
  return out;
}

export function average(values: (number | null)[]): number | null {
  const v = values.filter((x): x is number => x !== null);
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
}

/** Progression du jour, calculée sur le plan ACTIF (les repas supprimés ne comptent plus). */
export function todayProgress(plans: Plans, d: DailyLog | undefined) {
  const meals = plans.diet.meals;
  const supps = plans.supplements;
  const mealsDone = meals.filter((m) => d?.meals[m.id]?.done).length;
  const suppsDone = supps.filter((s) => d?.supplements[s.id]?.done).length;
  return {
    mealsDone,
    mealsTotal: meals.length,
    suppsDone,
    suppsTotal: supps.length,
    waterMl: d?.waterMl ?? 0,
    waterGoal: plans.hydration.goalMl,
  };
}
