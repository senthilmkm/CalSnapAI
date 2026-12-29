const assert = require('assert');
const { test } = require('node:test');
const { sanitizeFoodItem, recalculateMealFromItems } = require('../services/mealEdit');

const baseMeal = {
  id: 'meal-1',
  timestamp: '2026-12-29T12:00:00.000Z',
  dish_name: 'Chicken Curry & Rice',
  meal_type: 'Lunch',
  portion_multiplier: 1.5,
  estimated_oil_g: 10,
  items: [
    { id: 'i1', name: 'Chicken Curry', weight_g: 200, calories: 300, protein_g: 28, carbs_g: 10, fat_g: 16, fiber_g: 2 },
    { id: 'i2', name: 'Steamed Rice', weight_g: 150, calories: 200, protein_g: 4, carbs_g: 44, fat_g: 1, fiber_g: 1 },
  ],
  total_calories: 840,
  total_protein_g: 48,
  total_carbs_g: 81,
  total_fat_g: 36,
  total_fiber_g: 5,
  glucose_impact_score: 'MEDIUM',
  energy_crash_risk: 'LOW',
  ai_tip: 'Balanced lunch.',
};

test('editing a misidentified item recalculates totals with portion and oil preserved', () => {
  const updated = recalculateMealFromItems(baseMeal, [
    { ...baseMeal.items[0], name: 'Tofu Curry', calories: 220, protein_g: 18, carbs_g: 12, fat_g: 11 },
    baseMeal.items[1],
  ]);

  assert.strictEqual(updated.items[0].name, 'Tofu Curry');
  // Base cals = 420, * 1.5 = 630, + 10g oil (90 kcal) = 720
  assert.strictEqual(updated.total_calories, 720);
  // Base P = 22 * 1.5 = 33; C = 56 * 1.5 = 84; F = 12 * 1.5 + 10 = 28; Fiber = 3 * 1.5 = 5
  assert.strictEqual(updated.total_protein_g, 33);
  assert.strictEqual(updated.total_carbs_g, 84);
  assert.strictEqual(updated.total_fat_g, 28);
  assert.strictEqual(updated.total_fiber_g, 5);
  assert.strictEqual(updated.dish_name, baseMeal.dish_name);
  assert.strictEqual(updated.timestamp, baseMeal.timestamp);
});

test('removing a hallucinated item updates totals cleanly', () => {
  const updated = recalculateMealFromItems(baseMeal, [baseMeal.items[0]]);
  assert.strictEqual(updated.items.length, 1);
  // Base cals = 300 * 1.5 + 90 = 540
  assert.strictEqual(updated.total_calories, 540);
  assert.strictEqual(updated.total_protein_g, 42);
  assert.strictEqual(updated.total_carbs_g, 15);
  assert.strictEqual(updated.total_fat_g, 34);
  assert.strictEqual(updated.total_fiber_g, 3);
});

test('adding a missing item updates totals and sanitizes bad/negative inputs', () => {
  const updated = recalculateMealFromItems(
    { ...baseMeal, portion_multiplier: 1, estimated_oil_g: 0 },
    [
      ...baseMeal.items,
      { id: 'i3', name: '  Boiled Egg  ', weight_g: 50, calories: 78, protein_g: 6.34, carbs_g: -2, fat_g: 5.26 },
    ]
  );

  assert.strictEqual(updated.items.length, 3);
  assert.strictEqual(updated.items[2].name, 'Boiled Egg');
  assert.strictEqual(updated.items[2].carbs_g, 0);
  assert.strictEqual(updated.items[2].protein_g, 6.3);
  assert.strictEqual(updated.total_calories, 578);
});

test('sanitizeFoodItem falls back cleanly on missing fields', () => {
  const item = sanitizeFoodItem({ name: '   ', calories: -50, weight_g: Number.NaN }, 0);
  assert.strictEqual(item.name, 'Food item');
  assert.strictEqual(item.calories, 0);
  assert.strictEqual(item.weight_g, 0);
  assert.strictEqual(item.fiber_g, undefined);
});
