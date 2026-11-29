import type { LiveAqiSnapshot } from "../types/aqi.js";

export const DEFAULT_AQI_URL =
  "/api/aqi?lat=28.6469&lon=77.3164&city=New+Delhi+%28Anand+Vihar%29&state=Delhi";

let inflightPromise: Promise<LiveAqiSnapshot | null> | null = null;

export function startInitialAqiPrefetch(): Promise<LiveAqiSnapshot | null> {
  if (!inflightPromise) {
    inflightPromise = fetch(DEFAULT_AQI_URL, {
      mode: "cors",
      credentials: "same-origin",
    })
      .then((res) => (res.ok ? (res.json() as Promise<LiveAqiSnapshot>) : null))
      .catch(() => null);
  }
  return inflightPromise;
}

export function getInFlightInitialAqi(): Promise<LiveAqiSnapshot | null> | null {
  return inflightPromise;
}

export async function fetchInitialAqiWithTimeout(timeoutMs = 180): Promise<LiveAqiSnapshot | null> {
  const promise = startInitialAqiPrefetch();
  let timerId: number | undefined;
  const timeoutPromise = new Promise<null>((resolve) => {
    timerId = window.setTimeout(() => resolve(null), timeoutMs);
  });
  const result = await Promise.race([promise, timeoutPromise]);
  if (timerId !== undefined) clearTimeout(timerId);
  return result;
}
