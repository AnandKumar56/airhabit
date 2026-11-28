import { Router } from "express";
import { z } from "zod";
import { coUgM3ToMgM3, computeCpcbNaqi } from "../../src/lib/aqi/cpcbCalculator.js";
import { findSafestVentilationWindow } from "../../src/lib/aqi/ventilationWindow.js";
import { INDIA_METRO_PINS } from "../../src/lib/presets/indiaCities.js";
import type { LiveAqiSnapshot } from "../../src/types/aqi.js";
import { BoundedLruCache } from "../services/boundedCache.js";
import { fetchOpenMeteoAtmosphere } from "../services/openMeteoClient.js";
import { coordCacheKey, formatIstTimestamp } from "../services/ttlCache.js";
import { fetchWaqiStation } from "../services/waqiClient.js";

const AqiQuerySchema = z.object({
  lat: z.coerce.number().min(6.0, "Latitude must be within India (6-38 N).").max(38.0),
  lon: z.coerce.number().min(68.0, "Longitude must be within India (68-98 E).").max(98.0),
  city: z.string().trim().max(80).optional(),
  state: z.string().trim().max(80).optional(),
});

const aqiCache = new BoundedLruCache<LiveAqiSnapshot>(10 * 60 * 1000, 200);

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

  const meteo = meteoResult.value;
  const waqi = waqiResult.status === "fulfilled" ? waqiResult.value : null;
  const waqiAccepted = Boolean(waqi && waqi.accepted);

  const pm25 = (waqiAccepted ? waqi?.pm25UgM3 : null) ?? meteo.currentAq.pm2_5 ?? null;
  const pm10 = (waqiAccepted ? waqi?.pm10UgM3 : null) ?? meteo.currentAq.pm10 ?? null;
  const no2 = meteo.currentAq.nitrogen_dioxide ?? null;
  const so2 = meteo.currentAq.sulphur_dioxide ?? null;
  const o3 = meteo.currentAq.ozone ?? null;
  const coMgM3 =
    typeof meteo.currentAq.carbon_monoxide === "number"
      ? coUgM3ToMgM3(meteo.currentAq.carbon_monoxide)
      : null;

  const cpcb = computeCpcbNaqi({ pm25, pm10, no2, so2, o3, coMgM3 });
  const safestVentilation = findSafestVentilationWindow(meteo.hourly48h);

  let stationOrGrid = `Grid ${lat.toFixed(2)}N, ${lon.toFixed(2)}E`;
  if (waqiAccepted && waqi) {
    stationOrGrid =
      waqi.stationDistanceKm !== null
        ? `${waqi.stationName} (${waqi.stationDistanceKm} km)`
        : waqi.stationName;
  } else if (waqi && !waqi.accepted && waqi.stationDistanceKm !== null) {
    stationOrGrid = `Open-Meteo 11 km Grid (nearest CPCB station ${Math.round(waqi.stationDistanceKm)} km away)`;
  }

  const snapshot: LiveAqiSnapshot = {
    cityName: cityName || `Grid (${lat.toFixed(2)}, ${lon.toFixed(2)})`,
    stateName: stateName || "India",
    latitude: Number(lat.toFixed(4)),
    longitude: Number(lon.toFixed(4)),
    ...cpcb,
    inversion: meteo.currentInversion,
    hourly48h: meteo.hourly48h,
    safestVentilation,
    provenance: {
      sourceName: waqiAccepted
        ? "WAQI CPCB Station + Open-Meteo"
        : "Open-Meteo Live Atmospheric Grid",
      stationOrGrid,
      stationDistanceKm: waqi?.stationDistanceKm ?? undefined,
      updatedAtIst: formatIstTimestamp(),
      cacheHit: false,
    },
  };

  aqiCache.set(key, snapshot);
  return snapshot;
}

export const aqiRouter = Router();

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
    res.setHeader("Cache-Control", "public, max-age=300, stale-while-revalidate=60");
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

  res.setHeader("Cache-Control", "public, max-age=300, stale-while-revalidate=60");
  res.json({ metros, updatedAtIst: formatIstTimestamp() });
});
