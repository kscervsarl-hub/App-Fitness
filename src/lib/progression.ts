import { effectiveSets, type LastPerformance } from './history';
import type { Exercise } from './types';
import { formatNumber } from './utils';

export type SuggestionKind = 'increase' | 'reps' | 'hold' | 'bodyweight-max' | 'time';

export interface Suggestion {
  kind: SuggestionKind;
  /** Charge proposée (null = poids du corps). */
  weight: number | null;
  /** Répétitions (ou secondes) visées par série. */
  reps: number;
  message: string;
}

const kg = (w: number) => `${formatNumber(w, 2)} kg`;

/** Exercice chronométré (gainage…) : les « répétitions » sont des secondes. */
export function isTimed(ex: Pick<Exercise, 'name'>): boolean {
  return /seconde|\(s\)|\bsec\b|chrono/i.test(ex.name);
}

/** Palier d'augmentation : 1 kg pour les petites charges (haltères légers), 2,5 kg sinon. */
export function weightIncrement(weight: number): number {
  return weight < 20 ? 1 : 2.5;
}

/**
 * Surcharge progressive « double progression » :
 * on monte les répétitions dans la fourchette, puis la charge quand toutes
 * les séries prévues atteignent le haut de la fourchette.
 */
export function suggestProgression(ex: Exercise, last: LastPerformance | null): Suggestion | null {
  if (!last) return null;
  const sets = effectiveSets(last.sets).filter((s) => s.reps !== null);
  if (!sets.length) return null;
  const reps = sets.map((s) => s.reps!);

  if (isTimed(ex)) {
    const best = Math.max(...reps);
    const target = best >= ex.repsMax ? best + 5 : Math.min(ex.repsMax, best + 5);
    return { kind: 'time', weight: sets[0].weight, reps: target, message: `Visez ${target} s par série (dernière fois : ${best} s).` };
  }

  const weights = sets.map((s) => s.weight).filter((w): w is number => w !== null);
  // Poids du corps
  if (!weights.length) {
    const atMax = sets.length >= ex.sets && reps.every((r) => r >= ex.repsMax);
    if (atMax) {
      return {
        kind: 'bodyweight-max',
        weight: null,
        reps: ex.repsMax,
        message: `Haut de fourchette atteint partout : ajoutez du lest (≈ 2,5 kg) ou une variante plus difficile.`,
      };
    }
    const target = Math.min(ex.repsMax, Math.max(ex.repsMin, Math.min(...reps) + 1));
    return { kind: 'reps', weight: null, reps: target, message: `Visez ${target} répétitions par série.` };
  }

  const top = Math.max(...weights);
  const work = sets.filter((s) => s.weight === top);
  const workReps = work.map((s) => s.reps!);
  const allAtMax = work.length >= ex.sets && workReps.every((r) => r >= ex.repsMax);

  if (allAtMax) {
    const next = Math.round((top + weightIncrement(top)) * 4) / 4;
    return {
      kind: 'increase',
      weight: next,
      reps: ex.repsMin,
      message: `Toutes les séries à ${ex.repsMax} reps : passez à ${kg(next)} (visez ${ex.repsMin} reps et plus).`,
    };
  }
  if (workReps.some((r) => r < ex.repsMin)) {
    return {
      kind: 'hold',
      weight: top,
      reps: ex.repsMin,
      message: `Restez à ${kg(top)} et visez ${ex.repsMin} reps sur chaque série avant d'augmenter.`,
    };
  }
  const target = Math.min(ex.repsMax, Math.min(...workReps) + 1);
  return {
    kind: 'reps',
    weight: top,
    reps: target,
    message: `Même charge (${kg(top)}), visez ${target} reps par série.`,
  };
}
