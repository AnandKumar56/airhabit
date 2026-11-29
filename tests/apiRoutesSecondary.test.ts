// @vitest-environment node
import { afterAll, beforeAll, expect, test } from "vitest";
import { applyPlanNumericGuardrail } from "../server/services/planGuardrail.js";
import { buildDeterministicImpactBundle } from "../src/lib/impact/memberVerdictEngine.js";
import { buildInstantDeterministicPlan } from "../src/lib/instantBrief.js";
import { EVALUATOR_PRESETS } from "../src/lib/presets/evaluatorPresets.js";
import type { LiveAqiSnapshot } from "../src/types/aqi.js";
import {
  createDefaultHarnessFlags,
  origFetch,
  restoreEnvKeys,
  startEphemeralServer,
} from "./httpTestHarness.js";

const savedGemini = process.env.GEMINI_API_KEY;
const savedWaqi = process.env.WAQI_TOKEN;
const flags = createDefaultHarnessFlags();
let baseUrl = "";
let closeApp: (() => Promise<void>) | null = null;

beforeAll(async () => {
  const srv = await startEphemeralServer(flags);
  baseUrl = srv.baseUrl;
  closeApp = srv.close;
});

afterAll(async () => {
  restoreEnvKeys(savedGemini, savedWaqi);
  if (closeApp) await closeApp();
});

test("GET /api/aqi rejects coordinates outside India bounding box with 400", async () => {
  const res = await origFetch(`${baseUrl}/api/aqi?lat=51.5&lon=-0.12`);
  expect(res.status).toBe(400);
  const body = (await res.json()) as { error: string };
  expect(body.error).toBe("INVALID_COORDINATES");
});

test("GET /api/aqi falls back cleanly to Open-Meteo when WAQI fails and caches hits", async () => {
  process.env.WAQI_TOKEN = "token_present";
  flags.failWaqi = true;
  const res1 = await origFetch(
    `${baseUrl}/api/aqi?lat=28.65&lon=77.32&city=New%20Delhi&state=Delhi`
  );
  expect(res1.status).toBe(200);
  expect(res1.headers.get("cache-control") ?? "").toContain("max-age=300");
  const snap1 = (await res1.json()) as {
    naqi: number;
    provenance: { sourceName: string; cacheHit: boolean };
  };
  expect(snap1.naqi).toBeGreaterThan(0);
  expect(snap1.provenance.sourceName).toBe("Open-Meteo Live Atmospheric Grid");
  expect(snap1.provenance.cacheHit).toBe(false);
  const res2 = await origFetch(
    `${baseUrl}/api/aqi?lat=28.65&lon=77.32&city=New%20Delhi&state=Delhi`
  );
  const snap2 = (await res2.json()) as { provenance: { cacheHit: boolean } };
  expect(snap2.provenance.cacheHit).toBe(true);
});

test("GET /api/aqi returns 502 on upstream failure and /api/aqi/metros succeeds", async () => {
  flags.failOpenMeteoForLat26 = true;
  const failRes = await origFetch(`${baseUrl}/api/aqi?lat=26.91&lon=75.79`);
  expect(failRes.status).toBe(502);
  flags.failOpenMeteoForLat26 = false;
  const metrosRes = await origFetch(`${baseUrl}/api/aqi/metros`);
  expect(metrosRes.status).toBe(200);
  const data = (await metrosRes.json()) as { metros: unknown[] };
  expect(data.metros.length).toBeGreaterThanOrEqual(4);
});

test("GET /api/geocode validates query length and returns Indian cities", async () => {
  const bad = await origFetch(`${baseUrl}/api/geocode?q=a`);
  expect(bad.status).toBe(400);
  const good = await origFetch(`${baseUrl}/api/geocode?q=Patna`);
  expect(good.status).toBe(200);
  const data = (await good.json()) as { results: Array<{ name: string }> };
  expect(data.results[0]?.name).toBe("Patna");
});

test("GET /api/geocode/reverse validates India bounds and resolves city", async () => {
  const bad = await origFetch(`${baseUrl}/api/geocode/reverse?lat=1&lon=1`);
  expect(bad.status).toBe(400);
  const good = await origFetch(`${baseUrl}/api/geocode/reverse?lat=28.65&lon=77.32`);
  expect(good.status).toBe(200);
  const data = (await good.json()) as { city: string; state: string };
  expect(data.city).toBe("New Delhi");
});

test("applyPlanNumericGuardrail clamps mismatched cityName and NAQI back to snapshot", async () => {
  const snapRes = await origFetch(
    `${baseUrl}/api/aqi?lat=28.65&lon=77.32&city=New%20Delhi&state=Delhi`
  );
  const snap = (await snapRes.json()) as LiveAqiSnapshot;
  const impact = buildDeterministicImpactBundle(snap, EVALUATOR_PRESETS[0].profile);
  const plan = buildInstantDeterministicPlan(
    snap,
    EVALUATOR_PRESETS[0].profile,
    impact,
    "en",
    "h1"
  );
  plan.meta.cityName = "Wrong City";
  plan.meta.naqi = 12;
  const fixed = applyPlanNumericGuardrail(plan, snap, impact);
  expect(fixed.meta.cityName).toBe("New Delhi");
  expect(fixed.meta.naqi).toBe(snap.naqi);
});

test("GET /api/aqi accepts nearby WAQI CPCB station when within 35 km", async () => {
  process.env.WAQI_TOKEN = "token_present";
  flags.failWaqi = false;
  const res = await origFetch(
    `${baseUrl}/api/aqi?lat=28.60&lon=77.20&city=South%20Delhi&state=Delhi`
  );
  expect(res.status).toBe(200);
  const snap = (await res.json()) as { provenance: { sourceName: string } };
  expect(snap.provenance.sourceName).toBe("WAQI CPCB Station + Open-Meteo");
  flags.failWaqi = true;
});

test("GET /api/geocode caches hits and returns 502 when upstream fails", async () => {
  const cached = await origFetch(`${baseUrl}/api/geocode?q=Patna`);
  expect(cached.status).toBe(200);
  flags.failGeocode = true;
  const bad = await origFetch(`${baseUrl}/api/geocode?q=Jaipur`);
  expect(bad.status).toBe(502);
  flags.failGeocode = false;
});

test("GET /api/geocode/reverse falls back to nearest metro when Nominatim fails", async () => {
  flags.failNominatim = true;
  const res = await origFetch(`${baseUrl}/api/geocode/reverse?lat=19.07&lon=72.87`);
  expect(res.status).toBe(200);
  const body = (await res.json()) as { resolvedBy: string; city: string };
  expect(body.resolvedBy).toBe("nearest_city");
  flags.failNominatim = false;
});

test("POST /api/plan/translate returns 503 when GEMINI_API_KEY is unset", async () => {
  delete process.env.GEMINI_API_KEY;
  const aqiRes = await origFetch(
    `${baseUrl}/api/aqi?lat=28.65&lon=77.32&city=New%20Delhi&state=Delhi`
  );
  const snap = (await aqiRes.json()) as LiveAqiSnapshot;
  const impact = buildDeterministicImpactBundle(snap, EVALUATOR_PRESETS[0].profile);
  const sourcePlan = buildInstantDeterministicPlan(
    snap,
    EVALUATOR_PRESETS[0].profile,
    impact,
    "en",
    "h1"
  );
  const res = await origFetch(`${baseUrl}/api/plan/translate`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      targetLocale: "hi",
      profile: EVALUATOR_PRESETS[0].profile,
      snapshot: snap,
      sourcePlan,
    }),
  });
  expect(res.status).toBe(503);
});
