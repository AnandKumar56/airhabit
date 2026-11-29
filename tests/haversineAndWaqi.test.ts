// @vitest-environment node
import { expect, test } from "vitest";
import { findAlignedHourIndex } from "../server/services/openMeteoClient.js";
import { MAX_WAQI_STATION_DISTANCE_KM } from "../server/services/waqiClient.js";
import { usEpaPm10IndexToUgM3 } from "../src/lib/aqi/cpcbCalculator.js";
import { haversineKm } from "../src/lib/aqi/haversine.js";

test("Haversine rejects 248 km Dhone to Hyderabad station drift (> 35 km)", () => {
  const distKm = haversineKm(15.4, 77.87, 17.385, 78.4867);
  expect(distKm).toBeGreaterThan(220);
  expect(distKm).toBeLessThan(260);
  expect(distKm).toBeGreaterThan(MAX_WAQI_STATION_DISTANCE_KM);
});

test("Haversine accepts intra-city Anand Vihar station within 35 km", () => {
  const distKm = haversineKm(28.6469, 77.3164, 28.6502, 77.315);
  expect(distKm).toBeLessThan(2);
  expect(distKm).toBeLessThanOrEqual(MAX_WAQI_STATION_DISTANCE_KM);
});

test("Haversine returns Infinity on NaN coordinates", () => {
  expect(haversineKm(Number.NaN, 77.2, 28.6, 77.2)).toBe(Number.POSITIVE_INFINITY);
});

test("US-EPA PM10 reverse breakpoint converts index 100 -> 154 ug/m3 and 0 -> 0", () => {
  expect(usEpaPm10IndexToUgM3(0)).toBe(0);
  expect(usEpaPm10IndexToUgM3(50)).toBe(54);
  expect(usEpaPm10IndexToUgM3(100)).toBe(154);
  expect(usEpaPm10IndexToUgM3(600)).toBe(604);
});

test("findAlignedHourIndex aligns exactly to current IST hour instead of midnight 00:00", () => {
  const times = ["2026-11-21T00:00", "2026-11-21T06:00", "2026-11-21T14:00", "2026-11-21T15:00"];
  expect(findAlignedHourIndex(times, "2026-11-21T14:15")).toBe(2);
  expect(findAlignedHourIndex([])).toBe(0);
});
