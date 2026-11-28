import type { AqiCategory, GrapStage, PollutantKey } from "../../types/aqi.js";

export interface CpcbBracket {
  bpLo: number;
  bpHi: number;
  iLo: number;
  iHi: number;
}

export const CPCB_BREAKPOINTS: Record<PollutantKey, readonly CpcbBracket[]> = {
  pm25: [
    { bpLo: 0, bpHi: 30, iLo: 0, iHi: 50 },
    { bpLo: 30, bpHi: 60, iLo: 51, iHi: 100 },
    { bpLo: 60, bpHi: 90, iLo: 101, iHi: 200 },
    { bpLo: 90, bpHi: 120, iLo: 201, iHi: 300 },
    { bpLo: 120, bpHi: 250, iLo: 301, iHi: 400 },
    { bpLo: 250, bpHi: 380, iLo: 401, iHi: 500 },
  ],
  pm10: [
    { bpLo: 0, bpHi: 50, iLo: 0, iHi: 50 },
    { bpLo: 50, bpHi: 100, iLo: 51, iHi: 100 },
    { bpLo: 100, bpHi: 250, iLo: 101, iHi: 200 },
    { bpLo: 250, bpHi: 350, iLo: 201, iHi: 300 },
    { bpLo: 350, bpHi: 430, iLo: 301, iHi: 400 },
    { bpLo: 430, bpHi: 510, iLo: 401, iHi: 500 },
  ],
  no2: [
    { bpLo: 0, bpHi: 40, iLo: 0, iHi: 50 },
    { bpLo: 40, bpHi: 80, iLo: 51, iHi: 100 },
    { bpLo: 80, bpHi: 180, iLo: 101, iHi: 200 },
    { bpLo: 180, bpHi: 280, iLo: 201, iHi: 300 },
    { bpLo: 280, bpHi: 400, iLo: 301, iHi: 400 },
    { bpLo: 400, bpHi: 520, iLo: 401, iHi: 500 },
  ],
  so2: [
    { bpLo: 0, bpHi: 40, iLo: 0, iHi: 50 },
    { bpLo: 40, bpHi: 80, iLo: 51, iHi: 100 },
    { bpLo: 80, bpHi: 380, iLo: 101, iHi: 200 },
    { bpLo: 380, bpHi: 800, iLo: 201, iHi: 300 },
    { bpLo: 800, bpHi: 1600, iLo: 301, iHi: 400 },
    { bpLo: 1600, bpHi: 2400, iLo: 401, iHi: 500 },
  ],
  o3: [
    { bpLo: 0, bpHi: 50, iLo: 0, iHi: 50 },
    { bpLo: 50, bpHi: 100, iLo: 51, iHi: 100 },
    { bpLo: 100, bpHi: 168, iLo: 101, iHi: 200 },
    { bpLo: 168, bpHi: 208, iLo: 201, iHi: 300 },
    { bpLo: 208, bpHi: 748, iLo: 301, iHi: 400 },
    { bpLo: 748, bpHi: 1000, iLo: 401, iHi: 500 },
  ],
  co: [
    { bpLo: 0, bpHi: 1.0, iLo: 0, iHi: 50 },
    { bpLo: 1.0, bpHi: 2.0, iLo: 51, iHi: 100 },
    { bpLo: 2.0, bpHi: 10.0, iLo: 101, iHi: 200 },
    { bpLo: 10.0, bpHi: 17.0, iLo: 201, iHi: 300 },
    { bpLo: 17.0, bpHi: 34.0, iLo: 301, iHi: 400 },
    { bpLo: 34.0, bpHi: 51.0, iLo: 401, iHi: 500 },
  ],
};

export const POLLUTANT_META: Record<PollutantKey, { label: string; unit: string }> = {
  pm25: { label: "PM2.5", unit: "\u00b5g/m\u00b3" },
  pm10: { label: "PM10", unit: "\u00b5g/m\u00b3" },
  no2: { label: "NO2", unit: "\u00b5g/m\u00b3" },
  so2: { label: "SO2", unit: "\u00b5g/m\u00b3" },
  o3: { label: "O3", unit: "\u00b5g/m\u00b3" },
  co: { label: "CO", unit: "mg/m\u00b3" },
};

export function classifyNaqi(naqi: number): {
  category: AqiCategory;
  hex: string;
  grapStage: GrapStage;
} {
  const clamped = Math.max(0, Math.min(500, Math.round(naqi)));
  if (clamped <= 50) return { category: "Good", hex: "#1E6B4F", grapStage: "None" };
  if (clamped <= 100) return { category: "Satisfactory", hex: "#1E6B4F", grapStage: "None" };
  if (clamped <= 200) return { category: "Moderate", hex: "#9A5708", grapStage: "None" };
  if (clamped <= 300) return { category: "Poor", hex: "#C2410C", grapStage: "Stage I" };
  if (clamped <= 400) return { category: "Very Poor", hex: "#991B1B", grapStage: "Stage II" };
  if (clamped <= 450) return { category: "Severe", hex: "#581C87", grapStage: "Stage III" };
  return { category: "Severe", hex: "#581C87", grapStage: "Stage IV" };
}
