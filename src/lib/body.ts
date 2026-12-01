import type { BodyMetricKey } from './types';

export interface BodyMetricDef {
  key: BodyMetricKey;
  label: string;
  short: string;
  unit: string;
  /** Sens souhaité de l'évolution (pour colorer les variations), si pertinent. */
  goodWhen?: 'up' | 'down';
}

/** Toutes les mesures corporelles suivies, dans l'ordre d'affichage. */
export const BODY_METRICS: BodyMetricDef[] = [
  { key: 'weight', label: 'Poids', short: 'Poids', unit: 'kg' },
  { key: 'bodyFat', label: 'Masse grasse', short: 'MG', unit: '%', goodWhen: 'down' },
  { key: 'waist', label: 'Tour de taille', short: 'Taille', unit: 'cm', goodWhen: 'down' },
  { key: 'hips', label: 'Hanches', short: 'Hanches', unit: 'cm' },
  { key: 'chest', label: 'Poitrine', short: 'Poitr.', unit: 'cm', goodWhen: 'up' },
  { key: 'shoulders', label: 'Épaules', short: 'Épaules', unit: 'cm', goodWhen: 'up' },
  { key: 'neck', label: 'Cou', short: 'Cou', unit: 'cm' },
  { key: 'arm', label: 'Bras', short: 'Bras', unit: 'cm', goodWhen: 'up' },
  { key: 'forearm', label: 'Avant-bras', short: 'Av.-bras', unit: 'cm', goodWhen: 'up' },
  { key: 'thigh', label: 'Cuisse', short: 'Cuisse', unit: 'cm', goodWhen: 'up' },
  { key: 'calf', label: 'Mollet', short: 'Mollet', unit: 'cm', goodWhen: 'up' },
];

export const BODY_METRIC_KEYS = BODY_METRICS.map((m) => m.key);

export function bodyMetric(key: BodyMetricKey): BodyMetricDef {
  return BODY_METRICS.find((m) => m.key === key)!;
}
