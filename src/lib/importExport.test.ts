import { describe, expect, it } from 'vitest';
import { createDefaultPlans, createDefaultSettings } from './defaults';
import { buildBackupExport, buildPlanExport, detectImportMode, parseImport, stringify } from './importExport';
import type { Logs } from './types';

const sampleLogs: Logs = {
  activities: [
    { id: 'act1', date: '2026-11-21', type: 'run', durationMin: 30, distanceKm: 5, intensity: 2, calories: 300, caloriesEstimated: true, createdAt: '2026-11-21T08:00:00.000Z' },
  ],
  workouts: [
    {
      id: 'log1',
      date: '2026-11-20',
      completedAt: '2026-11-20T18:00:00.000Z',
      workoutId: 'w_full_a',
      workoutName: 'Séance A',
      exercises: [{ exerciseId: 'ex_bench', name: 'Développé couché', sets: [{ weight: 60, reps: 10, done: true }] }],
    },
  ],
  daily: {
    '2026-11-20': {
      date: '2026-11-20',
      meals: { m_lunch: { done: true, name: 'Déjeuner' } },
      supplements: {},
      waterMl: 1500,
      mealsPlanned: 3,
      supplementsPlanned: 3,
      waterGoalMl: 2500,
      note: 'Bonne forme',
    },
  },
  body: [{ id: 'b1', date: '2026-11-20', weight: 80.5 }],
  reviews: [],
  habits: {},
};

describe('export / import aller-retour', () => {
  it('réimporte un plan exporté à l’identique', () => {
    const plans = createDefaultPlans();
    const r = parseImport(stringify(buildPlanExport(plans)), 'plans');
    expect(r.ok).toBe(true);
    if (r.ok && r.mode === 'plans') {
      expect(r.plans).toEqual(JSON.parse(JSON.stringify(plans)));
      expect(r.warnings).toEqual([]);
    }
  });

  it('restaure une sauvegarde complète', () => {
    const plans = createDefaultPlans();
    const json = stringify(buildBackupExport(plans, sampleLogs, createDefaultSettings()));
    expect(detectImportMode(json)).toBe('backup');
    const r = parseImport(json, 'backup');
    expect(r.ok).toBe(true);
    if (r.ok && r.mode === 'backup') {
      expect(r.logs).toEqual(sampleLogs);
      expect(r.plans.training.workouts).toHaveLength(1);
    }
  });

  it('n’importe que les plans depuis une sauvegarde en mode « plans »', () => {
    const json = stringify(buildBackupExport(createDefaultPlans(), sampleLogs, createDefaultSettings()));
    const r = parseImport(json, 'plans');
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.warnings.join(' ')).toMatch(/seuls les plans/);
  });

  it('refuse un fichier de plan en mode restauration complète', () => {
    const r = parseImport(stringify(buildPlanExport(createDefaultPlans())), 'backup');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors[0]).toMatch(/uniquement les plans/);
  });
});

describe('import partiel et tolérant (JSON généré par une IA)', () => {
  it('accepte une seule section et des formats alternatifs', () => {
    const json = `\`\`\`json
{
  "training": {
    "name": "Bloc force",
    "workouts": [
      { "id": "push", "name": "Push", "exercises": [
        { "name": "Développé couché", "sets": "4", "reps": "5-8", "rest": "2 min 30" },
        { "name": "Dips", "sets": 3, "reps": 10, "restSec": 90 }
      ]},
      { "name": "Pull", "exercises": [{ "name": "Tractions", "sets": 4, "repsMin": 6, "repsMax": 10, "rest": "90s" }] }
    ],
    "schedule": { "lundi": "push", "mercredi": "Pull", "vendredi": "repos" }
  }
}
\`\`\``;
    const r = parseImport(json, 'plans');
    expect(r.ok).toBe(true);
    if (!r.ok || r.mode !== 'plans') return;
    expect(Object.keys(r.plans)).toEqual(['training']);
    const [push, pull] = r.plans.training!.workouts;
    expect(push.exercises[0]).toMatchObject({ sets: 4, repsMin: 5, repsMax: 8, restSec: 150 });
    expect(push.exercises[1]).toMatchObject({ repsMin: 10, repsMax: 10, restSec: 90 });
    expect(pull.exercises[0].restSec).toBe(90);
    expect(r.plans.training!.schedule[1]).toBe('push');
    expect(r.plans.training!.schedule[3]).toBe(pull.id);
    expect(r.plans.training!.schedule[5]).toBeNull();
  });

  it('accepte diet en tableau et suppléments avec alias', () => {
    const r = parseImport(
      JSON.stringify({
        diet: [{ name: 'Collation', aliments: ['1 pomme', '30 g amandes'], kcal: '250' }],
        supplements: [{ nom: 'Vitamine D', dose: '2000 UI', moment: 'Au réveil' }],
        hydration: 3000,
      }),
      'plans',
    );
    expect(r.ok).toBe(true);
    if (!r.ok || r.mode !== 'plans') return;
    expect(r.plans.diet!.meals[0]).toMatchObject({ name: 'Collation', foods: '1 pomme, 30 g amandes', calories: 250 });
    expect(r.plans.supplements![0]).toMatchObject({ name: 'Vitamine D', dosage: '2000 UI', timing: 'Au réveil' });
    expect(r.plans.hydration).toEqual({ goalMl: 3000 });
  });
});

