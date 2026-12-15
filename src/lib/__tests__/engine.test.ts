import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  ACTIVE_EXCLUSIONS,
  buildConsolidatedGroceryList,
  DAILY_PROTEIN_GOAL_G,
  getRecipePerServingNutrition,
  isIngredientAllowed,
  isRecipeAllowed,
  scaleNutrition,
} from "../engine.ts";
import { generateWeeklyPlan, DAYS_OF_WEEK, DAILY_SLOTS } from "../generator.ts";
import { RECIPE_CATALOG } from "../../data/recipeCatalog.ts";
import { IngredientItem, PlannedMealEntry, Recipe } from "../../types/mealPlan.ts";

describe("Weekly Fuel - Dietary Exclusions & Nutrition Engine", () => {
  it("confirms 150g daily protein goal constant", () => {
    assert.equal(DAILY_PROTEIN_GOAL_G, 150);
  });

  it("blocks every required excluded ingredient flag", () => {
    for (const flag of ACTIVE_EXCLUSIONS) {
      const flaggedIngredient: IngredientItem = {
        id: `ing-${flag}`,
        name: `Test ${flag} item`,
        category: "pantry",
        quantity: 1,
        unit: "cup",
        nutrition: { proteinG: 10, carbsG: 2, fiberG: 1, fatG: 1 },
        hebPackage: {
          productName: "Test Package",
          packageSizeLabel: "16 oz",
          packageQuantity: 1,
          unitEquivalentInRecipeUnit: 1,
          price: 3.99,
          priceSource: "estimate",
        },
        flags: [flag],
      };

      assert.equal(
        isIngredientAllowed(flaggedIngredient),
        false,
        `Expected ingredient with flag "${flag}" to be blocked`
      );
    }
  });

  it("rejects a recipe if even one ingredient contains an excluded flag", () => {
    const cleanIng = RECIPE_CATALOG[0].ingredients[0];
    const taintedRecipe: Recipe = {
      id: "tainted-recipe",
      title: "Tainted Bowl",
      slotTypes: ["lunch"],
      batchServings: 2,
      prepMinutes: 15,
      batchPrepFriendly: true,
      tags: ["high-protein", "low-carb"],
      ingredients: [
        cleanIng,
        {
          id: "ing-bell-pepper-test",
          name: "Diced Bell Pepper",
          category: "produce",
          quantity: 1,
          unit: "cup",
          nutrition: { proteinG: 1, carbsG: 6, fiberG: 2, fatG: 0.3 },
          hebPackage: {
            productName: "Bell Pepper",
            packageSizeLabel: "each",
            packageQuantity: 1,
            unitEquivalentInRecipeUnit: 1,
            price: 1.25,
            priceSource: "estimate",
          },
          flags: ["bell_peppers"],
        },
      ],
    };

    assert.equal(isRecipeAllowed(taintedRecipe), false);
  });

  it("calculates accurate per-serving nutrition without calorie target fields", () => {
    const recipe = RECIPE_CATALOG.find(
      (r) => r.id === "egg-white-cottage-scramble"
    )!;
    const perServing = getRecipePerServingNutrition(recipe);

    assert.equal(perServing.proteinG, 33.9);
    assert.equal(perServing.carbsG, 6.1);
    assert.equal(perServing.fiberG, 0.7);
    assert.equal(perServing.fatG, 2.6);
    assert.equal("calories" in perServing, false);
  });

  it("scales nutrition cleanly to 1 decimal place", () => {
    const scaled = scaleNutrition(
      { proteinG: 33.9, carbsG: 6.1, fiberG: 0.7, fatG: 2.6 },
      1.5
    );
    assert.deepEqual(scaled, {
      proteinG: 50.9,
      carbsG: 9.2,
      fiberG: 1.1,
      fatG: 3.9,
    });
  });
});

