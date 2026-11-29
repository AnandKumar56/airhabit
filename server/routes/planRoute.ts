/**
 * @fileoverview Grounded household AI action-plan synthesis and multilingual translation
 * routes with Zod validation, LRU plan caching, numeric guardrails, and no-store privacy.
 */

import { Router } from "express";
import type { z } from "zod";
import { API_LIMITS } from "../../src/constants/airQuality.js";
import { buildDeterministicImpactBundle } from "../../src/lib/impact/memberVerdictEngine.js";
import type { LiveAqiSnapshot } from "../../src/types/aqi.js";
import type { AiActionPlanResponse } from "../../src/types/plan.js";
import { PlanRequestSchema, TranslateRequestSchema } from "../schemas/planRequestSchemas.js";
import { BoundedLruCache } from "../services/boundedCache.js";
import { computeProfileHash, generateGroundedActionPlan } from "../services/geminiClient.js";
import { requireHttpMethods } from "../services/httpMethodGuard.js";
import { applyPlanNumericGuardrail } from "../services/planGuardrail.js";
import { translateActionPlanFast } from "../services/planTranslateClient.js";

const planCache = new BoundedLruCache<AiActionPlanResponse>(
  API_LIMITS.cacheTtlPlanMs,
  API_LIMITS.maxCacheEntries
);

function buildPlanCacheKey(lat: number, lon: number, naqi: number, locale: string, hash: string) {
  return `${lat.toFixed(2)},${lon.toFixed(2)}:${Math.round(naqi / 5) * 5}:${locale}:${hash}`;
}

function firstZodMessage(error: z.ZodError, fallback: string): string {
  return error.issues[0]?.message ?? fallback;
}

function resolveSafeAiErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message === "GEMINI_UNCONFIGURED") {
    return "AI guidance is currently using deterministic mode because GEMINI_API_KEY is not configured.";
  }
  return fallback;
}

/** Express router for `/api/plan` and `/api/plan/translate`. */
export const planRouter = Router();

planRouter.all("/", requireHttpMethods(["POST"]));
planRouter.all("/translate", requireHttpMethods(["POST"]));

planRouter.post("/", async (req, res) => {
  const parsed = PlanRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: "INVALID_PLAN_REQUEST",
      message: firstZodMessage(parsed.error, "Invalid household plan payload."),
    });
    return;
  }

  const { snapshot, profile, locale } = parsed.data;
  const fullSnapshot: LiveAqiSnapshot = {
    ...snapshot,
    hourly48h: [],
    provenance: {
      sourceName: "Open-Meteo Live Atmospheric Grid",
      stationOrGrid: `${snapshot.latitude.toFixed(2)}, ${snapshot.longitude.toFixed(2)}`,
      updatedAtIst: "",
      cacheHit: false,
    },
  };

  const impact = buildDeterministicImpactBundle(fullSnapshot, profile);
  const profileHash = computeProfileHash(profile);
  const cacheKey = buildPlanCacheKey(
    snapshot.latitude,
    snapshot.longitude,
    snapshot.naqi,
    locale,
    profileHash
  );

  res.setHeader("Cache-Control", "no-store");
  const cachedPlan = planCache.get(cacheKey);
  if (cachedPlan) {
    res.json({ impact, plan: cachedPlan });
    return;
  }

  try {
    const rawPlan = await generateGroundedActionPlan(
      fullSnapshot,
      profile,
      impact,
      locale,
      profileHash
    );
    const plan = applyPlanNumericGuardrail(rawPlan, fullSnapshot, impact);
    planCache.set(cacheKey, plan);
    res.json({ impact, plan });
  } catch (err) {
    res.status(503).json({
      error: "AI_SYNTHESIS_UNAVAILABLE",
      message: resolveSafeAiErrorMessage(
        err,
        "AI action plan synthesis is temporarily unavailable. Deterministic guidance remains active."
      ),
      impact,
    });
  }
});

planRouter.post("/translate", async (req, res) => {
  const parsed = TranslateRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: "INVALID_TRANSLATE_REQUEST",
      message: firstZodMessage(parsed.error, "Invalid translation payload."),
    });
    return;
  }

  const { targetLocale, sourcePlan, snapshot, profile } = parsed.data;
  const profileHash = computeProfileHash(profile);
  const cacheKey = buildPlanCacheKey(
    snapshot.latitude,
    snapshot.longitude,
    snapshot.naqi,
    targetLocale,
    profileHash
  );

  res.setHeader("Cache-Control", "no-store");
  const cachedPlan = planCache.get(cacheKey);
  if (cachedPlan) {
    res.json({ plan: cachedPlan });
    return;
  }

  const impact = buildDeterministicImpactBundle(snapshot, profile);
  try {
    const translated = await translateActionPlanFast(
      sourcePlan as AiActionPlanResponse,
      targetLocale
    );
    const plan = applyPlanNumericGuardrail(translated, snapshot, impact);
    planCache.set(cacheKey, plan);
    res.json({ plan });
  } catch (err) {
    res.status(503).json({
      error: "AI_TRANSLATE_UNAVAILABLE",
      message: resolveSafeAiErrorMessage(
        err,
        "Localized translation service is temporarily unavailable."
      ),
    });
  }
});
