function macroGramsForCalories(targetCalories) {
  const calories = Math.max(0, Math.round(Number(targetCalories) || 0));
  const proteinG = Math.round((calories * 0.28) / 4);
  const carbsG = Math.round((calories * 0.4) / 4);
  const used = proteinG * 4 + carbsG * 4;
  const fatG = Math.max(0, Math.round((calories - used) / 9));
  return { proteinG, carbsG, fatG };
}

module.exports = { macroGramsForCalories };
