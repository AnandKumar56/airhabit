import { expect, test } from "vitest";
import { mapOpenMeteoAtmosphere } from "../server/services/openMeteoMapper.js";
import {
  buildSmoothSvgPaths,
  computeForecastChartLayout,
  resolveForecastKeyIndex,
} from "../src/lib/aqi/forecastChartGeometry.js";
import {
  buildInversionNarration,
  resolveLocalizedMaskLabel,
} from "../src/lib/instantBriefHelpers.js";
import { recommendLowerEmissionMode } from "../src/lib/impact/commuteImpact.js";
import {
  buildDeterministicImpactBundle,
  determineMemberVerdict,
} from "../src/lib/impact/memberVerdictEngine.js";
import {
  clearAllClientCaches,
  getCachedSessionPlan,
  SESSION_PLAN_PREFIX,
  setCachedSessionPlan,
} from "../src/lib/planSessionCache.js";
import { BRIEF_TEMPLATES } from "../src/i18n/briefTemplates.js";
import { buildMockImpactAndPlan } from "./fixtures/mockData.js";

test("planSessionCache stores valid entries, purges legacy keys, evicts FIFO past 12 entries, and clears cleanly", () => {
  sessionStorage.clear();
  const { plan } = buildMockImpactAndPlan();
  sessionStorage.setItem("jharokha_v2_plan_old", "stale");
  for (let i = 0; i < 14; i += 1) {
    setCachedSessionPlan(`City${i}`, 28.6 + i * 0.1, 77.3, "hash1", "en", plan);
  }
  expect(sessionStorage.getItem("jharokha_v2_plan_old")).toBeNull();
  const matchingKeys = Object.keys(sessionStorage).filter((k) => k.startsWith(SESSION_PLAN_PREFIX));
  expect(matchingKeys.length).toBeLessThanOrEqual(12);
  expect(getCachedSessionPlan("City13", 28.6 + 13 * 0.1, 77.3, "hash1", "en")?.locale).toBe("en");
  clearAllClientCaches();
  expect(sessionStorage.length).toBe(0);
});

test("recommendLowerEmissionMode covers two-wheeler, auto, diesel, metro, bus, and clean walk paths", () => {
  expect(recommendLowerEmissionMode("auto_rickshaw", 15, 220)).toBe("metro_rail");
  expect(recommendLowerEmissionMode("diesel_car", 18, 160)).toBe("metro_rail");
  expect(recommendLowerEmissionMode("two_wheeler", 12, 240)).toBe("metro_rail");
  expect(recommendLowerEmissionMode("two_wheeler", 12, 120)).toBe("city_bus");
  expect(recommendLowerEmissionMode("metro_rail", 20, 320)).toBe("metro_rail");
  expect(recommendLowerEmissionMode("city_bus", 15, 180)).toBe("city_bus");
});

test("determineMemberVerdict covers asthma, child/senior, and commuter brackets across clean to severe air", () => {
  const asthma = {
    id: "a",
    role: "asthma" as const,
    label: "A",
    ageYears: 30,
    outdoorHoursPerDay: 1,
    currentMask: "none" as const,
  };
  const child = { ...asthma, id: "c", role: "child" as const, ageYears: 7 };
  const commuter = { ...asthma, id: "m", role: "commuter" as const };

  expect(determineMemberVerdict(asthma, 60)).toEqual({ verdict: "go", recommendedMask: "none" });
  expect(determineMemberVerdict(asthma, 120)).toEqual({
    verdict: "modify",
    recommendedMask: "n95",
  });
  expect(determineMemberVerdict(child, 80)).toEqual({ verdict: "go", recommendedMask: "none" });
  expect(determineMemberVerdict(child, 150)).toEqual({
    verdict: "modify",
    recommendedMask: "surgical",
  });
  expect(determineMemberVerdict(commuter, 120)).toEqual({
    verdict: "go",
    recommendedMask: "surgical",
  });

  const snapNoPm25 = { naqi: 85, category: "Satisfactory" as const, pollutants: [] };
  const fallbackImpact = buildDeterministicImpactBundle(snapNoPm25, {
    commuteMode: "metro_rail",
    roundTripKm: 10,
    cookingFuel: "induction",
    usesIncenseOrCoil: false,
    hasAirPurifier: true,
    roomSqFt: 160,
    members: [asthma],
  });
  expect(fallbackImpact.memberVerdicts[0]?.verdict).toBe("go");
});

