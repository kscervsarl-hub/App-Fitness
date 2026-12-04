import { create } from 'zustand';
import { immer } from 'zustand/middleware/immer';
import type { Draft } from 'immer';
import { createDefaultPlans, createEmptyLogs, createEmptySession } from '../lib/defaults';
import { effectiveSets } from '../lib/history';
import { mealSnapshot } from '../lib/nutrition';
import type {
  ActivityLog,
  AIReview,
  Habit,
  BodyMeasurement,
  FoodEntry,
  MacroTargets,
  DailyLog,
  Exercise,
  ID,
  ISODate,
  Logs,
  Meal,
  Plans,
  Session,
  SetLog,
  Settings,
  Supplement,
  Weekday,
  Workout,
  WorkoutLog,
} from '../lib/types';
import { moveItem, toISODate, uid } from '../lib/utils';
import { loadLogs, loadPlans, loadSession, loadSettings, save } from './persistence';
import { toast } from './useToast';

export interface AppState {
  plans: Plans;
  logs: Logs;
  settings: Settings;
  session: Session;
}

interface Actions {
  // Plan d'entraînement
  setTrainingName(name: string): void;
  addWorkout(name?: string): ID;
  updateWorkout(id: ID, patch: Partial<Omit<Workout, 'id' | 'exercises'>>): void;
  duplicateWorkout(id: ID): ID | null;
  deleteWorkout(id: ID): void;
  moveWorkout(id: ID, delta: number): void;
  setSchedule(day: Weekday, workoutId: ID | null): void;
  addExercise(workoutId: ID, ex?: Partial<Exercise>): ID;
  updateExercise(workoutId: ID, exId: ID, patch: Partial<Omit<Exercise, 'id'>>): void;
  deleteExercise(workoutId: ID, exId: ID): void;
  moveExercise(workoutId: ID, exId: ID, delta: number): void;
  // Diète, suppléments, hydratation
  upsertMeal(meal: Omit<Meal, 'id'> & { id?: ID }): void;
  deleteMeal(id: ID): void;
  moveMeal(id: ID, delta: number): void;
  upsertSupplement(s: Omit<Supplement, 'id'> & { id?: ID }): void;
  deleteSupplement(id: ID): void;
  moveSupplement(id: ID, delta: number): void;
  setWaterGoal(ml: number): void;
  // Journal quotidien
  toggleMeal(date: ISODate, mealId: ID): void;
  setMealNote(date: ISODate, mealId: ID, note: string): void;
  toggleSupplement(date: ISODate, suppId: ID): void;
  addWater(date: ISODate, ml: number): void;
  setDayNote(date: ISODate, note: string): void;
  setDayRating(date: ISODate, key: 'energy' | 'sleep' | 'mood' | 'stress', value: number | undefined): void;
  setSleepTimes(date: ISODate, patch: { bedTime?: string; wakeTime?: string }): void;
  // Habitudes
  upsertHabit(h: Omit<Habit, 'id' | 'createdAt'> & { id?: ID }): ID;
  deleteHabit(id: ID): void;
  moveHabit(id: ID, delta: number): void;
  setHabitValue(date: ISODate, id: ID, value: number): void;
  // Séance en cours
  startSession(workoutId: ID): void;
  updateSet(exId: ID, index: number, patch: Partial<SetLog>, plannedSets: number): void;
  addSet(exId: ID, plannedSets: number): void;
  removeSet(exId: ID, index: number, plannedSets: number): void;
  setSessionNote(note: string): void;
  /** Remplace un exercice pour la séance en cours seulement (null = annuler). */
  substituteInSession(exId: ID, name: string | null): void;
  cancelSession(): void;
  finishSession(): WorkoutLog | null;
  // Historique
  deleteWorkoutLog(id: ID): void;
  addBodyMeasurement(m: Omit<BodyMeasurement, 'id'>): void;
  deleteBodyMeasurement(id: ID): void;
  // Nutrition
  setDietTargets(targets: MacroTargets | undefined): void;
  addFood(date: ISODate, food: Omit<FoodEntry, 'id' | 'addedAt'>): void;
  updateFood(date: ISODate, id: ID, patch: Partial<Omit<FoodEntry, 'id'>>): void;
  deleteFood(date: ISODate, id: ID): void;
  // Bilans IA
  addReview(review: AIReview): void;
  deleteReview(id: ID): void;
  // Activités
  addActivity(a: Omit<ActivityLog, 'id' | 'createdAt'>): ID;
  updateActivity(id: ID, patch: Partial<Omit<ActivityLog, 'id' | 'createdAt'>>): void;
  deleteActivity(id: ID): void;
  // Réglages, import, réinitialisation
  updateSettings(patch: Partial<Settings>): void;
  replacePlans(partial: Partial<Plans>): void;
  restoreBackup(plans: Plans, logs: Logs, settings?: Settings): void;
  resetPlansToExample(): void;
  resetAll(): void;
}

