import { estimateMaintenanceKcal, type AIProfile } from './ai';
import type { DailyLog, FoodEntry, ISODate, Logs, MacroTargets, Macros, Meal, Plans } from './types';
import { addDays, normalizeName } from './utils';

export const EMPTY_MACROS: Macros = { calories: 0, protein: 0, carbs: 0, fat: 0 };

const round1 = (n: number) => Math.round(n * 10) / 10;

/** Valeurs pour une quantité donnée à partir des valeurs pour 100 g. */
export function scaleMacros(per100: Macros, grams: number): Macros {
  const f = grams / 100;
  return {
    calories: Math.round(per100.calories * f),
    protein: round1(per100.protein * f),
    carbs: round1(per100.carbs * f),
    fat: round1(per100.fat * f),
  };
}

/** Instantané nutritionnel d'un repas du plan (copié dans le journal quand on le coche). */
export function mealSnapshot(meal: Meal | undefined): Partial<Macros> {
  if (!meal) return {};
  const out: Partial<Macros> = {};
  if (meal.calories !== undefined) out.calories = meal.calories;
  if (meal.protein !== undefined) out.protein = meal.protein;
  if (meal.carbs !== undefined) out.carbs = meal.carbs;
  if (meal.fat !== undefined) out.fat = meal.fat;
  return out;
}

export interface DayTotals extends Macros {
  /** Part venant des repas du plan cochés. */
  fromMeals: Macros;
  /** Part venant des aliments ajoutés (code-barres, photo, saisie). */
  fromFoods: Macros;
  entries: number;
}

const add = (a: Macros, b: Partial<Macros>): Macros => ({
  calories: a.calories + (b.calories ?? 0),
  protein: a.protein + (b.protein ?? 0),
  carbs: a.carbs + (b.carbs ?? 0),
  fat: a.fat + (b.fat ?? 0),
});

export function dayTotals(d: DailyLog | undefined): DayTotals {
  let fromMeals = { ...EMPTY_MACROS };
  let fromFoods = { ...EMPTY_MACROS };
  let entries = 0;
  if (d) {
    for (const m of Object.values(d.meals)) {
      if (!m.done) continue;
      fromMeals = add(fromMeals, m);
      entries++;
    }
    for (const f of d.foods ?? []) {
      fromFoods = add(fromFoods, f);
      entries++;
    }
  }
  const total = add(fromMeals, fromFoods);
  return {
    calories: Math.round(total.calories),
    protein: round1(total.protein),
    carbs: round1(total.carbs),
    fat: round1(total.fat),
    fromMeals,
    fromFoods,
    entries,
  };
}

export interface ResolvedTargets extends MacroTargets {
  /** Vrai quand les objectifs sont déduits de la somme des repas du plan (aucun objectif saisi). */
  derived: boolean;
}

/** Objectifs du jour : ceux saisis, sinon la somme des repas du plan. */
export function resolveTargets(plans: Plans): ResolvedTargets {
  const t = plans.diet.targets;
  if (t && Object.values(t).some((v) => v !== undefined)) return { ...t, derived: false };
  const meals = plans.diet.meals;
  const sum = (k: keyof Macros) => {
    const vals = meals.map((m) => m[k]).filter((v): v is number => v !== undefined);
    return vals.length ? Math.round(vals.reduce((a, b) => a + b, 0)) : undefined;
  };
  return { calories: sum('calories'), protein: sum('protein'), carbs: sum('carbs'), fat: sum('fat'), derived: true };
}

/** Calories en kcal à partir des macros (4/4/9), utile pour vérifier une saisie. */
export function kcalFromMacros(protein: number, carbs: number, fat: number): number {
  return Math.round(protein * 4 + carbs * 4 + fat * 9);
}

/** Aliments déjà saisis, du plus récent au plus ancien, sans doublon (pour les rajouter en un geste). */
export function recentFoods(daily: Logs['daily'], limit = 12): FoodEntry[] {
  const all = Object.values(daily)
    .flatMap((d) => d.foods ?? [])
    .filter((f) => f.source !== 'photo')
    .sort((a, b) => b.addedAt.localeCompare(a.addedAt));
  const seen = new Set<string>();
  const out: FoodEntry[] = [];
  for (const f of all) {
    const key = f.barcode || normalizeName(f.name);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(f);
    if (out.length >= limit) break;
  }
  return out;
}

export interface CalorieDay {
  date: ISODate;
  calories: number | null;
  protein: number | null;
}

/** Calories et protéines des N derniers jours (null si rien n'a été saisi ce jour-là). */
export function calorieHistory(daily: Logs['daily'], end: ISODate, days: number): CalorieDay[] {
  const out: CalorieDay[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const date = addDays(end, -i);
    const t = dayTotals(daily[date]);
    out.push({ date, calories: t.entries ? t.calories : null, protein: t.entries ? t.protein : null });
  }
  return out;
}

// ───────────────────────────────────────────── Objectifs suggérés (profil) ──


const GOAL_FACTOR: Record<AIProfile['goal'], number> = {
  muscle: 1.1,
  fat_loss: 0.8,
  strength: 1.05,
  recomp: 0.95,
  health: 1,
  endurance: 1,
};

/**
 * Objectifs de départ calculés sans IA à partir du profil (Mifflin-St Jeor) :
 * protéines ≈ 2 g/kg (2,2 en sèche), lipides ≈ 0,9 g/kg, glucides = le reste.
 */
export function suggestTargets(p: AIProfile): Required<MacroTargets> | null {
  const maintenance = estimateMaintenanceKcal(p);
  const w = Number(p.weightKg.replace(',', '.'));
  if (!maintenance || !Number.isFinite(w) || w <= 0) return null;
  const floor = p.sex === 'female' ? 1500 : 1800;
  const calories = Math.max(floor, Math.round((maintenance * GOAL_FACTOR[p.goal]) / 10) * 10);
  const protein = Math.round(w * (p.goal === 'fat_loss' ? 2.2 : 2));
  const fat = Math.round(w * 0.9);
  const carbs = Math.max(0, Math.round((calories - protein * 4 - fat * 9) / 4));
  return { calories, protein, carbs, fat };
}
