/**
 * @fileoverview Commute CO2 savings calculator using WRI India / TERI emission factors.
 */

import { API_LIMITS, CPCB_HEALTH_CONSTANTS } from "../../constants/airQuality.js";
import type { CommuteMode } from "../../types/household.js";
import type { CommuteSwapSummary } from "../../types/plan.js";

/** Lifecycle passenger-kilometer CO2 intensity (`g CO2 / pkm`) for Indian urban modes. */
export const INDIA_CO2_G_PER_PKM: Record<CommuteMode, number> = {
  petrol_car: 150,
  diesel_car: 135,
  two_wheeler: 52,
  auto_rickshaw: 75,
  metro_rail: 38,
  city_bus: 30,
  cycle_or_walk: 0,
};

/**
 * Recommends a lower-emission commute mode accounting for round-trip distance and ambient NAQI.
 */
export function recommendLowerEmissionMode(
  current: CommuteMode,
  roundTripKm: number,
  naqi: number
): CommuteMode {
  if (current === "cycle_or_walk") {
    return naqi > 250 ? "metro_rail" : "cycle_or_walk";
  }
  if (roundTripKm <= 4 && naqi <= 150) {
    return "cycle_or_walk";
  }
  if (current === "petrol_car" || current === "diesel_car" || current === "auto_rickshaw") {
    return "metro_rail";
  }
  if (current === "two_wheeler") {
    return naqi > 200 ? "metro_rail" : "city_bus";
  }
  if (current === "metro_rail") {
    return "metro_rail";
  }
  return "city_bus";
}

/**
 * Computes daily grams and monthly kilograms of CO2 avoided by adopting a cleaner commute swap.
 */
export function computeCommuteSwap(
  currentMode: CommuteMode,
  roundTripKm: number,
  naqi: number,
  overrideTarget?: CommuteMode
): CommuteSwapSummary {
  const safeKm = Math.max(
    0,
    Math.min(API_LIMITS.maxRoundTripKm, Number.isFinite(roundTripKm) ? roundTripKm : 0)
  );
  const recommendedMode = overrideTarget ?? recommendLowerEmissionMode(currentMode, safeKm, naqi);

  const currentFactor = INDIA_CO2_G_PER_PKM[currentMode];
  const recommendedFactor = INDIA_CO2_G_PER_PKM[recommendedMode];

  const currentDailyCo2Grams = Math.round(currentFactor * safeKm);
  const recommendedDailyCo2Grams = Math.round(recommendedFactor * safeKm);
  const dailyCo2SavedGrams = Math.max(0, currentDailyCo2Grams - recommendedDailyCo2Grams);
  const monthlyCo2SavedKg = Number(
    ((dailyCo2SavedGrams * CPCB_HEALTH_CONSTANTS.workingDaysPerMonth) / 1000).toFixed(1)
  );

  return {
    currentMode,
    recommendedMode,
    dailyCo2SavedGrams,
    monthlyCo2SavedKg,
    currentDailyCo2Grams,
    recommendedDailyCo2Grams,
    assumptionNote: "WRI India / TERI passenger-km factors across 22 working days/month.",
  };
}
