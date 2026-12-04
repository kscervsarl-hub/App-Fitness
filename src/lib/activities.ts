import type { ActivityLog, ActivityType, BodyMeasurement, Intensity, ISODate } from './types';
import { formatNumber } from './utils';

export interface ActivityTypeInfo {
  id: ActivityType;
  label: string;
  emoji: string;
  /** Équivalents métaboliques (MET) pour léger, modéré, intense. */
  met: [number, number, number];
  /** La distance a du sens (course, vélo…). */
  distance: boolean;
  /** Affichage de l'allure : min/km, km/h ou min/100 m. */
  pace?: 'perKm' | 'speed' | 'per100m';
}

/** Valeurs MET d'après le Compendium of Physical Activities (arrondies). */
export const ACTIVITY_TYPES: ActivityTypeInfo[] = [
  { id: 'run', label: 'Course', emoji: '🏃', met: [7, 9.8, 11.8], distance: true, pace: 'perKm' },
  { id: 'walk', label: 'Marche', emoji: '🚶', met: [2.8, 3.5, 5], distance: true, pace: 'perKm' },
  { id: 'hike', label: 'Randonnée', emoji: '🥾', met: [5.3, 6, 7.8], distance: true, pace: 'perKm' },
  { id: 'bike', label: 'Vélo', emoji: '🚴', met: [4, 6.8, 10], distance: true, pace: 'speed' },
  { id: 'swim', label: 'Natation', emoji: '🏊', met: [5.8, 8.3, 10], distance: true, pace: 'per100m' },
  { id: 'rowing', label: 'Rameur', emoji: '🚣', met: [4.8, 7, 8.5], distance: true, pace: 'speed' },
  { id: 'elliptical', label: 'Elliptique', emoji: '⚙️', met: [4, 5, 7], distance: false },
  { id: 'hiit', label: 'HIIT / circuit', emoji: '🔥', met: [6, 8, 10], distance: false },
  { id: 'sport', label: 'Sport collectif / raquette', emoji: '⚽', met: [4.5, 7, 9], distance: false },
  { id: 'yoga', label: 'Yoga / mobilité', emoji: '🧘', met: [2.3, 3, 4], distance: false },
  { id: 'other', label: 'Autre', emoji: '✨', met: [3.5, 5, 7], distance: false },
];

export const ACTIVITY_TYPE_IDS: ActivityType[] = ACTIVITY_TYPES.map((t) => t.id);

export const INTENSITY_LABELS: Record<Intensity, string> = { 1: 'Léger', 2: 'Modéré', 3: 'Intense' };
export const INTENSITY_HINTS: Record<Intensity, string> = {
  1: 'On parle sans effort',
  2: 'On parle, mais pas chanter',
  3: 'Difficile de parler',
};

export function activityInfo(type: ActivityType): ActivityTypeInfo {
  return ACTIVITY_TYPES.find((t) => t.id === type) ?? ACTIVITY_TYPES[ACTIVITY_TYPES.length - 1];
}

export function activityLabel(a: Pick<ActivityLog, 'type' | 'name'>): string {
  return a.name?.trim() || activityInfo(a.type).label;
}

/** Poids utilisé pour estimer les calories : dernière pesée, sinon 70 kg. */
export const DEFAULT_WEIGHT_KG = 70;
export function latestWeight(body: BodyMeasurement[]): number | undefined {
  for (let i = body.length - 1; i >= 0; i--) if (body[i].weight) return body[i].weight;
  return undefined;
}

/**
 * MET de l'activité. Pour la course et la marche avec une distance, on utilise
 * les équations de l'ACSM (plus précises que l'intensité ressentie).
 */
export function activityMet(a: Pick<ActivityLog, 'type' | 'intensity' | 'durationMin' | 'distanceKm'>): number {
  const info = activityInfo(a.type);
  if (a.distanceKm && a.durationMin > 0 && (a.type === 'run' || a.type === 'walk')) {
    const mPerMin = (a.distanceKm * 1000) / a.durationMin;
    const plausible = a.type === 'run' ? mPerMin >= 100 && mPerMin <= 400 : mPerMin >= 40 && mPerMin <= 130;
    if (plausible) return ((a.type === 'run' ? 0.2 : 0.1) * mPerMin + 3.5) / 3.5;
  }
  return info.met[a.intensity - 1];
}

/** Calories dépensées ≈ MET × poids (kg) × durée (h). */
export function estimateCalories(a: Pick<ActivityLog, 'type' | 'intensity' | 'durationMin' | 'distanceKm'>, weightKg: number): number {
  if (!(a.durationMin > 0) || !(weightKg > 0)) return 0;
  return Math.round(activityMet(a) * weightKg * (a.durationMin / 60));
}

/** Allure lisible : 5'30"/km, 24,5 km/h ou 2'05"/100 m. */
export function formatPace(a: Pick<ActivityLog, 'type' | 'durationMin' | 'distanceKm'>): string | null {
  const info = activityInfo(a.type);
  if (!info.pace || !a.distanceKm || !(a.durationMin > 0)) return null;
  const mmss = (min: number) => {
    const total = Math.round(min * 60);
    return `${Math.floor(total / 60)}'${String(total % 60).padStart(2, '0')}"`;
  };
  if (info.pace === 'speed') return `${formatNumber(a.distanceKm / (a.durationMin / 60))} km/h`;
  if (info.pace === 'per100m') return `${mmss(a.durationMin / (a.distanceKm * 10))}/100 m`;
  return `${mmss(a.durationMin / a.distanceKm)}/km`;
}

/** Recommandation OMS : 150 min d'activité modérée par semaine (une minute intense compte double). */
export const WEEKLY_ACTIVE_TARGET = 150;

export interface ActivitySummary {
  count: number;
  minutes: number;
  /** Minutes au sens de l'OMS : modéré ×1, intense ×2 (léger non compté). */
  activeMinutes: number;
  distanceKm: number;
  calories: number;
}

export function summarizeActivities(list: ActivityLog[], start: ISODate, end: ISODate): ActivitySummary {
  const out: ActivitySummary = { count: 0, minutes: 0, activeMinutes: 0, distanceKm: 0, calories: 0 };
  for (const a of list) {
    if (a.date < start || a.date > end) continue;
    out.count++;
    out.minutes += a.durationMin;
    out.activeMinutes += a.intensity === 3 ? a.durationMin * 2 : a.intensity === 2 ? a.durationMin : 0;
    out.distanceKm += a.distanceKm ?? 0;
    out.calories += a.calories ?? 0;
  }
  out.distanceKm = Math.round(out.distanceKm * 10) / 10;
  return out;
}

/** Ligne de résumé d'une activité : « 30 min · 5 km · 5'59"/km · 320 kcal ». */
export function activityDetail(a: ActivityLog): string {
  return [
    `${a.durationMin} min`,
    a.distanceKm ? `${formatNumber(a.distanceKm, 2)} km` : '',
    formatPace(a) ?? '',
    a.avgHr ? `${a.avgHr} bpm` : '',
    a.calories ? `${a.caloriesEstimated ? '≈ ' : ''}${formatNumber(a.calories)} kcal` : '',
  ]
    .filter(Boolean)
    .join(' · ');
}
