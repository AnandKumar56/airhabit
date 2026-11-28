import type { PollutantKey, PollutantReading } from "../../types/aqi.js";
import { CPCB_BREAKPOINTS, POLLUTANT_META, classifyNaqi } from "./cpcbBreakpoints.js";

export interface RawPollutantInput {
  pm25?: number | null;
  pm10?: number | null;
  no2?: number | null;
  so2?: number | null;
  o3?: number | null;
  coMgM3?: number | null;
}

export function coUgM3ToMgM3(coUgM3: number): number {
  if (!Number.isFinite(coUgM3) || coUgM3 <= 0) return 0;
  return Number((coUgM3 / 1000).toFixed(3));
}

export function computeSubIndex(key: PollutantKey, concentration: number): number {
  if (!Number.isFinite(concentration) || concentration <= 0) return 0;
  const brackets = CPCB_BREAKPOINTS[key];
  for (let idx = 0; idx < brackets.length; idx += 1) {
    const b = brackets[idx];
    if (concentration <= b.bpHi || idx === brackets.length - 1) {
      const ratio = (b.iHi - b.iLo) / (b.bpHi - b.bpLo);
      const raw = ratio * (concentration - b.bpLo) + b.iLo;
      return Math.max(0, Math.min(500, Math.round(raw)));
    }
  }
  return 500;
}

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

export function usEpaPm25IndexToUgM3(usEpaIndex: number): number {
  if (!Number.isFinite(usEpaIndex) || usEpaIndex <= 0) return 0;
  const clamped = Math.min(500, usEpaIndex);
  for (let i = 0; i < US_EPA_PM25_SEGMENTS.length; i += 1) {
    const seg = US_EPA_PM25_SEGMENTS[i];
    if (clamped <= seg.iHi || i === US_EPA_PM25_SEGMENTS.length - 1) {
      const val = ((clamped - seg.iLo) / (seg.iHi - seg.iLo)) * (seg.cHi - seg.cLo) + seg.cLo;
      return Number(val.toFixed(1));
    }
  }
  return 325.4;
}

const US_EPA_PM10_SEGMENTS: readonly EpaSegment[] = [
  { iLo: 0, iHi: 50, cLo: 0, cHi: 54 },
  { iLo: 51, iHi: 100, cLo: 55, cHi: 154 },
  { iLo: 101, iHi: 150, cLo: 155, cHi: 254 },
  { iLo: 151, iHi: 200, cLo: 255, cHi: 354 },
  { iLo: 201, iHi: 300, cLo: 355, cHi: 424 },
  { iLo: 301, iHi: 500, cLo: 425, cHi: 604 },
];

export function usEpaPm10IndexToUgM3(usEpaIndex: number): number {
  if (!Number.isFinite(usEpaIndex) || usEpaIndex <= 0) return 0;
  const clamped = Math.min(500, usEpaIndex);
  for (let i = 0; i < US_EPA_PM10_SEGMENTS.length; i += 1) {
    const seg = US_EPA_PM10_SEGMENTS[i];
    if (clamped <= seg.iHi || i === US_EPA_PM10_SEGMENTS.length - 1) {
      const val = ((clamped - seg.iLo) / (seg.iHi - seg.iLo)) * (seg.cHi - seg.cLo) + seg.cLo;
      return Number(val.toFixed(1));
    }
  }
  return 604;
}

