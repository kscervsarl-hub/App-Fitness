import { describe, expect, it } from 'vitest';
import { createEmptyLogs } from './defaults';
import { bestStreak, currentStreak, dayHabitsProgress, dueToday, habitTargetLabel, isHabitDone, sleepMinutes, successRate } from './habits';
import type { Habit, Logs } from './types';

const daily: Habit = { id: 'd', name: 'Marcher', emoji: '🚶', kind: 'duration', target: 30, timesPerWeek: 7, createdAt: '2026-11-01' };
const weekly: Habit = { id: 'w', name: 'Étirements', emoji: '🧘', kind: 'check', target: 1, timesPerWeek: 3, createdAt: '2026-11-01' };
const logsWith = (habits: Logs['habits']): Logs => ({ ...createEmptyLogs(), habits });

describe('habitudes', () => {
  it('considère une habitude réussie quand l’objectif est atteint', () => {
    expect(isHabitDone(daily, 29)).toBe(false);
    expect(isHabitDone(daily, 30)).toBe(true);
    expect(isHabitDone(weekly, 1)).toBe(true);
  });

  it('compte une série quotidienne sans la casser si aujourd’hui n’est pas encore fait', () => {
    const logs = logsWith({ '2026-12-01': { d: 30 }, '2026-12-02': { d: 45 }, '2026-12-03': { d: 30 } });
    expect(currentStreak(daily, logs, '2026-12-04')).toBe(3);
    expect(currentStreak(daily, logsWith({ ...logs.habits, '2026-12-04': { d: 30 } }), '2026-12-04')).toBe(4);
    expect(currentStreak(daily, logsWith({ '2026-12-01': { d: 30 } }), '2026-12-04')).toBe(0);
  });

  it('compte une série hebdomadaire (3×/semaine)', () => {
    // Semaines du 16/11, 23/11 réussies ; semaine en cours (30/11) pas encore.
    const logs = logsWith({
      '2026-11-17': { w: 1 }, '2026-11-19': { w: 1 }, '2026-11-21': { w: 1 },
      '2026-11-24': { w: 1 }, '2026-11-25': { w: 1 }, '2026-11-28': { w: 1 },
      '2026-12-01': { w: 1 },
    });
    expect(currentStreak(weekly, logs, '2026-12-04')).toBe(2);
    expect(bestStreak(weekly, logs, '2026-12-04')).toBe(2);
  });

  it('retire de la journée une habitude hebdomadaire déjà atteinte', () => {
    const logs = logsWith({ '2026-11-30': { w: 1 }, '2026-12-01': { w: 1 }, '2026-12-02': { w: 1 } });
    expect(dueToday([daily, weekly], logs, '2026-12-04').map((h) => h.id)).toEqual(['d']);
    expect(dayHabitsProgress([daily, weekly], logs, '2026-12-02')).toEqual({ done: 1, total: 2 });
  });

  it('calcule le taux de réussite depuis la création', () => {
    const h = { ...daily, createdAt: '2026-12-01' };
    const logs = logsWith({ '2026-12-01': { d: 30 }, '2026-12-03': { d: 30 } });
    expect(successRate(h, logs, '2026-12-04')).toBe(0.5);
  });

  it('calcule la durée de sommeil en passant minuit', () => {
    expect(sleepMinutes('23:30', '07:15')).toBe(465);
    expect(sleepMinutes('01:00', '08:00')).toBe(420);
    expect(sleepMinutes(undefined, '07:00')).toBeNull();
  });

  it('décrit l’objectif', () => {
    expect(habitTargetLabel(daily)).toBe('30 min · chaque jour');
    expect(habitTargetLabel(weekly)).toBe('3×/semaine');
  });
});
