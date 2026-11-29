// @vitest-environment node
import { expect, test, vi } from "vitest";
import { coordCacheKey, TtlCache } from "../server/services/ttlCache.js";
import { buildDeterministicImpactBundle } from "../src/lib/impact/memberVerdictEngine.js";
import { EVALUATOR_PRESETS } from "../src/lib/presets/evaluatorPresets.js";

test("coordCacheKey rounds coordinates to 2 decimals for grid deduplication", () => {
  expect(coordCacheKey(28.64691, 77.31642)).toBe("28.65,77.32");
});

test("TtlCache returns hit before expiry and null after expiry", () => {
  vi.useFakeTimers();
  try {
    const cache = new TtlCache<{ naqi: number }>(50, 5);
    cache.set("28.65,77.32", { naqi: 312 });
    expect(cache.get("28.65,77.32")).toEqual({ naqi: 312 });

    vi.advanceTimersByTime(60);
    expect(cache.get("28.65,77.32")).toBeNull();
  } finally {
    vi.useRealTimers();
  }
});

test("TtlCache evicts oldest entry when bounded capacity is reached", () => {
  const cache = new TtlCache<number>(10000, 2);
  cache.set("a", 1);
  cache.set("b", 2);
  cache.set("c", 3);
  expect(cache.get("a")).toBeNull();
  expect(cache.get("b")).toBe(2);
  expect(cache.get("c")).toBe(3);
});

test("All 4 evaluator presets stay within India bounding box (6-38 N, 68-98 E)", () => {
  for (const preset of EVALUATOR_PRESETS) {
    expect(preset.latitude).toBeGreaterThanOrEqual(6);
    expect(preset.latitude).toBeLessThanOrEqual(38);
    expect(preset.longitude).toBeGreaterThanOrEqual(68);
    expect(preset.longitude).toBeLessThanOrEqual(98);
    expect(preset.profile.members.length).toBeGreaterThanOrEqual(1);
  }
});

test("buildDeterministicImpactBundle yields valid positive reductions under Severe smog", () => {
  const delhi = EVALUATOR_PRESETS[0];
  const bundle = buildDeterministicImpactBundle(
    {
      naqi: 420,
      category: "Severe",
      pollutants: [
        { key: "pm25", label: "PM2.5", value: 280, unit: "\u00b5g/m\u00b3", subIndex: 420 },
      ],
    },
    delhi.profile
  );
  expect(bundle.memberVerdicts.length).toBe(3);
  expect(bundle.totalHouseholdPm25ReducedUgDay).toBeGreaterThan(500);
  expect(bundle.commuteSwap.dailyCo2SavedGrams).toBeGreaterThan(2000);
});

test("computeProfileHash stays deterministic across identical household profiles", async () => {
  const { computeProfileHash } = await import("../server/services/geminiClient.js");
  const { computeClientProfileHash } = await import("../src/lib/planSessionCache.js");
  const p = EVALUATOR_PRESETS[0].profile;
  expect(computeProfileHash(p)).toBe(computeProfileHash({ ...p }));
  expect(computeClientProfileHash(p)).toBe(computeClientProfileHash({ ...p }));
  expect(computeProfileHash(p)).not.toBe(computeProfileHash({ ...p, roomSqFt: 300 }));
});

test("All INDIA_METRO_PINS reside inside India bounding box", async () => {
  const { INDIA_METRO_PINS } = await import("../src/lib/presets/indiaCities.js");
  expect(INDIA_METRO_PINS.length).toBeGreaterThanOrEqual(8);
  for (const pin of INDIA_METRO_PINS) {
    expect(pin.latitude).toBeGreaterThanOrEqual(6);
    expect(pin.latitude).toBeLessThanOrEqual(38);
    expect(pin.longitude).toBeGreaterThanOrEqual(68);
    expect(pin.longitude).toBeLessThanOrEqual(98);
  }
});

test("buildInstantDeterministicPlan generates localized EN/HI/BN plans with matching meta", async () => {
  const { buildInstantDeterministicPlan } = await import("../src/lib/instantBrief.js");
  const preset = EVALUATOR_PRESETS[1]!;
  const snap = {
    cityName: "Dhone",
    stateName: "Andhra Pradesh",
    latitude: 15.4,
    longitude: 77.87,
    naqi: 135,
    category: "Moderate" as const,
    categoryHex: "#9A5708",
    grapStage: "None" as const,
    prominentPollutant: "o3" as const,
    isOfficialMinimumMet: true,
    pollutants: [{ key: "pm25" as const, label: "PM2.5", value: 24, unit: "ug/m3", subIndex: 40 }],
    inversion: {
      risk: "low" as const,
      regime: "dispersive_mixing" as const,
      temp2mC: 29,
      temp80mC: 27,
      lapseDeltaC: -2,
      boundaryLayerMeters: 920,
      windSpeedKmh: 14,
      humidityPct: 48,
    },
    hourly48h: [],
    safestVentilation: {
      startIso: "2026-11-22T14:00",
      endIso: "2026-11-22T15:00",
      startLabelIst: "14:00 IST",
      endLabelIst: "15:00 IST",
      avgPm25: 23.6,
      avgNaqi: 135,
      avgPm25Naqi: 39,
      avgOverallNaqi: 135,
      avgO3: 120,
      leadPollutant: "o3" as const,
      avgBoundaryLayerMeters: 920,
      windowType: "safe_cross_ventilate" as const,
    },
    provenance: {
      sourceName: "Open-Meteo Live Atmospheric Grid" as const,
      stationOrGrid: "Grid 15.40N, 77.87E",
      updatedAtIst: "22 Nov 2026, 13:00 IST",
      cacheHit: false,
    },
  };
  const impact = buildDeterministicImpactBundle(snap, preset.profile);
  for (const loc of ["en", "hi", "bn"] as const) {
    const plan = buildInstantDeterministicPlan(snap, preset.profile, impact, loc, "hash1");
    expect(plan.meta.cityName).toBe("Dhone");
    expect(plan.meta.locale).toBe(loc);
    expect(plan.routineBlocks.length).toBe(4);
    expect(plan.memberGuidance.length).toBe(preset.profile.members.length);
  }
});
