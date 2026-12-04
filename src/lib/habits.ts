import type { Habit, ISODate, Logs } from './types';
import { addDays, daysBetween } from './utils';
import { weekStart } from './training';

export function habitValue(logs: Logs, date: ISODate, id: string): number {
  return logs.habits[date]?.[id] ?? 0;
}

export function isHabitDone(h: Habit, value: number): boolean {
  return value >= (h.kind === 'check' ? 1 : h.target);
}

/** Progression d'une habitude pour la journée (0 → 1). */
export function habitProgress(h: Habit, value: number): number {
  return Math.min(1, value / (h.kind === 'check' ? 1 : h.target));
}

export const isDaily = (h: Habit) => h.timesPerWeek >= 7;

/** Nombre de jours réussis dans la semaine (lundi → dimanche) d'une date. */
export function weekDoneCount(h: Habit, logs: Logs, date: ISODate): number {
  const start = weekStart(date);
  let n = 0;
  for (let i = 0; i < 7; i++) if (isHabitDone(h, habitValue(logs, addDays(start, i), h.id))) n++;
  return n;
}

/**
 * Habitudes « attendues » aujourd'hui : les quotidiennes, plus les hebdomadaires dont
 * l'objectif de la semaine n'était pas encore atteint avant ce jour (ou est atteint ce jour-là).
 */
export function dueToday(habits: Habit[], logs: Logs, date: ISODate): Habit[] {
  return habits.filter((h) => {
    if (isDaily(h)) return true;
    const doneToday = isHabitDone(h, habitValue(logs, date, h.id));
    const before = weekDoneCount(h, logs, date) - (doneToday ? 1 : 0);
    return before < h.timesPerWeek;
  });
}

export function dayHabitsProgress(habits: Habit[], logs: Logs, date: ISODate) {
  const due = dueToday(habits, logs, date);
  const done = due.filter((h) => isHabitDone(h, habitValue(logs, date, h.id))).length;
  return { done, total: due.length };
}

/**
 * Série en cours : jours consécutifs réussis (habitude quotidienne) ou semaines
 * consécutives où l'objectif hebdomadaire est atteint. Aujourd'hui / la semaine en
 * cours comptent s'ils sont déjà réussis, sans casser la série sinon.
 */
export function currentStreak(h: Habit, logs: Logs, today: ISODate): number {
  if (isDaily(h)) {
    let d = isHabitDone(h, habitValue(logs, today, h.id)) ? today : addDays(today, -1);
    let n = 0;
    while (d >= h.createdAt && isHabitDone(h, habitValue(logs, d, h.id))) {
      n++;
      d = addDays(d, -1);
    }
    return n;
  }
  let w = weekStart(today);
  if (weekDoneCount(h, logs, w) < h.timesPerWeek) w = addDays(w, -7);
  let n = 0;
  while (addDays(w, 6) >= h.createdAt && weekDoneCount(h, logs, w) >= h.timesPerWeek) {
    n++;
    w = addDays(w, -7);
  }
  return n;
}

/** Meilleure série jamais atteinte (en jours pour une habitude quotidienne, en semaines sinon). */
export function bestStreak(h: Habit, logs: Logs, today: ISODate): number {
  let best = 0;
  let cur = 0;
  if (isDaily(h)) {
    for (let d = h.createdAt; d <= today; d = addDays(d, 1)) {
      cur = isHabitDone(h, habitValue(logs, d, h.id)) ? cur + 1 : 0;
      best = Math.max(best, cur);
    }
    return best;
  }
  for (let w = weekStart(h.createdAt); w <= today; w = addDays(w, 7)) {
    cur = weekDoneCount(h, logs, w) >= h.timesPerWeek ? cur + 1 : 0;
    best = Math.max(best, cur);
  }
  return best;
}

/** Taux de réussite sur les N derniers jours (depuis la création de l'habitude au plus tôt). */
export function successRate(h: Habit, logs: Logs, today: ISODate, days = 30): number | null {
  const start = [addDays(today, -(days - 1)), h.createdAt].sort().pop()!;
  const span = daysBetween(start, today) + 1;
  if (span <= 0) return null;
  let done = 0;
  for (let i = 0; i < span; i++) if (isHabitDone(h, habitValue(logs, addDays(start, i), h.id))) done++;
  const expected = isDaily(h) ? span : Math.max(1, (span / 7) * h.timesPerWeek);
  return Math.min(1, done / expected);
}

/** Durée de sommeil en minutes entre coucher et lever (gère le passage de minuit). */
export function sleepMinutes(bed?: string, wake?: string): number | null {
  if (!bed || !wake) return null;
  const toMin = (t: string) => {
    const [h, m] = t.split(':').map(Number);
    return h * 60 + m;
  };
  let diff = toMin(wake) - toMin(bed);
  if (diff <= 0) diff += 24 * 60;
  return diff > 20 * 60 ? null : diff;
}

export function formatDuration(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return h ? `${h} h ${String(m).padStart(2, '0')}` : `${m} min`;
}

export function habitTargetLabel(h: Habit): string {
  const freq = isDaily(h) ? 'chaque jour' : `${h.timesPerWeek}×/semaine`;
  if (h.kind === 'check') return freq;
  if (h.kind === 'duration') return `${h.target} min · ${freq}`;
  return `${h.target}${h.unit ? ` ${h.unit}` : ''} · ${freq}`;
}
