import type { LiveAqiSnapshot } from "../types/aqi.js";
import type { HouseholdProfile, LocaleCode } from "../types/household.js";
import type { AiActionPlanResponse, DeterministicImpactBundle, PlanApiResponse } from "../types/plan.js";

export interface GeocodeResult {
  name: string;
  state: string;
  latitude: number;
  longitude: number;
}

export interface ReverseGeocodeResponse {
  city: string;
  state: string;
  latitude: number;
  longitude: number;
  resolvedBy: "nominatim" | "nearest_city" | "coordinate_fallback";
}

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

export class PlanServiceError extends Error {
  readonly deterministicImpact?: DeterministicImpactBundle;

  constructor(message: string, impact?: DeterministicImpactBundle) {
    super(message);
    this.deterministicImpact = impact;
  }
}

function serializeSnapshotPayload(snapshot: LiveAqiSnapshot) {
  return {
    cityName: snapshot.cityName,
    stateName: snapshot.stateName,
    latitude: snapshot.latitude,
    longitude: snapshot.longitude,
    naqi: snapshot.naqi,
    category: snapshot.category,
    categoryHex: snapshot.categoryHex,
    grapStage: snapshot.grapStage,
    prominentPollutant: snapshot.prominentPollutant,
    isOfficialMinimumMet: snapshot.isOfficialMinimumMet,
    pollutants: snapshot.pollutants,
    inversion: snapshot.inversion,
    safestVentilation: snapshot.safestVentilation,
  };
}

async function parseJsonSafely<T>(res: Response): Promise<T | null> {
  try {
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export async function searchIndianCities(query: string, signal?: AbortSignal): Promise<GeocodeResult[]> {
  const res = await fetch(`/api/geocode?q=${encodeURIComponent(query)}`, { signal });
  const data = await parseJsonSafely<{ results?: GeocodeResult[]; message?: string }>(res);
  if (!res.ok || !data) throw new Error(data?.message ?? "Unable to search Indian cities.");
  return Array.isArray(data.results) ? data.results : [];
}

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

export async function fetchIndiaMetros(signal?: AbortSignal): Promise<MetroPinReading[]> {
  const res = await fetch("/api/aqi/metros", { signal });
  const data = await parseJsonSafely<{ metros?: MetroPinReading[]; message?: string }>(res);
  if (!res.ok || !data) throw new Error(data?.message ?? "Unable to load India metro map readings.");
  return Array.isArray(data.metros) ? data.metros : [];
}

export async function fetchGroundedActionPlan(
  snapshot: LiveAqiSnapshot,
  profile: HouseholdProfile,
  locale: LocaleCode,
  signal?: AbortSignal
): Promise<PlanApiResponse> {
  const res = await fetch("/api/plan", {
    method: "POST",
    signal,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      locale,
      profile,
      snapshot: serializeSnapshotPayload(snapshot),
    }),
  });

  const data = await parseJsonSafely<
    PlanApiResponse & {
      message?: string;
      impact?: DeterministicImpactBundle;
    }
  >(res);
  if (!res.ok || !data) {
    throw new PlanServiceError(
      data?.message ?? "AI plan generation is temporarily unavailable.",
      data?.impact
    );
  }
  return data;
}

export async function translateActionPlan(
  sourcePlan: AiActionPlanResponse,
  snapshot: LiveAqiSnapshot,
  profile: HouseholdProfile,
  targetLocale: LocaleCode,
  signal?: AbortSignal
): Promise<AiActionPlanResponse> {
  const res = await fetch("/api/plan/translate", {
    method: "POST",
    signal,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      targetLocale,
      profile,
      snapshot: serializeSnapshotPayload(snapshot),
      sourcePlan,
    }),
  });

  const data = await parseJsonSafely<{ plan?: AiActionPlanResponse; message?: string }>(res);
  if (!res.ok || !data?.plan) {
    throw new PlanServiceError(data?.message ?? "Translation is temporarily unavailable.");
  }
  return data.plan;
}
