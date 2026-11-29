/**
 * @fileoverview Client HTTP fetchers for live Indian AQI telemetry, metro corridor pins,
 * and geocoding lookup routes.
 */

import type { LiveAqiSnapshot } from "../types/aqi.js";
import type { DeterministicImpactBundle } from "../types/plan.js";

/** Matched Indian city entry returned by `/api/geocode`. */
export interface GeocodeResult {
  name: string;
  state: string;
  latitude: number;
  longitude: number;
}

/** Reverse-geocoded Indian coordinate payload returned by `/api/geocode/reverse`. */
export interface ReverseGeocodeResponse {
  city: string;
  state: string;
  latitude: number;
  longitude: number;
  resolvedBy: "nominatim" | "nearest_city" | "coordinate_fallback";
}

/** Summary metro reading displayed on the India Corridor Map and table. */
export interface MetroPinReading {
  cityName: string;
  stateName: string;
  latitude: number;
  longitude: number;
  naqi: number;
  category: string;
  categoryHex: string;
  pm25: number;
  inversionRisk: "low" | "moderate" | "high";
}

/**
 * Typed error raised by AI synthesis endpoints preserving any fallback deterministic impact.
 */
export class PlanServiceError extends Error {
  readonly deterministicImpact?: DeterministicImpactBundle;

  constructor(message: string, impact?: DeterministicImpactBundle) {
    super(message);
    this.deterministicImpact = impact;
  }
}

/**
 * Safely parses a Fetch JSON response body without throwing on malformed payloads.
 */
export async function parseJsonSafely<T>(res: Response): Promise<T | null> {
  try {
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

/** Searches Indian cities via `/api/geocode`. */
export async function searchIndianCities(
  query: string,
  signal?: AbortSignal
): Promise<GeocodeResult[]> {
  const res = await fetch(`/api/geocode?q=${encodeURIComponent(query)}`, { signal });
  const data = await parseJsonSafely<{ results?: GeocodeResult[]; message?: string }>(res);
  if (!res.ok || !data) throw new Error(data?.message ?? "Unable to search Indian cities.");
  return Array.isArray(data.results) ? data.results : [];
}

/** Resolves GPS coordinates inside India via `/api/geocode/reverse`. */
export async function fetchReverseGeocode(
  lat: number,
  lon: number,
  signal?: AbortSignal
): Promise<ReverseGeocodeResponse> {
  const res = await fetch(`/api/geocode/reverse?lat=${lat}&lon=${lon}`, { signal });
  const data = await parseJsonSafely<ReverseGeocodeResponse & { message?: string }>(res);
  if (!res.ok || !data) throw new Error(data?.message ?? "Unable to resolve coordinates.");
  return data;
}

/** Fetches full live CPCB NAQI telemetry and 48-hour forecast via `/api/aqi`. */
export async function fetchLiveAqi(
  params: { lat: number; lon: number; city?: string; state?: string },
  signal?: AbortSignal
): Promise<LiveAqiSnapshot> {
  const qs = new URLSearchParams({ lat: String(params.lat), lon: String(params.lon) });
  if (params.city) qs.set("city", params.city);
  if (params.state) qs.set("state", params.state);

  const res = await fetch(`/api/aqi?${qs.toString()}`, {
    signal,
    mode: "cors",
    credentials: "same-origin",
  });
  const data = await parseJsonSafely<LiveAqiSnapshot & { message?: string }>(res);
  if (!res.ok || !data) throw new Error(data?.message ?? "Live air quality data is unavailable.");
  return data;
}

/** Fetches live metro comparison readings via `/api/aqi/metros`. */
export async function fetchIndiaMetros(signal?: AbortSignal): Promise<MetroPinReading[]> {
  const res = await fetch("/api/aqi/metros", { signal });
  const data = await parseJsonSafely<{ metros?: MetroPinReading[]; message?: string }>(res);
  if (!res.ok || !data)
    throw new Error(data?.message ?? "Unable to load India metro map readings.");
  return Array.isArray(data.metros) ? data.metros : [];
}
