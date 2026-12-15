"use client";

import React, { useMemo, useState } from "react";
import {
  DayOfWeek,
  MealSlotType,
  PlannedMealEntry,
  Recipe,
} from "../types/mealPlan";
import { getSwapOptionsForSlot } from "../lib/swapCandidates";

interface MealSwapModalProps {
  isOpen: boolean;
  day: DayOfWeek;
  slot: MealSlotType;
  currentRecipeId: string;
  catalog: Recipe[];
  plan: PlannedMealEntry[];
  onClose: () => void;
  onSelectRecipe: (recipeId: string, lockAfterSwap: boolean) => void;
}

const SLOT_DISPLAY: Record<MealSlotType, string> = {
  breakfast: "Breakfast",
  lunch: "Lunch",
  dinner: "Dinner",
  snack1: "Snack 1",
  snack2: "Snack 2",
};

export function MealSwapModal({
  isOpen,
  day,
  slot,
  currentRecipeId,
  catalog,
  plan,
  onClose,
  onSelectRecipe,
}: MealSwapModalProps) {
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [lockAfterSwap, setLockAfterSwap] = useState(true);

  const options = useMemo(
    () => getSwapOptionsForSlot(catalog, plan, slot),
    [catalog, plan, slot]
  );

  const visibleOptions = useMemo(
    () => (onlyFavorites ? options.filter((o) => o.isFavorite) : options),
    [options, onlyFavorites]
  );

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center bg-slate-950/50 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label={`Swap ${SLOT_DISPLAY[slot]} for ${day}`}
    >
      <div className="w-full max-w-md rounded-t-3xl bg-white p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-2xl max-h-[85vh] flex flex-col gap-3">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              {day} • {SLOT_DISPLAY[slot]}
            </p>
            <h2 className="text-base font-bold text-slate-900">
              Choose a Compliant Meal
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700 active:bg-slate-200"
          >
            Done
          </button>
        </div>

        <div className="flex items-center justify-between gap-2">
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => setOnlyFavorites(false)}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold ${
                !onlyFavorites
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-600"
              }`}
            >
              All ({options.length})
            </button>
            <button
              type="button"
              onClick={() => setOnlyFavorites(true)}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold ${
                onlyFavorites
                  ? "bg-amber-500 text-white"
                  : "bg-slate-100 text-slate-600"
              }`}
            >
              Favorites ({options.filter((o) => o.isFavorite).length})
            </button>
          </div>

          <label className="flex items-center gap-1.5 text-xs font-medium text-slate-600">
            <input
              type="checkbox"
              checked={lockAfterSwap}
              onChange={(e) => setLockAfterSwap(e.target.checked)}
              className="rounded border-slate-300"
            />
            Lock slot
          </label>
        </div>

        <div className="overflow-y-auto space-y-2.5 pr-0.5">
          {visibleOptions.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
              No saved favorites yet. Star any meal on your weekly plan to list it
              here.
            </div>
          ) : (
            visibleOptions.map(
              ({ recipe, perServing, isFavorite, matchesSlot }) => {
                const isCurrent = recipe.id === currentRecipeId;
                return (
                  <button
                    key={recipe.id}
                    type="button"
                    onClick={() => {
                      onSelectRecipe(recipe.id, lockAfterSwap);
                      onClose();
                    }}
                    className={`w-full text-left rounded-2xl border p-3.5 transition ${
                      isCurrent
                        ? "border-slate-900 bg-slate-50"
                        : "border-slate-200 bg-white active:bg-slate-50"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-sm font-bold text-slate-900">
                            {recipe.title}
                          </span>
                          {isCurrent && (
                            <span className="rounded-full bg-slate-900 px-2 py-0.5 text-[10px] font-semibold text-white">
                              Current
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {matchesSlot
                            ? `Fits ${SLOT_DISPLAY[slot]}`
                            : "Cross-slot option"}
                          {" • "}
                          {recipe.batchPrepFriendly
                            ? `Batch Prep (${recipe.batchServings} srv)`
                            : "Quick prep"}
                          {" • "}
                          {recipe.prepMinutes} min
                        </p>
                      </div>
                      {isFavorite && (
                        <span className="rounded-lg bg-amber-50 border border-amber-200 px-2 py-0.5 text-xs font-semibold text-amber-800 shrink-0">
                          ★ Fav
                        </span>
                      )}
                    </div>

                    <div className="mt-2.5 pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
                      <span>
                        <strong className="text-slate-900">
                          {perServing.proteinG}g
                        </strong>{" "}
                        protein / srv
                      </span>
                      <span>
                        {perServing.carbsG}g carbs • {perServing.fatG}g fat
                      </span>
                    </div>
                  </button>
                );
              }
            )
          )}
        </div>
      </div>
    </div>
  );
}
