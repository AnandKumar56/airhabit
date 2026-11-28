import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import test, { after, before } from "node:test";
import express from "express";
import { applyPlanNumericGuardrail } from "../server/services/planGuardrail.js";
import { createRateLimiter } from "../server/services/rateLimiter.js";
import { EVALUATOR_PRESETS } from "../src/lib/presets/evaluatorPresets.js";
import type { LiveAqiSnapshot } from "../src/types/aqi.js";
import { origFetch, startEphemeralServer, type HarnessFlags } from "./httpTestHarness.js";

const savedGemini = process.env.GEMINI_API_KEY;
const savedWaqi = process.env.WAQI_TOKEN;
const flags: HarnessFlags = { failOpenMeteoForLat26: false, failWaqi: true, failGeocode: false, failNominatim: false };

let baseUrl = "";
let closeApp: (() => Promise<void>) | null = null;

before(async () => {
  const srv = await startEphemeralServer(flags);
  baseUrl = srv.baseUrl;
  closeApp = srv.close;
});

after(async () => {
  globalThis.fetch = origFetch;
  if (savedGemini === undefined) delete process.env.GEMINI_API_KEY;
  else process.env.GEMINI_API_KEY = savedGemini;
  if (savedWaqi === undefined) delete process.env.WAQI_TOKEN;
  else process.env.WAQI_TOKEN = savedWaqi;
  if (closeApp) await closeApp();
});

test("GET /api/health returns boolean flags, no-store, security headers, and hides secrets", async () => {
  process.env.GEMINI_API_KEY = "test-secret-token-never-exposed";
  const res = await origFetch(`${baseUrl}/api/health`);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("cache-control"), "no-store");
  assert.equal(res.headers.get("x-powered-by"), null);
  assert.equal(res.headers.get("x-content-type-options"), "nosniff");
  const text = await res.text();
  assert.equal(text.includes("test-secret-token-never-exposed"), false);
  const body = JSON.parse(text) as { ok: boolean; geminiConfigured: boolean; timestampIst: string };
  assert.equal(body.ok, true);
  assert.equal(body.geminiConfigured, true);
  assert.ok(body.timestampIst.includes("IST"));
});

test("GET /api/health reports false flags when env secrets are unset", async () => {
  delete process.env.GEMINI_API_KEY;
  delete process.env.WAQI_TOKEN;
  const res = await origFetch(`${baseUrl}/api/health`);
  const body = (await res.json()) as { geminiConfigured: boolean; waqiConfigured: boolean };
  assert.equal(body.geminiConfigured, false);
  assert.equal(body.waqiConfigured, false);
});

test("GET /api/aqi rejects coordinates outside India bounding box with 400", async () => {
  const res = await origFetch(`${baseUrl}/api/aqi?lat=51.5&lon=-0.12`);
  assert.equal(res.status, 400);
  const body = (await res.json()) as { error: string };
  assert.equal(body.error, "INVALID_COORDINATES");
});

test("GET /api/aqi falls back cleanly to Open-Meteo when WAQI fails and caches hits", async () => {
  process.env.WAQI_TOKEN = "token_present";
  flags.failWaqi = true;
  const res1 = await origFetch(`${baseUrl}/api/aqi?lat=28.65&lon=77.32&city=New%20Delhi&state=Delhi`);
  assert.equal(res1.status, 200);
  assert.ok((res1.headers.get("cache-control") ?? "").includes("max-age=300"));
  const snap1 = (await res1.json()) as { naqi: number; provenance: { sourceName: string; cacheHit: boolean } };
  assert.ok(snap1.naqi > 0);
  assert.equal(snap1.provenance.sourceName, "Open-Meteo Live Atmospheric Grid");
  assert.equal(snap1.provenance.cacheHit, false);
  const res2 = await origFetch(`${baseUrl}/api/aqi?lat=28.65&lon=77.32&city=New%20Delhi&state=Delhi`);
  const snap2 = (await res2.json()) as { provenance: { cacheHit: boolean } };
  assert.equal(snap2.provenance.cacheHit, true);
});

