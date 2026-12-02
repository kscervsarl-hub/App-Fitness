import { describe, expect, it } from 'vitest';
import { createDefaultPlans } from './defaults';
import { findAlternatives } from './exerciseLibrary';
import { monthGrid, muscleVolume, personalRecords, platesPerSide, volumeLevel, warmupSets, weeklyStreak, weekStart } from './training';
import type { WorkoutLog } from './types';

const log = (date: string, exercises: [string, string, [number | null, number, boolean][]][]): WorkoutLog => ({
  id: date + exercises[0][1],
  date,
  completedAt: `${date}T18:00:00.000Z`,
  workoutId: 'w',
  workoutName: 'A',
  exercises: exercises.map(([exerciseId, name, sets]) => ({ exerciseId, name, sets: sets.map(([weight, reps, done]) => ({ weight, reps, done })) })),
});

describe('volume par muscle', () => {
  const plans = createDefaultPlans();
  const workouts = [
    log('2026-11-30', [['ex_bench', 'Développé couché', [[60, 10, true], [60, 9, true], [60, 8, true]]], ['ex_squat', 'Squat barre', [[100, 5, true], [100, 5, false], [null, null as unknown as number, false]]]]),
    log('2026-11-20', [['ex_bench', 'Développé couché', [[60, 10, true]]]]),
  ];
  it('compte 1 série par muscle principal et ½ par secondaire, sur la période', () => {
    const v = muscleVolume(workouts, plans, '2026-11-25', '2026-12-01');
    expect(v.chest).toBe(3);
    expect(v.triceps).toBe(1.5);
    expect(v.quads).toBe(2); // une série validée + une série avec reps saisies
    expect(v.hamstrings).toBe(1);
    expect(v.lats).toBe(0);
  });
  it('utilise les muscles personnalisés du plan pour le même exercice', () => {
    const p = createDefaultPlans();
    p.training.workouts[0].exercises[1].muscles = { primary: ['triceps'], secondary: [] };
    const v = muscleVolume(workouts, p, '2026-11-25', '2026-12-01');
    expect(v.triceps).toBe(3);
    expect(v.chest).toBe(0);
  });
  it('classe le volume par rapport au repère 10–20', () => {
    expect([0, 3, 7, 12, 25].map(volumeLevel)).toEqual(['none', 'low', 'moderate', 'target', 'high']);
  });
});

describe('alternatives', () => {
  it('propose des exercices des mêmes muscles, sans l’exercice lui-même', () => {
    const alts = findAlternatives({ name: 'Développé couché' });
    const names = alts.map((a) => a.name);
    expect(names).not.toContain('Développé couché');
    expect(names.slice(0, 4)).toEqual(expect.arrayContaining(['Chest press', 'Pompes']));
    expect(alts.every((a) => a.entry.primary.includes('chest') || a.entry.primary.includes('triceps') || a.entry.primary.includes('front_delts'))).toBe(true);
  });
  it('ne mélange pas cardio et musculation', () => {
    expect(findAlternatives({ name: 'Squat barre' }).some((a) => a.equip === 'cardio')).toBe(false);
    expect(findAlternatives({ name: 'Course à pied' }).every((a) => a.equip === 'cardio')).toBe(true);
  });
  it('ne propose rien pour un exercice sans muscles connus', () => {
    expect(findAlternatives({ name: 'Inconnu' })).toEqual([]);
  });
});

describe('échauffement et disques', () => {
  it('propose barre à vide puis paliers croissants', () => {
    expect(warmupSets(100, 20)).toEqual([
      { weight: 20, reps: 10, label: 'Barre à vide' },
      { weight: 40, reps: 8, label: '≈ 40 %' },
      { weight: 60, reps: 5, label: '≈ 60 %' },
      { weight: 80, reps: 3, label: '≈ 80 %' },
    ]);
  });
  it('allège l’échauffement pour les petites charges et sans barre', () => {
    expect(warmupSets(16, 0)).toEqual([
      { weight: 8, reps: 10, label: '≈ 50 %' },
      { weight: 12, reps: 5, label: '≈ 75 %' },
    ]);
  });
  it('calcule les disques par côté', () => {
    expect(platesPerSide(102.5, 20)).toEqual({ perSide: [25, 15, 1.25], achieved: 102.5, remainder: 0 });
    expect(platesPerSide(61, 20)).toMatchObject({ perSide: [20], achieved: 60, remainder: 1 });
    expect(platesPerSide(20, 20).perSide).toEqual([]);
  });
});

describe('records et régularité', () => {
  const workouts = [
    log('2026-11-02', [['b', 'Développé couché', [[60, 10, true], [62.5, 6, true]]]]),
    log('2026-11-16', [['b', 'Développé couché', [[62.5, 8, true]]], ['t', 'Tractions', [[null, 8, true]]]]),
    log('2026-11-30', [['t', 'Tractions', [[null, 10, true]]]]),
  ];
  it('trouve charge max, 1RM estimé et meilleures répétitions', () => {
    const [tractions, bench] = personalRecords(workouts);
    expect(bench.bestWeight).toEqual({ weight: 62.5, reps: 8, date: '2026-11-16' });
    expect(bench.best1RM).toEqual({ value: 80, date: '2026-11-02' }); // 60 × 10 → 80 > 62,5 × 8 → 79,2
    expect(bench.sessions).toBe(2);
    expect(tractions.bestWeight).toBeUndefined();
    expect(tractions.bestReps).toEqual({ reps: 10, weight: null, date: '2026-11-30' });
  });
  it('compte les semaines consécutives avec au moins une séance', () => {
    expect(weekStart('2026-12-02')).toBe('2026-11-30');
    expect(weeklyStreak(workouts, '2026-12-02')).toBe(1);
    const regular = [log('2026-11-17', [['b', 'x', [[1, 1, true]]]]), log('2026-11-24', [['b', 'x', [[1, 1, true]]]])];
    expect(weeklyStreak(regular, '2026-12-02')).toBe(2); // semaine en cours vide : la série n'est pas cassée
  });
  it('construit un mois commençant le lundi', () => {
    const g = monthGrid(2026, 11);
    expect(g.slice(0, 2)).toEqual([null, '2026-12-01']); // 1er décembre 2026 = mardi → 1 case vide (lundi)
    expect(g.length % 7).toBe(0);
  });
});
