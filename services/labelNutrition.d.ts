export function unresolvedPackage(barcode: string): {
  barcode: string;
  product_name: string;
  brand: string;
  calories: null;
  protein_g: null;
  carbs_g: null;
  fat_g: null;
  fiber_g: number;
  serving_size: string;
  is_fallback: true;
  is_incomplete: true;
};

export function nutritionFromLabel(fields: {
  calories?: number | null;
  protein?: number | null;
  carbs?: number | null;
  fat?: number | null;
  fiber?: number | null;
}): {
  calories: number | null;
  protein_g: number | null;
  carbs_g: number | null;
  fat_g: number | null;
  fiber_g: number;
  is_incomplete: boolean;
};
