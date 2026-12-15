import {
  ConsolidatedGroceryItem,
  ExcludedIngredientFlag,
  IngredientItem,
  NutritionTotals,
  PlannedMealEntry,
  Recipe,
} from "../types/mealPlan.ts";

export const DAILY_PROTEIN_GOAL_G = 150;

export const ACTIVE_EXCLUSIONS: ExcludedIngredientFlag[] = [
  "pork",
  "fish",
  "mushrooms",
  "tomatoes",
  "onions",
  "bell_peppers",
  "artificial_food_dyes",
];

export function isIngredientAllowed(
  ingredient: IngredientItem,
  exclusions: ExcludedIngredientFlag[] = ACTIVE_EXCLUSIONS
): boolean {
  return !ingredient.flags.some((flag) => exclusions.includes(flag));
}

export function isRecipeAllowed(
  recipe: Recipe,
  exclusions: ExcludedIngredientFlag[] = ACTIVE_EXCLUSIONS
): boolean {
  return recipe.ingredients.every((ing) => isIngredientAllowed(ing, exclusions));
}

export function scaleNutrition(
  totals: NutritionTotals,
  factor: number
): NutritionTotals {
  return {
    proteinG: Number((totals.proteinG * factor).toFixed(1)),
    carbsG: Number((totals.carbsG * factor).toFixed(1)),
    fiberG: Number((totals.fiberG * factor).toFixed(1)),
    fatG: Number((totals.fatG * factor).toFixed(1)),
  };
}

export function getRecipePerServingNutrition(recipe: Recipe): NutritionTotals {
  const batchTotals = recipe.ingredients.reduce<NutritionTotals>(
    (acc, item) => ({
      proteinG: acc.proteinG + item.nutrition.proteinG,
      carbsG: acc.carbsG + item.nutrition.carbsG,
      fiberG: acc.fiberG + item.nutrition.fiberG,
      fatG: acc.fatG + item.nutrition.fatG,
    }),
    { proteinG: 0, carbsG: 0, fiberG: 0, fatG: 0 }
  );

  const safeServings = Math.max(1, recipe.batchServings);
  return scaleNutrition(batchTotals, 1 / safeServings);
}

export function buildConsolidatedGroceryList(
  plan: PlannedMealEntry[],
  recipesById: Record<string, Recipe>,
  householdSize = 1
): {
  items: ConsolidatedGroceryItem[];
  totalEstimatedCost: number;
  hasUnverifiedPrices: boolean;
} {
  const safeHouseholdSize = Math.max(1, Math.round(householdSize));

  const servingsByRecipe: Record<string, number> = {};
  for (const entry of plan) {
    servingsByRecipe[entry.recipeId] =
      (servingsByRecipe[entry.recipeId] ?? 0) +
      entry.servingsConsumed * safeHouseholdSize;
  }

  const qtyByIngredient: Record<
    string,
    { ingredient: IngredientItem; totalQty: number }
  > = {};

  for (const [recipeId, totalServingsNeeded] of Object.entries(servingsByRecipe)) {
    const recipe = recipesById[recipeId];
    if (!recipe || !isRecipeAllowed(recipe)) continue;

    const batchRuns = Math.ceil(
      totalServingsNeeded / Math.max(1, recipe.batchServings)
    );

    for (const ing of recipe.ingredients) {
      if (!isIngredientAllowed(ing)) continue;
      const addedQty = ing.quantity * batchRuns;
      if (!qtyByIngredient[ing.id]) {
        qtyByIngredient[ing.id] = { ingredient: ing, totalQty: 0 };
      }
      qtyByIngredient[ing.id].totalQty += addedQty;
    }
  }

  const items: ConsolidatedGroceryItem[] = Object.values(qtyByIngredient)
    .map(({ ingredient, totalQty }) => {
      const unitEq = Math.max(
        0.0001,
        ingredient.hebPackage.unitEquivalentInRecipeUnit
      );
      const packagesNeeded = Math.max(1, Math.ceil(totalQty / unitEq));
      const estimatedCost = Number(
        (packagesNeeded * ingredient.hebPackage.price).toFixed(2)
      );

      return {
        ingredientId: ingredient.id,
        name: ingredient.hebPackage.productName,
        category: ingredient.category,
        totalRecipeQuantity: Number(totalQty.toFixed(1)),
        unit: ingredient.unit,
        packagesNeeded,
        packageLabel: ingredient.hebPackage.packageSizeLabel,
        estimatedCost,
        priceSource: ingredient.hebPackage.priceSource,
        substitutionNote: ingredient.hebPackage.substitutionNote,
        checked: false,
      };
    })
    .sort(
      (a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name)
    );

  const totalEstimatedCost = Number(
    items.reduce((sum, item) => sum + item.estimatedCost, 0).toFixed(2)
  );
  const hasUnverifiedPrices = items.some((i) => i.priceSource !== "verified_store");

  return { items, totalEstimatedCost, hasUnverifiedPrices };
}
