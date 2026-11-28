import { haversineKm } from "../../src/lib/aqi/haversine.js";
import { INDIA_METRO_PINS } from "../../src/lib/presets/indiaCities.js";
import { BoundedLruCache } from "./boundedCache.js";
import { coordCacheKey } from "./ttlCache.js";

export interface ReverseGeocodeResult {
  city: string;
  state: string;
  latitude: number;
  longitude: number;
  resolvedBy: "nominatim" | "nearest_city" | "coordinate_fallback";
}

interface NominatimAddress {
  city?: string;
  town?: string;
  village?: string;
  suburb?: string;
  county?: string;
  state_district?: string;
  state?: string;
  country_code?: string;
}

const reverseCache = new BoundedLruCache<ReverseGeocodeResult>(24 * 60 * 60 * 1000, 200);

function fallbackNearestIndiaCity(lat: number, lon: number): ReverseGeocodeResult {
  let nearestName = "";
  let nearestState = "India";
  let bestDist = Number.POSITIVE_INFINITY;

  for (const pin of INDIA_METRO_PINS) {
    const d = haversineKm(lat, lon, pin.latitude, pin.longitude);
    if (d < bestDist) {
      bestDist = d;
      nearestName = pin.cityName;
      nearestState = pin.stateName;
    }
  }

  if (nearestName && bestDist <= 65) {
    return {
      city: nearestName,
      state: nearestState,
      latitude: Number(lat.toFixed(4)),
      longitude: Number(lon.toFixed(4)),
      resolvedBy: "nearest_city",
    };
  }

  return {
    city: `Location ${lat.toFixed(2)}N, ${lon.toFixed(2)}E`,
    state: "India",
    latitude: Number(lat.toFixed(4)),
    longitude: Number(lon.toFixed(4)),
    resolvedBy: "coordinate_fallback",
  };
}

export async function reverseGeocodeIndia(
  lat: number,
  lon: number
): Promise<ReverseGeocodeResult> {
  const key = coordCacheKey(lat, lon);
  const cached = reverseCache.get(key);
  if (cached) return cached;

  try {
    const url =
      `https://nominatim.openstreetmap.org/reverse?lat=${lat.toFixed(4)}` +
      `&lon=${lon.toFixed(4)}&format=jsonv2&accept-language=en&zoom=12`;
    const res = await fetch(url, {
      signal: AbortSignal.timeout(8000),
      headers: {
        "User-Agent": "AirHabitAssistant/1.0 (https://github.com)",
      },
    });
    if (!res.ok) {
      const fb = fallbackNearestIndiaCity(lat, lon);
      reverseCache.set(key, fb);
      return fb;
    }

    const payload = (await res.json()) as { address?: NominatimAddress };
    const addr = payload.address ?? {};
    const city =
      addr.city ||
      addr.town ||
      addr.village ||
      addr.suburb ||
      addr.state_district ||
      addr.county;

    if (!city) {
      const fb = fallbackNearestIndiaCity(lat, lon);
      reverseCache.set(key, fb);
      return fb;
    }

    const resolved: ReverseGeocodeResult = {
      city,
      state: addr.state || "India",
      latitude: Number(lat.toFixed(4)),
      longitude: Number(lon.toFixed(4)),
      resolvedBy: "nominatim",
    };
    reverseCache.set(key, resolved);
    return resolved;
  } catch {
    return fallbackNearestIndiaCity(lat, lon);
  }
}