test("GET /api/aqi returns 502 on upstream failure and /api/aqi/metros succeeds", async () => {
  flags.failOpenMeteoForLat26 = true;
  const failRes = await origFetch(`${baseUrl}/api/aqi?lat=26.91&lon=75.79`);
  assert.equal(failRes.status, 502);
  flags.failOpenMeteoForLat26 = false;
  const metrosRes = await origFetch(`${baseUrl}/api/aqi/metros`);
  assert.equal(metrosRes.status, 200);
  const data = (await metrosRes.json()) as { metros: unknown[] };
  assert.ok(data.metros.length >= 4);
});

test("GET /api/geocode validates query length and returns Indian cities", async () => {
  const bad = await origFetch(`${baseUrl}/api/geocode?q=a`);
  assert.equal(bad.status, 400);
  const good = await origFetch(`${baseUrl}/api/geocode?q=Patna`);
  assert.equal(good.status, 200);
  const data = (await good.json()) as { results: Array<{ name: string }> };
  assert.equal(data.results[0].name, "Patna");
});

test("GET /api/geocode/reverse validates India bounds and resolves city", async () => {
  const bad = await origFetch(`${baseUrl}/api/geocode/reverse?lat=1&lon=1`);
  assert.equal(bad.status, 400);
  const good = await origFetch(`${baseUrl}/api/geocode/reverse?lat=28.65&lon=77.32`);
  assert.equal(good.status, 200);
  const data = (await good.json()) as { city: string; state: string };
  assert.equal(data.city, "New Delhi");
});

test("POST /api/plan and /api/plan/translate reject malformed payloads with 400", async () => {
  const hdr = { "content-type": "application/json" };
  const pRes = await origFetch(`${baseUrl}/api/plan`, { method: "POST", headers: hdr, body: JSON.stringify({ locale: "en" }) });
  assert.equal(pRes.status, 400);
  const tRes = await origFetch(`${baseUrl}/api/plan/translate`, { method: "POST", headers: hdr, body: JSON.stringify({ targetLocale: "fr" }) });
  assert.equal(tRes.status, 400);
});

test("POST /api/plan returns 503 with deterministic impact when GEMINI_API_KEY is unset", async () => {
  delete process.env.GEMINI_API_KEY;
  const aqiRes = await origFetch(`${baseUrl}/api/aqi?lat=28.65&lon=77.32&city=New%20Delhi&state=Delhi`);
  const snapshot = await aqiRes.json();
  const planRes = await origFetch(`${baseUrl}/api/plan`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ locale: "en", profile: EVALUATOR_PRESETS[0].profile, snapshot }),
  });
  assert.equal(planRes.status, 503);
  const body = (await planRes.json()) as { error: string; impact: { memberVerdicts: unknown[] } };
  assert.equal(body.error, "AI_SYNTHESIS_UNAVAILABLE");
  assert.equal(body.impact.memberVerdicts.length, 3);
});

test("POST /api/plan rejects malformed JSON (400) and oversized >32kb body (413)", async () => {
  const hdr = { "content-type": "application/json" };
  const badJson = await origFetch(`${baseUrl}/api/plan`, { method: "POST", headers: hdr, body: "{not-valid-json" });
  assert.equal(badJson.status, 400);
  const bigBody = JSON.stringify({ pad: "x".repeat(40_000) });
  const tooLarge = await origFetch(`${baseUrl}/api/plan`, { method: "POST", headers: hdr, body: bigBody });
  assert.equal(tooLarge.status, 413);
});

test("HTTP rate limiter returns 429 with Retry-After once threshold is exceeded", async () => {
  const rlApp = express();
  rlApp.use("/limited", createRateLimiter(2, 60_000), (_req, res) => { res.json({ ok: true }); });
  const srv = await new Promise<ReturnType<typeof rlApp.listen>>((resolve) => {
    const s = rlApp.listen(0, "127.0.0.1", () => resolve(s));
  });
  try {
    const port = (srv.address() as AddressInfo).port;
    const r1 = await origFetch(`http://127.0.0.1:${port}/limited`);
    const r2 = await origFetch(`http://127.0.0.1:${port}/limited`);
    const r3 = await origFetch(`http://127.0.0.1:${port}/limited`);
    assert.equal(r1.status, 200);
    assert.equal(r2.status, 200);
    assert.equal(r3.status, 429);
    assert.ok(Number(r3.headers.get("retry-after")) >= 1);
  } finally {
    await new Promise<void>((done) => srv.close(() => done()));
  }
});

