import type { Macros } from './types';

/**
 * Open Food Facts : base de données alimentaire libre et gratuite (très complète en France).
 * Seul le code-barres scanné est envoyé, aucune donnée personnelle.
 */
export interface OFFProduct {
  code: string;
  name: string;
  brand?: string;
  per100: Macros;
  /** Taille d'une portion en grammes, si le fabricant l'indique. */
  servingG?: number;
  imageUrl?: string;
  /** Valeurs nutritionnelles manquantes dans la base (à compléter à la main). */
  incomplete: boolean;
}

const num = (v: unknown): number | undefined => {
  const n = typeof v === 'string' ? Number(v.replace(',', '.')) : v;
  return typeof n === 'number' && Number.isFinite(n) && n >= 0 ? n : undefined;
};

const r1 = (n: number) => Math.round(n * 10) / 10;

export function parseOFFProduct(code: string, json: unknown): OFFProduct | null {
  if (typeof json !== 'object' || json === null) return null;
  const root = json as { status?: number; product?: Record<string, unknown> };
  const p = root.product;
  if (!p || root.status === 0) return null;
  const n = (p.nutriments ?? {}) as Record<string, unknown>;
  const kcal = num(n['energy-kcal_100g']) ?? (num(n['energy-kj_100g']) ?? num(n['energy_100g']))! / 4.184;
  const protein = num(n['proteins_100g']);
  const carbs = num(n['carbohydrates_100g']);
  const fat = num(n['fat_100g']);
  const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : undefined);
  const name = str(p.product_name_fr) ?? str(p.product_name) ?? str(p.generic_name_fr) ?? `Produit ${code}`;
  const brand = str(p.brands)?.split(',')[0]?.trim();
  return {
    code,
    name,
    brand,
    per100: {
      calories: Number.isFinite(kcal) ? Math.round(kcal) : 0,
      protein: r1(protein ?? 0),
      carbs: r1(carbs ?? 0),
      fat: r1(fat ?? 0),
    },
    servingG: num(p.serving_quantity) && num(p.serving_quantity)! > 0 ? Math.round(num(p.serving_quantity)!) : undefined,
    imageUrl: str(p.image_front_small_url),
    incomplete: !Number.isFinite(kcal) || protein === undefined,
  };
}

/** Codes EAN-8, UPC-A (12), EAN-13 ou GTIN-14. */
export function isValidBarcode(code: string): boolean {
  return /^\d{8}$|^\d{12,14}$/.test(code);
}

export class FoodLookupError extends Error {}

export async function fetchProduct(code: string, signal?: AbortSignal): Promise<OFFProduct | null> {
  const clean = code.replace(/\D/g, '');
  if (!isValidBarcode(clean)) throw new FoodLookupError('Code-barres invalide (8 à 14 chiffres).');
  const fields = 'code,product_name,product_name_fr,generic_name_fr,brands,nutriments,serving_quantity,image_front_small_url';
  let res: Response;
  try {
    res = await fetch(`https://world.openfoodfacts.org/api/v2/product/${clean}.json?fields=${fields}`, { signal });
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') throw e;
    throw new FoodLookupError('Connexion impossible à Open Food Facts. Vérifiez votre réseau.');
  }
  if (res.status === 404) return null;
  if (!res.ok) throw new FoodLookupError(`Open Food Facts ne répond pas (erreur ${res.status}). Réessayez plus tard.`);
  return parseOFFProduct(clean, await res.json());
}
