/**
 * @fileoverview WAQI ground station client enforcing the 35 km CPCB distance gate.
 */

import { API_LIMITS } from "../../src/constants/airQuality.js";
import { usEpaPm10IndexToUgM3, usEpaPm25IndexToUgM3 } from "../../src/lib/aqi/cpcbCalculator.js";
import { haversineKm } from "../../src/lib/aqi/haversine.js";

/** Maximum great-circle distance (km) allowed before falling back to Open-Meteo grid. */
export const MAX_WAQI_STATION_DISTANCE_KM = 35;

/** Ground-truth WAQI station lookup result with distance acceptance flag. */
export interface WaqiStationData {
  accepted: boolean;
  stationName: string;
  stationDistanceKm: number | null;
  stationTimeIso: string | null;
  pm25UgM3: number | null;
  pm10UgM3: number | null;
}

interface WaqiRawResponse {
  status?: string;
  data?: {
    city?: {
      name?: string;
      geo?: [number, number];
    };
    time?: { iso?: string };
    iaqi?: {
      pm25?: { v?: number };
      pm10?: { v?: number };
    };
  };
}

/**
 * Queries the nearest WAQI station for coordinates and rejects readings further than 35 km.
 *
 * @param lat Target latitude within India.
 * @param lon Target longitude within India.
 * @returns Station reading metadata, or null when token is unset or upstream fails.
 */
export async function fetchWaqiStation(lat: number, lon: number): Promise<WaqiStationData | null> {
  const token = process.env.WAQI_TOKEN?.trim();
  if (!token || token === "MY_WAQI_TOKEN" || token === "optional_waqi_cpcb_token") {
    return null;
  }

  try {
    const url = `https://api.waqi.info/feed/geo:${lat.toFixed(4)};${lon.toFixed(4)}/?token=${encodeURIComponent(token)}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(API_LIMITS.upstreamTimeoutMs) });
    if (!res.ok) return null;

    const json = (await res.json()) as WaqiRawResponse;
    if (json.status !== "ok" || !json.data) return null;

    const geo = json.data.city?.geo;
    const hasGeo =
      Array.isArray(geo) &&
      geo.length === 2 &&
      typeof geo[0] === "number" &&
      typeof geo[1] === "number";

    const stationDistanceKm = hasGeo ? haversineKm(lat, lon, geo[0], geo[1]) : null;
    const stationName = json.data.city?.name ?? `Station (${lat.toFixed(2)}, ${lon.toFixed(2)})`;

    if (stationDistanceKm !== null && stationDistanceKm > MAX_WAQI_STATION_DISTANCE_KM) {
      return {
        accepted: false,
        stationName,
        stationDistanceKm,
        stationTimeIso: json.data.time?.iso ?? null,
        pm25UgM3: null,
        pm10UgM3: null,
      };
    }

    const iaqi = json.data.iaqi ?? {};
    const pm25Raw = typeof iaqi.pm25?.v === "number" ? usEpaPm25IndexToUgM3(iaqi.pm25.v) : null;
    const pm10Raw = typeof iaqi.pm10?.v === "number" ? usEpaPm10IndexToUgM3(iaqi.pm10.v) : null;

    return {
      accepted: true,
      stationName,
      stationDistanceKm,
      stationTimeIso: json.data.time?.iso ?? null,
      pm25UgM3: pm25Raw,
      pm10UgM3: pm10Raw,
    };
  } catch {
    return null;
  }
}