test("applyPlanNumericGuardrail clamps mismatched cityName and NAQI back to snapshot", async () => {
  const snapRes = await origFetch(`${baseUrl}/api/aqi?lat=28.65&lon=77.32&city=New%20Delhi&state=Delhi`);
  const snap = (await snapRes.json()) as LiveAqiSnapshot;
  const { buildDeterministicImpactBundle } = await import("../src/lib/impact/memberVerdictEngine.js");
  const { buildInstantDeterministicPlan } = await import("../src/lib/instantBrief.js");
  const impact = buildDeterministicImpactBundle(snap, EVALUATOR_PRESETS[0].profile);
  const plan = buildInstantDeterministicPlan(snap, EVALUATOR_PRESETS[0].profile, impact, "en", "h1");
  plan.meta.cityName = "Wrong City";
  plan.meta.naqi = 12;
  const fixed = applyPlanNumericGuardrail(plan, snap, impact);
  assert.equal(fixed.meta.cityName, "New Delhi");
  assert.equal(fixed.meta.naqi, snap.naqi);
});

test("GET /api/aqi accepts nearby WAQI CPCB station when within 35 km", async () => {
  process.env.WAQI_TOKEN = "token_present";
  flags.failWaqi = false;
  const res = await origFetch(`${baseUrl}/api/aqi?lat=28.60&lon=77.20&city=South%20Delhi&state=Delhi`);
  assert.equal(res.status, 200);
  const snap = (await res.json()) as { provenance: { sourceName: string } };
  assert.equal(snap.provenance.sourceName, "WAQI CPCB Station + Open-Meteo");
  flags.failWaqi = true;
});

test("GET /api/geocode caches hits and returns 502 when upstream fails", async () => {
  const cached = await origFetch(`${baseUrl}/api/geocode?q=Patna`);
  assert.equal(cached.status, 200);
  flags.failGeocode = true;
  const bad = await origFetch(`${baseUrl}/api/geocode?q=Jaipur`);
  assert.equal(bad.status, 502);
  flags.failGeocode = false;
});

test("GET /api/geocode/reverse falls back to nearest metro when Nominatim fails", async () => {
  flags.failNominatim = true;
  const res = await origFetch(`${baseUrl}/api/geocode/reverse?lat=19.07&lon=72.87`);
  assert.equal(res.status, 200);
  const body = (await res.json()) as { resolvedBy: string; city: string };
  assert.equal(body.resolvedBy, "nearest_city");
  flags.failNominatim = false;
});

test("POST /api/plan/translate returns 503 when GEMINI_API_KEY is unset", async () => {
  delete process.env.GEMINI_API_KEY;
  const aqiRes = await origFetch(`${baseUrl}/api/aqi?lat=28.65&lon=77.32&city=New%20Delhi&state=Delhi`);
  const snap = (await aqiRes.json()) as LiveAqiSnapshot;
  const { buildDeterministicImpactBundle } = await import("../src/lib/impact/memberVerdictEngine.js");
  const { buildInstantDeterministicPlan } = await import("../src/lib/instantBrief.js");
  const impact = buildDeterministicImpactBundle(snap, EVALUATOR_PRESETS[0].profile);
  const sourcePlan = buildInstantDeterministicPlan(snap, EVALUATOR_PRESETS[0].profile, impact, "en", "h1");
  const res = await origFetch(`${baseUrl}/api/plan/translate`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ targetLocale: "hi", profile: EVALUATOR_PRESETS[0].profile, snapshot: snap, sourcePlan }),
  });
  assert.equal(res.status, 503);
});
