import {
  fetchGroundedActionPlan,
  translateActionPlan,
} from "./apiClient.js";
import type { LiveAqiSnapshot } from "../types/aqi.js";
import type { HouseholdProfile, LocaleCode } from "../types/household.js";
import type { AiActionPlanResponse } from "../types/plan.js";

/**
 * Resolves either a fast locale translation of an existing AI plan or a fresh grounded plan.
 */
export async function resolveServerPlan(
  snap: LiveAqiSnapshot,
  prof: HouseholdProfile,
  loc: LocaleCode,
  signal: AbortSignal,
  translateSource?: AiActionPlanResponse | null
): Promise<AiActionPlanResponse> {
  const canTranslate =
    translateSource &&
    !translateSource.meta?.isInstantDeterministic &&
    translateSource.meta?.cityName === snap.cityName;

  if (canTranslate) {
    return translateActionPlan(translateSource, snap, prof, loc, signal);
  }
  const response = await fetchGroundedActionPlan(snap, prof, loc, signal);
  return response.plan;
}
