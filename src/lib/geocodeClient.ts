import type { GeocodeResult } from "./apiClient.js";

export async function searchIndianCities(
  query: string,
  signal?: AbortSignal
): Promise<GeocodeResult[]> {
  const res = await fetch(`/api/geocode?q=${encodeURIComponent(query)}`, { signal });
  const data = (await res.json().catch(() => null)) as {
    results?: GeocodeResult[];
    message?: string;
  } | null;
  if (!res.ok || !data) throw new Error(data?.message ?? "Unable to search Indian cities.");
  return Array.isArray(data.results) ? data.results : [];
}
