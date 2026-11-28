import { GoogleGenAI, ThinkingLevel } from "@google/genai";
import { createHash } from "crypto";
import type { LiveAqiSnapshot } from "../../src/types/aqi.js";
import type { HouseholdProfile, LocaleCode } from "../../src/types/household.js";
import type { AiActionPlanResponse, DeterministicImpactBundle } from "../../src/types/plan.js";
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

let cachedAi: GoogleGenAI | null = null;

export function computeProfileHash(profile: HouseholdProfile): string {
  return createHash("sha256")
    .update(JSON.stringify(profile))
    .digest("hex")
    .slice(0, 12);
}

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY" || apiKey === "your_gemini_api_key") {
    throw new Error("GEMINI_API_KEY is not configured.");
  }
  if (!cachedAi) {
    cachedAi = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
  }
  return cachedAi;
}

export async function generateGroundedActionPlan(
  snapshot: LiveAqiSnapshot,
  profile: HouseholdProfile,
  impact: DeterministicImpactBundle,
  locale: LocaleCode,
  profileHash?: string
): Promise<AiActionPlanResponse> {
  const ai = getAiClient();
  const systemInstruction = buildSystemInstruction(locale);
  const prompt = buildPlanPrompt(snapshot, profile, impact);
  const resolvedHash = profileHash ?? computeProfileHash(profile);

  let lastError: unknown = null;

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
        },
      });

      const rawText = (response.text ?? "").trim();
      if (!rawText) {
        throw new Error(`Empty response from ${model}`);
      }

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
    } catch (err) {
      lastError = err;
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("Gemini synthesis models are temporarily unavailable.");
}
