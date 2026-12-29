function clampNonNegative(value, decimals) {
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) return 0;
  if (decimals === 0) return Math.round(num);
  const factor = Math.pow(10, decimals);
  return Math.round(num * factor) / factor;
}

function sanitizeFoodItem(raw, index) {
  const item = raw && typeof raw === 'object' ? raw : {};
  const name = typeof item.name === 'string' && item.name.trim() ? item.name.trim().slice(0, 80) : 'Food item';
  const id = typeof item.id === 'string' && item.id.trim() ? item.id : `item-${Date.now()}-${index}`;
  const clean = {
    id,
    name,
    weight_g: clampNonNegative(item.weight_g, 0),
    calories: clampNonNegative(item.calories, 0),
    protein_g: clampNonNegative(item.protein_g, 1),
    carbs_g: clampNonNegative(item.carbs_g, 1),
    fat_g: clampNonNegative(item.fat_g, 1),
  };
  if (item.fiber_g !== undefined && item.fiber_g !== null && item.fiber_g !== '') {
    const fiber = Number(item.fiber_g);
    if (Number.isFinite(fiber) && fiber >= 0) {
      clean.fiber_g = Math.round(fiber * 10) / 10;
    }
  }
  return clean;
}

function recalculateMealFromItems(meal, nextItems) {
  if (!meal || typeof meal !== 'object') return meal;
  const list = Array.isArray(nextItems) ? nextItems.map((item, idx) => sanitizeFoodItem(item, idx)) : [];
  const safePortion = Math.max(0.25, Math.min(3.0, Number(meal.portion_multiplier) || 1));
  const safeOil = Math.max(0, Math.min(100, Number(meal.estimated_oil_g) || 0));

  const baseCal = list.reduce((acc, item) => acc + item.calories, 0);
  const baseProtein = list.reduce((acc, item) => acc + item.protein_g, 0);
  const baseCarbs = list.reduce((acc, item) => acc + item.carbs_g, 0);
  const baseFat = list.reduce((acc, item) => acc + item.fat_g, 0);
  const hasFiber = list.some((item) => typeof item.fiber_g === 'number');
  const baseFiber = list.reduce((acc, item) => acc + (typeof item.fiber_g === 'number' ? item.fiber_g : 0), 0);

  const updated = {
    ...meal,
    items: list,
    portion_multiplier: safePortion,
    estimated_oil_g: safeOil,
    total_calories: Math.round(baseCal * safePortion + safeOil * 9),
    total_protein_g: Math.round(baseProtein * safePortion),
    total_carbs_g: Math.round(baseCarbs * safePortion),
    total_fat_g: Math.round(baseFat * safePortion + safeOil),
  };

  if (hasFiber) {
    updated.total_fiber_g = Math.round(baseFiber * safePortion);
  } else {
    delete updated.total_fiber_g;
  }

  return updated;
}

module.exports = {
  sanitizeFoodItem,
  recalculateMealFromItems,
};
