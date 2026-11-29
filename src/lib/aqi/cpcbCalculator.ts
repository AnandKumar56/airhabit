/**
 * @fileoverview Official Indian CPCB 2009 National Air Quality Index calculator
 * across six regulated pollutants with prominent pollutant and GRAP resolution.
 */

import { CPCB_HEALTH_CONSTANTS } from "../../constants/airQuality.js";
import type { PollutantKey, PollutantReading } from "../../types/aqi.js";
import { CPCB_BREAKPOINTS, POLLUTANT_META, classifyNaqi } from "./cpcbBreakpoints.js";

/** Raw pollutant concentrations passed to CPCB sub-index calculation. */
export interface RawPollutantInput {
  pm25?: number | null;
  pm10?: number | null;
  no2?: number | null;
  so2?: number | null;
  o3?: number | null;
  coMgM3?: number | null;
}

interface EpaSegment {
  iLo: number;
  iHi: number;
  cLo: number;
  cHi: number;
}

const US_EPA_PM25_SEGMENTS: readonly EpaSegment[] = [
  { iLo: 0, iHi: 50, cLo: 0.0, cHi: 9.0 },
  { iLo: 51, iHi: 100, cLo: 9.1, cHi: 35.4 },
  { iLo: 101, iHi: 150, cLo: 35.5, cHi: 55.4 },
  { iLo: 151, iHi: 200, cLo: 55.5, cHi: 125.4 },
  { iLo: 201, iHi: 300, cLo: 125.5, cHi: 225.4 },
  { iLo: 301, iHi: 500, cLo: 225.5, cHi: 325.4 },
];

const US_EPA_PM10_SEGMENTS: readonly EpaSegment[] = [
  { iLo: 0, iHi: 50, cLo: 0, cHi: 54 },
  { iLo: 51, iHi: 100, cLo: 55, cHi: 154 },
  { iLo: 101, iHi: 150, cLo: 155, cHi: 254 },
  { iLo: 151, iHi: 200, cLo: 255, cHi: 354 },
  { iLo: 201, iHi: 300, cLo: 355, cHi: 424 },
  { iLo: 301, iHi: 500, cLo: 425, cHi: 604 },
];

function interpolateEpaSegments(
  usEpaIndex: number,
  segments: readonly EpaSegment[],
  maxConcentration: number
): number {
  if (!Number.isFinite(usEpaIndex) || usEpaIndex <= 0) return 0;
  const clamped = Math.min(CPCB_HEALTH_CONSTANTS.maxNaqi, usEpaIndex);
  for (let i = 0; i < segments.length; i += 1) {
    const seg = segments[i];
    if (!seg) continue;
    if (clamped <= seg.iHi || i === segments.length - 1) {
      const val = ((clamped - seg.iLo) / (seg.iHi - seg.iLo)) * (seg.cHi - seg.cLo) + seg.cLo;
      return Number(val.toFixed(1));
    }
  }
  return maxConcentration;
}

/**
 * Converts Open-Meteo carbon monoxide concentration (`ug/m3`) to CPCB units (`mg/m3`).
 */
export function coUgM3ToMgM3(coUgM3: number): number {
  if (!Number.isFinite(coUgM3) || coUgM3 <= 0) return 0;
  return Number((coUgM3 / 1000).toFixed(3));
}

/**
 * Computes piecewise-linear Indian CPCB sub-index `[0..500]` for a single pollutant.
 */
export function computeSubIndex(key: PollutantKey, concentration: number): number {
  if (!Number.isFinite(concentration) || concentration <= 0) return 0;
  const brackets = CPCB_BREAKPOINTS[key];
  for (let idx = 0; idx < brackets.length; idx += 1) {
    const b = brackets[idx];
    if (!b) continue;
    if (concentration <= b.bpHi || idx === brackets.length - 1) {
      const ratio = (b.iHi - b.iLo) / (b.bpHi - b.bpLo);
      const raw = ratio * (concentration - b.bpLo) + b.iLo;
      return Math.max(0, Math.min(CPCB_HEALTH_CONSTANTS.maxNaqi, Math.round(raw)));
    }
  }
  return CPCB_HEALTH_CONSTANTS.maxNaqi;
}

/**
 * Calculates overall CPCB NAQI, prominent pollutant, GRAP stage, and minimum-data validity.
 */
export function computeCpcbNaqi(input: RawPollutantInput) {
  const entries: Array<[PollutantKey, number | null | undefined]> = [
    ["pm25", input.pm25],
    ["pm10", input.pm10],
    ["no2", input.no2],
    ["so2", input.so2],
    ["o3", input.o3],
    ["co", input.coMgM3],
  ];

  const pollutants: PollutantReading[] = [];
  for (const [key, rawVal] of entries) {
    if (typeof rawVal === "number" && Number.isFinite(rawVal) && rawVal >= 0) {
      const roundedVal = key === "co" ? Number(rawVal.toFixed(2)) : Number(rawVal.toFixed(1));
      pollutants.push({
        key,
        label: POLLUTANT_META[key].label,
        value: roundedVal,
        unit: POLLUTANT_META[key].unit,
        subIndex: computeSubIndex(key, rawVal),
      });
    }
  }

  const hasParticulate = pollutants.some((p) => p.key === "pm25" || p.key === "pm10");
  const isOfficialMinimumMet = pollutants.length >= 3 && hasParticulate;

  let maxSubIndex = 0;
  let prominentPollutant: PollutantKey = "pm25";
  for (const reading of pollutants) {
    if (reading.subIndex >= maxSubIndex) {
      maxSubIndex = reading.subIndex;
      prominentPollutant = reading.key;
    }
  }

  const classification = classifyNaqi(maxSubIndex);
  return {
    naqi: maxSubIndex,
    category: classification.category,
    categoryHex: classification.hex,
    grapStage: classification.grapStage,
    prominentPollutant,
    isOfficialMinimumMet,
    pollutants,
  };
}

/** Back-converts US EPA PM2.5 AQI reported by WAQI feeds into mass concentration (`ug/m3`). */
export function usEpaPm25IndexToUgM3(usEpaIndex: number): number {
  return interpolateEpaSegments(usEpaIndex, US_EPA_PM25_SEGMENTS, 325.4);
}

/** Back-converts US EPA PM10 AQI reported by WAQI feeds into mass concentration (`ug/m3`). */
export function usEpaPm10IndexToUgM3(usEpaIndex: number): number {
  return interpolateEpaSegments(usEpaIndex, US_EPA_PM10_SEGMENTS, 604);
}
