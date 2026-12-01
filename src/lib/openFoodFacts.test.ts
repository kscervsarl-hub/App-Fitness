import { describe, expect, it } from 'vitest';
import { isValidBarcode, parseOFFProduct } from './openFoodFacts';

describe('Open Food Facts', () => {
  it('lit un produit complet (valeurs pour 100 g, portion, marque)', () => {
    const p = parseOFFProduct('3033490004743', {
      status: 1,
      product: {
        product_name: 'Skyr',
        product_name_fr: 'Skyr nature',
        brands: 'Siggi’s, Danone',
        serving_quantity: '150',
        nutriments: { 'energy-kcal_100g': 63, proteins_100g: 10.5, carbohydrates_100g: 4.2, fat_100g: 0.2 },
      },
    })!;
    expect(p).toMatchObject({ name: 'Skyr nature', brand: 'Siggi’s', servingG: 150, incomplete: false, per100: { calories: 63, protein: 10.5, carbs: 4.2, fat: 0.2 } });
  });

  it('convertit les kJ en kcal et signale les valeurs manquantes', () => {
    const p = parseOFFProduct('12345678', { status: 1, product: { product_name: 'X', nutriments: { energy_100g: 1674 } } })!;
    expect(p.per100.calories).toBe(400);
    expect(p.incomplete).toBe(true);
  });

  it('renvoie null pour un produit inconnu', () => {
    expect(parseOFFProduct('0000000000000', { status: 0 })).toBeNull();
  });

  it('valide les formats de codes-barres', () => {
    expect(isValidBarcode('3033490004743')).toBe(true);
    expect(isValidBarcode('12345678')).toBe(true);
    expect(isValidBarcode('12345')).toBe(false);
    expect(isValidBarcode('abc')).toBe(false);
  });
});
