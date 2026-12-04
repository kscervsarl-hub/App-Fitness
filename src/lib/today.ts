import { activityInfo, activityLabel } from './activities';
import { effectiveSets } from './history';
import { dayHabitsProgress, dueToday, habitValue, isHabitDone } from './habits';
import { dayTotals, resolveTargets } from './nutrition';
import type { ActiveSession, ISODate, Logs, Plans } from './types';
import { daysBetween, formatNumber, parseISODate, toISODate, weekdayOf } from './utils';

// ───────────────────────────────────────────────────────── Anneaux du jour ──

export type RingKey = 'training' | 'water' | 'nutrition' | 'habits';

export interface DayRing {
  key: RingKey;
  label: string;
  /** Progression 0 → 1. */
  value: number;
  /** Valeur lisible sous la légende (« 1,5 / 2,5 L »). */
  detail: string;
  /** Faux quand rien n'est prévu pour cet anneau (affiché grisé). */
  active: boolean;
}

export function dayRings(plans: Plans, logs: Logs, active: ActiveSession | null, today: ISODate): DayRing[] {
  const d = logs.daily[today];

  // Entraînement : séance faite, en cours, prévue ou jour de repos (le repos compte comme réussi).
  const doneToday = logs.workouts.filter((w) => w.date === today);
  const plannedId = plans.training.schedule[weekdayOf(today)];
  const planned = plans.training.workouts.find((w) => w.id === plannedId);
  const actsToday = logs.activities.filter((a) => a.date === today);
  const actMin = actsToday.reduce((n, a) => n + a.durationMin, 0);
  let training: DayRing;
  if (doneToday.length) {
    const what = doneToday.length > 1 ? `${doneToday.length} séances` : 'Séance faite';
    training = { key: 'training', label: 'Entraînement', value: 1, detail: actMin ? `${what} + ${actMin} min cardio` : what, active: true };
  } else if (actsToday.length) {
    const first = actsToday[0];
    const label = actsToday.length > 1 ? `${actsToday.length} activités` : `${activityInfo(first.type).emoji} ${activityLabel(first)}`;
    training = { key: 'training', label: 'Entraînement', value: 1, detail: `${label} · ${actMin} min`, active: true };
  } else if (active && active.date === today) {
    const w = plans.training.workouts.find((x) => x.id === active.workoutId);
    const total = w?.exercises.reduce((a, e) => a + e.sets, 0) ?? 0;
    const done = Object.values(active.entries).reduce((a, sets) => a + effectiveSets(sets).length, 0);
    training = { key: 'training', label: 'Entraînement', value: total ? Math.min(0.95, done / total) : 0.1, detail: `En cours · ${done}/${total}`, active: true };
  } else if (planned) {
    training = { key: 'training', label: 'Entraînement', value: 0, detail: 'À faire', active: true };
  } else {
    training = { key: 'training', label: 'Entraînement', value: 1, detail: 'Jour de repos', active: true };
  }

  const waterMl = d?.waterMl ?? 0;
  const goal = plans.hydration.goalMl;
  const water: DayRing = {
    key: 'water',
    label: 'Eau',
    value: goal ? waterMl / goal : 0,
    detail: `${formatNumber(waterMl / 1000, 2)} / ${formatNumber(goal / 1000, 2)} L`,
    active: goal > 0,
  };

  // Nutrition : calories journalisées si un objectif existe, sinon repas cochés.
  const totals = dayTotals(d);
  const targets = resolveTargets(plans);
  const meals = plans.diet.meals;
  let nutrition: DayRing;
  if (targets.calories) {
    nutrition = {
      key: 'nutrition',
      label: 'Nutrition',
      value: totals.calories / targets.calories,
      detail: `${formatNumber(Math.round(totals.calories))} / ${formatNumber(targets.calories)} kcal`,
      active: true,
    };
  } else {
    const mealsDone = meals.filter((m) => d?.meals[m.id]?.done).length;
    nutrition = { key: 'nutrition', label: 'Nutrition', value: meals.length ? mealsDone / meals.length : 0, detail: `${mealsDone}/${meals.length} repas`, active: meals.length > 0 };
  }

  const hp = dayHabitsProgress(plans.habits, logs, today);
  const habits: DayRing = {
    key: 'habits',
    label: 'Habitudes',
    value: hp.total ? hp.done / hp.total : 0,
    detail: hp.total ? `${hp.done}/${hp.total}` : 'Aucune',
    active: hp.total > 0,
  };

  return [training, water, nutrition, habits];
}

