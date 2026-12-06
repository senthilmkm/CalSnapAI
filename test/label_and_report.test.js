const assert = require('assert');
const test = require('node:test');
const { nutritionFromLabel, unresolvedPackage } = require('../services/labelNutrition');
const { averagesForReport } = require('../services/reportMath');
const { macroGramsForCalories } = require('../services/goalMath');

test('a package with missing numbers is not filled with placeholder macros', () => {
  const label = nutritionFromLabel({
    calories: null,
    protein: null,
    carbs: null,
    fat: null,
    fiber: null,
  });
  assert.equal(label.calories, null);
  assert.equal(label.protein_g, null);
  assert.equal(label.carbs_g, null);
  assert.equal(label.fat_g, null);
  assert.equal(label.fiber_g, 0);
  assert.equal(label.is_incomplete, true);
  assert.notEqual(label.calories, 180);
  assert.notEqual(label.protein_g, 10);
});

test('a failed barcode lookup does not invent another food', () => {
  const missed = unresolvedPackage('012345678905');
  assert.equal(missed.product_name, 'Package not found');
  assert.equal(missed.calories, null);
  assert.equal(missed.protein_g, null);
  assert.equal(missed.carbs_g, null);
  assert.equal(missed.fat_g, null);
  assert.equal(missed.fiber_g, 0);
  assert.equal(missed.is_fallback, true);
  assert.equal(JSON.stringify(missed).includes('Chobani'), false);
  assert.equal(JSON.stringify(missed).includes('Quest'), false);
});

test('a complete package keeps the printed numbers', () => {
  const label = nutritionFromLabel({
    calories: 200,
    protein: 21,
    carbs: 22,
    fat: 7,
    fiber: 13,
  });
  assert.equal(label.calories, 200);
  assert.equal(label.protein_g, 21);
  assert.equal(label.carbs_g, 22);
  assert.equal(label.fat_g, 7);
  assert.equal(label.fiber_g, 13);
  assert.equal(label.is_incomplete, false);
});

test('report averages use logged days for calories and meals for fiber', () => {
  const meals = [
    { timestamp: '2026-12-01T08:00:00', total_calories: 400, total_protein_g: 20, total_fiber_g: 5 },
    { timestamp: '2026-12-01T12:00:00', total_calories: 600, total_protein_g: 30, total_fiber_g: 3 },
    { timestamp: '2026-12-02T18:00:00', total_calories: 500, total_protein_g: 25 },
  ];
  const report = averagesForReport(meals);
  assert.equal(report.loggedDays, 2);
  assert.equal(report.avgCalories, 750);
  assert.equal(report.avgProtein, 38);
  assert.equal(report.avgFiber, 4);
});

test('fat grams fill the calories left after protein and carbs', () => {
  const macros = macroGramsForCalories(2000);
  const sum = macros.proteinG * 4 + macros.carbsG * 4 + macros.fatG * 9;
  assert.ok(Math.abs(sum - 2000) <= 4);
  assert.equal(macros.proteinG, Math.round((2000 * 0.28) / 4));
  assert.equal(macros.carbsG, Math.round((2000 * 0.4) / 4));
});
