"use client";

import React, { useEffect, useMemo, useState } from "react";
import { RECIPE_CATALOG } from "../data/recipeCatalog";
import {
  buildConsolidatedGroceryList,
  getRecipePerServingNutrition,
  scaleNutrition,
} from "../lib/engine";
import { DAYS_OF_WEEK, DAILY_SLOTS, generateWeeklyPlan } from "../lib/generator";
import {
  applyCheckedStateToGrocery,
  loadWeeklyFuelState,
  saveWeeklyFuelState,
} from "../lib/storage";
import {
  DayOfWeek,
  MealSlotType,
  NutritionTotals,
  PriceSource,
  Recipe,
} from "../types/mealPlan";
import { MealSwapModal } from "../components/MealSwapModal";
import { HouseholdSizeToggle } from "../components/HouseholdSizeToggle";

type ActiveTab = "meals" | "grocery" | "prep";

const SLOT_LABELS: Record<MealSlotType, string> = {
  breakfast: "Breakfast",
  lunch: "Lunch",
  dinner: "Dinner",
  snack1: "Snack 1",
  snack2: "Snack 2",
};

const PRICE_SOURCE_META: Record<
  PriceSource,
  { label: string; badgeClass: string }
> = {
  verified_store: {
    label: "Verified Store",
    badgeClass: "bg-emerald-100 text-emerald-800",
  },
  online: {
    label: "Online Ref",
    badgeClass: "bg-sky-100 text-sky-800",
  },
  estimate: {
    label: "Estimate",
    badgeClass: "bg-amber-100 text-amber-800",
  },
};

