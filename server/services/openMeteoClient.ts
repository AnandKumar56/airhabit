/**
 * @fileoverview HTTP client for Open-Meteo Air Quality, Weather Forecast, and India Geocoding.
 */

import { API_LIMITS } from "../../src/constants/airQuality.js";
import {
  mapOpenMeteoAtmosphere,
  type OpenMeteoAqPayload,
  type OpenMeteoWeatherPayload,
} from "./openMeteoMapper.js";
export { findAlignedHourIndex } from "./openMeteoMapper.js";

/** Normalized Indian city coordinate entry returned by geocoding search. */
export interface GeocodedCity {
  name: string;
  state: string;
  latitude: number;
  longitude: number;
}

async function fetchJsonWithTimeout<T>(
  url: string,
  timeoutMs = API_LIMITS.upstreamTimeoutMs
): Promise<T> {
  const res = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
  if (!res.ok) throw new Error(`Upstream HTTP ${res.status}`);
  return (await res.json()) as T;
}

/**
 * Searches Indian cities matching a partial name via Open-Meteo Geocoding API.
 *
 * @param query User-entered Indian city search string.
 * @returns Up to six matching coordinates inside India.
 */
export async function searchIndiaCities(query: string): Promise<GeocodedCity[]> {
  const url =
    `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}` +
    `&count=10&language=en&format=json&countryCode=IN`;
  const data = await fetchJsonWithTimeout<{
    results?: Array<{
      name?: string;
      admin1?: string;
      latitude?: number;
      longitude?: number;
      country_code?: string;
    }>;
  }>(url);

  const list = data.results ?? [];
  return list
    .filter(
      (
        item
      ): item is {
        name: string;
        admin1?: string;
        latitude: number;
        longitude: number;
        country_code: string;
      } =>
        item.country_code === "IN" &&
        typeof item.name === "string" &&
        typeof item.latitude === "number" &&
        typeof item.longitude === "number"
    )
    .slice(0, 6)
    .map((item) => ({
      name: item.name,
      state: item.admin1 ?? "India",
      latitude: Number(item.latitude.toFixed(4)),
      longitude: Number(item.longitude.toFixed(4)),
    }));
}

/**
 * Fetches live pollutants and vertical temperature/BLH atmospheric data for a coordinate pair.
 *
 * @param lat Latitude in decimal degrees within India.
 * @param lon Longitude in decimal degrees within India.
 * @returns Mapped current pollutants, thermal inversion status, and 48h forecast array.
 */
export async function fetchOpenMeteoAtmosphere(lat: number, lon: number) {
  const aqUrl =
    `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}` +
    `&current=pm2_5,pm10,nitrogen_dioxide,sulphur_dioxide,ozone,carbon_monoxide` +
    `&hourly=pm2_5,pm10,nitrogen_dioxide,sulphur_dioxide,ozone,carbon_monoxide` +
    `&forecast_days=3&timezone=Asia%2FKolkata`;

  const wxUrl =
    `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
    `&current=temperature_2m,relative_humidity_2m,wind_speed_10m` +
    `&hourly=temperature_2m,temperature_80m,relative_humidity_2m,wind_speed_10m,boundary_layer_height` +
    `&forecast_days=3&timezone=Asia%2FKolkata`;

  const [aq, wx] = await Promise.all([
    fetchJsonWithTimeout<OpenMeteoAqPayload>(aqUrl),
    fetchJsonWithTimeout<OpenMeteoWeatherPayload>(wxUrl),
  ]);

  return mapOpenMeteoAtmosphere(aq, wx);
}
