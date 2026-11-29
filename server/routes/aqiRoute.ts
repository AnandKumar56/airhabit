/**
 * @fileoverview Live Indian air-quality and metro corridor Express endpoints backed by
 * bounded LRU caching, 35 km WAQI CPCB gating, and Open-Meteo atmospheric fallback.
 */

import { Router } from "express";
import { z } from "zod";
import { API_LIMITS, INDIA_BOUNDS } from "../../src/constants/airQuality.js";
import { INDIA_METRO_PINS } from "../../src/lib/presets/indiaCities.js";
import type { LiveAqiSnapshot } from "../../src/types/aqi.js";
import { assembleLiveAqiSnapshot } from "../services/aqiSnapshotResolver.js";
import { BoundedLruCache } from "../services/boundedCache.js";
import { requireHttpMethods } from "../services/httpMethodGuard.js";
import { fetchOpenMeteoAtmosphere } from "../services/openMeteoClient.js";
import { coordCacheKey, formatIstTimestamp } from "../services/ttlCache.js";
import { fetchWaqiStation } from "../services/waqiClient.js";

const AqiQuerySchema = z.object({
  lat: z.coerce
    .number()
    .finite()
    .min(INDIA_BOUNDS.latMin, "Latitude must be within India (6-38 N).")
    .max(INDIA_BOUNDS.latMax),
  lon: z.coerce
    .number()
    .finite()
    .min(INDIA_BOUNDS.lonMin, "Longitude must be within India (68-98 E).")
    .max(INDIA_BOUNDS.lonMax),
  city: z.string().trim().max(API_LIMITS.maxCityNameLength).optional(),
  state: z.string().trim().max(API_LIMITS.maxCityNameLength).optional(),
});

const PUBLIC_TELEMETRY_CACHE = "public, max-age=300, stale-while-revalidate=60";

const aqiCache = new BoundedLruCache<LiveAqiSnapshot>(
  API_LIMITS.cacheTtlAqiMs,
  API_LIMITS.maxCacheEntries
);

/**
 * Resolves a live Indian AQI snapshot for coordinates, hitting the LRU cache first.
 *
 * @param lat Target latitude within India.
 * @param lon Target longitude within India.
 * @param cityName City label attached to provenance.
 * @param stateName State label attached to provenance.
 * @returns Cached or freshly fetched LiveAqiSnapshot.
 */
export async function resolveLiveAqiSnapshot(
  lat: number,
  lon: number,
  cityName: string,
  stateName: string
): Promise<LiveAqiSnapshot> {
  const key = coordCacheKey(lat, lon);
  const cached = aqiCache.get(key);
  if (cached) {
    return {
      ...cached,
      cityName: cityName || cached.cityName,
      stateName: stateName || cached.stateName,
      provenance: { ...cached.provenance, cacheHit: true },
    };
  }

  const [meteoResult, waqiResult] = await Promise.allSettled([
    fetchOpenMeteoAtmosphere(lat, lon),
    fetchWaqiStation(lat, lon),
  ]);

  if (meteoResult.status === "rejected") {
    throw new Error("Live atmospheric telemetry providers are unreachable.");
  }

  const waqi = waqiResult.status === "fulfilled" ? waqiResult.value : null;
  const snapshot = assembleLiveAqiSnapshot(lat, lon, cityName, stateName, meteoResult.value, waqi);
  aqiCache.set(key, snapshot);
  return snapshot;
}

/** Express router for `/api/aqi` and `/api/aqi/metros`. */
export const aqiRouter = Router();

aqiRouter.all("/", requireHttpMethods(["GET"]));
aqiRouter.all("/metros", requireHttpMethods(["GET"]));

aqiRouter.get("/", async (req, res) => {
  const parsed = AqiQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({
      error: "INVALID_COORDINATES",
      message: parsed.error.issues[0]?.message ?? "Coordinates must lie within India.",
    });
    return;
  }

  try {
    const snapshot = await resolveLiveAqiSnapshot(
      parsed.data.lat,
      parsed.data.lon,
      parsed.data.city ?? "",
      parsed.data.state ?? ""
    );
    res.setHeader("Cache-Control", PUBLIC_TELEMETRY_CACHE);
    res.json(snapshot);
  } catch {
    res.status(502).json({
      error: "UPSTREAM_UNAVAILABLE",
      message: "Live atmospheric data providers are temporarily unreachable. Please retry.",
    });
  }
});

aqiRouter.get("/metros", async (_req, res) => {
  const results = await Promise.allSettled(
    INDIA_METRO_PINS.map((pin) =>
      resolveLiveAqiSnapshot(pin.latitude, pin.longitude, pin.cityName, pin.stateName)
    )
  );

  const metros = results
    .filter((r): r is PromiseFulfilledResult<LiveAqiSnapshot> => r.status === "fulfilled")
    .map((r) => ({
      cityName: r.value.cityName,
      stateName: r.value.stateName,
      latitude: r.value.latitude,
      longitude: r.value.longitude,
      naqi: r.value.naqi,
      category: r.value.category,
      categoryHex: r.value.categoryHex,
      pm25: r.value.pollutants.find((p) => p.key === "pm25")?.value ?? 0,
      inversionRisk: r.value.inversion.risk,
    }));

  if (metros.length === 0) {
    res.status(502).json({
      error: "UPSTREAM_UNAVAILABLE",
      message: "Metro live readings are temporarily unreachable.",
    });
    return;
  }

  res.setHeader("Cache-Control", PUBLIC_TELEMETRY_CACHE);
  res.json({ metros, updatedAtIst: formatIstTimestamp() });
});
