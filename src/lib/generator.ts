import type {
  DayMealPlan,
  GoalType,
  MealOption,
  MealSlot,
  NutritionTargets,
  WeeklyMealPlan,
} from "../types/mealPlan.ts";

const DAYS_OF_WEEK = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
] as const;

export function calculateDailyTargets(
  baseCalories: number,
  goal: GoalType
): NutritionTargets {
  const multiplier = goal === "cut" ? 0.85 : goal === "bulk" ? 1.15 : 1;
  const calories = Math.round(baseCalories * multiplier);
  const proteinGrams = Math.round((calories * 0.3) / 4);
  const fatGrams = Math.round((calories * 0.25) / 9);
  const carbsGrams = Math.max(
    0,
    Math.round((calories - proteinGrams * 4 - fatGrams * 9) / 4)
  );

  return {
    calories,
    proteinGrams,
    carbsGrams,
    fatGrams,
  };
}

export function generateWeeklyMealPlan(
  options: MealOption[],
  baseCalories = 2200,
  goal: GoalType = "maintenance"
): WeeklyMealPlan {
  const targets = calculateDailyTargets(baseCalories, goal);
  const slots: MealSlot[] = ["breakfast", "lunch", "dinner", "snack"];

  const days: DayMealPlan[] = DAYS_OF_WEEK.map((day, dayIndex) => {
    const meals: Partial<Record<MealSlot, MealOption>> = {};
    let totalCalories = 0;
    let totalProteinGrams = 0;

    slots.forEach((slot, slotIndex) => {
      const matching = options.filter((item) => item.slot === slot);
      const pool = matching.length > 0 ? matching : options;
      if (pool.length > 0) {
        const picked = pool[(dayIndex + slotIndex) % pool.length];
        meals[slot] = picked;
        totalCalories += picked.calories;
        totalProteinGrams += picked.proteinGrams;
      }
    });

    return {
      day,
      meals,
      totalCalories,
      totalProteinGrams,
    };
  });

  return {
    goal,
    targets,
    days,
  };
}