// ──────────────────────────────────────────────────── À faire maintenant ──

export type NextAction =
  | { kind: 'supplement'; id: string; title: string; detail: string }
  | { kind: 'meal'; id: string; title: string; detail: string }
  | { kind: 'water'; title: string; detail: string }
  | { kind: 'protein'; title: string; detail: string }
  | { kind: 'habits'; title: string; detail: string }
  | { kind: 'sleep'; title: string; detail: string }
  | { kind: 'weigh'; title: string; detail: string }
  | { kind: 'review'; title: string; detail: string };

export interface NextActionsInput {
  plans: Plans;
  logs: Logs;
  today: ISODate;
  /** Heure locale (0-23), passée en paramètre pour rester testable. */
  hour: number;
  hasAiKey: boolean;
}

/** Hydratation attendue à cette heure (répartie de 7 h à 21 h). */
export function expectedWater(goal: number, hour: number): number {
  return goal * Math.max(0, Math.min(1, (hour - 7) / 14));
}

export function nextActions({ plans, logs, today, hour, hasAiKey }: NextActionsInput): NextAction[] {
  const d = logs.daily[today];
  const out: NextAction[] = [];

  // Sommeil de la nuit dernière, à noter le matin.
  if (hour >= 5 && hour < 14 && !(d?.bedTime && d?.wakeTime)) {
    out.push({ kind: 'sleep', title: 'Noter votre nuit', detail: 'Heures de coucher et de lever' });
  }

  // Prochain repas du plan non coché.
  const meal = plans.diet.meals.find((m) => !d?.meals[m.id]?.done);
  if (meal) {
    out.push({ kind: 'meal', id: meal.id, title: meal.name, detail: [meal.time, meal.calories ? `${formatNumber(meal.calories)} kcal` : ''].filter(Boolean).join(' · ') || 'Repas prévu' });
  }

  // Hydratation en retard sur le rythme de la journée.
  const waterMl = d?.waterMl ?? 0;
  const goal = plans.hydration.goalMl;
  if (goal > 0 && waterMl < goal && waterMl < expectedWater(goal, hour) - 250) {
    out.push({ kind: 'water', title: 'Boire un verre d’eau', detail: `${formatNumber(waterMl)} ml sur ${formatNumber(goal)} ml` });
  }

  // Habitudes restantes.
  const remaining = dueToday(plans.habits, logs, today).filter((h) => !isHabitDone(h, habitValue(logs, today, h.id)));
  if (remaining.length) {
    out.push({
      kind: 'habits',
      title: remaining.length > 1 ? `${remaining.length} habitudes restantes` : `Habitude : ${remaining[0].name}`,
      detail: remaining.map((h) => `${h.emoji} ${h.name}`).join(', '),
    });
  }

  // Suppléments non pris.
  for (const s of plans.supplements) {
    if (d?.supplements[s.id]?.done) continue;
    out.push({ kind: 'supplement', id: s.id, title: s.name, detail: [s.dosage, s.timing].filter(Boolean).join(' · ') });
  }

  // Protéines nettement en retard l'après-midi.
  const targets = resolveTargets(plans);
  if (targets.protein && hour >= 14) {
    const protein = dayTotals(d).protein;
    if (protein < targets.protein * 0.6) {
      out.push({ kind: 'protein', title: `Encore ${formatNumber(Math.round(targets.protein - protein))} g de protéines`, detail: `${formatNumber(Math.round(protein))} / ${formatNumber(targets.protein)} g aujourd’hui` });
    }
  }

  // Pesée hebdomadaire.
  const lastWeight = [...logs.body].reverse().find((b) => b.weight !== undefined);
  const since = lastWeight ? daysBetween(lastWeight.date, today) : null;
  if (since === null || since >= 7) {
    out.push({ kind: 'weigh', title: 'Pesée de la semaine', detail: since === null ? 'Aucune pesée enregistrée' : `Dernière pesée il y a ${since} jours` });
  }

  // Bilan IA le dimanche ou le lundi, s'il n'a pas été fait depuis 6 jours.
  const dow = parseISODate(today).getDay();
  if (hasAiKey && (dow === 0 || dow === 1)) {
    const last = logs.reviews.map((r) => toISODate(new Date(r.createdAt))).sort().pop();
    if (!last || daysBetween(last, today) >= 6) {
      out.push({ kind: 'review', title: 'Bilan de la semaine', detail: 'Analyse de vos 7 derniers jours par l’IA' });
    }
  }

  return out;
}
