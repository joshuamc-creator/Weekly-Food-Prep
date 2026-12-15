import {
  DayOfWeek,
  MealSlotType,
  PlannedMealEntry,
  Recipe,
} from "../types/mealPlan";
import { ACTIVE_EXCLUSIONS, isRecipeAllowed } from "./engine";

export const DAYS_OF_WEEK: DayOfWeek[] = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

export const DAILY_SLOTS: MealSlotType[] = [
  "breakfast",
  "lunch",
  "dinner",
  "snack1",
  "snack2",
];

export function generateWeeklyPlan(
  catalog: Recipe[],
  existingPlan: PlannedMealEntry[] = []
): PlannedMealEntry[] {
  const allowedRecipes = catalog.filter((r) =>
    isRecipeAllowed(r, ACTIVE_EXCLUSIONS)
  );

  const existingByKey = new Map<string, PlannedMealEntry>();
  for (const item of existingPlan) {
    existingByKey.set(`${item.day}:${item.slot}`, item);
  }

  const favoriteIds = new Set(
    existingPlan.filter((p) => p.favorite).map((p) => p.recipeId)
  );

  const batchMains = allowedRecipes.filter(
    (r) =>
      r.batchPrepFriendly &&
      (r.slotTypes.includes("lunch") || r.slotTypes.includes("dinner"))
  );
  const batchBreakfasts = allowedRecipes.filter(
    (r) => r.batchPrepFriendly && r.slotTypes.includes("breakfast")
  );

  const primaryBatchMain =
    batchMains.find((r) => favoriteIds.has(r.id)) ?? batchMains[0];
  const secondaryBatchMain =
    batchMains.find((r) => r.id !== primaryBatchMain?.id) ?? primaryBatchMain;
  const primaryBatchBreakfast =
    batchBreakfasts.find((r) => favoriteIds.has(r.id)) ?? batchBreakfasts[0];

  const nextPlan: PlannedMealEntry[] = [];

  DAYS_OF_WEEK.forEach((day, dayIndex) => {
    DAILY_SLOTS.forEach((slot) => {
      const key = `${day}:${slot}`;
      const prev = existingByKey.get(key);

      if (prev?.locked) {
        nextPlan.push(prev);
        return;
      }

      const candidates = allowedRecipes.filter((r) => r.slotTypes.includes(slot));
      let chosen: Recipe | undefined;

      if (
        (slot === "lunch" || slot === "dinner") &&
        primaryBatchMain &&
        secondaryBatchMain
      ) {
        chosen = dayIndex < 3 ? primaryBatchMain : secondaryBatchMain;
      } else if (
        slot === "breakfast" &&
        primaryBatchBreakfast &&
        dayIndex % 2 === 0
      ) {
        chosen = primaryBatchBreakfast;
      } else if (candidates.length > 0) {
        const favCandidate = candidates.find((c) => favoriteIds.has(c.id));
        chosen =
          favCandidate && dayIndex === 0
            ? favCandidate
            : candidates[(dayIndex + slot.length) % candidates.length];
      }

      const fallback = chosen ?? allowedRecipes[0];

      nextPlan.push({
        day,
        slot,
        recipeId: fallback.id,
        servingsConsumed: 1,
        locked: false,
        favorite: prev?.favorite ?? favoriteIds.has(fallback.id),
      });
    });
  });

  return nextPlan;
}
