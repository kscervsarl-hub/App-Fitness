import { describe, expect, it } from 'vitest';
import { adherenceRange, estimate1RM, exerciseProgression, findLastPerformance, summarizeSets } from './history';
import type { WorkoutLog } from './types';

const log = (date: string, name: string, sets: [number | null, number | null, boolean][], exerciseId = 'old_id'): WorkoutLog => ({
  id: `l_${date}`,
  date,
  completedAt: `${date}T18:00:00.000Z`,
  workoutId: 'w',
  workoutName: 'Séance',
  exercises: [{ exerciseId, name, sets: sets.map(([weight, reps, done]) => ({ weight, reps, done })) }],
});

describe('summarizeSets', () => {
  it('regroupe des séries identiques', () => {
    expect(summarizeSets([{ weight: 40, reps: 10, done: true }, { weight: 40, reps: 10, done: true }, { weight: 40, reps: 10, done: true }])).toBe('3×10 à 40 kg');
  });
  it('détaille les répétitions à charge constante', () => {
    expect(summarizeSets([{ weight: 40, reps: 10, done: true }, { weight: 40, reps: 8, done: true }])).toBe('2 séries à 40 kg (10, 8)');
  });
  it('liste les charges différentes et ignore les séries vides', () => {
    expect(summarizeSets([{ weight: 40, reps: 10, done: true }, { weight: 42.5, reps: 8, done: true }, { weight: null, reps: null, done: false }])).toBe('40 kg×10 · 42,5 kg×8');
  });
});

describe('findLastPerformance', () => {
  const history = [log('2026-11-01', 'Développé couché', [[50, 10, true]]), log('2026-11-08', 'Developpe Couche', [[55, 8, true], [55, 7, true]])];
  it('retrouve la dernière séance par nom normalisé, même après un changement de plan', () => {
    const last = findLastPerformance(history, 'nouvel_id', 'Développé couché');
    expect(last?.date).toBe('2026-11-08');
    expect(summarizeSets(last!.sets)).toBe('2 séries à 55 kg (8, 7)');
  });
  it('retourne null sans historique', () => {
    expect(findLastPerformance(history, 'x', 'Squat')).toBeNull();
  });
});

describe('progression & adhérence', () => {
  it('calcule charge max et 1RM estimé', () => {
    const pts = exerciseProgression([log('2026-11-01', 'Squat', [[100, 5, true], [90, 8, true]])], 'squat');
    expect(pts[0].maxWeight).toBe(100);
    expect(pts[0].est1RM).toBeCloseTo(estimate1RM(100, 5), 1);
  });
  it('produit une valeur par jour, null quand rien n’a été saisi', () => {
    const days = adherenceRange(
      { '2026-11-29': { date: '2026-11-29', meals: { a: { done: true, name: 'A' } }, supplements: {}, waterMl: 1000, mealsPlanned: 2, supplementsPlanned: 0, waterGoalMl: 2000, note: '' } },
      '2026-11-29',
      3,
    );
    expect(days.map((d) => d.meals)).toEqual([null, null, 0.5]);
    expect(days[2].water).toBe(0.5);
    expect(days[2].supplements).toBeNull();
  });
});