describe('messages d’erreur explicites', () => {
  it('signale un JSON mal formaté avec sa position', () => {
    const r = parseImport('{\n  "training": {\n    "name": "x",\n  }\n}', 'plans');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors[0]).toMatch(/JSON mal formaté/);
  });

  it('indique le chemin exact du champ invalide', () => {
    const r = parseImport(JSON.stringify({ training: { workouts: [{ name: 'A', exercises: [{ name: '', sets: 'beaucoup', reps: 8 }] }] } }), 'plans');
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.errors.some((e) => e.startsWith('training.workouts[0].exercises[0]') && e.includes('name'))).toBe(true);
      expect(r.errors.some((e) => e.includes('sets'))).toBe(true);
    }
  });

  it('refuse un objet sans section reconnue', () => {
    const r = parseImport('{"foo": 1}', 'plans');
    expect(r.ok).toBe(false);
  });

  it('refuse une sauvegarde sans historique', () => {
    const r = parseImport(JSON.stringify({ type: 'fittrack-backup', plans: createDefaultPlans() }), 'backup');
    expect(r.ok).toBe(false);
  });
});

describe('nouvelles données (macros, aliments, mesures, bilans, photos)', () => {
  it('importe objectifs et macros des repas', () => {
    const r = parseImport(JSON.stringify({ diet: { targets: { calories: 2800, protein: 170, glucides: 320, lipides: 80 }, meals: [{ name: 'Déjeuner', calories: 800, protein: 50, carbs: 90, fat: 20 }] } }), 'plans');
    expect(r.ok).toBe(true);
    if (r.ok && r.mode === 'plans') {
      expect(r.plans.diet!.targets).toEqual({ calories: 2800, protein: 170, carbs: 320, fat: 80 });
      expect(r.plans.diet!.meals[0]).toMatchObject({ carbs: 90, fat: 20 });
    }
  });

  it('restaure aliments, nouvelles mesures, bilans et photos', () => {
    const logs: Logs = {
      ...sampleLogs,
      daily: {
        '2026-11-20': {
          ...sampleLogs.daily['2026-11-20'],
          meals: { m_lunch: { done: true, name: 'Déjeuner', calories: 800, protein: 50 } },
          foods: [{ id: 'f1', name: 'Skyr', source: 'barcode', barcode: '3033490004743', grams: 150, calories: 90, protein: 15, carbs: 6, fat: 0.3, per100: { calories: 60, protein: 10, carbs: 4, fat: 0.2 }, addedAt: '2026-11-20T10:00:00.000Z' }],
        },
      },
      body: [{ id: 'b1', date: '2026-11-20', weight: 80.5, calf: 38, neck: 39.5, shoulders: 120, hips: 98, forearm: 31 }],
      reviews: [{ id: 'r1', createdAt: '2026-11-21T08:00:00.000Z', periodStart: '2026-11-14', periodEnd: '2026-11-20', model: 'claude-sonnet-5-5', summary: 'Bonne semaine.', positives: ['Régularité'], improvements: ['Sommeil'], recommendations: ['Coucher 23 h'], costUsd: 0.03 }],
    };
    const photos = [{ id: 'p1', date: '2026-11-20', pose: 'front' as const, dataUrl: 'data:image/jpeg;base64,AAAA' }];
    const r = parseImport(stringify(buildBackupExport(createDefaultPlans(), logs, createDefaultSettings(), photos)), 'backup');
    expect(r.ok).toBe(true);
    if (r.ok && r.mode === 'backup') {
      expect(r.logs).toEqual(logs);
      expect(r.photos).toEqual(photos);
    }
  });

  it('accepte une ancienne sauvegarde sans bilans ni photos', () => {
    const old = { type: 'fittrack-backup', version: 1, plans: createDefaultPlans(), logs: { workouts: [], daily: {}, body: [] } };
    const r = parseImport(JSON.stringify(old), 'backup');
    expect(r.ok).toBe(true);
    if (r.ok && r.mode === 'backup') {
      expect(r.logs.reviews).toEqual([]);
      expect(r.photos).toBeUndefined();
    }
  });
});

describe('habitudes', () => {
  it('importe des habitudes en section de plan et restaure leurs valeurs et le sommeil', () => {
    const r = parseImport(JSON.stringify({ habits: [{ name: 'Lecture', emoji: '📖', kind: 'duration', target: 15, timesPerWeek: 5 }, { nom: 'Pas d’alcool' }] }), 'plans');
    expect(r.ok).toBe(true);
    if (r.ok && r.mode === 'plans') {
      expect(r.plans.habits).toHaveLength(2);
      expect(r.plans.habits![0]).toMatchObject({ name: 'Lecture', kind: 'duration', target: 15, timesPerWeek: 5 });
      expect(r.plans.habits![1]).toMatchObject({ name: 'Pas d’alcool', kind: 'check', target: 1, timesPerWeek: 7, emoji: '✅' });
    }
    const logs: Logs = {
      ...sampleLogs,
      daily: { '2026-11-20': { ...sampleLogs.daily['2026-11-20'], bedTime: '23:15', wakeTime: '07:00', mood: 4, stress: 2 } },
      habits: { '2026-11-20': { h_walk: 35, h_stretch: 1 } },
    };
    const b = parseImport(stringify(buildBackupExport(createDefaultPlans(), logs, createDefaultSettings())), 'backup');
    expect(b.ok && b.mode === 'backup' && b.logs).toEqual(logs);
  });
});
