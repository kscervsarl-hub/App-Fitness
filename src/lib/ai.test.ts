import { describe, expect, it } from 'vitest';
import { buildUserPrompt, defaultProfile, estimateCostUsd, estimateMaintenanceKcal, extractJsonText, parseGeneration, formatUsd } from './ai';
import { createDefaultPlans, createEmptyLogs } from './defaults';
import type { Logs } from './types';

const logs: Logs = {
  ...createEmptyLogs(),
  workouts: [
    {
      id: 'l1',
      date: '2026-11-27',
      completedAt: '2026-11-27T18:00:00.000Z',
      workoutId: 'w_full_a',
      workoutName: 'Séance A',
      exercises: [{ exerciseId: 'ex_squat', name: 'Squat barre', sets: [{ weight: 100, reps: 8, done: true }, { weight: 100, reps: 8, done: true }] }],
    },
  ],
  body: [{ id: 'b', date: '2026-11-28', weight: 81.5 }],
};

describe('coûts', () => {
  it('calcule le coût selon le modèle (tarifs par million de tokens)', () => {
    expect(estimateCostUsd('claude-sonnet-5-5', 2000, 4000)).toBeCloseTo(0.044, 5);
    expect(estimateCostUsd('claude-haiku-5-5', 2000, 4000)).toBeCloseTo(0.0022, 5);
    expect(estimateCostUsd('claude-opus-5-5', 2000, 4000)).toBeCloseTo(0.088, 5);
  });
  it('formate les montants en dollars', () => {
    expect(formatUsd(0)).toBe('< 0,001 $');
    expect(formatUsd(0.044)).toBe('0,044 $');
    expect(formatUsd(1.234)).toBe('1,23 $');
  });
});

describe('maintien calorique', () => {
  it('est nul sans âge, taille et poids', () => {
    expect(estimateMaintenanceKcal(defaultProfile())).toBeNull();
  });
  it('applique Mifflin-St Jeor et un facteur selon les séances', () => {
    const p = { ...defaultProfile(), age: '30', heightCm: '180', weightKg: '80', sex: 'male' as const, daysPerWeek: 4 };
    // BMR = 800 + 1125 - 150 + 5 = 1780 ; × 1,5 = 2670
    expect(estimateMaintenanceKcal(p)).toBe(2670);
  });
});

describe('buildUserPrompt', () => {
  const base = { profile: { ...defaultProfile(), weightKg: '80' }, plans: createDefaultPlans(), logs, extra: '' };

  it('ne parle que des sections demandées', () => {
    const p = buildUserPrompt({ ...base, sections: ['diet', 'hydration'], useCurrent: true });
    expect(p).toContain('## Nutrition');
    expect(p).not.toContain('## Entraînement');
    expect(p).not.toContain('Programme actuel');
  });

  it('joint le programme actuel et les dernières charges pour faire progresser', () => {
    const p = buildUserPrompt({ ...base, sections: ['training'], useCurrent: true });
    expect(p).toContain('Programme actuel');
    expect(p).toContain('Squat barre');
    expect(p).toMatch(/dernière fois : 2 séries? .*100 kg|dernière fois : 2×8 à 100 kg/);
  });

  it('peut repartir de zéro', () => {
    const p = buildUserPrompt({ ...base, sections: ['training'], useCurrent: false });
    expect(p).not.toContain('Programme actuel');
  });

  it('utilise la cible calorique imposée, sinon le maintien estimé', () => {
    const withTarget = buildUserPrompt({ ...base, sections: ['diet'], useCurrent: false, profile: { ...base.profile, calorieTarget: '2800' } });
    expect(withTarget).toContain('Cible calorique imposée : 2800');
    const withEstimate = buildUserPrompt({ ...base, sections: ['diet'], useCurrent: false, profile: { ...base.profile, age: '30', heightCm: '180', sex: 'male' } });
    expect(withEstimate).toContain('Maintien estimé');
  });

  it('ne divulgue jamais de clé API', () => {
    expect(buildUserPrompt({ ...base, sections: ['training'], useCurrent: true })).not.toMatch(/sk-ant/);
  });
});

const goodJson = {
  type: 'fittrack-plan',
  version: 1,
  explanation: 'Un split simple sur 3 jours.',
  plans: {
    training: {
      name: 'Cycle IA',
      workouts: [{ id: 'a', name: 'A', exercises: [{ id: 'sq', name: 'Squat barre', sets: 4, repsMin: 5, repsMax: 6, restSec: 180 }] }],
      schedule: { '1': 'a', '3': 'a', '5': 'a' },
    },
    diet: { meals: [{ id: 'm1', name: 'Petit-déjeuner', foods: 'Œufs, pain', calories: 600, protein: 35 }] },
  },
};

describe('lecture de la réponse IA', () => {
  it('extrait le JSON entouré de texte ou de blocs de code', () => {
    const raw = 'Voici votre plan :\n```json\n' + JSON.stringify(goodJson) + '\n```\nBonne séance !';
    expect(JSON.parse(extractJsonText(raw)).type).toBe('fittrack-plan');
  });

  it('valide, normalise et garde l’explication', () => {
    const r = parseGeneration(JSON.stringify(goodJson), ['training', 'diet']);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.explanation).toBe('Un split simple sur 3 jours.');
      expect(r.plans.training?.schedule[1]).toBe('a');
      expect(r.plans.diet?.meals[0].calories).toBe(600);
    }
  });

  it('ignore les sections non demandées', () => {
    const r = parseGeneration(JSON.stringify(goodJson), ['training']);
    expect(r.ok && Object.keys(r.plans)).toEqual(['training']);
  });

  it('signale une section demandée mais absente', () => {
    const r = parseGeneration(JSON.stringify({ plans: { diet: goodJson.plans.diet } }), ['training']);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors[0]).toMatch(/n'a pas fourni/);
  });

  it('rejette une réponse tronquée ou invalide avec un message clair', () => {
    const r = parseGeneration('{"plans": {"training": {"workouts": [', ['training']);
    expect(r.ok).toBe(false);
  });
});
