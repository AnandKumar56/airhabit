import { expect, test } from "vitest";
import type { NextFunction, Request, Response } from "express";
import {
  applyPlanNumericGuardrail,
  sanitizeModelOutputText,
} from "../server/services/planGuardrail.js";
import { createRateLimiter } from "../server/services/rateLimiter.js";
import { buildSecurityHeaders } from "../server/services/securityHeaders.js";
import { buildDeterministicImpactBundle } from "../src/lib/impact/memberVerdictEngine.js";
import { getCachedSessionPlan, SESSION_PLAN_PREFIX } from "../src/lib/planSessionCache.js";
import { EVALUATOR_PRESETS } from "../src/lib/presets/evaluatorPresets.js";
import type { LiveAqiSnapshot } from "../src/types/aqi.js";
import type { AiActionPlanResponse } from "../src/types/plan.js";

function makeSnapshot(naqi = 340): LiveAqiSnapshot {
  return {
    cityName: "New Delhi",
    stateName: "Delhi",
    latitude: 28.64,
    longitude: 77.31,
    naqi,
    category: "Very Poor",
    categoryHex: "#991B1B",
    grapStage: "Stage II",
    prominentPollutant: "pm25",
    isOfficialMinimumMet: true,
    pollutants: [{ key: "pm25", label: "PM2.5", value: 172, unit: "ug/m3", subIndex: naqi }],
    inversion: {
      risk: "high",
      regime: "thermal_inversion_lid",
      temp2mC: 14,
      temp80mC: 16.5,
      lapseDeltaC: 2.5,
      boundaryLayerMeters: 210,
      windSpeedKmh: 4,
      humidityPct: 72,
    },
    hourly48h: [],
    safestVentilation: {
      startIso: "2026-11-22T14:00",
      endIso: "2026-11-22T15:00",
      startLabelIst: "14:00 IST",
      endLabelIst: "15:00 IST",
      avgPm25: 92,
      avgNaqi: 210,
      avgPm25Naqi: 210,
      avgOverallNaqi: 210,
      avgO3: 45,
      leadPollutant: "pm25",
      avgBoundaryLayerMeters: 620,
      windowType: "safe_cross_ventilate",
    },
    provenance: {
      sourceName: "Open-Meteo Live Atmospheric Grid",
      stationOrGrid: "Grid 28.64N, 77.31E",
      updatedAtIst: "22 Nov 2026, 14:00 IST",
      cacheHit: false,
    },
  };
}

function makePlan(summary: string): AiActionPlanResponse {
  return {
    locale: "en",
    modelUsed: "gemini-4-hydrogen",
    generatedAtIst: "22 Nov 2026, 14:00 IST",
    meta: {
      cityName: "New Delhi",
      latitude: 28.64,
      longitude: 77.31,
      naqi: 340,
      locale: "en",
      profileHash: "abc123",
    },
    executiveSummary: summary,
    inversionExplanation: "Thermal lid traps emissions.",
    routineBlocks: [
      {
        slot: "morning",
        timeRangeIst: "07:00 IST",
        headline: "Morning prep",
        steps: ["Step 1"],
        whyItMatters: "Reduces peak exposure",
      },
    ],
    memberGuidance: [
      { memberId: "delhi_child", tailoredAdvice: "Stay indoors", precautionReason: "High dose" },
      { memberId: "unknown_id", tailoredAdvice: "Drop me", precautionReason: "Orphan member" },
    ],
    indoorHacks: {
      zeroCost: [{ title: "Wet mop", action: "Mop daily", impactWhy: "Cuts dust" }],
      diyHepaSteps: ["Step 1", "Step 2", "Step 3"],
      purifierScheduleTip: "Run 25 minutes after tadka.",
    },
    sustainableSwapJustification: "Metro reduces CO2.",
  };
}

