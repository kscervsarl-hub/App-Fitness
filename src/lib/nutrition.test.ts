import { describe, expect, it } from 'vitest';
import { createDefaultPlans } from './defaults';
import { calorieHistory, dayTotals, kcalFromMacros, recentFoods, resolveTargets, scaleMacros } from './nutrition';
import type { DailyLog } from './types';

const day = (over: Partial<DailyLog> = {}): DailyLog => ({
  date: '2026-12-01',
  meals: {},
  supplements: {},
  waterMl: 0,
  mealsPlanned: 3,
  supplementsPlanned: 3,
  waterGoalMl: 2500,
  note: '',
  ...over,
});

describe('nutrition', () => {
  it('met les valeurs pour 100 g à l’échelle de la portion', () => {
    expect(scaleMacros({ calories: 370, protein: 13.5, carbs: 58.7, fat: 7 }, 80)).toEqual({ calories: 296, protein: 10.8, carbs: 47, fat: 5.6 });
  });

  it('additionne repas du plan cochés et aliments ajoutés', () => {
    const d = day({
      meals: { a: { done: true, name: 'A', calories: 700, protein: 40 }, b: { done: false, name: 'B', calories: 900, protein: 50 } },
      foods: [{ id: 'f', name: 'Yaourt', source: 'barcode', calories: 120, protein: 10, carbs: 5, fat: 3, addedAt: '2026-12-01T10:00:00Z' }],
    });
    const t = dayTotals(d);
    expect(t.calories).toBe(820);
    expect(t.protein).toBe(50);
    expect(t.fromMeals.calories).toBe(700);
    expect(t.fromFoods.calories).toBe(120);
    expect(t.entries).toBe(2);
  });

  it('déduit les objectifs des repas du plan si aucun n’est saisi', () => {
    const plans = createDefaultPlans();
    const r = resolveTargets(plans);
    expect(r.derived).toBe(true);
    expect(r.calories).toBe(2400);
    expect(r.protein).toBe(140);
    plans.diet.targets = { calories: 2800, protein: 170 };
    expect(resolveTargets(plans)).toEqual({ calories: 2800, protein: 170, derived: false });
  });

  it('liste les aliments récents sans doublon ni photo', () => {
    const f = (id: string, name: string, at: string, source: 'barcode' | 'photo' = 'barcode', barcode?: string) => ({ id, name, source, calories: 1, protein: 1, addedAt: at, barcode });
    const daily = {
      '2026-11-30': day({ date: '2026-11-30', foods: [f('1', 'Skyr', '2026-11-30T08:00:00Z', 'barcode', '123'), f('2', 'Assiette', '2026-11-30T12:00:00Z', 'photo')] }),
      '2026-12-01': day({ foods: [f('3', 'Skyr nature', '2026-12-01T08:00:00Z', 'barcode', '123'), f('4', 'Banane', '2026-12-01T09:00:00Z')] }),
    };
    expect(recentFoods(daily).map((x) => x.id)).toEqual(['4', '3']);
  });

  it('produit un historique avec null les jours sans saisie', () => {
    const daily = { '2026-12-01': day({ meals: { a: { done: true, name: 'A', calories: 500, protein: 30 } } }) };
    expect(calorieHistory(daily, '2026-12-01', 2)).toEqual([
      { date: '2026-11-30', calories: null, protein: null },
      { date: '2026-12-01', calories: 500, protein: 30 },
    ]);
  });

  it('recalcule les kcal depuis les macros', () => {
    expect(kcalFromMacros(30, 50, 10)).toBe(410);
  });
});
