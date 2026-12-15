"use client";

import React from "react";

interface HouseholdSizeToggleProps {
  value: number;
  onChange: (nextSize: number) => void;
}

const HEADCOUNT_OPTIONS = [1, 2, 3, 4, 5, 6];

export function HouseholdSizeToggle({
  value,
  onChange,
}: HouseholdSizeToggleProps) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-slate-700">
          Cooking For
        </span>
        <span className="text-xs font-bold text-slate-900">
          {value} {value === 1 ? "person" : "people"}
        </span>
      </div>
      <div
        role="group"
        aria-label="Number of people cooking for"
        className="grid grid-cols-6 gap-1 rounded-xl bg-slate-100 p-1"
      >
        {HEADCOUNT_OPTIONS.map((count) => {
          const active = value === count;
          return (
            <button
              key={count}
              type="button"
              onClick={() => onChange(count)}
              className={`rounded-lg py-1.5 text-xs font-bold transition ${
                active
                  ? "bg-slate-900 text-white shadow-2xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {count === 6 ? "6+" : count}
            </button>
          );
        })}
      </div>
      <p className="text-[11px] text-slate-500">
        Scales weekly grocery quantities &amp; H-E-B packages while keeping your
        personal protein target per person.
      </p>
    </div>
  );
}
