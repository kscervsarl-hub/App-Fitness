import type { AIProfile, Equipment } from './ai';
import type { Exercise, TrainingPlan, Weekday, Workout } from './types';

/**
 * Programmes prêts à l'emploi (sans IA), construits avec des exercices de la
 * bibliothèque pour que l'avatar des muscles et la fiche technique fonctionnent.
 */
export interface ProgramTemplate {
  id: string;
  name: string;
  description: string;
  level: 'Débutant' | 'Débutant à intermédiaire' | 'Intermédiaire';
  daysPerWeek: number;
  equipment: Exclude<Equipment, 'custom'>;
  sessionMin: number;
  build(): TrainingPlan;
}

type Ex = [name: string, sets: number, repsMin: number, repsMax: number, restSec: number, notes?: string];

let counter = 0;
const ex = ([name, sets, repsMin, repsMax, restSec, notes]: Ex): Exercise => ({
  id: `ex_t${++counter}_${name.normalize('NFD').replace(/[^a-zA-Z]/g, '').slice(0, 12).toLowerCase()}`,
  name,
  sets,
  repsMin,
  repsMax,
  restSec,
  ...(notes ? { notes } : {}),
});

const workout = (id: string, name: string, focus: string, list: Ex[]): Workout => ({ id, name, focus, exercises: list.map(ex) });

const schedule = (days: Partial<Record<Weekday, string>>): Record<Weekday, string | null> => ({
  0: days[0] ?? null,
  1: days[1] ?? null,
  2: days[2] ?? null,
  3: days[3] ?? null,
  4: days[4] ?? null,
  5: days[5] ?? null,
  6: days[6] ?? null,
});

const PLANK: Ex = ['Gainage planche (secondes)', 3, 30, 60, 60];

