/**
 * @fileoverview Idle task scheduling helpers and AI plan request router.
 */

import { fetchGroundedActionPlan, translateActionPlan } from "./planApiClient.js";
import type { LiveAqiSnapshot } from "../types/aqi.js";
import type { HouseholdProfile, LocaleCode } from "../types/household.js";
import type { AiActionPlanResponse } from "../types/plan.js";

/** Schedules low-priority non-blocking browser work cleanly. */
export function scheduleIdleTask(fn: () => void): { id: number; idle: boolean } {
  if (typeof requestIdleCallback === "function") {
    return { id: requestIdleCallback(fn, { timeout: 200 }), idle: true };
  }
  return { id: window.setTimeout(fn, 0), idle: false };
}

/** Cancels a scheduled idle or timeout callback handle. */
export function cancelIdleTask(handle: { id: number; idle: boolean }): void {
  if (handle.idle && typeof cancelIdleCallback === "function") cancelIdleCallback(handle.id);
  else clearTimeout(handle.id);
}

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