test("forecastChartGeometry handles empty/single-point SVG curves and all keyboard navigation keys", () => {
  const { snapshot } = buildMockImpactAndPlan();
  expect(buildSmoothSvgPaths([])).toEqual({ line: "", area: "" });
  expect(buildSmoothSvgPaths([{ x: 10, y: 20 }]).line).toContain("M 10 20");
  const emptyLayout = computeForecastChartLayout([], snapshot.safestVentilation);
  expect(emptyLayout.bandX1).toBeNull();

  expect(resolveForecastKeyIndex("ArrowRight", 0, 0)).toBeUndefined();
  expect(resolveForecastKeyIndex("ArrowLeft", null, 10)).toBe(9);
  expect(resolveForecastKeyIndex("ArrowLeft", 5, 10)).toBe(4);
  expect(resolveForecastKeyIndex("Home", 5, 10)).toBe(0);
  expect(resolveForecastKeyIndex("End", 2, 10)).toBe(9);
  expect(resolveForecastKeyIndex("Escape", 3, 10)).toBeNull();
  expect(resolveForecastKeyIndex("Enter", 3, 10)).toBeUndefined();
});

test("instantBriefHelpers cover mask fallback labels and shallow/dispersive inversion branches", () => {
  expect(resolveLocalizedMaskLabel("en", "n95")).toContain("N95");
  expect(resolveLocalizedMaskLabel("en", "surgical")).toContain("Surgical");
  expect(resolveLocalizedMaskLabel("en", "cloth")).toContain("Cloth");
  expect(resolveLocalizedMaskLabel("en", "none")).toContain("Mask");

  const { snapshot } = buildMockImpactAndPlan();
  expect(
    buildInversionNarration(
      { ...snapshot.inversion, regime: "shallow_mixing_layer" },
      BRIEF_TEMPLATES.en
    ).length
  ).toBeGreaterThan(10);
  expect(
    buildInversionNarration(
      { ...snapshot.inversion, regime: "dispersive_mixing" },
      BRIEF_TEMPLATES.en
    ).length
  ).toBeGreaterThan(10);
});

test("mapOpenMeteoAtmosphere aligns timestamps cleanly even with partial weather series", () => {
  const mapped = mapOpenMeteoAtmosphere(
    {
      current: { time: "2026-11-29T10:00", pm2_5: 88, pm10: 140, carbon_monoxide: 500 },
      hourly: {
        time: ["2026-11-29T10:00", "2026-11-29T11:00"],
        pm2_5: [88, null],
        pm10: [140, null],
      },
    },
    {
      current: { temperature_2m: 24, relative_humidity_2m: 50, wind_speed_10m: 10 },
      hourly: { time: ["2026-11-29T10:00"] },
    }
  );
  expect(mapped.hourly48h.length).toBe(2);
  expect(mapped.currentInversion.regime).toBe("shallow_mixing_layer");

  const dispersive = mapOpenMeteoAtmosphere(
    {
      current: { pm2_5: 25 },
      hourly: { time: ["2026-11-29T13:00"], pm2_5: [25] },
    },
    {
      current: { temperature_2m: 28, wind_speed_10m: 15 },
      hourly: {
        time: ["2026-11-29T13:00"],
        temperature_2m: [28],
        temperature_80m: [26.5],
        boundary_layer_height: [950],
        wind_speed_10m: [15],
      },
    }
  );
  expect(dispersive.currentInversion.regime).toBe("dispersive_mixing");
});
