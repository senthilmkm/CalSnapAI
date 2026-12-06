function listedGrams(value) {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) return null;
  return Math.round(n);
}

function nutritionFromLabel(fields) {
  const calories = listedGrams(fields && fields.calories);
  const protein_g = listedGrams(fields && fields.protein);
  const carbs_g = listedGrams(fields && fields.carbs);
  const fat_g = listedGrams(fields && fields.fat);
  const fiberListed = fields && fields.fiber !== null && fields.fiber !== undefined && fields.fiber !== '';
  const fiber_g = fiberListed ? listedGrams(fields.fiber) || 0 : 0;
  return {
    calories,
    protein_g,
    carbs_g,
    fat_g,
    fiber_g,
    is_incomplete: calories === null || protein_g === null || carbs_g === null || fat_g === null,
  };
}

function unresolvedPackage(barcode) {
  const code = String(barcode || '').trim() || 'unknown';
  return {
    barcode: code,
    product_name: 'Package not found',
    brand: '',
    calories: null,
    protein_g: null,
    carbs_g: null,
    fat_g: null,
    fiber_g: 0,
    serving_size: 'Not listed',
    is_fallback: true,
    is_incomplete: true,
  };
}

module.exports = { listedGrams, nutritionFromLabel, unresolvedPackage };
