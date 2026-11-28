import assert from "node:assert/strict";
import test from "node:test";
import { findAlignedHourIndex } from "../server/services/openMeteoClient.js";
import { MAX_WAQI_STATION_DISTANCE_KM } from "../server/services/waqiClient.js";
import { usEpaPm10IndexToUgM3 } from "../src/lib/aqi/cpcbCalculator.js";
import { haversineKm } from "../src/lib/aqi/haversine.js";

test("Haversine rejects 248 km Dhone to Hyderabad station drift (> 35 km)", () => {
  const distKm = haversineKm(15.40, 77.87, 17.3850, 78.4867);
  assert.ok(distKm > 220 && distKm < 260);
  assert.ok(distKm > MAX_WAQI_STATION_DISTANCE_KM);
});

test("Haversine accepts intra-city Anand Vihar station within 35 km", () => {
  const distKm = haversineKm(28.6469, 77.3164, 28.6502, 77.3150);
  assert.ok(distKm < 2);
  assert.ok(distKm <= MAX_WAQI_STATION_DISTANCE_KM);
});

test("Haversine returns Infinity on NaN coordinates", () => {
  assert.equal(haversineKm(Number.NaN, 77.2, 28.6, 77.2), Number.POSITIVE_INFINITY);
});

test("US-EPA PM10 reverse breakpoint converts index 100 -> 154 ug/m3 and 0 -> 0", () => {
  assert.equal(usEpaPm10IndexToUgM3(0), 0);
  assert.equal(usEpaPm10IndexToUgM3(50), 54);
  assert.equal(usEpaPm10IndexToUgM3(100), 154);
  assert.equal(usEpaPm10IndexToUgM3(600), 604);
});

test("findAlignedHourIndex aligns exactly to current IST hour instead of midnight 00:00", () => {
  const times = [
    "2026-11-21T00:00",
    "2026-11-21T06:00",
    "2026-11-21T14:00",
    "2026-11-21T15:00",
  ];
  assert.equal(findAlignedHourIndex(times, "2026-11-21T14:15"), 2);
});
