export type DayOfWeek =
  | "Sunday"
  | "Monday"
  | "Tuesday"
  | "Wednesday"
  | "Thursday"
  | "Friday"
  | "Saturday";

export type MealSlotType = "breakfast" | "lunch" | "dinner" | "snack1" | "snack2";

export type ExcludedIngredientFlag =
  | "pork"
  | "fish"
  | "mushrooms"
  | "tomatoes"
  | "onions"
  | "bell_peppers"
  | "artificial_food_dyes";

export type PriceSource = "verified_store" | "online" | "estimate";

export interface NutritionTotals {
  proteinG: number;
  carbsG: number;
  fiberG: number;
  fatG: number;
}

export interface IngredientItem {
  id: string;
  name: string;
  category: "protein" | "dairy_eggs" | "produce" | "pantry" | "snacks";
  quantity: number;
  unit: "g" | "oz" | "lb" | "cup" | "tbsp" | "tsp" | "whole" | "scoop";
  nutrition: NutritionTotals;
  hebPackage: {
    productName: string;
    packageSizeLabel: string;
    packageQuantity: number;
    unitEquivalentInRecipeUnit: number;
    price: number;
    priceSource: PriceSource;
    lastVerifiedDate?: string;
    substitutionNote?: string;
  };
  flags: ExcludedIngredientFlag[];
}

export interface Recipe {
  id: string;
  title: string;
  slotTypes: MealSlotType[];
  batchServings: number;
  prepMinutes: number;
  batchPrepFriendly: boolean;
  tags: ("high-protein" | "low-carb" | "sunday-prep" | "quick")[];
  ingredients: IngredientItem[];
}

export interface PlannedMealEntry {
  day: DayOfWeek;
  slot: MealSlotType;
  recipeId: string;
  servingsConsumed: number;
  locked: boolean;
  favorite: boolean;
}

export interface ConsolidatedGroceryItem {
  ingredientId: string;
  name: string;
  category: IngredientItem["category"];
  totalRecipeQuantity: number;
  unit: IngredientItem["unit"];
  packagesNeeded: number;
  packageLabel: string;
  estimatedCost: number;
  priceSource: PriceSource;
  substitutionNote?: string;
  checked: boolean;
}

export interface WeeklyFuelSettings {
  dailyProteinGoalG: number;
  weeklyBudgetUsd: number;
  preferredStoreLabel: string;
  householdSize: number;
}
