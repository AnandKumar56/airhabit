/**
 * @fileoverview Centralized domain constants, physiological factors, and API limits
 * for Indian CPCB air quality calculation, CADR sizing, and route bounds.
 */

/**
 * Geographic bounding box for mainland and island Indian monitoring stations.
 */
export const INDIA_BOUNDS = {
  latMin: 6.0,
  latMax: 38.0,
  lonMin: 68.0,
  lonMax: 98.0,
} as const;

/**
 * Operational guardrails and server route constraints across Express and Vercel.
 */
export const API_LIMITS = {
  maxJsonLimit: "32kb",
  maxCityNameLength: 80,
  maxMemberCount: 8,
  maxUiMemberCount: 6,
  maxRoundTripKm: 120,
  minRoomSqFt: 60,
  maxRoomSqFt: 800,
  maxUiRoomSqFt: 450,
  upstreamTimeoutMs: 8000,
  geminiTimeoutMs: 15000,
  generalRateLimitPerMin: 90,
  aqiRateLimitPerMin: 60,
  planRateLimitPerMin: 24,
  cacheTtlAqiMs: 10 * 60 * 1000,
  cacheTtlGeocodeMs: 30 * 60 * 1000,
  cacheTtlPlanMs: 15 * 60 * 1000,
  cacheTtlReverseMs: 24 * 60 * 60 * 1000,
  maxCacheEntries: 200,
} as const;

/**
 * Indoor HEPA filtration and tadka smoke decay engineering constants.
 */
export const CADR_CONSTANTS = {
  cubicFeetToCubicMeters: 0.0283168,
  defaultCeilingFt: 10,
  fallbackRoomSqFt: 150,
  singleBoxFanHepaM3h: 238,
  corsiRosenthalM3h: 510,
  singleBoxFanMaxCadrM3h: 250,
  tadkaClearDecayMultiplier: 2.3,
  minTadkaClearMinutes: 4,
} as const;

/**
 * Epidemiological and regulatory thresholds used by CPCB and ventilation calculators.
 */
export const CPCB_HEALTH_CONSTANTS = {
  berkeleyCigarettePm25UgM3: 22,
  maxNaqi: 500,
  safeVentPm25Threshold: 120,
  safeVentNaqiThreshold: 220,
  workingDaysPerMonth: 22,
  pm25DefaultFallback: 45,
} as const;
