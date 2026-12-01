const assert = require('assert');
const { test } = require('node:test');
const {
  formatMacroGrams,
  showSnapCaptureChrome,
  showPhotoMacroBar,
} = require('../services/snapResult');

test('macro grams are a label for the saved number', () => {
  assert.equal(formatMacroGrams(14), '14g');
  assert.equal(formatMacroGrams(9), '9g');
  assert.equal(formatMacroGrams(8.3), '8.3g');
  assert.equal(formatMacroGrams(8.34), '8.3g');
  assert.equal(formatMacroGrams(8.36), '8.4g');
  assert.equal(formatMacroGrams(0), '0g');
  assert.equal(formatMacroGrams(-2), '-2g');
  assert.equal(formatMacroGrams(undefined), '0g');
  assert.equal(formatMacroGrams(null), '0g');
  assert.equal(formatMacroGrams('nope'), '0g');
  assert.equal(formatMacroGrams(Number.NaN), '0g');
});

test('capture controls stay up until a meal is saved', () => {
  assert.equal(showSnapCaptureChrome(false), true);
  assert.equal(showSnapCaptureChrome(true), false);
});

test('photo macro bar uses a saved meal photo that is finished analyzing', () => {
  assert.equal(showPhotoMacroBar(true, true, false), true);
  assert.equal(showPhotoMacroBar(true, false, false), false);
  assert.equal(showPhotoMacroBar(false, true, false), false);
  assert.equal(showPhotoMacroBar(true, true, true), false);
});
