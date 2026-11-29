/**
 * @fileoverview Grounded Gemini AI plan generator with model fallback chain,
 * strict JSON schema enforcement, and per-request timeouts.
 */

import { ThinkingLevel } from "@google/genai";
import { createHash } from "crypto";
import { API_LIMITS } from "../../src/constants/airQuality.js";
import type { LiveAqiSnapshot } from "../../src/types/aqi.js";
import type { HouseholdProfile, LocaleCode } from "../../src/types/household.js";
import type { AiActionPlanResponse, DeterministicImpactBundle } from "../../src/types/plan.js";
import { getSharedGeminiClient } from "./aiClientFactory.js";
import {
  ACTION_PLAN_RESPONSE_SCHEMA,
  AiPlanPayloadSchema,
  buildPlanPrompt,
  buildSystemInstruction,
} from "./planSchema.js";
import { formatIstTimestamp } from "./ttlCache.js";

const MODEL_CHAIN = [
  "gemini-4-hydrogen",
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
] as const;

/**
 * Computes a stable short digest for a household configuration used in plan cache keys.
 *
 * @param profile Validated household configuration.
 * @returns 12-character hexadecimal SHA-256 prefix.
 */
export function computeProfileHash(profile: HouseholdProfile): string {
  return createHash("sha256").update(JSON.stringify(profile)).digest("hex").slice(0, 12);
}

/**
 * Synthesizes a localized, grounded daily clean-air plan using Gemini structured output.
 *
 * @param snapshot Verified live city air quality snapshot.
 * @param profile Household member and commute profile.
 * @param impact Deterministic exposure, commute, and HEPA sizing calculations.
 * @param locale Requested output language (`en`, `hi`, or `bn`).
 * @param profileHash Optional precomputed household digest.
 * @returns Validated AI action plan annotated with model and IST timestamp.
 */
export async function generateGroundedActionPlan(
  snapshot: LiveAqiSnapshot,
  profile: HouseholdProfile,
  impact: DeterministicImpactBundle,
  locale: LocaleCode,
  profileHash?: string
): Promise<AiActionPlanResponse> {
  const ai = getSharedGeminiClient();
  const systemInstruction = buildSystemInstruction(locale);
  const prompt = buildPlanPrompt(snapshot, profile, impact);
  const resolvedHash = profileHash ?? computeProfileHash(profile);

  for (const model of MODEL_CHAIN) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          systemInstruction,
          responseMimeType: "application/json",
          responseSchema: ACTION_PLAN_RESPONSE_SCHEMA,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          maxOutputTokens: 8192,
          abortSignal: AbortSignal.timeout(API_LIMITS.geminiTimeoutMs),
        },
      });

      const rawText = (response.text ?? "").trim();
      if (!rawText) continue;

      const parsedJson = JSON.parse(rawText) as unknown;
      const validated = AiPlanPayloadSchema.parse(parsedJson);

      return {
        locale,
        modelUsed: model,
        generatedAtIst: formatIstTimestamp(),
        meta: {
          cityName: snapshot.cityName,
          latitude: snapshot.latitude,
          longitude: snapshot.longitude,
          naqi: snapshot.naqi,
          locale,
          profileHash: resolvedHash,
          isInstantDeterministic: false,
        },
        ...validated,
      };
    } catch {
      // Try next fallback model without exposing internal exception strings.
    }
  }

  throw new Error("GEMINI_UNAVAILABLE");
}
