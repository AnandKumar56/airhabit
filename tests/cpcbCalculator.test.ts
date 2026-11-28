import assert from "node:assert/strict";
import test from "node:test";
import { classifyNaqi } from "../src/lib/aqi/cpcbBreakpoints.js";
import {
  coUgM3ToMgM3,
  computeCpcbNaqi,
  computeSubIndex,
  usEpaPm25IndexToUgM3,
} from "../src/lib/aqi/cpcbCalculator.js";

test("PM2.5 exact boundary 30 ug/m3 yields sub-index 50 Good", () => {
  const sub = computeSubIndex("pm25", 30);
  assert.equal(sub, 50);
  assert.equal(classifyNaqi(sub).category, "Good");
});

test("PM2.5 exact boundary 60 ug/m3 yields sub-index 100 Satisfactory", () => {
  const sub = computeSubIndex("pm25", 60);
  assert.equal(sub, 100);
  assert.equal(classifyNaqi(sub).category, "Satisfactory");
});

test("PM2.5 mid-bracket 75 ug/m3 interpolates linearly to 151 Moderate", () => {
  const sub = computeSubIndex("pm25", 75);
  assert.equal(sub, 151);
  assert.equal(classifyNaqi(sub).category, "Moderate");
});

test("PM2.5 extreme concentration 460 ug/m3 clamps cleanly at 500 Severe Stage IV", () => {
  const sub = computeSubIndex("pm25", 460);
  assert.equal(sub, 500);
  const cls = classifyNaqi(sub);
  assert.equal(cls.category, "Severe");
  assert.equal(cls.grapStage, "Stage IV");
});

test("CO unit conversion 1500 ug/m3 -> 1.5 mg/m3 yields sub-index 76", () => {
  const mg = coUgM3ToMgM3(1500);
  assert.equal(mg, 1.5);
  assert.equal(computeSubIndex("co", mg), 76);
});

test("Max-operator picks PM10 when PM10 sub-index exceeds PM2.5", () => {
  const res = computeCpcbNaqi({
    pm25: 80,
    pm10: 310,
    no2: 45,
    o3: 60,
  });
  assert.equal(res.prominentPollutant, "pm10");
  assert.equal(res.naqi, 260);
});

test("Official 3-pollutant + particulate rule sets isOfficialMinimumMet correctly", () => {
  const invalid = computeCpcbNaqi({ no2: 40, so2: 20 });
  assert.equal(invalid.isOfficialMinimumMet, false);

  const valid = computeCpcbNaqi({ pm25: 55, no2: 40, o3: 55 });
  assert.equal(valid.isOfficialMinimumMet, true);
});

test("GRAP stage thresholds align with CPCB NAQI ranges", () => {
  assert.equal(classifyNaqi(200).grapStage, "None");
  assert.equal(classifyNaqi(201).grapStage, "Stage I");
  assert.equal(classifyNaqi(301).grapStage, "Stage II");
  assert.equal(classifyNaqi(401).grapStage, "Stage III");
  assert.equal(classifyNaqi(451).grapStage, "Stage IV");
});

test("US-EPA PM2.5 index 155 converts to ~63.1 ug/m3 and CPCB NAQI ~111", () => {
  const ug = usEpaPm25IndexToUgM3(155);
  assert.ok(ug > 58 && ug < 65);
  const cpcb = computeSubIndex("pm25", ug);
  assert.ok(cpcb >= 105 && cpcb <= 120);
});

test("NO2 exact bracket boundaries 40, 80, 180 yield 50, 100, 200", () => {
  assert.equal(computeSubIndex("no2", 40), 50);
  assert.equal(computeSubIndex("no2", 80), 100);
  assert.equal(computeSubIndex("no2", 180), 200);
});

test("O3 elevated 134 ug/m3 yields Moderate sub-index between 120 and 160", () => {
  const o3Sub = computeSubIndex("o3", 134);
  assert.ok(o3Sub >= 120 && o3Sub <= 160);
  assert.equal(classifyNaqi(o3Sub).category, "Moderate");
});

test("SO2 boundary 80 ug/m3 yields 100 Satisfactory and 380 yields 200 Moderate", () => {
  assert.equal(computeSubIndex("so2", 80), 100);
  assert.equal(computeSubIndex("so2", 380), 200);
});

test("Negative, zero, and NaN concentrations safely return 0 sub-index", () => {
  assert.equal(computeSubIndex("pm25", 0), 0);
  assert.equal(computeSubIndex("pm25", -12), 0);
  assert.equal(computeSubIndex("pm10", Number.NaN), 0);
  assert.equal(coUgM3ToMgM3(-5), 0);
});

test("Moderate NAQI hex maintains WCAG AA darkened amber #9A5708", () => {
  assert.equal(classifyNaqi(150).hex, "#9A5708");
});

