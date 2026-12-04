import { createDefaultPlans, createDefaultSettings, createEmptyLogs, createEmptySession } from '../lib/defaults';
import type { Logs, Plans, Session, Settings } from '../lib/types';

/**
 * Chaque bloc de données a sa propre clé : une mise à jour de plan ne touche
 * jamais physiquement à l'historique, et inversement.
 */
export const STORAGE_KEYS = {
  plans: 'fittrack:plans:v1',
  logs: 'fittrack:logs:v1',
  settings: 'fittrack:settings:v1',
  session: 'fittrack:session:v1',
} as const;

type Key = keyof typeof STORAGE_KEYS;

function read(key: Key): unknown {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS[key]);
    return raw ? JSON.parse(raw) : undefined;
  } catch {
    // Données illisibles : on les met de côté plutôt que de les écraser silencieusement.
    try {
      const raw = localStorage.getItem(STORAGE_KEYS[key]);
      if (raw) localStorage.setItem(`${STORAGE_KEYS[key]}:corrupted:${Date.now()}`, raw);
    } catch {
      /* stockage indisponible */
    }
    return undefined;
  }
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

export function loadPlans(): Plans {
  const v = read('plans');
  const d = createDefaultPlans();
  if (!isObj(v)) return d;
  const t = isObj(v.training) && Array.isArray(v.training.workouts) ? (v.training as unknown as Plans['training']) : d.training;
  return {
    training: { ...t, schedule: { ...d.training.schedule, ...(isObj(t.schedule) ? t.schedule : {}) } },
    diet: isObj(v.diet) && Array.isArray(v.diet.meals) ? (v.diet as unknown as Plans['diet']) : d.diet,
    supplements: Array.isArray(v.supplements) ? (v.supplements as Plans['supplements']) : d.supplements,
    hydration: isObj(v.hydration) && typeof v.hydration.goalMl === 'number' ? (v.hydration as Plans['hydration']) : d.hydration,
    habits: Array.isArray(v.habits) ? (v.habits as Plans['habits']) : d.habits,
  };
}

export function loadLogs(): Logs {
  const v = read('logs');
  const d = createEmptyLogs();
  if (!isObj(v)) return d;
  return {
    workouts: Array.isArray(v.workouts) ? (v.workouts as Logs['workouts']) : d.workouts,
    activities: Array.isArray(v.activities) ? (v.activities as Logs['activities']) : d.activities,
    daily: isObj(v.daily) ? (v.daily as Logs['daily']) : d.daily,
    body: Array.isArray(v.body) ? (v.body as Logs['body']) : d.body,
    reviews: Array.isArray(v.reviews) ? (v.reviews as Logs['reviews']) : d.reviews,
    habits: isObj(v.habits) ? (v.habits as Logs['habits']) : d.habits,
  };
}

export function loadSettings(): Settings {
  const v = read('settings');
  return { ...createDefaultSettings(), ...(isObj(v) ? (v as Partial<Settings>) : {}) };
}

export function loadSession(): Session {
  const v = read('session');
  if (isObj(v) && (v.active === null || isObj(v.active))) return v as unknown as Session;
  return createEmptySession();
}

export function save(key: Key, value: unknown): boolean {
  try {
    localStorage.setItem(STORAGE_KEYS[key], JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function storageUsageKB(): number {
  let total = 0;
  try {
    for (const k of Object.values(STORAGE_KEYS)) total += (localStorage.getItem(k)?.length ?? 0) * 2;
  } catch {
    /* ignore */
  }
  return Math.round(total / 1024);
}
