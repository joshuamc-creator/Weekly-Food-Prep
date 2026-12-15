import {
  ConsolidatedGroceryItem,
  DayOfWeek,
  PlannedMealEntry,
  WeeklyFuelSettings,
} from "../types/mealPlan";
import { DAILY_PROTEIN_GOAL_G } from "./engine";

export interface PrepTaskItem {
  id: string;
  label: string;
  timingNote: string;
  checked: boolean;
}

export interface ArchivedWeek {
  id: string;
  savedAtIso: string;
  estimatedCost: number;
  plan: PlannedMealEntry[];
}

export interface PersistedWeeklyFuelState {
  selectedDay: DayOfWeek;
  plan: PlannedMealEntry[];
  checkedGroceryIds: string[];
  prepTasks: PrepTaskItem[];
  settings: WeeklyFuelSettings;
  history: ArchivedWeek[];
}

const STORAGE_KEY = "weekly_fuel_state_v1";

export const DEFAULT_PREP_TASKS: PrepTaskItem[] = [
  {
    id: "prep-1",
    label: "Batch-cook ground turkey & zucchini skillet",
    timingNote: "Sunday • ~30 min",
    checked: false,
  },
  {
    id: "prep-2",
    label: "Bake lemon-herb chicken breasts & trim green beans",
    timingNote: "Sunday • ~35 min",
    checked: false,
  },
  {
    id: "prep-3",
    label: "Cook ground chicken & roast riced cauliflower",
    timingNote: "Sunday • ~30 min",
    checked: false,
  },
  {
    id: "prep-4",
    label: "Bake cottage cheese & almond flour protein squares",
    timingNote: "Sunday • ~35 min",
    checked: false,
  },
  {
    id: "prep-5",
    label: "Portion grab-and-go Greek yogurt & snack packs",
    timingNote: "Sunday • ~10 min",
    checked: false,
  },
];

export const DEFAULT_SETTINGS: WeeklyFuelSettings = {
  dailyProteinGoalG: DAILY_PROTEIN_GOAL_G,
  weeklyBudgetUsd: 135,
  preferredStoreLabel: "H-E-B Melissa #808 (1230 Central Expy)",
  householdSize: 1,
};

export function loadWeeklyFuelState(
  fallbackPlan: PlannedMealEntry[]
): PersistedWeeklyFuelState {
  const fallback: PersistedWeeklyFuelState = {
    selectedDay: "Sunday",
    plan: fallbackPlan,
    checkedGroceryIds: [],
    prepTasks: DEFAULT_PREP_TASKS,
    settings: DEFAULT_SETTINGS,
    history: [],
  };

  if (typeof window === "undefined") return fallback;

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<PersistedWeeklyFuelState>;

    return {
      selectedDay: parsed.selectedDay ?? "Sunday",
      plan:
        Array.isArray(parsed.plan) && parsed.plan.length > 0
          ? parsed.plan
          : fallbackPlan,
      checkedGroceryIds: Array.isArray(parsed.checkedGroceryIds)
        ? parsed.checkedGroceryIds
        : [],
      prepTasks:
        Array.isArray(parsed.prepTasks) && parsed.prepTasks.length > 0
          ? parsed.prepTasks
          : DEFAULT_PREP_TASKS,
      settings: {
        ...DEFAULT_SETTINGS,
        ...(parsed.settings ?? {}),
        householdSize: Math.max(
          1,
          Math.min(12, Math.round(parsed.settings?.householdSize ?? 1))
        ),
      },
      history: Array.isArray(parsed.history) ? parsed.history : [],
    };
  } catch {
    return fallback;
  }
}

export function saveWeeklyFuelState(state: PersistedWeeklyFuelState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors in restricted browsing modes
  }
}

export function applyCheckedStateToGrocery(
  items: ConsolidatedGroceryItem[],
  checkedIds: string[]
): ConsolidatedGroceryItem[] {
  const checkedSet = new Set(checkedIds);
  return items.map((item) => ({
    ...item,
    checked: checkedSet.has(item.ingredientId),
  }));
}
