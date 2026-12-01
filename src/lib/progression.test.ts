import { describe, expect, it } from 'vitest';
import { suggestProgression } from './progression';
import type { Exercise, SetLog } from './types';

const ex = (over: Partial<Exercise> = {}): Exercise => ({ id: 'e', name: 'Développé couché', sets: 3, repsMin: 8, repsMax: 10, restSec: 120, ...over });
const last = (sets: [number | null, number][]) => ({
  date: '2026-11-28',
  workoutName: 'A',
  sets: sets.map(([weight, reps]): SetLog => ({ weight, reps, done: true })),
});

describe('suggestProgression', () => {
  it('ne propose rien sans historique', () => {
    expect(suggestProgression(ex(), null)).toBeNull();
  });

  it('augmente la charge quand toutes les séries atteignent le haut de la fourchette', () => {
    const s = suggestProgression(ex(), last([[60, 10], [60, 10], [60, 11]]))!;
    expect(s.kind).toBe('increase');
    expect(s.weight).toBe(62.5);
    expect(s.reps).toBe(8);
  });

  it('utilise un petit palier pour les charges légères', () => {
    expect(suggestProgression(ex(), last([[12, 10], [12, 10], [12, 10]]))!.weight).toBe(13);
  });

  it('ajoute une répétition tant que la fourchette n’est pas remplie', () => {
    const s = suggestProgression(ex(), last([[60, 10], [60, 9], [60, 8]]))!;
    expect(s).toMatchObject({ kind: 'reps', weight: 60, reps: 9 });
  });

  it('n’augmente pas si toutes les séries prévues n’ont pas été faites', () => {
    expect(suggestProgression(ex(), last([[60, 10], [60, 10]]))!.kind).toBe('reps');
  });

  it('consolide quand une série est sous le bas de la fourchette', () => {
    expect(suggestProgression(ex(), last([[60, 9], [60, 7], [60, 6]]))).toMatchObject({ kind: 'hold', weight: 60, reps: 8 });
  });

  it('se base sur les séries de travail (charge la plus lourde)', () => {
    expect(suggestProgression(ex(), last([[40, 12], [60, 10], [60, 10], [60, 10]]))!.weight).toBe(62.5);
  });

  it('gère le poids du corps', () => {
    expect(suggestProgression(ex({ name: 'Tractions' }), last([[null, 6], [null, 5], [null, 5]]))).toMatchObject({ kind: 'reps', weight: null, reps: 8 });
    expect(suggestProgression(ex({ name: 'Tractions' }), last([[null, 10], [null, 10], [null, 10]]))!.kind).toBe('bodyweight-max');
  });

  it('gère les exercices chronométrés', () => {
    const s = suggestProgression(ex({ name: 'Gainage planche (secondes)', repsMin: 30, repsMax: 60 }), last([[null, 45], [null, 40]]))!;
    expect(s).toMatchObject({ kind: 'time', reps: 50 });
  });
});
