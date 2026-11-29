// @vitest-environment node
import { expect, test } from "vitest";
import { classifyNaqi } from "../src/lib/aqi/cpcbBreakpoints.js";
import {
  coUgM3ToMgM3,
  computeCpcbNaqi,
  computeSubIndex,
  usEpaPm25IndexToUgM3,
} from "../src/lib/aqi/cpcbCalculator.js";

test("PM2.5 exact boundary 30 ug/m3 yields sub-index 50 Good", () => {
  const sub = computeSubIndex("pm25", 30);
  expect(sub).toBe(50);
  expect(classifyNaqi(sub).category).toBe("Good");
});

test("PM2.5 exact boundary 60 ug/m3 yields sub-index 100 Satisfactory", () => {
  const sub = computeSubIndex("pm25", 60);
  expect(sub).toBe(100);
  expect(classifyNaqi(sub).category).toBe("Satisfactory");
});

test("PM2.5 mid-bracket 75 ug/m3 interpolates linearly to 151 Moderate", () => {
  const sub = computeSubIndex("pm25", 75);
  expect(sub).toBe(151);
  expect(classifyNaqi(sub).category).toBe("Moderate");
});

test("PM2.5 extreme concentration 460 ug/m3 clamps cleanly at 500 Severe Stage IV", () => {
  const sub = computeSubIndex("pm25", 460);
  expect(sub).toBe(500);
  const cls = classifyNaqi(sub);
  expect(cls.category).toBe("Severe");
  expect(cls.grapStage).toBe("Stage IV");
});

test("CO unit conversion 1500 ug/m3 -> 1.5 mg/m3 yields sub-index 76", () => {
  const mg = coUgM3ToMgM3(1500);
  expect(mg).toBe(1.5);
  expect(computeSubIndex("co", mg)).toBe(76);
});

test("Max-operator picks PM10 when PM10 sub-index exceeds PM2.5", () => {
  const res = computeCpcbNaqi({
    pm25: 80,
    pm10: 310,
    no2: 45,
    o3: 60,
  });
  expect(res.prominentPollutant).toBe("pm10");
  expect(res.naqi).toBe(260);
});

test("Official 3-pollutant + particulate rule sets isOfficialMinimumMet correctly", () => {
  const invalid = computeCpcbNaqi({ no2: 40, so2: 20 });
  expect(invalid.isOfficialMinimumMet).toBe(false);

  const valid = computeCpcbNaqi({ pm25: 55, no2: 40, o3: 55 });
  expect(valid.isOfficialMinimumMet).toBe(true);
});

test("GRAP stage thresholds align with CPCB NAQI ranges", () => {
  expect(classifyNaqi(200).grapStage).toBe("None");
  expect(classifyNaqi(201).grapStage).toBe("Stage I");
  expect(classifyNaqi(301).grapStage).toBe("Stage II");
  expect(classifyNaqi(401).grapStage).toBe("Stage III");
  expect(classifyNaqi(451).grapStage).toBe("Stage IV");
});

test("US-EPA PM2.5 index 155 converts to ~63.1 ug/m3 and CPCB NAQI ~111", () => {
  const ug = usEpaPm25IndexToUgM3(155);
  expect(ug).toBeGreaterThan(58);
  expect(ug).toBeLessThan(65);
  const cpcb = computeSubIndex("pm25", ug);
  expect(cpcb).toBeGreaterThanOrEqual(105);
  expect(cpcb).toBeLessThanOrEqual(120);
});

test("NO2 exact bracket boundaries 40, 80, 180 yield 50, 100, 200", () => {
  expect(computeSubIndex("no2", 40)).toBe(50);
  expect(computeSubIndex("no2", 80)).toBe(100);
  expect(computeSubIndex("no2", 180)).toBe(200);
});

test("O3 elevated 134 ug/m3 yields Moderate sub-index between 120 and 160", () => {
  const o3Sub = computeSubIndex("o3", 134);
  expect(o3Sub).toBeGreaterThanOrEqual(120);
  expect(o3Sub).toBeLessThanOrEqual(160);
  expect(classifyNaqi(o3Sub).category).toBe("Moderate");
});

test("SO2 boundary 80 ug/m3 yields 100 Satisfactory and 380 yields 200 Moderate", () => {
  expect(computeSubIndex("so2", 80)).toBe(100);
  expect(computeSubIndex("so2", 380)).toBe(200);
});

test("Negative, zero, and NaN concentrations safely return 0 sub-index", () => {
  expect(computeSubIndex("pm25", 0)).toBe(0);
  expect(computeSubIndex("pm25", -12)).toBe(0);
  expect(computeSubIndex("pm10", Number.NaN)).toBe(0);
  expect(coUgM3ToMgM3(-5)).toBe(0);
});

test("Moderate NAQI hex maintains WCAG AA darkened amber #9A5708", () => {
  expect(classifyNaqi(150).hex).toBe("#9A5708");
});