test("Numeric guardrail detects drifted AQI claim and strips em-dashes, markup, and orphan members", () => {
  const snap = makeSnapshot(340);
  const impact = buildDeterministicImpactBundle(snap, EVALUATOR_PRESETS[0].profile);
  const emDash = String.fromCharCode(0x2014);
  const drifted = makePlan(
    `Current NAQI 95 allows jogging ${emDash} <script>alert(1)</script> stay light.`
  );

  const checked = applyPlanNumericGuardrail(drifted, snap, impact);
  expect(checked.meta.guardrailAdjusted).toBe(true);
  expect(checked.executiveSummary).toContain("Verified CPCB NAQI 340");
  expect(checked.executiveSummary).not.toContain(emDash);
  expect(checked.executiveSummary).not.toContain("<script>");
  expect(checked.memberGuidance.length).toBe(1);
  expect(checked.memberGuidance[0]?.memberId).toBe("delhi_child");
});

test("sanitizeModelOutputText strips javascript URIs and HTML tags safely", () => {
  const cleaned = sanitizeModelOutputText(
    "<b>Safe</b> <untrusted_household_input>javascript:alert(1) Clean air"
  );
  expect(cleaned).not.toContain("<b>");
  expect(cleaned).not.toContain("javascript:");
  expect(cleaned).toContain("Clean air");
});

test("Numeric guardrail leaves accurate NAQI narrative unadjusted", () => {
  const snap = makeSnapshot(340);
  const impact = buildDeterministicImpactBundle(snap, EVALUATOR_PRESETS[0].profile);
  const clean = makePlan("CPCB NAQI 340 in New Delhi calls for N95 protection.");

  const checked = applyPlanNumericGuardrail(clean, snap, impact);
  expect(Boolean(checked.meta.guardrailAdjusted)).toBe(false);
});

test("Rate limiter enforces maxRequests and sends Retry-After header on 429", () => {
  const limiter = createRateLimiter(2, 60_000);
  let statusCode = 200;
  let retryAfter = "";
  let nextCount = 0;

  const req = { ip: "127.0.0.1" } as unknown as Request;
  const res = {
    setHeader(name: string, val: string) {
      if (name === "Retry-After") retryAfter = val;
    },
    status(code: number) {
      statusCode = code;
      return this;
    },
    json() {
      return this;
    },
  } as unknown as Response;
  const next: NextFunction = () => {
    nextCount += 1;
  };

  limiter(req, res, next);
  limiter(req, res, next);
  expect(nextCount).toBe(2);

  limiter(req, res, next);
  expect(statusCode).toBe(429);
  expect(Number(retryAfter)).toBeGreaterThanOrEqual(1);
});

test("Security headers enforce strict DENY, 2-year HSTS, and tight CSP in prod", () => {
  for (const headers of [buildSecurityHeaders(false, false), buildSecurityHeaders(true, true)]) {
    expect(headers["X-Frame-Options"]).toBeUndefined();
    const csp = headers["Content-Security-Policy"] ?? "";
    expect(csp).toContain("frame-ancestors 'self' https://aistudio.google.com");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("base-uri 'self'");
  }

  const strictProd = buildSecurityHeaders(true, false);
  expect(strictProd["X-Frame-Options"]).toBe("DENY");
  expect(strictProd["Strict-Transport-Security"]).toBe(
    "max-age=63072000; includeSubDomains; preload"
  );
  expect(strictProd["Content-Security-Policy"] ?? "").toContain("frame-ancestors 'none'");
});

test("getCachedSessionPlan purges corrupt JSON or malformed shapes cleanly", () => {
  sessionStorage.clear();
  const key = `${SESSION_PLAN_PREFIX}delhi:28.64,77.31:hash:en`;
  sessionStorage.setItem(key, "{corrupt-json");
  expect(getCachedSessionPlan("Delhi", 28.64, 77.31, "hash", "en")).toBeNull();
  expect(sessionStorage.getItem(key)).toBeNull();

  sessionStorage.setItem(key, JSON.stringify({ savedAt: Date.now(), plan: { badShape: true } }));
  expect(getCachedSessionPlan("Delhi", 28.64, 77.31, "hash", "en")).toBeNull();
  expect(sessionStorage.getItem(key)).toBeNull();
  sessionStorage.clear();
});
