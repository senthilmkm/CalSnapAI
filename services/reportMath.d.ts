export function averagesForReport(meals: Array<{
  timestamp?: string;
  total_calories?: number;
  total_protein_g?: number;
  total_fiber_g?: number;
}>): {
  loggedDays: number;
  avgCalories: number;
  avgProtein: number;
  avgFiber: number | null;
};
