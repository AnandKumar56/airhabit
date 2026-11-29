// @vitest-environment node
import { expect, test } from "vitest";
import { classifyInversionRisk } from "../src/lib/aqi/inversionDetector.js";
import { findSafestVentilationWindow } from "../src/lib/aqi/ventilationWindow.js";
import type { HourlyPoint, PollutantKey } from "../src/types/aqi.js";

function makeHour(
  hourIst: number,
  pm25: number,
  blh: number,
  risk: "low" | "moderate" | "high",
  opts?: { o3?: number; naqi?: number; pm25SubIndex?: number; lead?: PollutantKey }
): HourlyPoint {
  const hh = String(hourIst).padStart(2, "0");
  const pm25Sub = opts?.pm25SubIndex ?? Math.round(pm25 * 1.5);
  return {
    timeIso: `2026-11-22T${hh}:00`,
    labelIst: `${hh}:00 IST`,
    hourIst,
    pm25,
    pm10: pm25 * 1.4,
    o3: opts?.o3 ?? 40,
    pm25SubIndex: pm25Sub,
    prominentPollutant: opts?.lead ?? "pm25",
    naqi: opts?.naqi ?? pm25Sub,
    temp2mC: 16,
    temp80mC: risk === "high" ? 18 : 15,
    boundaryLayerMeters: blh,
    windSpeedKmh: risk === "high" ? 4 : 12,
    inversionRisk: risk,
  };
}

test("Positive lapse rate + shallow BLH triggers thermal_inversion_lid high risk", () => {
  const res = classifyInversionRisk({
    temp2mC: 11,
    temp80mC: 14,
    boundaryLayerMeters: 220,
    windSpeedKmh: 5,
    humidityPct: 78,
  });
  expect(res.risk).toBe("high");
  expect(res.regime).toBe("thermal_inversion_lid");
  expect(res.lapseDeltaC).toBe(3);
});

test("Negative lapse rate never falsely reports thermal_inversion_lid even with shallow BLH", () => {
  const res = classifyInversionRisk({
    temp2mC: 29,
    temp80mC: 26.8,
    boundaryLayerMeters: 180,
    windSpeedKmh: 4,
    humidityPct: 45,
  });
  expect(res.risk).toBe("moderate");
  expect(res.regime).toBe("shallow_mixing_layer");
});

test("Corrupted extreme lapse delta exceeding +/-8 C is clamped as sensorAnomaly", () => {
  const res = classifyInversionRisk({
    temp2mC: 30,
    temp80mC: 19,
    boundaryLayerMeters: 700,
    windSpeedKmh: 12,
    humidityPct: 40,
  });
  expect(res.sensorAnomaly).toBe(true);
  expect(res.lapseDeltaC).toBe(0);
  expect(res.risk).toBe("low");
});

test("Shallow afternoon mixing with low wind yields moderate shallow_mixing_layer", () => {
  const res = classifyInversionRisk({
    temp2mC: 21,
    temp80mC: 19,
    boundaryLayerMeters: 480,
    windSpeedKmh: 6,
    humidityPct: 50,
  });
  expect(res.risk).toBe("moderate");
  expect(res.regime).toBe("shallow_mixing_layer");
});

test("Well-mixed coastal breeze yields low dispersive_mixing", () => {
  const res = classifyInversionRisk({
    temp2mC: 28,
    temp80mC: 26,
    boundaryLayerMeters: 950,
    windSpeedKmh: 15,
    humidityPct: 60,
  });
  expect(res.risk).toBe("low");
  expect(res.regime).toBe("dispersive_mixing");
});

test("Typical winter diurnal curve selects afternoon trough as safe_cross_ventilate", () => {
  const hours: HourlyPoint[] = [
    makeHour(7, 220, 180, "high", { pm25SubIndex: 367, naqi: 367 }),
    makeHour(8, 210, 210, "high", { pm25SubIndex: 360, naqi: 360 }),
    makeHour(13, 85, 720, "low", { pm25SubIndex: 183, naqi: 183 }),
    makeHour(14, 72, 850, "low", { pm25SubIndex: 140, naqi: 140 }),
    makeHour(15, 74, 820, "low", { pm25SubIndex: 147, naqi: 147 }),
    makeHour(21, 195, 240, "high", { pm25SubIndex: 352, naqi: 352 }),
  ];
  const win = findSafestVentilationWindow(hours);
  expect(win.windowType).toBe("safe_cross_ventilate");
  expect(win.startLabelIst).toBe("14:00 IST");
  expect(win.endLabelIst).toBe("15:00 IST");
});

test("Persistent Severe episode picks lowest hour with brief_flush_only safety advisory", () => {
  const hours: HourlyPoint[] = [
    makeHour(8, 340, 180, "high", { pm25SubIndex: 460, naqi: 460 }),
    makeHour(9, 320, 200, "high", { pm25SubIndex: 448, naqi: 448 }),
    makeHour(14, 230, 420, "moderate", { pm25SubIndex: 384, naqi: 384 }),
    makeHour(15, 235, 410, "moderate", { pm25SubIndex: 388, naqi: 388 }),
  ];
  const win = findSafestVentilationWindow(hours);
  expect(win.windowType).toBe("brief_flush_only");
  expect(win.startLabelIst).toBe("14:00 IST");
});

test("O3-driven afternoon window exposes avgPm25Naqi vs avgOverallNaqi led by o3", () => {
  const hours: HourlyPoint[] = [
    makeHour(12, 23.6, 900, "low", { o3: 124, pm25SubIndex: 39, naqi: 135, lead: "o3" }),
    makeHour(13, 23.6, 950, "low", { o3: 124, pm25SubIndex: 39, naqi: 135, lead: "o3" }),
  ];
  const win = findSafestVentilationWindow(hours);
  expect(win.avgPm25Naqi).toBe(39);
  expect(win.avgOverallNaqi).toBe(135);
  expect(win.leadPollutant).toBe("o3");
});

test("Handles empty, single-point, and NaN inputs gracefully without throwing", () => {
  const emptyWin = findSafestVentilationWindow([]);
  expect(emptyWin.startLabelIst).toBe("13:00 IST");

  const oneWin = findSafestVentilationWindow([makeHour(10, 140, 200, "high", { naqi: 260 })]);
  expect(oneWin.windowType).toBe("brief_flush_only");

  const safeInv = classifyInversionRisk({
    temp2mC: Number.NaN,
    temp80mC: Number.NaN,
    boundaryLayerMeters: Number.NaN,
    windSpeedKmh: Number.NaN,
    humidityPct: Number.NaN,
  });
  expect(safeInv.risk).toBe("moderate");
  expect(safeInv.regime).toBe("shallow_mixing_layer");
});
