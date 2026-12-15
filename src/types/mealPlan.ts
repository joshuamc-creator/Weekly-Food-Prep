export type GoalType = "maintenance" | "cut" | "bulk";

export type MealSlot = "breakfast" | "lunch" | "dinner" | "snack";

export interface NutritionTargets {
  calories: number;
  proteinGrams: number;
  carbsGrams: number;
  fatGrams: number;
}

export interface MealOption {
  id: string;
  name: string;
  slot: MealSlot;
  calories: number;
  proteinGrams: number;
  carbsGrams: number;
  fatGrams: number;
  tags?: string[];
}

export interface DayMealPlan {
  day: string;
  meals: Partial<Record<MealSlot, MealOption>>;
  totalCalories: number;
  totalProteinGrams: number;
}

export interface WeeklyMealPlan {
  goal: GoalType;
  targets: NutritionTargets;
  days: DayMealPlan[];
}