export const PROGRAM_TEMPLATES: ProgramTemplate[] = [
  {
    id: 'fullbody-3-gym',
    name: 'Full body 3 jours',
    description: 'Le classique pour débuter en salle : tout le corps à chaque séance, en alternant deux séances A et B. Idéal pour apprendre les mouvements de base et progresser vite.',
    level: 'Débutant',
    daysPerWeek: 3,
    equipment: 'gym',
    sessionMin: 60,
    build: () => ({
      name: 'Full body 3 jours — débutant',
      workouts: [
        workout('fb_a', 'Full body A', 'Squat, développé couché, rowing', [
          ['Squat barre', 3, 6, 8, 150, 'Commencez léger pour maîtriser la technique.'],
          ['Développé couché', 3, 8, 10, 120],
          ['Rowing haltère', 3, 10, 12, 90],
          ['Développé militaire haltères', 3, 8, 12, 90],
          PLANK,
        ]),
        workout('fb_b', 'Full body B', 'Ischios, haut des pectoraux, dos', [
          ['Soulevé de terre roumain', 3, 8, 10, 150],
          ['Développé incliné haltères', 3, 8, 12, 120],
          ['Tirage vertical', 3, 10, 12, 90],
          ['Fentes haltères', 3, 10, 12, 90],
          ['Curl biceps haltères', 2, 10, 15, 60],
          ['Extension triceps poulie', 2, 10, 15, 60],
        ]),
      ],
      schedule: schedule({ 1: 'fb_a', 3: 'fb_b', 5: 'fb_a' }),
    }),
  },
  {
    id: 'upper-lower-4-gym',
    name: 'Haut / Bas 4 jours',
    description: 'Deux séances haut du corps et deux séances bas du corps par semaine. Plus de volume par muscle : idéal après quelques mois de full body.',
    level: 'Débutant à intermédiaire',
    daysPerWeek: 4,
    equipment: 'gym',
    sessionMin: 60,
    build: () => ({
      name: 'Haut / Bas 4 jours',
      workouts: [
        workout('ul_ha', 'Haut A', 'Force : pectoraux et dos', [
          ['Développé couché', 4, 6, 8, 150],
          ['Rowing haltère', 4, 8, 10, 120],
          ['Développé militaire haltères', 3, 8, 10, 90],
          ['Tirage vertical', 3, 10, 12, 90],
          ['Curl biceps haltères', 2, 10, 12, 60],
          ['Extension triceps poulie', 2, 10, 12, 60],
        ]),
        workout('ul_ba', 'Bas A', 'Squat et ischios', [
          ['Squat barre', 4, 6, 8, 180],
          ['Soulevé de terre roumain', 3, 8, 10, 150],
          ['Presse à cuisses', 3, 10, 12, 120],
          ['Leg curl', 3, 10, 12, 90],
          ['Extension des mollets', 3, 12, 15, 60],
          PLANK,
        ]),
        workout('ul_hb', 'Haut B', 'Volume : épaules et bras', [
          ['Développé incliné haltères', 4, 8, 10, 120],
          ['Rowing poulie', 3, 10, 12, 90],
          ['Élévations latérales', 3, 12, 15, 60],
          ['Face pull', 3, 12, 15, 60],
          ['Dips', 3, 8, 12, 90],
          ['Curl marteau', 2, 10, 12, 60],
        ]),
        workout('ul_bb', 'Bas B', 'Soulevé de terre et fessiers', [
          ['Soulevé de terre', 3, 5, 6, 180, 'Dos plat, barre collée aux jambes.'],
          ['Fentes haltères', 3, 10, 12, 90],
          ['Hip thrust', 3, 8, 12, 90],
          ['Leg extension', 3, 12, 15, 60],
          ['Extension des mollets', 3, 12, 15, 60],
          ['Relevé de jambes', 3, 10, 15, 60],
        ]),
      ],
      schedule: schedule({ 1: 'ul_ha', 2: 'ul_ba', 4: 'ul_hb', 5: 'ul_bb' }),
    }),
  },
  {
    id: 'ppl-3-gym',
    name: 'Push / Pull / Legs 3 jours',
    description: 'Poussée (pectoraux, épaules, triceps), tirage (dos, biceps) et jambes. Simple à organiser, chaque muscle travaillé une fois par semaine avec beaucoup de volume.',
    level: 'Débutant à intermédiaire',
    daysPerWeek: 3,
    equipment: 'gym',
    sessionMin: 60,
    build: () => ({
      name: 'Push / Pull / Legs 3 jours',
      workouts: [
        workout('ppl_push', 'Push', 'Pectoraux, épaules, triceps', [
          ['Développé couché', 4, 6, 10, 150],
          ['Développé militaire haltères', 3, 8, 12, 120],
          ['Développé incliné haltères', 3, 8, 12, 90],
          ['Élévations latérales', 3, 12, 15, 60],
          ['Extension triceps poulie', 3, 10, 15, 60],
        ]),
        workout('ppl_pull', 'Pull', 'Dos, arrière d’épaules, biceps', [
          ['Tirage vertical', 4, 8, 12, 120],
          ['Rowing haltère', 3, 8, 12, 90],
          ['Face pull', 3, 12, 15, 60],
          ['Curl biceps haltères', 3, 10, 12, 60],
          ['Curl marteau', 2, 10, 12, 60],
        ]),
        workout('ppl_legs', 'Legs', 'Quadriceps, ischios, mollets', [
          ['Squat barre', 4, 6, 10, 180],
          ['Soulevé de terre roumain', 3, 8, 10, 150],
          ['Presse à cuisses', 3, 10, 12, 120],
          ['Leg curl', 3, 10, 12, 90],
          ['Extension des mollets', 3, 12, 15, 60],
        ]),
      ],
      schedule: schedule({ 1: 'ppl_push', 3: 'ppl_pull', 5: 'ppl_legs' }),
    }),
  },
  {
    id: 'home-dumbbells-3',
    name: 'Maison haltères 3 jours',
    description: 'Avec une paire d’haltères (idéalement réglables) et un banc ou une chaise solide. Tout le corps, deux séances en alternance.',
    level: 'Débutant',
    daysPerWeek: 3,
    equipment: 'home_dumbbells',
    sessionMin: 45,
    build: () => ({
      name: 'Maison haltères 3 jours',
      workouts: [
        workout('hd_a', 'Maison A', 'Jambes, poussée, tirage', [
          ['Goblet squat', 3, 10, 15, 90],
          ['Pompes', 3, 8, 15, 90, 'Mains surélevées si c’est trop difficile.'],
          ['Rowing haltère', 3, 10, 12, 90],
          ['Développé militaire haltères', 3, 8, 12, 90],
          PLANK,
        ]),
        workout('hd_b', 'Maison B', 'Ischios, fessiers, bras', [
          ['Soulevé de terre roumain haltères', 3, 10, 12, 90],
          ['Fentes haltères', 3, 10, 12, 90],
          ['Développé couché haltères', 3, 8, 12, 90],
          ['Curl biceps haltères', 2, 10, 15, 60],
          ['Extension triceps haltère', 2, 10, 15, 60],
          ['Gainage latéral (secondes)', 2, 20, 40, 45],
        ]),
      ],
      schedule: schedule({ 1: 'hd_a', 3: 'hd_b', 5: 'hd_a' }),
    }),
  },
  {
    id: 'bodyweight-3',
    name: 'Poids du corps 3 jours',
    description: 'Sans matériel, partout. Pour démarrer en douceur, se remettre en forme ou s’entraîner en voyage. Augmentez les répétitions avant de passer aux variantes plus dures.',
    level: 'Débutant',
    daysPerWeek: 3,
    equipment: 'bodyweight',
    sessionMin: 35,
    build: () => ({
      name: 'Poids du corps 3 jours',
      workouts: [
        workout('bw_a', 'Poids du corps', 'Tout le corps', [
          ['Squat au poids du corps', 3, 12, 20, 60],
          ['Pompes', 3, 6, 15, 90, 'Sur les genoux pour commencer si besoin.'],
          ['Fentes', 3, 10, 12, 60],
          ['Pont fessier', 3, 12, 20, 60],
          ['Dips sur chaise', 3, 6, 12, 90],
          PLANK,
          ['Mountain climbers', 3, 20, 30, 45],
        ]),
      ],
      schedule: schedule({ 1: 'bw_a', 3: 'bw_a', 5: 'bw_a' }),
    }),
  },
];

/** Programme le plus adapté au profil (matériel, puis nombre de jours). */
export function recommendTemplate(p: Pick<AIProfile, 'daysPerWeek' | 'equipment' | 'level'>): ProgramTemplate {
  const equip = p.equipment === 'custom' ? 'gym' : p.equipment;
  const forEquip = PROGRAM_TEMPLATES.filter((t) => t.equipment === equip);
  if (equip !== 'gym') return forEquip[0];
  if (p.daysPerWeek >= 4) return PROGRAM_TEMPLATES.find((t) => t.id === 'upper-lower-4-gym')!;
  return p.level === 'beginner' ? PROGRAM_TEMPLATES[0] : PROGRAM_TEMPLATES.find((t) => t.id === 'ppl-3-gym')!;
}

export const EQUIPMENT_SHORT: Record<ProgramTemplate['equipment'], string> = {
  gym: 'Salle',
  home_dumbbells: 'Haltères',
  bodyweight: 'Sans matériel',
};
