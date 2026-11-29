import { buildDeterministicImpactBundle } from "../../src/lib/impact/memberVerdictEngine.js";
import { buildInstantDeterministicPlan } from "../../src/lib/instantBrief.js";
import { EVALUATOR_PRESETS } from "../../src/lib/presets/evaluatorPresets.js";
import type { HourlyPoint, LiveAqiSnapshot } from "../../src/types/aqi.js";

/** Builds realistic 48-hour mock telemetry aligned in IST for UI & a11y tests. */
export function buildMockHourly48h(): HourlyPoint[] {
  const out: HourlyPoint[] = [];
  for (let i = 0; i < 16; i += 1) {
    const hourIst = (6 + i) % 24;
    const hh = String(hourIst).padStart(2, "0");
    const isAfternoon = hourIst >= 13 && hourIst <= 15;
    out.push({
      timeIso: `2026-11-29T${hh}:00`,
      labelIst: `${hh}:00 IST`,
      hourIst,
      pm25: isAfternoon ? 68 : 165,
      pm10: isAfternoon ? 110 : 240,
      o3: 44,
      pm25SubIndex: isAfternoon ? 127 : 335,
      prominentPollutant: "pm25",
      naqi: isAfternoon ? 127 : 335,
      temp2mC: 17,
      temp80mC: isAfternoon ? 15.5 : 19,
      boundaryLayerMeters: isAfternoon ? 860 : 220,
      windSpeedKmh: isAfternoon ? 12 : 4,
      inversionRisk: isAfternoon ? "low" : "high",
    });
  }
  return out;
}

/** Builds a complete LiveAqiSnapshot fixture matching the Delhi Anand Vihar preset. */
export function buildMockSnapshot(): LiveAqiSnapshot {
  const hourly48h = buildMockHourly48h();
  return {
    cityName: "New Delhi (Anand Vihar)",
    stateName: "Delhi",
    latitude: 28.6469,
    longitude: 77.3164,
    naqi: 342,
    category: "Very Poor",
    categoryHex: "#991B1B",
    grapStage: "Stage II",
    prominentPollutant: "pm25",
    isOfficialMinimumMet: true,
    pollutants: [
      { key: "pm25", label: "PM2.5", value: 174, unit: "\u00b5g/m\u00b3", subIndex: 342 },
      { key: "pm10", label: "PM10", value: 255, unit: "\u00b5g/m\u00b3", subIndex: 205 },
      { key: "no2", label: "NO2", value: 58, unit: "\u00b5g/m\u00b3", subIndex: 73 },
      { key: "so2", label: "SO2", value: 14, unit: "\u00b5g/m\u00b3", subIndex: 18 },
      { key: "o3", label: "O3", value: 42, unit: "\u00b5g/m\u00b3", subIndex: 42 },
      { key: "co", label: "CO", value: 1.4, unit: "mg/m\u00b3", subIndex: 70 },
    ],
    inversion: {
      risk: "high",
      regime: "thermal_inversion_lid",
      temp2mC: 15,
      temp80mC: 17.4,
      lapseDeltaC: 2.4,
      boundaryLayerMeters: 220,
      windSpeedKmh: 4.5,
      humidityPct: 74,
    },
    hourly48h,
    safestVentilation: {
      startIso: "2026-11-29T13:00",
      endIso: "2026-11-29T15:00",
      startLabelIst: "13:00 IST",
      endLabelIst: "15:00 IST",
      avgPm25: 68,
      avgNaqi: 127,
      avgPm25Naqi: 127,
      avgOverallNaqi: 127,
      avgO3: 44,
      leadPollutant: "pm25",
      avgBoundaryLayerMeters: 860,
      windowType: "safe_cross_ventilate",
    },
    provenance: {
      sourceName: "Open-Meteo Live Atmospheric Grid",
      stationOrGrid: "Grid 28.65N, 77.32E",
      updatedAtIst: "29 Nov 2026, 10:00 IST",
      cacheHit: false,
    },
  };
}

/** Builds deterministic household impact and instant brief fixtures for components. */
export function buildMockImpactAndPlan() {
  const snapshot = buildMockSnapshot();
  const profile = EVALUATOR_PRESETS[0].profile;
  const impact = buildDeterministicImpactBundle(snapshot, profile);
  const plan = buildInstantDeterministicPlan(snapshot, profile, impact, "en", "mockhash");
  return { snapshot, profile, impact, plan };
}
