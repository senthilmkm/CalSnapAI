function recordedFiber(value) {
  return typeof value === 'number' && Number.isFinite(value);
}

function formatMacroGrams(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return '0g';
  const rounded = Math.round(n * 10) / 10;
  return `${Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1)}g`;
}

function showSnapCaptureChrome(hasSavedMeal) {
  return !hasSavedMeal;
}

function showPhotoMacroBar(hasSavedMeal, hasPhoto, analyzing) {
  return Boolean(hasSavedMeal) && Boolean(hasPhoto) && !analyzing;
}

module.exports = {
  recordedFiber,
  formatMacroGrams,
  showSnapCaptureChrome,
  showPhotoMacroBar,
};
