import { BarcodeProduct } from '../types/nutrition';
import { nutritionFromLabel, unresolvedPackage } from './labelNutrition';

/**
 * Fetches product nutrition data from OpenFoodFacts API with 4-second timeout.
 * A failed lookup returns an empty package so the person can type the calories.
 */
export async function fetchProductByBarcode(barcode: string): Promise<BarcodeProduct> {
  const cleanBarcode = barcode.trim();
  if (!cleanBarcode) {
    return unresolvedPackage(cleanBarcode);
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 4500);

  try {
    const response = await fetch(
      `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(cleanBarcode)}.json`,
      {
        headers: {
          'User-Agent': 'CalSnapAI - Mobile React Native App - Version 1.0',
          Accept: 'application/json',
        },
        signal: controller.signal,
      }
    );

    clearTimeout(timeoutId);

    if (!response.ok) {
      return unresolvedPackage(cleanBarcode);
    }

    const data = await response.json();

    if (data.status !== 1 || !data.product) {
      return unresolvedPackage(cleanBarcode);
    }

    const product = data.product;
    const nutriments = product.nutriments || {};

    const parseNum = (val: any): number | null => {
      if (val === undefined || val === null) return null;
      const n = parseFloat(String(val));
      return isNaN(n) ? null : n;
    };

    const calValue = parseNum(nutriments['energy-kcal_serving']) ??
      parseNum(nutriments['energy-kcal_100g']) ??
      parseNum(nutriments['energy-kcal']) ??
      (parseNum(nutriments['energy_100g']) ? parseNum(nutriments['energy_100g'])! / 4.184 : null);

    const proteinValue = parseNum(nutriments['proteins_serving']) ??
      parseNum(nutriments['proteins_100g']) ??
      parseNum(nutriments['proteins']);

    const carbsValue = parseNum(nutriments['carbohydrates_serving']) ??
      parseNum(nutriments['carbohydrates_100g']) ??
      parseNum(nutriments['carbohydrates']);

    const fatValue = parseNum(nutriments['fat_serving']) ??
      parseNum(nutriments['fat_100g']) ??
      parseNum(nutriments['fat']);

    const fiberValue = parseNum(nutriments['fiber_serving']) ??
      parseNum(nutriments['fiber_100g']) ??
      parseNum(nutriments['fiber']) ??
      parseNum(nutriments['fibres_serving']) ??
      parseNum(nutriments['fibres_100g']);

    const label = nutritionFromLabel({
      calories: calValue,
      protein: proteinValue,
      carbs: carbsValue,
      fat: fatValue,
      fiber: fiberValue,
    });
    const { calories, protein_g, carbs_g, fat_g, fiber_g, is_incomplete: isIncomplete } = label;

    const product_name =
      product.product_name ||
      product.product_name_en ||
      product.generic_name ||
      'Scanned Food Product';

    const brand = product.brands ? product.brands.split(',')[0].trim() : 'Generic Brand';
    const serving_size = product.serving_size || '100g per serving';
    const image_url =
      product.image_front_small_url || product.image_small_url || product.image_url || undefined;

    return {
      barcode: cleanBarcode,
      product_name,
      brand,
      calories,
      protein_g,
      carbs_g,
      fat_g,
      fiber_g,
      serving_size,
      image_url,
      is_fallback: false,
      is_incomplete: isIncomplete,
    };
  } catch (error) {
    clearTimeout(timeoutId);
    return unresolvedPackage(cleanBarcode);
  }
}