export type Store = AppState & Actions;

type S = Draft<Store>;

const findWorkout = (s: S, id: ID) => s.plans.training.workouts.find((w) => w.id === id);

/**
 * Récupère (ou crée) l'entrée du journal pour une date. Pour le jour courant,
 * on met à jour l'instantané du plan afin que l'adhérence historique reste
 * juste même si le plan change plus tard.
 */
function ensureDay(s: S, date: ISODate): Draft<DailyLog> {
  let d = s.logs.daily[date];
  if (!d) {
    d = s.logs.daily[date] = {
      date,
      meals: {},
      supplements: {},
      waterMl: 0,
      mealsPlanned: s.plans.diet.meals.length,
      supplementsPlanned: s.plans.supplements.length,
      waterGoalMl: s.plans.hydration.goalMl,
      note: '',
    };
  }
  if (date === toISODate()) snapshotDay(s, d);
  return d;
}

function snapshotDay(s: S, d: Draft<DailyLog>) {
  d.mealsPlanned = s.plans.diet.meals.length;
  d.supplementsPlanned = s.plans.supplements.length;
  d.waterGoalMl = s.plans.hydration.goalMl;
  // Ne garde que les cases des éléments encore au plan (les notes d'écart restent).
  for (const id of Object.keys(d.meals)) {
    const meal = s.plans.diet.meals.find((m) => m.id === id);
    if (!meal && !d.meals[id].note) delete d.meals[id];
    // Repas cochés : met à jour l'instantané nutritionnel si le plan a changé dans la journée.
    else if (meal && d.meals[id].done) Object.assign(d.meals[id], { calories: undefined, protein: undefined, carbs: undefined, fat: undefined }, mealSnapshot(meal));
  }
  for (const id of Object.keys(d.supplements)) {
    if (!s.plans.supplements.some((x) => x.id === id)) delete d.supplements[id];
  }
}

function refreshToday(s: S) {
  const d = s.logs.daily[toISODate()];
  if (d) snapshotDay(s, d);
}

function sessionSets(s: S, exId: ID, plannedSets: number): Draft<SetLog>[] {
  const a = s.session.active!;
  let sets = a.entries[exId];
  if (!sets) sets = a.entries[exId] = [];
  while (sets.length < plannedSets) sets.push({ weight: null, reps: null, done: false });
  return sets;
}

function moveById<T extends { id: ID }>(arr: T[], id: ID, delta: number): T[] {
  const i = arr.findIndex((x) => x.id === id);
  return i < 0 ? arr : moveItem(arr, i, i + delta);
}

