import {
  MealSlotType,
  NutritionTotals,
  PlannedMealEntry,
  Recipe,
} from "../types/mealPlan";
import {
  ACTIVE_EXCLUSIONS,
  getRecipePerServingNutrition,
  isRecipeAllowed,
} from "./engine";

export interface SwapRecipeOption {
  recipe: Recipe;
  perServing: NutritionTotals;
  isFavorite: boolean;
  matchesSlot: boolean;
}

export function getSwapOptionsForSlot(
  catalog: Recipe[],
  plan: PlannedMealEntry[],
  slot: MealSlotType
): SwapRecipeOption[] {
  const favoriteRecipeIds = new Set(
    plan.filter((entry) => entry.favorite).map((entry) => entry.recipeId)
  );

  return catalog
    .filter((recipe) => isRecipeAllowed(recipe, ACTIVE_EXCLUSIONS))
    .map((recipe) => ({
      recipe,
      perServing: getRecipePerServingNutrition(recipe),
      isFavorite: favoriteRecipeIds.has(recipe.id),
      matchesSlot: recipe.slotTypes.includes(slot),
    }))
    .sort((a, b) => {
      if (a.isFavorite !== b.isFavorite) {
        return a.isFavorite ? -1 : 1;
      }
      if (a.matchesSlot !== b.matchesSlot) {
        return a.matchesSlot ? -1 : 1;
      }
      return b.perServing.proteinG - a.perServing.proteinG;
    });
}