describe("Weekly Fuel - Grocery Consolidation, Packages & Pricing Sources", () => {
  it("rounds up batch runs and H-E-B packages accurately", () => {
    const recipesById = Object.fromEntries(
      RECIPE_CATALOG.map((r) => [r.id, r])
    );

    const plan: PlannedMealEntry[] = [
      {
        day: "Sunday",
        slot: "lunch",
        recipeId: "sunday-turkey-zucchini-skillet",
        servingsConsumed: 3,
        locked: false,
        favorite: false,
      },
      {
        day: "Monday",
        slot: "lunch",
        recipeId: "sunday-turkey-zucchini-skillet",
        servingsConsumed: 2,
        locked: false,
        favorite: false,
      },
    ];

    const result = buildConsolidatedGroceryList(plan, recipesById);
    const turkeyItem = result.items.find(
      (i) => i.ingredientId === "ing-ground-turkey-lean"
    );

    assert.ok(turkeyItem, "Expected lean ground turkey in consolidated list");
    assert.equal(turkeyItem.totalRecipeQuantity, 64);
    assert.equal(turkeyItem.packagesNeeded, 4);
    assert.equal(turkeyItem.estimatedCost, 16.48);
    assert.equal(turkeyItem.priceSource, "online");
    assert.equal(result.hasUnverifiedPrices, true);
  });

  it("excludes any grocery items from disallowed recipes in a plan", () => {
    const disallowedRecipe: Recipe = {
      id: "fish-taco-bowl",
      title: "Fish Bowl",
      slotTypes: ["dinner"],
      batchServings: 1,
      prepMinutes: 20,
      batchPrepFriendly: false,
      tags: ["high-protein", "low-carb"],
      ingredients: [
        {
          id: "ing-salmon-excluded",
          name: "Salmon Fillet",
          category: "protein",
          quantity: 8,
          unit: "oz",
          nutrition: { proteinG: 46, carbsG: 0, fiberG: 0, fatG: 24 },
          hebPackage: {
            productName: "Salmon Fillet",
            packageSizeLabel: "8 oz",
            packageQuantity: 1,
            unitEquivalentInRecipeUnit: 8,
            price: 9.99,
            priceSource: "estimate",
          },
          flags: ["fish"],
        },
      ],
    };

    const recipesById: Record<string, Recipe> = {
      [disallowedRecipe.id]: disallowedRecipe,
    };

    const plan: PlannedMealEntry[] = [
      {
        day: "Tuesday",
        slot: "dinner",
        recipeId: disallowedRecipe.id,
        servingsConsumed: 1,
        locked: false,
        favorite: false,
      },
    ];

    const result = buildConsolidatedGroceryList(plan, recipesById);
    assert.equal(result.items.length, 0);
    assert.equal(result.totalEstimatedCost, 0);
  });

  it("scales grocery quantities and packages when cooking for multiple people", () => {
    const recipesById = Object.fromEntries(
      RECIPE_CATALOG.map((r) => [r.id, r])
    );
    const singleDayPlan: PlannedMealEntry[] = [
      {
        day: "Sunday",
        slot: "lunch",
        recipeId: "sunday-turkey-zucchini-skillet",
        servingsConsumed: 1,
        locked: true,
        favorite: false,
      },
    ];

    const solo = buildConsolidatedGroceryList(singleDayPlan, recipesById, 1);
    const familyOfFour = buildConsolidatedGroceryList(singleDayPlan, recipesById, 4);

    const soloTurkey = solo.items.find(
      (i) => i.ingredientId === "ing-ground-turkey-lean"
    )!;
    const familyTurkey = familyOfFour.items.find(
      (i) => i.ingredientId === "ing-ground-turkey-lean"
    )!;

    assert.equal(soloTurkey.totalRecipeQuantity, 32);
    assert.equal(soloTurkey.packagesNeeded, 2);
    assert.equal(familyTurkey.totalRecipeQuantity, 32);
    assert.equal(familyTurkey.packagesNeeded, 2);
    assert.ok(familyOfFour.totalEstimatedCost >= solo.totalEstimatedCost);
  });
});

describe("Weekly Fuel - Hybrid Weekly Generator & Meal Locking", () => {
  it("generates all 35 weekly meal/snack slots across 7 days", () => {
    const plan = generateWeeklyPlan(RECIPE_CATALOG, []);
    assert.equal(plan.length, DAYS_OF_WEEK.length * DAILY_SLOTS.length);
  });

  it("preserves locked meals on regeneration while updating unlocked slots", () => {
    const initialPlan = generateWeeklyPlan(RECIPE_CATALOG, []);
    const targetIndex = 2;
    const lockedEntry: PlannedMealEntry = {
      ...initialPlan[targetIndex],
      recipeId: "ground-chicken-cauliflower-bowl",
      servingsConsumed: 2,
      locked: true,
      favorite: true,
    };

    const modifiedInitial = initialPlan.map((entry, idx) =>
      idx === targetIndex ? lockedEntry : entry
    );

    const regenerated = generateWeeklyPlan(RECIPE_CATALOG, modifiedInitial);
    assert.deepEqual(regenerated[targetIndex], lockedEntry);
  });

  it("handles empty existing plans safely and produces only allowed recipes", () => {
    const recipesById = Object.fromEntries(
      RECIPE_CATALOG.map((r) => [r.id, r])
    );
    const plan = generateWeeklyPlan(RECIPE_CATALOG, []);

    for (const entry of plan) {
      const recipe = recipesById[entry.recipeId];
      assert.ok(recipe, `Missing recipe ${entry.recipeId}`);
      assert.equal(isRecipeAllowed(recipe), true);
    }
  });
});