export const useAppStore = create<Store>()(
  immer((set, get) => ({
    plans: loadPlans(),
    logs: loadLogs(),
    settings: loadSettings(),
    session: loadSession(),

    // ─────────────────────────────────────────────── Plan d'entraînement ──
    setTrainingName: (name) => set((s) => void (s.plans.training.name = name)),

    addWorkout: (name) => {
      const id = uid('w');
      set((s) => {
        const n = s.plans.training.workouts.length;
        s.plans.training.workouts.push({
          id,
          name: name ?? `Séance ${String.fromCharCode(65 + (n % 26))}`,
          exercises: [],
        });
      });
      return id;
    },

    updateWorkout: (id, patch) =>
      set((s) => {
        const w = findWorkout(s, id);
        if (w) Object.assign(w, patch);
      }),

    duplicateWorkout: (id) => {
      const src = get().plans.training.workouts.find((w) => w.id === id);
      if (!src) return null;
      const newId = uid('w');
      set((s) => {
        const i = s.plans.training.workouts.findIndex((w) => w.id === id);
        s.plans.training.workouts.splice(i + 1, 0, {
          ...structuredClone(src),
          id: newId,
          name: `${src.name} (copie)`,
          exercises: src.exercises.map((e) => ({ ...e, id: uid('ex') })),
        });
      });
      return newId;
    },

    deleteWorkout: (id) =>
      set((s) => {
        const t = s.plans.training;
        t.workouts = t.workouts.filter((w) => w.id !== id);
        for (const k of Object.keys(t.schedule)) {
          const day = Number(k) as Weekday;
          if (t.schedule[day] === id) t.schedule[day] = null;
        }
        if (s.session.active?.workoutId === id) s.session.active = null;
      }),

    moveWorkout: (id, delta) =>
      set((s) => void (s.plans.training.workouts = moveById(s.plans.training.workouts, id, delta))),

    setSchedule: (day, workoutId) => set((s) => void (s.plans.training.schedule[day] = workoutId)),

    addExercise: (workoutId, ex) => {
      const id = uid('ex');
      set((s) => {
        findWorkout(s, workoutId)?.exercises.push({
          name: 'Nouvel exercice',
          sets: 3,
          repsMin: 8,
          repsMax: 12,
          restSec: 90,
          ...ex,
          id,
        });
      });
      return id;
    },

    updateExercise: (workoutId, exId, patch) =>
      set((s) => {
        const e = findWorkout(s, workoutId)?.exercises.find((x) => x.id === exId);
        if (e) Object.assign(e, patch);
      }),

    deleteExercise: (workoutId, exId) =>
      set((s) => {
        const w = findWorkout(s, workoutId);
        if (w) w.exercises = w.exercises.filter((e) => e.id !== exId);
        if (s.session.active) delete s.session.active.entries[exId];
      }),

    moveExercise: (workoutId, exId, delta) =>
      set((s) => {
        const w = findWorkout(s, workoutId);
        if (w) w.exercises = moveById(w.exercises, exId, delta);
      }),

    // ──────────────────────────────────────── Diète, suppléments, hydratation ──
    upsertMeal: (meal) =>
      set((s) => {
        const meals = s.plans.diet.meals;
        const existing = meal.id ? meals.find((m) => m.id === meal.id) : undefined;
        if (existing) Object.assign(existing, meal);
        else meals.push({ ...meal, id: uid('m') });
        refreshToday(s);
      }),

    deleteMeal: (id) =>
      set((s) => {
        s.plans.diet.meals = s.plans.diet.meals.filter((m) => m.id !== id);
        refreshToday(s);
      }),

    moveMeal: (id, delta) => set((s) => void (s.plans.diet.meals = moveById(s.plans.diet.meals, id, delta))),

    upsertSupplement: (supp) =>
      set((s) => {
        const list = s.plans.supplements;
        const existing = supp.id ? list.find((x) => x.id === supp.id) : undefined;
        if (existing) Object.assign(existing, supp);
        else list.push({ ...supp, id: uid('s') });
        refreshToday(s);
      }),

    deleteSupplement: (id) =>
      set((s) => {
        s.plans.supplements = s.plans.supplements.filter((x) => x.id !== id);
        refreshToday(s);
      }),

    moveSupplement: (id, delta) => set((s) => void (s.plans.supplements = moveById(s.plans.supplements, id, delta))),

    setWaterGoal: (ml) =>
      set((s) => {
        s.plans.hydration.goalMl = Math.round(ml);
        refreshToday(s);
      }),

    // ─────────────────────────────────────────────────── Journal quotidien ──
    toggleMeal: (date, mealId) =>
      set((s) => {
        const d = ensureDay(s, date);
        const meal = s.plans.diet.meals.find((m) => m.id === mealId);
        const name = meal?.name ?? d.meals[mealId]?.name ?? '';
        const cur = d.meals[mealId];
        const done = !cur?.done;
        // Coché : on fige les valeurs nutritionnelles du repas pour l'historique.
        d.meals[mealId] = done ? { ...(cur?.note ? { note: cur.note } : {}), name, done, ...mealSnapshot(meal) } : { ...(cur?.note ? { note: cur.note } : {}), name, done };
      }),

    setMealNote: (date, mealId, note) =>
      set((s) => {
        const d = ensureDay(s, date);
        const name = s.plans.diet.meals.find((m) => m.id === mealId)?.name ?? '';
        const cur = d.meals[mealId] ?? { done: false, name };
        d.meals[mealId] = { ...cur, name, note: note || undefined };
      }),

    toggleSupplement: (date, suppId) =>
      set((s) => {
        const d = ensureDay(s, date);
        const name = s.plans.supplements.find((x) => x.id === suppId)?.name ?? '';
        d.supplements[suppId] = { name, done: !d.supplements[suppId]?.done };
      }),

    addWater: (date, ml) =>
      set((s) => {
        const d = ensureDay(s, date);
        d.waterMl = Math.max(0, d.waterMl + ml);
      }),

    setDayNote: (date, note) => set((s) => void (ensureDay(s, date).note = note)),

    setDayRating: (date, key, value) =>
      set((s) => {
        const d = ensureDay(s, date);
        if (value === undefined) delete d[key];
        else d[key] = value;
      }),

    setSleepTimes: (date, patch) =>
      set((s) => {
        const d = ensureDay(s, date);
        for (const k of ['bedTime', 'wakeTime'] as const) {
          if (!(k in patch)) continue;
          const v = patch[k];
          if (v) d[k] = v;
          else delete d[k];
        }
      }),

    // ───────────────────────────────────────────────────────── Habitudes ──
    upsertHabit: (h) => {
      const id = h.id ?? uid('h');
      set((s) => {
        const existing = s.plans.habits.find((x) => x.id === id);
        if (existing) Object.assign(existing, h);
        else s.plans.habits.push({ ...h, id, createdAt: toISODate() });
      });
      return id;
    },

    deleteHabit: (id) => set((s) => void (s.plans.habits = s.plans.habits.filter((h) => h.id !== id))),

    moveHabit: (id, delta) => set((s) => void (s.plans.habits = moveById(s.plans.habits, id, delta))),

    setHabitValue: (date, id, value) =>
      set((s) => {
        const day = (s.logs.habits[date] ??= {});
        if (value > 0) day[id] = Math.round(value * 10) / 10;
        else {
          delete day[id];
          if (!Object.keys(day).length) delete s.logs.habits[date];
        }
      }),

    // ──────────────────────────────────────────────────── Séance en cours ──
    startSession: (workoutId) =>
      set((s) => {
        s.session.active = {
          workoutId,
          date: toISODate(),
          startedAt: new Date().toISOString(),
          entries: {},
        };
      }),

    updateSet: (exId, index, patch, plannedSets) =>
      set((s) => {
        if (!s.session.active) return;
        const sets = sessionSets(s, exId, Math.max(plannedSets, index + 1));
        Object.assign(sets[index], patch);
      }),

    addSet: (exId, plannedSets) =>
      set((s) => {
        if (!s.session.active) return;
        const sets = sessionSets(s, exId, plannedSets);
        const last = sets[sets.length - 1];
        sets.push({ weight: last?.weight ?? null, reps: null, done: false });
      }),

    removeSet: (exId, index, plannedSets) =>
      set((s) => {
        if (!s.session.active) return;
        const sets = sessionSets(s, exId, plannedSets);
        sets.splice(index, 1);
      }),

    setSessionNote: (note) =>
      set((s) => {
        if (s.session.active) s.session.active.note = note;
      }),

    substituteInSession: (exId, name) =>
      set((s) => {
        const a = s.session.active;
        if (!a) return;
        if (name?.trim()) (a.substitutions ??= {})[exId] = { name: name.trim() };
        else if (a.substitutions) delete a.substitutions[exId];
      }),

    cancelSession: () => set((s) => void (s.session.active = null)),

    finishSession: () => {
      const { session, plans } = get();
      const a = session.active;
      if (!a) return null;
      const workout = plans.training.workouts.find((w) => w.id === a.workoutId);
      const exercises = (workout?.exercises ?? [])
        .map((e) => {
          const sub = a.substitutions?.[e.id];
          return {
            // Identifiant distinct pour un exercice remplacé : son historique ne se mélange
            // pas avec celui de l'exercice d'origine (la correspondance se fait alors par nom).
            exerciseId: sub ? `${e.id}~sub` : e.id,
            name: sub?.name ?? e.name,
            sets: (a.entries[e.id] ?? []).map((x) => ({ ...x })),
          };
        })
        .filter((e) => effectiveSets(e.sets).length > 0);
      const completedAt = new Date().toISOString();
      const log: WorkoutLog = {
        id: uid('log'),
        date: a.date,
        startedAt: a.startedAt,
        completedAt,
        workoutId: a.workoutId,
        workoutName: workout?.name ?? 'Séance',
        planName: plans.training.name,
        durationMin: Math.max(1, Math.round((Date.parse(completedAt) - Date.parse(a.startedAt)) / 60000)),
        exercises,
        ...(a.note?.trim() ? { note: a.note.trim() } : {}),
      };
      set((s) => {
        s.logs.workouts.push(log);
        s.logs.workouts.sort((x, y) => x.completedAt.localeCompare(y.completedAt));
        s.session.active = null;
      });
      return log;
    },

    // ────────────────────────────────────────────────────────── Historique ──
    deleteWorkoutLog: (id) => set((s) => void (s.logs.workouts = s.logs.workouts.filter((w) => w.id !== id))),

    addBodyMeasurement: (m) =>
      set((s) => {
        s.logs.body.push({ ...m, id: uid('body') });
        s.logs.body.sort((a, b) => a.date.localeCompare(b.date));
      }),

    deleteBodyMeasurement: (id) => set((s) => void (s.logs.body = s.logs.body.filter((b) => b.id !== id))),

    // ─────────────────────────────────────────────────────────── Nutrition ──
    setDietTargets: (targets) =>
      set((s) => {
        if (targets && Object.values(targets).some((v) => v !== undefined)) s.plans.diet.targets = targets;
        else delete s.plans.diet.targets;
      }),

    addFood: (date, food) =>
      set((s) => {
        const d = ensureDay(s, date);
        (d.foods ??= []).push({ ...food, id: uid('food'), addedAt: new Date().toISOString() });
      }),

    updateFood: (date, id, patch) =>
      set((s) => {
        const f = s.logs.daily[date]?.foods?.find((x) => x.id === id);
        if (f) Object.assign(f, patch);
      }),

    deleteFood: (date, id) =>
      set((s) => {
        const d = s.logs.daily[date];
        if (d?.foods) d.foods = d.foods.filter((f) => f.id !== id);
      }),

    // ─────────────────────────────────────────────────────────── Bilans IA ──
    addReview: (review) => set((s) => void s.logs.reviews.push(review)),
    deleteReview: (id) => set((s) => void (s.logs.reviews = s.logs.reviews.filter((r) => r.id !== id))),

    // ─────────────────────────────────────────────────────────── Activités ──
    addActivity: (a) => {
      const id = uid('act');
      set((s) => {
        s.logs.activities.push({ ...a, id, createdAt: new Date().toISOString() });
        s.logs.activities.sort((x, y) => x.date.localeCompare(y.date) || x.createdAt.localeCompare(y.createdAt));
      });
      return id;
    },
    updateActivity: (id, patch) =>
      set((s) => {
        const a = s.logs.activities.find((x) => x.id === id);
        if (a) Object.assign(a, patch);
        s.logs.activities.sort((x, y) => x.date.localeCompare(y.date) || x.createdAt.localeCompare(y.createdAt));
      }),
    deleteActivity: (id) => set((s) => void (s.logs.activities = s.logs.activities.filter((a) => a.id !== id))),

    // ─────────────────────────────────────── Réglages, import, réinitialisation ──
    updateSettings: (patch) => set((s) => void Object.assign(s.settings, patch)),

    replacePlans: (partial) =>
      set((s) => {
        if (partial.training) s.plans.training = partial.training;
        if (partial.diet) s.plans.diet = partial.diet;
        if (partial.supplements) s.plans.supplements = partial.supplements;
        if (partial.hydration) s.plans.hydration = partial.hydration;
        if (partial.habits) s.plans.habits = partial.habits;
        // Une séance en cours dont la séance a disparu du plan est abandonnée.
        const a = s.session.active;
        if (a && !s.plans.training.workouts.some((w) => w.id === a.workoutId)) s.session.active = null;
        refreshToday(s);
      }),

    restoreBackup: (plans, logs, settings) =>
      set((s) => {
        s.plans = plans;
        s.logs = logs;
        if (settings) s.settings = settings;
        s.session = createEmptySession();
      }),

    resetPlansToExample: () =>
      set((s) => {
        s.plans = createDefaultPlans();
        s.session = createEmptySession();
        refreshToday(s);
      }),

    resetAll: () =>
      set((s) => {
        s.plans = createDefaultPlans();
        s.logs = createEmptyLogs();
        s.session = createEmptySession();
      }),
  })),
);

// ───────────────────────────────────────────────────────── Persistance ──
// Sauvegarde automatique de chaque bloc modifié dans sa propre clé localStorage.
let quotaWarned = false;
let applyingExternal = false;
useAppStore.subscribe((state, prev) => {
  if (applyingExternal) return;
  const slices: (keyof AppState)[] = ['plans', 'logs', 'settings', 'session'];
  for (const k of slices) {
    if (state[k] !== prev[k] && !save(k, state[k]) && !quotaWarned) {
      quotaWarned = true;
      toast('Impossible d’enregistrer : le stockage du navigateur est plein ou bloqué. Exportez une sauvegarde.', 'error');
    }
  }
});

// Synchronise les onglets ouverts en parallèle (même navigateur).
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (!e.key?.startsWith('fittrack:')) return;
    applyingExternal = true;
    try {
      useAppStore.setState({
        plans: loadPlans(),
        logs: loadLogs(),
        settings: loadSettings(),
        session: loadSession(),
      });
    } finally {
      applyingExternal = false;
    }
  });
}
