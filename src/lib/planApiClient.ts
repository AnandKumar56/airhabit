/**
 * @fileoverview Client HTTP fetchers for AI plan synthesis and translation endpoints.
 */

import { parseJsonSafely, PlanServiceError } from "./apiClient.js";
import type { LiveAqiSnapshot } from "../types/aqi.js";
import type { HouseholdProfile, LocaleCode } from "../types/household.js";
import type {
  AiActionPlanResponse,
  DeterministicImpactBundle,
  PlanApiResponse,
} from "../types/plan.js";

function serializeSnapshotPayload(snapshot: LiveAqiSnapshot) {
  return {
    cityName: snapshot.cityName,
    stateName: snapshot.stateName,
    latitude: snapshot.latitude,
    longitude: snapshot.longitude,
    naqi: snapshot.naqi,
    category: snapshot.category,
    categoryHex: snapshot.categoryHex,
    grapStage: snapshot.grapStage,
    prominentPollutant: snapshot.prominentPollutant,
    isOfficialMinimumMet: snapshot.isOfficialMinimumMet,
    pollutants: snapshot.pollutants,
    inversion: snapshot.inversion,
    safestVentilation: snapshot.safestVentilation,
  };
}

/**
 * Requests a grounded AI action plan from `POST /api/plan`.
 *
 * @throws PlanServiceError carrying deterministic impact metrics when synthesis fails.
 */
export async function fetchGroundedActionPlan(
  snapshot: LiveAqiSnapshot,
  profile: HouseholdProfile,
  locale: LocaleCode,
  signal?: AbortSignal
): Promise<PlanApiResponse> {
  const res = await fetch("/api/plan", {
    method: "POST",
    signal,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      locale,
      profile,
      snapshot: serializeSnapshotPayload(snapshot),
    }),
  });

  const data = await parseJsonSafely<
    PlanApiResponse & {
      message?: string;
      impact?: DeterministicImpactBundle;
    }
  >(res);
  if (!res.ok || !data) {
    throw new PlanServiceError(
      data?.message ?? "AI plan generation is temporarily unavailable.",
      data?.impact
    );
  }
  return data;
}

/**
 * Translates an existing AI action plan into a target Indian locale via `POST /api/plan/translate`.
 */
export async function translateActionPlan(
  sourcePlan: AiActionPlanResponse,
  snapshot: LiveAqiSnapshot,
  profile: HouseholdProfile,
  targetLocale: LocaleCode,
  signal?: AbortSignal
): Promise<AiActionPlanResponse> {
  const res = await fetch("/api/plan/translate", {
    method: "POST",
    signal,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      targetLocale,
      profile,
      snapshot: serializeSnapshotPayload(snapshot),
      sourcePlan,
    }),
  });

  const data = await parseJsonSafely<{ plan?: AiActionPlanResponse; message?: string }>(res);
  if (!res.ok || !data?.plan) {
    throw new PlanServiceError(data?.message ?? "Translation is temporarily unavailable.");
  }
  return data.plan;
}
