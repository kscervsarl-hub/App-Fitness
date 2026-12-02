import type { MuscleId, MuscleTargets } from './types';
import { normalizeName } from './utils';

export const MUSCLE_IDS: MuscleId[] = [
  'chest',
  'front_delts',
  'side_delts',
  'rear_delts',
  'traps',
  'upper_back',
  'lats',
  'lower_back',
  'biceps',
  'triceps',
  'forearms',
  'abs',
  'obliques',
  'glutes',
  'quads',
  'hamstrings',
  'adductors',
  'calves',
];

export const MUSCLE_LABELS: Record<MuscleId, string> = {
  chest: 'Pectoraux',
  front_delts: 'Épaules (avant)',
  side_delts: 'Épaules (côtés)',
  rear_delts: 'Épaules (arrière)',
  traps: 'Trapèzes',
  upper_back: 'Haut du dos',
  lats: 'Dorsaux',
  lower_back: 'Lombaires',
  biceps: 'Biceps',
  triceps: 'Triceps',
  forearms: 'Avant-bras',
  abs: 'Abdominaux',
  obliques: 'Obliques',
  glutes: 'Fessiers',
  quads: 'Quadriceps',
  hamstrings: 'Ischio-jambiers',
  adductors: 'Adducteurs',
  calves: 'Mollets',
};

/** Noms acceptés à l'import (français, anglais, variantes) → identifiant. */
const ALIASES: Record<string, MuscleId> = {};
const add = (id: MuscleId, ...names: string[]) => names.forEach((n) => (ALIASES[normalizeName(n)] = id));
add('chest', 'chest', 'pecs', 'pectoraux', 'pectoral', 'poitrine', 'pectorals');
add('front_delts', 'front_delts', 'front delts', 'anterior deltoid', 'deltoides anterieurs', 'epaules avant', 'deltoide anterieur');
add('side_delts', 'side_delts', 'side delts', 'lateral deltoid', 'deltoides lateraux', 'epaules cotes', 'deltoide lateral', 'shoulders', 'epaules', 'deltoides');
add('rear_delts', 'rear_delts', 'rear delts', 'posterior deltoid', 'deltoides posterieurs', 'epaules arriere', 'deltoide posterieur');
add('traps', 'traps', 'trapezes', 'trapeze', 'trapezius');
add('upper_back', 'upper_back', 'upper back', 'haut du dos', 'rhomboides', 'rhomboids', 'mid back');
add('lats', 'lats', 'dorsaux', 'grand dorsal', 'latissimus', 'back', 'dos');
add('lower_back', 'lower_back', 'lower back', 'lombaires', 'erecteurs du rachis', 'erector spinae');
add('biceps', 'biceps');
add('triceps', 'triceps');
add('forearms', 'forearms', 'avant bras', 'avant-bras', 'grip');
add('abs', 'abs', 'abdominaux', 'abdos', 'core', 'sangle abdominale', 'rectus abdominis');
add('obliques', 'obliques', 'oblique');
add('glutes', 'glutes', 'fessiers', 'fessier', 'gluteus');
add('quads', 'quads', 'quadriceps', 'cuisses');
add('hamstrings', 'hamstrings', 'ischio jambiers', 'ischios', 'ischio');
add('adductors', 'adductors', 'adducteurs', 'adducteur');
add('calves', 'calves', 'mollets', 'mollet', 'calf');

export function parseMuscleId(name: string): MuscleId | undefined {
  return ALIASES[normalizeName(name)];
}

/** Union des muscles de plusieurs exercices (un muscle principal quelque part reste principal). */
export function mergeTargets(list: (MuscleTargets | null | undefined)[]): MuscleTargets {
  const primary = new Set<MuscleId>();
  const secondary = new Set<MuscleId>();
  for (const t of list) {
    t?.primary.forEach((m) => primary.add(m));
    t?.secondary.forEach((m) => secondary.add(m));
  }
  return { primary: MUSCLE_IDS.filter((m) => primary.has(m)), secondary: MUSCLE_IDS.filter((m) => secondary.has(m) && !primary.has(m)) };
}

export function describeTargets(t: MuscleTargets): string {
  const p = t.primary.map((m) => MUSCLE_LABELS[m].toLowerCase());
  const s = t.secondary.map((m) => MUSCLE_LABELS[m].toLowerCase());
  if (!p.length && !s.length) return 'Muscles non renseignés';
  return [p.length && `principaux : ${p.join(', ')}`, s.length && `secondaires : ${s.join(', ')}`].filter(Boolean).join(' ; ');
}
