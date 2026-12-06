function localDayKey(timestamp) {
  const day = new Date(timestamp);
  if (Number.isNaN(day.getTime())) return '';
  return `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;
}

function averagesForReport(meals) {
  const list = Array.isArray(meals) ? meals : [];
  let totalCalories = 0;
  let totalProtein = 0;
  const days = new Set();
  for (const meal of list) {
    totalCalories += Number(meal && meal.total_calories) || 0;
    totalProtein += Number(meal && meal.total_protein_g) || 0;
    const key = meal && meal.timestamp ? localDayKey(meal.timestamp) : '';
    if (key) days.add(key);
  }
  const fiberMeals = list.filter((meal) => meal && typeof meal.total_fiber_g === 'number');
  const fiberSum = fiberMeals.reduce((sum, meal) => sum + Number(meal.total_fiber_g), 0);
  const loggedDays = days.size;
  return {
    loggedDays,
    avgCalories: loggedDays ? Math.round(totalCalories / loggedDays) : 0,
    avgProtein: loggedDays ? Math.round(totalProtein / loggedDays) : 0,
    avgFiber: fiberMeals.length ? Math.round((fiberSum / fiberMeals.length) * 10) / 10 : null,
  };
}

module.exports = { localDayKey, averagesForReport };
