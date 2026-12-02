import type { Logs, Plans, Session, Settings } from './types';

/**
 * Exemple prérempli : 1 séance type, 3 repas et 3 suppléments.
 * Tout est modifiable, remplaçable (import JSON) ou supprimable.
 */
export function createDefaultPlans(): Plans {
  return {
    training: {
      name: 'Cycle exemple — Full body',
      workouts: [
        {
          id: 'w_full_a',
          name: 'Séance A',
          focus: 'Full body — force & hypertrophie',
          exercises: [
            {
              id: 'ex_squat',
              name: 'Squat barre',
              sets: 3,
              repsMin: 6,
              repsMax: 8,
              restSec: 150,
              notes: 'Pieds largeur d’épaules, descendre sous la parallèle.',
            },
            {
              id: 'ex_bench',
              name: 'Développé couché',
              sets: 3,
              repsMin: 8,
              repsMax: 10,
              restSec: 120,
              notes: 'Omoplates serrées, banc plat.',
            },
            {
              id: 'ex_row',
              name: 'Rowing haltère',
              sets: 3,
              repsMin: 10,
              repsMax: 12,
              restSec: 90,
            },
            {
              id: 'ex_ohp',
              name: 'Développé militaire haltères',
              sets: 3,
              repsMin: 8,
              repsMax: 12,
              restSec: 90,
              notes: 'Banc incliné au cran 6 (dossier presque vertical).',
            },
            {
              id: 'ex_plank',
              name: 'Gainage planche (secondes)',
              sets: 3,
              repsMin: 30,
              repsMax: 60,
              restSec: 60,
            },
          ],
        },
      ],
      schedule: {
        0: null,
        1: 'w_full_a',
        2: null,
        3: 'w_full_a',
        4: null,
        5: 'w_full_a',
        6: null,
      },
    },
    diet: {
      meals: [
        {
          id: 'm_breakfast',
          name: 'Petit-déjeuner',
          time: '07:30',
          foods: "80 g flocons d'avoine, 250 ml lait, 1 banane, 3 œufs brouillés",
          calories: 750,
          protein: 40,
        },
        {
          id: 'm_lunch',
          name: 'Déjeuner',
          time: '12:30',
          foods: '150 g poulet, 100 g riz basmati (cru), légumes verts, 1 c. à s. huile d’olive',
          calories: 800,
          protein: 50,
        },
        {
          id: 'm_dinner',
          name: 'Dîner',
          time: '20:00',
          foods: '150 g saumon, 300 g patate douce, salade composée, 1 yaourt grec',
          calories: 850,
          protein: 50,
        },
      ],
    },
    supplements: [
      { id: 's_creatine', name: 'Créatine monohydrate', dosage: '5 g', timing: 'Au réveil' },
      { id: 's_whey', name: 'Whey protéine', dosage: '1 scoop (30 g)', timing: 'Après l’entraînement' },
      { id: 's_magnesium', name: 'Magnésium bisglycinate', dosage: '2 gélules', timing: 'Avant le coucher' },
    ],
    hydration: { goalMl: 2500 },
  };
}

export function createEmptyLogs(): Logs {
  return { workouts: [], daily: {}, body: [], reviews: [] };
}

export function createDefaultSettings(): Settings {
  return {
    theme: 'dark',
    timerSound: true,
    timerVibrate: true,
    autoRestTimer: true,
    barWeightKg: 20,
  };
}

export function createEmptySession(): Session {
  return { active: null };
}

/** Moments de prise proposés dans le formulaire des suppléments. */
export const SUPPLEMENT_TIMINGS = [
  'Au réveil',
  'Avec le petit-déjeuner',
  'Pré-entraînement',
  'Après l’entraînement',
  'Avec un repas',
  'Avant le coucher',
];
