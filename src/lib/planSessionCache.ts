import type { HouseholdProfile, LocaleCode } from "../types/household.js";
import type { AiActionPlanResponse } from "../types/plan.js";

export const SESSION_PLAN_PREFIX = "airhabit_v2_plan_";
const LEGACY_PREFIXES = ["jharokha_v2_plan_", "jharokha:plan:", "vayu"];
const TTL_MS = 15 * 60 * 1000;
const MAX_ENTRIES = 12;

interface StoredPlanEntry {
  savedAt: number;
  plan: AiActionPlanResponse;
}

function isObjectRecord(val: unknown): val is Record<string, unknown> {
  return typeof val === "object" && val !== null;
}

export function isValidStoredPlanEntry(val: unknown): val is StoredPlanEntry {
  if (!isObjectRecord(val) || typeof val.savedAt !== "number" || !Number.isFinite(val.savedAt)) {
    return false;
  }
  const p = val.plan;
  if (!isObjectRecord(p)) return false;
  if (typeof p.executiveSummary !== "string" || typeof p.inversionExplanation !== "string") {
    return false;
  }
  if (!Array.isArray(p.routineBlocks) || !Array.isArray(p.memberGuidance)) return false;
  if (!isObjectRecord(p.indoorHacks) || !isObjectRecord(p.meta)) return false;
  if (typeof p.meta.cityName !== "string" || typeof p.meta.locale !== "string") return false;
  return true;
}

function purgeLegacyCacheKeys(): void {
  try {
    if (typeof sessionStorage === "undefined") return;
    const toRemove: string[] = [];
    for (let i = 0; i < sessionStorage.length; i += 1) {
      const k = sessionStorage.key(i);
      if (k && LEGACY_PREFIXES.some((prefix) => k.startsWith(prefix))) {
        toRemove.push(k);
      }
    }
    for (const k of toRemove) sessionStorage.removeItem(k);
  } catch {
    // Ignore storage access restrictions
  }
}

export function computeClientProfileHash(profile: HouseholdProfile): string {
  const raw = JSON.stringify(profile);
  let hash = 5381;
  for (let i = 0; i < raw.length; i += 1) {
    hash = ((hash << 5) + hash + raw.charCodeAt(i)) >>> 0;
  }
  return hash.toString(36);
}

function buildKey(
  cityName: string,
  lat: number,
  lon: number,
  profileHash: string,
  locale: LocaleCode
): string {
  return `${SESSION_PLAN_PREFIX}${cityName.toLowerCase()}:${lat.toFixed(2)},${lon.toFixed(2)}:${profileHash}:${locale}`;
}

export function getCachedSessionPlan(
  cityName: string,
  lat: number,
  lon: number,
  profileHash: string,
  locale: LocaleCode
): AiActionPlanResponse | null {
  const key = buildKey(cityName, lat, lon, profileHash, locale);
  try {
    if (typeof sessionStorage === "undefined") return null;
    purgeLegacyCacheKeys();
    const raw = sessionStorage.getItem(key);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!isValidStoredPlanEntry(parsed) || Date.now() - parsed.savedAt > TTL_MS) {
      sessionStorage.removeItem(key);
      return null;
    }
    return parsed.plan;
  } catch {
    try {
      sessionStorage.removeItem(key);
    } catch {
      // Ignore secondary cleanup failure
    }
    return null;
  }
}

export function setCachedSessionPlan(
  cityName: string,
  lat: number,
  lon: number,
  profileHash: string,
  locale: LocaleCode,
  plan: AiActionPlanResponse
): void {
  try {
    if (typeof sessionStorage === "undefined") return;
    purgeLegacyCacheKeys();
    const keys: string[] = [];
    for (let i = 0; i < sessionStorage.length; i += 1) {
      const k = sessionStorage.key(i);
      if (k && k.startsWith(SESSION_PLAN_PREFIX)) keys.push(k);
    }
    while (keys.length >= MAX_ENTRIES) {
      const oldest = keys.shift();
      if (oldest) sessionStorage.removeItem(oldest);
    }
    const entry: StoredPlanEntry = { savedAt: Date.now(), plan };
    sessionStorage.setItem(
      buildKey(cityName, lat, lon, profileHash, locale),
      JSON.stringify(entry)
    );
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function clearAllClientCaches(): void {
  try {
    if (typeof sessionStorage !== "undefined") sessionStorage.clear();
  } catch {
    // Ignore storage restriction
  }
  try {
    if (typeof localStorage !== "undefined") localStorage.clear();
  } catch {
    // Ignore storage restriction
  }
}
