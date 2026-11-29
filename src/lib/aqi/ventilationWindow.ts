/**
 * @fileoverview 48-hour IST safest cross-ventilation window selector scoring PM2.5,
 * afternoon ozone excess, thermal inversion lid penalties, and boundary layer mixing.
 */

import { CPCB_HEALTH_CONSTANTS } from "../../constants/airQuality.js";
import type { HourlyPoint, PollutantKey, VentilationWindow } from "../../types/aqi.js";
import { computeSubIndex } from "./cpcbCalculator.js";

function inversionPenalty(risk: "low" | "moderate" | "high"): number {
  if (risk === "high") return 45;
  if (risk === "moderate") return 18;
  return 0;
}

function resolvePairLeadPollutant(a: HourlyPoint, b: HourlyPoint): PollutantKey {
  const avgPm25Sub = (a.pm25SubIndex + b.pm25SubIndex) / 2;
  const avgO3Sub = (computeSubIndex("o3", a.o3) + computeSubIndex("o3", b.o3)) / 2;
  const avgOverall = (a.naqi + b.naqi) / 2;
  if (avgO3Sub >= avgPm25Sub && avgO3Sub >= avgOverall - 5) return "o3";
  if (a.prominentPollutant === b.prominentPollutant) return a.prominentPollutant;
  return avgOverall > avgPm25Sub + 10 ? b.prominentPollutant : "pm25";
}

function resolveWindowType(avgPm25: number, avgNaqi: number): VentilationWindow["windowType"] {
  const severeOutdoor =
    avgPm25 > CPCB_HEALTH_CONSTANTS.safeVentPm25Threshold ||
    avgNaqi > CPCB_HEALTH_CONSTANTS.safeVentNaqiThreshold;
  return severeOutdoor ? "brief_flush_only" : "safe_cross_ventilate";
}

/**
 * Scans future daytime IST hourly pairs to locate the cleanest cross-ventilation window.
 * Falls back cleanly to single-hour or overnight intervals when daytime data is absent.
 *
 * @param hourly Aligned 48-hour forecast timeline.
 * @returns Optimal window start/end IST timestamps, averages, and safety classification.
 */
export function findSafestVentilationWindow(hourly: readonly HourlyPoint[]): VentilationWindow {
  const firstPoint = hourly[0];
  if (!firstPoint) {
    return {
      startIso: "",
      endIso: "",
      startLabelIst: "13:00 IST",
      endLabelIst: "15:00 IST",
      avgPm25: 0,
      avgNaqi: 0,
      avgPm25Naqi: 0,
      avgOverallNaqi: 0,
      avgO3: 0,
      leadPollutant: "pm25",
      avgBoundaryLayerMeters: 600,
      windowType: "safe_cross_ventilate",
    };
  }

  if (hourly.length === 1) {
    return {
      startIso: firstPoint.timeIso,
      endIso: firstPoint.timeIso,
      startLabelIst: firstPoint.labelIst,
      endLabelIst: firstPoint.labelIst,
      avgPm25: Number(firstPoint.pm25.toFixed(1)),
      avgNaqi: firstPoint.naqi,
      avgPm25Naqi: firstPoint.pm25SubIndex,
      avgOverallNaqi: firstPoint.naqi,
      avgO3: Number((firstPoint.o3 ?? 0).toFixed(1)),
      leadPollutant: firstPoint.prominentPollutant ?? "pm25",
      avgBoundaryLayerMeters: firstPoint.boundaryLayerMeters,
      windowType: resolveWindowType(firstPoint.pm25, firstPoint.naqi),
    };
  }

  const daytimeIndices: number[] = [];
  const allIndices: number[] = [];
  for (let i = 0; i < hourly.length - 1; i += 1) {
    const pt = hourly[i];
    if (!pt) continue;
    allIndices.push(i);
    if (pt.hourIst >= 7 && pt.hourIst <= 20) daytimeIndices.push(i);
  }

  const candidates = daytimeIndices.length > 0 ? daytimeIndices : allIndices;
  let bestIndex = candidates[0] ?? 0;
  let bestScore = Number.POSITIVE_INFINITY;

  for (const idx of candidates) {
    const a = hourly[idx];
    const b = hourly[idx + 1];
    if (!a || !b) continue;
    const avgPm25Sub = (a.pm25SubIndex + b.pm25SubIndex) / 2;
    const avgO3Sub = (computeSubIndex("o3", a.o3) + computeSubIndex("o3", b.o3)) / 2;
    const ozoneExcess = Math.max(0, avgO3Sub - 100) * 0.65;
    const penalty = (inversionPenalty(a.inversionRisk) + inversionPenalty(b.inversionRisk)) / 2;
    const blhCredit = Math.min((a.boundaryLayerMeters + b.boundaryLayerMeters) / 2 / 90, 10);
    const score = avgPm25Sub + ozoneExcess + penalty - blhCredit;
    if (score < bestScore) {
      bestScore = score;
      bestIndex = idx;
    }
  }

  const first = hourly[bestIndex] ?? firstPoint;
  const second = hourly[bestIndex + 1] ?? first;
  const avgPm25 = Number(((first.pm25 + second.pm25) / 2).toFixed(1));
  const avgPm25Naqi = Math.round((first.pm25SubIndex + second.pm25SubIndex) / 2);
  const avgOverallNaqi = Math.round((first.naqi + second.naqi) / 2);

  return {
    startIso: first.timeIso,
    endIso: second.timeIso,
    startLabelIst: first.labelIst,
    endLabelIst: second.labelIst,
    avgPm25,
    avgNaqi: avgOverallNaqi,
    avgPm25Naqi,
    avgOverallNaqi,
    avgO3: Number((((first.o3 ?? 0) + (second.o3 ?? 0)) / 2).toFixed(1)),
    leadPollutant: resolvePairLeadPollutant(first, second),
    avgBoundaryLayerMeters: Math.round(
      (first.boundaryLayerMeters + second.boundaryLayerMeters) / 2
    ),
    windowType: resolveWindowType(avgPm25, avgOverallNaqi),
  };
}
