/**
 * @fileoverview Runtime Zod schemas validating household action plan and translation requests.
 */

import { z } from "zod";
import { API_LIMITS, INDIA_BOUNDS } from "../../src/constants/airQuality.js";
import { AiPlanPayloadSchema } from "../services/planSchema.js";

/**
 * Validated household member configuration bounded to clinically meaningful ranges.
 */
export const MemberSchema = z.object({
  id: z.string().trim().min(1).max(40),
  role: z.enum(["child", "senior", "asthma", "commuter"]),
  label: z.string().trim().min(1).max(60),
  ageYears: z.number().finite().min(1).max(110),
  outdoorHoursPerDay: z.number().finite().min(0.2).max(14),
  currentMask: z.enum(["none", "cloth", "surgical", "n95"]),
});

/**
 * Validated household profile payload submitted to AI plan synthesis routes.
 */
export const ProfileSchema = z.object({
  members: z.array(MemberSchema).min(1).max(API_LIMITS.maxMemberCount),
  commuteMode: z.enum([
    "petrol_car",
    "diesel_car",
    "two_wheeler",
    "auto_rickshaw",
    "metro_rail",
    "city_bus",
    "cycle_or_walk",
  ]),
  roundTripKm: z.number().finite().min(0).max(API_LIMITS.maxRoundTripKm),
  cookingFuel: z.enum(["gas_tadka", "induction", "biomass"]),
  usesIncenseOrCoil: z.boolean(),
  hasAirPurifier: z.boolean(),
  roomSqFt: z.number().finite().min(API_LIMITS.minRoomSqFt).max(API_LIMITS.maxRoomSqFt),
});

/**
 * Validated live atmosphere snapshot summary bounded to India coordinates and NAQI limits.
 */
export const SnapshotSchema = z.object({
  cityName: z.string().trim().min(1).max(API_LIMITS.maxCityNameLength),
  stateName: z.string().trim().min(1).max(API_LIMITS.maxCityNameLength),
  latitude: z.number().finite().min(INDIA_BOUNDS.latMin).max(INDIA_BOUNDS.latMax),
  longitude: z.number().finite().min(INDIA_BOUNDS.lonMin).max(INDIA_BOUNDS.lonMax),
  naqi: z.number().finite().min(0).max(500),
  category: z.enum(["Good", "Satisfactory", "Moderate", "Poor", "Very Poor", "Severe"]),
  categoryHex: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  grapStage: z.enum(["None", "Stage I", "Stage II", "Stage III", "Stage IV"]),
  prominentPollutant: z.enum(["pm25", "pm10", "no2", "so2", "o3", "co"]),
  isOfficialMinimumMet: z.boolean(),
  pollutants: z
    .array(
      z.object({
        key: z.enum(["pm25", "pm10", "no2", "so2", "o3", "co"]),
        label: z.string().min(1).max(16),
        value: z.number().finite().min(0).max(5000),
        unit: z.string().min(1).max(16),
        subIndex: z.number().finite().min(0).max(500),
      })
    )
    .min(1)
    .max(6),
  inversion: z.object({
    risk: z.enum(["low", "moderate", "high"]),
    regime: z.enum(["thermal_inversion_lid", "shallow_mixing_layer", "dispersive_mixing"]),
    temp2mC: z.number().finite().min(-30).max(60),
    temp80mC: z.number().finite().min(-30).max(65),
    lapseDeltaC: z.number().finite().min(-20).max(20),
    boundaryLayerMeters: z.number().finite().min(0).max(6000),
    windSpeedKmh: z.number().finite().min(0).max(200),
    humidityPct: z.number().finite().min(0).max(100),
  }),
  safestVentilation: z.object({
    startIso: z.string().max(40),
    endIso: z.string().max(40),
    startLabelIst: z.string().min(1).max(24),
    endLabelIst: z.string().min(1).max(24),
    avgPm25: z.number().finite().min(0).max(2000),
    avgNaqi: z.number().finite().min(0).max(500),
    avgPm25Naqi: z.number().finite().min(0).max(500),
    avgOverallNaqi: z.number().finite().min(0).max(500),
    avgO3: z.number().finite().min(0).max(2000),
    leadPollutant: z.enum(["pm25", "pm10", "no2", "so2", "o3", "co"]),
    avgBoundaryLayerMeters: z.number().finite().min(0).max(6000),
    windowType: z.enum(["safe_cross_ventilate", "brief_flush_only"]),
  }),
});

/**
 * Schema for POST `/api/plan`.
 */
export const PlanRequestSchema = z.object({
  locale: z.enum(["en", "hi", "bn"]),
  profile: ProfileSchema,
  snapshot: SnapshotSchema,
});

/**
 * Schema for POST `/api/plan/translate`.
 */
export const TranslateRequestSchema = z.object({
  targetLocale: z.enum(["en", "hi", "bn"]),
  profile: ProfileSchema,
  snapshot: SnapshotSchema,
  sourcePlan: AiPlanPayloadSchema.extend({
    locale: z.enum(["en", "hi", "bn"]),
    modelUsed: z.string().min(1).max(64),
    generatedAtIst: z.string().max(40),
    meta: z.object({
      cityName: z.string().min(1).max(API_LIMITS.maxCityNameLength),
      latitude: z.number().finite().min(INDIA_BOUNDS.latMin).max(INDIA_BOUNDS.latMax),
      longitude: z.number().finite().min(INDIA_BOUNDS.lonMin).max(INDIA_BOUNDS.lonMax),
      naqi: z.number().finite().min(0).max(500),
      locale: z.enum(["en", "hi", "bn"]),
      profileHash: z.string().min(1).max(64),
    }),
  }),
});