export default function WeeklyFuelPage() {
  const recipesById = useMemo(() => {
    const map: Record<string, Recipe> = {};
    for (const r of RECIPE_CATALOG) map[r.id] = r;
    return map;
  }, []);

  const initialState = useMemo(
    () => loadWeeklyFuelState(generateWeeklyPlan(RECIPE_CATALOG, [])),
    []
  );

  const [activeTab, setActiveTab] = useState<ActiveTab>("meals");
  const [selectedDay, setSelectedDay] = useState<DayOfWeek>(
    initialState.selectedDay
  );
  const [plan, setPlan] = useState(initialState.plan);
  const [checkedGroceryIds, setCheckedGroceryIds] = useState<string[]>(
    initialState.checkedGroceryIds
  );
  const [prepTasks, setPrepTasks] = useState(initialState.prepTasks);
  const [settings, setSettings] = useState(initialState.settings);
  const [history, setHistory] = useState(initialState.history);

  const [swapTarget, setSwapTarget] = useState<{
    day: DayOfWeek;
    slot: MealSlotType;
    currentRecipeId: string;
  } | null>(null);

  useEffect(() => {
    saveWeeklyFuelState({
      selectedDay,
      plan,
      checkedGroceryIds,
      prepTasks,
      settings,
      history,
    });
  }, [selectedDay, plan, checkedGroceryIds, prepTasks, settings, history]);

  const dayEntries = useMemo(
    () => plan.filter((entry) => entry.day === selectedDay),
    [plan, selectedDay]
  );

  const dayNutrition = useMemo(() => {
    return dayEntries.reduce<NutritionTotals>(
      (acc, entry) => {
        const recipe = recipesById[entry.recipeId];
        if (!recipe) return acc;
        const perServing = getRecipePerServingNutrition(recipe);
        const scaled = scaleNutrition(perServing, entry.servingsConsumed);
        return {
          proteinG: Number((acc.proteinG + scaled.proteinG).toFixed(1)),
          carbsG: Number((acc.carbsG + scaled.carbsG).toFixed(1)),
          fiberG: Number((acc.fiberG + scaled.fiberG).toFixed(1)),
          fatG: Number((acc.fatG + scaled.fatG).toFixed(1)),
        };
      },
      { proteinG: 0, carbsG: 0, fiberG: 0, fatG: 0 }
    );
  }, [dayEntries, recipesById]);

  const grocerySummary = useMemo(() => {
    const raw = buildConsolidatedGroceryList(
      plan,
      recipesById,
      settings.householdSize
    );
    return {
      ...raw,
      items: applyCheckedStateToGrocery(raw.items, checkedGroceryIds),
    };
  }, [plan, recipesById, checkedGroceryIds, settings.householdSize]);

  const proteinGoal = Math.max(50, settings.dailyProteinGoalG);
  const proteinPct = Math.min(
    100,
    Math.round((dayNutrition.proteinG / proteinGoal) * 100)
  );
  const budgetRemaining = Number(
    (settings.weeklyBudgetUsd - grocerySummary.totalEstimatedCost).toFixed(2)
  );

  function handleRegenerateWeek() {
    const archiveEntry = {
      id: `week-${Date.now()}`,
      savedAtIso: new Date().toISOString(),
      estimatedCost: grocerySummary.totalEstimatedCost,
      plan,
    };
    const nextPlan = generateWeeklyPlan(RECIPE_CATALOG, plan);
    setHistory((prev) => [archiveEntry, ...prev].slice(0, 8));
    setPlan(nextPlan);
  }

  function handleSwapRecipe(
    day: DayOfWeek,
    slot: MealSlotType,
    newRecipeId: string,
    lockAfterSwap: boolean
  ) {
    setPlan((prev) =>
      prev.map((item) =>
        item.day === day && item.slot === slot
          ? {
              ...item,
              recipeId: newRecipeId,
              locked: lockAfterSwap ? true : item.locked,
            }
          : item
      )
    );
  }

  function handleToggleLock(day: DayOfWeek, slot: MealSlotType) {
    setPlan((prev) =>
      prev.map((item) =>
        item.day === day && item.slot === slot
          ? { ...item, locked: !item.locked }
          : item
      )
    );
  }

  function handleToggleFavorite(day: DayOfWeek, slot: MealSlotType) {
    setPlan((prev) =>
      prev.map((item) =>
        item.day === day && item.slot === slot
          ? { ...item, favorite: !item.favorite }
          : item
      )
    );
  }

  function handleAdjustServings(
    day: DayOfWeek,
    slot: MealSlotType,
    delta: number
  ) {
    setPlan((prev) =>
      prev.map((item) => {
        if (item.day !== day || item.slot !== slot) return item;
        const nextServings = Math.min(
          3,
          Math.max(0.5, Number((item.servingsConsumed + delta).toFixed(1)))
        );
        return { ...item, servingsConsumed: nextServings };
      })
    );
  }

  function handleToggleGrocery(ingredientId: string) {
    setCheckedGroceryIds((prev) =>
      prev.includes(ingredientId)
        ? prev.filter((id) => id !== ingredientId)
        : [...prev, ingredientId]
    );
  }

  function handleTogglePrepTask(taskId: string) {
    setPrepTasks((prev) =>
      prev.map((t) => (t.id === taskId ? { ...t, checked: !t.checked } : t))
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 pb-24">
      <header className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-slate-200 px-4 pt-4 pb-3">
        <div className="max-w-md mx-auto flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h1 className="text-lg font-bold tracking-tight truncate">
              Weekly Fuel
            </h1>
            <p className="text-xs text-slate-500 truncate">
              High-Protein • Low-Carb • {settings.preferredStoreLabel}
            </p>
          </div>
          {activeTab === "meals" && (
            <button
              type="button"
              onClick={handleRegenerateWeek}
              className="shrink-0 rounded-xl bg-slate-900 text-white text-xs font-semibold px-3.5 py-2 active:scale-95 transition"
            >
              Regenerate Unlocked
            </button>
          )}
        </div>
      </header>

      <main className="max-w-md mx-auto px-4 pt-4 space-y-4">
        {activeTab === "meals" && (
          <>
            <div className="flex gap-1.5 overflow-x-auto pb-1">
              {DAYS_OF_WEEK.map((day) => {
                const active = day === selectedDay;
                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() => setSelectedDay(day)}
                    className={`shrink-0 rounded-xl px-3 py-2 text-xs font-semibold transition ${
                      active
                        ? "bg-slate-900 text-white"
                        : "bg-white text-slate-700 border border-slate-200"
                    }`}
                  >
                    {day.slice(0, 3)}
                  </button>
                );
              })}
            </div>

            <section className="rounded-2xl bg-white border border-slate-200 p-4 shadow-xs space-y-2.5">
              <div className="flex items-baseline justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  {selectedDay} Protein (1 Person)
                </span>
                <span className="text-base font-bold text-slate-900">
                  {dayNutrition.proteinG}g / {proteinGoal}g
                </span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full bg-emerald-600 rounded-full transition-all"
                  style={{ width: `${proteinPct}%` }}
                />
              </div>
              <div className="flex justify-between text-xs text-slate-600 pt-0.5">
                <span>Total Carbs: {dayNutrition.carbsG}g</span>
                <span>Fiber: {dayNutrition.fiberG}g</span>
                <span>Fat: {dayNutrition.fatG}g</span>
              </div>
            </section>

            <section className="space-y-3">
              {DAILY_SLOTS.map((slot) => {
                const entry = dayEntries.find((e) => e.slot === slot);
                if (!entry) return null;
                const recipe = recipesById[entry.recipeId];
                if (!recipe) return null;

                const mealMacros = scaleNutrition(
                  getRecipePerServingNutrition(recipe),
                  entry.servingsConsumed
                );

                return (
                  <article
                    key={`${entry.day}-${entry.slot}`}
                    className="rounded-2xl bg-white border border-slate-200 p-4 shadow-xs space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                          {SLOT_LABELS[slot]} •{" "}
                          {recipe.batchPrepFriendly ? "Batch Prep" : "Quick"}
                        </span>
                        <h2 className="text-sm font-bold text-slate-900 mt-0.5">
                          {recipe.title}
                        </h2>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            setSwapTarget({
                              day: entry.day,
                              slot,
                              currentRecipeId: entry.recipeId,
                            })
                          }
                          className="rounded-lg px-2.5 py-1 text-xs font-semibold border bg-emerald-50 border-emerald-200 text-emerald-800 active:bg-emerald-100"
                        >
                          Swap
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleFavorite(entry.day, slot)}
                          aria-label="Toggle favorite"
                          className={`rounded-lg px-2 py-1 text-xs font-semibold border ${
                            entry.favorite
                              ? "bg-amber-50 border-amber-300 text-amber-800"
                              : "bg-slate-50 border-slate-200 text-slate-500"
                          }`}
                        >
                          {entry.favorite ? "★ Fav" : "☆"}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleLock(entry.day, slot)}
                          aria-label="Toggle meal lock"
                          className={`rounded-lg px-2.5 py-1 text-xs font-semibold border ${
                            entry.locked
                              ? "bg-slate-900 border-slate-900 text-white"
                              : "bg-slate-50 border-slate-200 text-slate-700"
                          }`}
                        >
                          {entry.locked ? "Locked" : "Lock"}
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-xs text-slate-600 pt-1 border-t border-slate-100">
                      <span>
                        <strong className="text-slate-900">
                          {mealMacros.proteinG}g
                        </strong>{" "}
                        protein • {mealMacros.carbsG}g carbs • {mealMacros.fatG}g
                        fat
                      </span>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            handleAdjustServings(entry.day, slot, -0.5)
                          }
                          className="h-7 w-7 rounded-lg border border-slate-200 font-bold text-slate-700 active:bg-slate-100"
                        >
                          -
                        </button>
                        <span className="min-w-[3.2rem] text-center font-semibold text-slate-800">
                          {entry.servingsConsumed} srv
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            handleAdjustServings(entry.day, slot, 0.5)
                          }
                          className="h-7 w-7 rounded-lg border border-slate-200 font-bold text-slate-700 active:bg-slate-100"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </section>
          </>
        )}

        {activeTab === "grocery" && (
          <>
            <section className="rounded-2xl bg-white border border-slate-200 p-4 shadow-xs space-y-3">
              <div className="flex items-baseline justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Estimated Weekly Total
                </span>
                <span className="text-xl font-bold text-slate-900">
                  ${grocerySummary.totalEstimatedCost.toFixed(2)}
                </span>
              </div>

              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-600">
                  Budget: ${settings.weeklyBudgetUsd.toFixed(2)}
                </span>
                <span
                  className={`font-semibold ${
                    budgetRemaining >= 0 ? "text-emerald-700" : "text-rose-700"
                  }`}
                >
                  {budgetRemaining >= 0
                    ? `$${budgetRemaining.toFixed(2)} under budget`
                    : `$${Math.abs(budgetRemaining).toFixed(2)} over budget`}
                </span>
              </div>

              <HouseholdSizeToggle
                value={settings.householdSize}
                onChange={(nextSize) =>
                  setSettings((prev) => ({ ...prev, householdSize: nextSize }))
                }
              />

              <p className="text-[11px] leading-relaxed text-slate-500 bg-slate-50 rounded-xl p-2.5 border border-slate-100">
                Prices are tagged as <strong>Estimate</strong> or{" "}
                <strong>Online Ref</strong> until verified at{" "}
                <strong>H-E-B Melissa #808</strong> (no unverified live H-E-B
                API). Instacart list handoff may not reflect exact Melissa #808
                store fulfillment or shelf pricing.
              </p>
            </section>

            <section className="space-y-2.5">
              {grocerySummary.items.map((item) => {
                const badge = PRICE_SOURCE_META[item.priceSource];
                return (
                  <button
                    key={item.ingredientId}
                    type="button"
                    onClick={() => handleToggleGrocery(item.ingredientId)}
                    className={`w-full text-left rounded-2xl border p-3.5 transition flex items-start justify-between gap-3 ${
                      item.checked
                        ? "bg-slate-100 border-slate-200 opacity-65"
                        : "bg-white border-slate-200 shadow-xs"
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span
                          className={`inline-flex h-5 w-5 items-center justify-center rounded-md border text-xs font-bold ${
                            item.checked
                              ? "bg-emerald-600 border-emerald-600 text-white"
                              : "border-slate-300 text-transparent"
                          }`}
                        >
                          ✓
                        </span>
                        <span
                          className={`text-sm font-semibold ${
                            item.checked
                              ? "line-through text-slate-500"
                              : "text-slate-900"
                          }`}
                        >
                          {item.name}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 pl-7">
                        Buy <strong>{item.packagesNeeded}×</strong> (
                        {item.packageLabel}) • Needs {item.totalRecipeQuantity}{" "}
                        {item.unit}
                      </p>
                      {item.substitutionNote && (
                        <p className="text-[11px] text-slate-500 pl-7">
                          Sub: {item.substitutionNote}
                        </p>
                      )}
                    </div>

                    <div className="text-right shrink-0 space-y-1">
                      <div className="text-sm font-bold text-slate-900">
                        ${item.estimatedCost.toFixed(2)}
                      </div>
                      <span
                        className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold ${badge.badgeClass}`}
                      >
                        {badge.label}
                      </span>
                    </div>
                  </button>
                );
              })}
            </section>
          </>
        )}

        {activeTab === "prep" && (
          <>
            <section className="rounded-2xl bg-white border border-slate-200 p-4 shadow-xs space-y-3">
              <h2 className="text-sm font-bold text-slate-900">
                Sunday Batch Prep Checklist
              </h2>
              <div className="space-y-2">
                {prepTasks.map((task) => (
                  <button
                    key={task.id}
                    type="button"
                    onClick={() => handleTogglePrepTask(task.id)}
                    className="w-full text-left flex items-start gap-3 rounded-xl p-2.5 bg-slate-50 border border-slate-100"
                  >
                    <span
                      className={`mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md border text-xs font-bold ${
                        task.checked
                          ? "bg-emerald-600 border-emerald-600 text-white"
                          : "bg-white border-slate-300 text-transparent"
                      }`}
                    >
                      ✓
                    </span>
                    <div>
                      <div
                        className={`text-sm font-medium ${
                          task.checked
                            ? "line-through text-slate-400"
                            : "text-slate-900"
                        }`}
                      >
                        {task.label}
                      </div>
                      <div className="text-xs text-slate-500">
                        {task.timingNote}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </section>

            <section className="rounded-2xl bg-white border border-slate-200 p-4 shadow-xs space-y-3">
              <h2 className="text-sm font-bold text-slate-900">
                Weekly Fuel Preferences
              </h2>
              <HouseholdSizeToggle
                value={settings.householdSize}
                onChange={(nextSize) =>
                  setSettings((prev) => ({ ...prev, householdSize: nextSize }))
                }
              />

              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-600">
                  Daily Protein Target (grams)
                </span>
                <input
                  type="number"
                  min={50}
                  max={350}
                  value={settings.dailyProteinGoalG}
                  onChange={(e) =>
                    setSettings((prev) => ({
                      ...prev,
                      dailyProteinGoalG: Number(e.target.value) || 150,
                    }))
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-600">
                  Weekly Grocery Budget (USD)
                </span>
                <input
                  type="number"
                  min={20}
                  max={1000}
                  step={5}
                  value={settings.weeklyBudgetUsd}
                  onChange={(e) =>
                    setSettings((prev) => ({
                      ...prev,
                      weeklyBudgetUsd: Number(e.target.value) || 135,
                    }))
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold"
                />
              </label>

              <div className="text-xs text-slate-500 pt-1">
                Excluded: Pork, Fish, Mushrooms, Tomatoes, Onions, Bell Peppers,
                Artificial Food Dyes • Archived weeks: {history.length}
              </div>
            </section>
          </>
        )}
      </main>

      <MealSwapModal
        isOpen={swapTarget !== null}
        day={swapTarget?.day ?? "Sunday"}
        slot={swapTarget?.slot ?? "lunch"}
        currentRecipeId={swapTarget?.currentRecipeId ?? ""}
        catalog={RECIPE_CATALOG}
        plan={plan}
        onClose={() => setSwapTarget(null)}
        onSelectRecipe={(newRecipeId, lockAfterSwap) => {
          if (!swapTarget) return;
          handleSwapRecipe(
            swapTarget.day,
            swapTarget.slot,
            newRecipeId,
            lockAfterSwap
          );
        }}
      />

      <nav className="fixed bottom-0 inset-x-0 z-20 bg-white border-t border-slate-200 pb-[env(safe-area-inset-bottom)]">
        <div className="max-w-md mx-auto grid grid-cols-3">
          {(
            [
              { id: "meals", label: "Meals" },
              { id: "grocery", label: "Grocery" },
              { id: "prep", label: "Prep & Goal" },
            ] as const
          ).map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`py-3 text-xs font-bold transition ${
                  isActive
                    ? "text-slate-900 border-t-2 border-slate-900 -mt-[1px]"
                    : "text-slate-400"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
