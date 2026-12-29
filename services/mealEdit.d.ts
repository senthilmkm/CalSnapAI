import { FoodItem, MealRecord } from '../types/nutrition';

export function sanitizeFoodItem(raw: Partial<FoodItem>, index: number): FoodItem;
export function recalculateMealFromItems(meal: MealRecord, nextItems: FoodItem[]): MealRecord;
