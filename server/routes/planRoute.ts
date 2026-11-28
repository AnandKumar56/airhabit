import { Router } from "express";
import { z } from "zod";
import { buildDeterministicImpactBundle } from "../../src/lib/impact/memberVerdictEngine.js";
import type { LiveAqiSnapshot } from "../../src/types/aqi.js";
import type { AiActionPlanResponse } from "../../src/types/plan.js";
import { BoundedLruCache } from "../services/boundedCache.js";
import { computeProfileHash, generateGroundedActionPlan } from "../services/geminiClient.js";
import { applyPlanNumericGuardrail } from "../services/planGuardrail.js";
import { AiPlanPayloadSchema } from "../services/planSchema.js";
import { translateActionPlanFast } from "../services/planTranslateClient.js";

const MemberSchema = z.object({
  id: z.string().min(1).max(40),
  role: z.enum(["child", "senior", "asthma", "commuter"]),
  label: z.string().min(1).max(60),
  ageYears: z.number().min(1).max(110),
  outdoorHoursPerDay: z.number().min(0.2).max(14),
  currentMask: z.enum(["none", "cloth", "surgical", "n95"]),
});

const ProfileSchema = z.object({
  members: z.array(MemberSchema).min(1).max(8),
  commuteMode: z.enum([
    "petrol_car",
    "diesel_car",
    "two_wheeler",
    "auto_rickshaw",
    "metro_rail",
    "city_bus",
    "cycle_or_walk",
  ]),
  roundTripKm: z.number().min(0).max(120),
  cookingFuel: z.enum(["gas_tadka", "induction", "biomass"]),
  usesIncenseOrCoil: z.boolean(),
  hasAirPurifier: z.boolean(),
  roomSqFt: z.number().min(60).max(800),
});

const SnapshotSchema = z.object({
  cityName: z.string().min(1).max(80),
  stateName: z.string().min(1).max(80),
  latitude: z.number().min(6.0).max(38.0),
  longitude: z.number().min(68.0).max(98.0),
  naqi: z.number().min(0).max(500),
  category: z.enum(["Good", "Satisfactory", "Moderate", "Poor", "Very Poor", "Severe"]),
  categoryHex: z.string(),
  grapStage: z.enum(["None", "Stage I", "Stage II", "Stage III", "Stage IV"]),
  prominentPollutant: z.enum(["pm25", "pm10", "no2", "so2", "o3", "co"]),
  isOfficialMinimumMet: z.boolean(),
  pollutants: z.array(
    z.object({
      key: z.enum(["pm25", "pm10", "no2", "so2", "o3", "co"]),
      label: z.string(),
      value: z.number(),
      unit: z.string(),
      subIndex: z.number(),
    })
  ),
  inversion: z.object({
    risk: z.enum(["low", "moderate", "high"]),
    regime: z.enum(["thermal_inversion_lid", "shallow_mixing_layer", "dispersive_mixing"]),
    temp2mC: z.number(),
    temp80mC: z.number(),
    lapseDeltaC: z.number(),
    boundaryLayerMeters: z.number(),
    windSpeedKmh: z.number(),
    humidityPct: z.number(),
  }),
  safestVentilation: z.object({
    startIso: z.string(),
    endIso: z.string(),
    startLabelIst: z.string(),
    endLabelIst: z.string(),
    avgPm25: z.number(),
    avgNaqi: z.number(),
    avgPm25Naqi: z.number(),
    avgOverallNaqi: z.number(),
    avgO3: z.number(),
    leadPollutant: z.enum(["pm25", "pm10", "no2", "so2", "o3", "co"]),
    avgBoundaryLayerMeters: z.number(),
    windowType: z.enum(["safe_cross_ventilate", "brief_flush_only"]),
  }),
});

const PlanRequestSchema = z.object({
  locale: z.enum(["en", "hi", "bn"]),
  profile: ProfileSchema,
  snapshot: SnapshotSchema,
});

const TranslateRequestSchema = z.object({
  targetLocale: z.enum(["en", "hi", "bn"]),
  profile: ProfileSchema,
  snapshot: SnapshotSchema,
  sourcePlan: AiPlanPayloadSchema.extend({
    locale: z.enum(["en", "hi", "bn"]),
    modelUsed: z.string(),
    generatedAtIst: z.string(),
    meta: z.object({
      cityName: z.string(),
      latitude: z.number(),
      longitude: z.number(),
      naqi: z.number(),
      locale: z.enum(["en", "hi", "bn"]),
      profileHash: z.string(),
    }),
  }),
});

const planCache = new BoundedLruCache<AiActionPlanResponse>(15 * 60 * 1000, 200);

function buildPlanCacheKey(lat: number, lon: number, naqi: number, locale: string, hash: string) {
  return `${lat.toFixed(2)},${lon.toFixed(2)}:${Math.round(naqi / 5) * 5}:${locale}:${hash}`;
}

export const planRouter = Router();

planRouter.post("/", async (req, res) => {
  const parsed = PlanRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: "INVALID_PLAN_REQUEST",
      message: parsed.error.issues[0]?.message ?? "Invalid household plan payload.",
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
  const cacheKey = buildPlanCacheKey(snapshot.latitude, snapshot.longitude, snapshot.naqi, locale, profileHash);

  const cachedPlan = planCache.get(cacheKey);
  if (cachedPlan) {
    res.setHeader("Cache-Control", "no-store");
    res.json({ impact, plan: cachedPlan });
    return;
  }

  try {
    const rawPlan = await generateGroundedActionPlan(fullSnapshot, profile, impact, locale, profileHash);
    const plan = applyPlanNumericGuardrail(rawPlan, fullSnapshot, impact);
    planCache.set(cacheKey, plan);
    res.setHeader("Cache-Control", "no-store");
    res.json({ impact, plan });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "AI action plan synthesis is temporarily unavailable.";
    res.setHeader("Cache-Control", "no-store");
    res.status(503).json({
      error: "AI_SYNTHESIS_UNAVAILABLE",
      message,
      impact,
    });
  }
});

planRouter.post("/translate", async (req, res) => {
  const parsed = TranslateRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: "INVALID_TRANSLATE_REQUEST",
      message: parsed.error.issues[0]?.message ?? "Invalid translation payload.",
    });
    return;
  }

  const { targetLocale, sourcePlan, snapshot, profile } = parsed.data;
  const profileHash = computeProfileHash(profile);
  const cacheKey = buildPlanCacheKey(snapshot.latitude, snapshot.longitude, snapshot.naqi, targetLocale, profileHash);

  const cachedPlan = planCache.get(cacheKey);
  if (cachedPlan) {
    res.setHeader("Cache-Control", "no-store");
    res.json({ plan: cachedPlan });
    return;
  }

  const impact = buildDeterministicImpactBundle(snapshot, profile);
  try {
    const translated = await translateActionPlanFast(sourcePlan as AiActionPlanResponse, targetLocale);
    const plan = applyPlanNumericGuardrail(translated, snapshot, impact);
    planCache.set(cacheKey, plan);
    res.setHeader("Cache-Control", "no-store");
    res.json({ plan });
  } catch (err) {
    res.setHeader("Cache-Control", "no-store");
    res.status(503).json({
      error: "AI_TRANSLATE_UNAVAILABLE",
      message: err instanceof Error ? err.message : "Translation is temporarily unavailable.",
    });
  }
});
