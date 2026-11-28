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
  if (avgO3Sub >= avgPm25Sub && avgO3Sub >= avgOverall - 5) {
    return "o3";
  }
  if (a.prominentPollutant === b.prominentPollutant) {
    return a.prominentPollutant;
  }
  return avgOverall > avgPm25Sub + 10 ? b.prominentPollutant : "pm25";
}

export function findSafestVentilationWindow(hourly: readonly HourlyPoint[]): VentilationWindow {
  if (hourly.length === 0) {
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
    const p = hourly[0];
    return {
      startIso: p.timeIso,
      endIso: p.timeIso,
      startLabelIst: p.labelIst,
      endLabelIst: p.labelIst,
      avgPm25: Number(p.pm25.toFixed(1)),
      avgNaqi: p.naqi,
      avgPm25Naqi: p.pm25SubIndex,
      avgOverallNaqi: p.naqi,
      avgO3: Number((p.o3 ?? 0).toFixed(1)),
      leadPollutant: p.prominentPollutant ?? "pm25",
      avgBoundaryLayerMeters: p.boundaryLayerMeters,
      windowType: p.pm25 > 120 || p.naqi > 220 ? "brief_flush_only" : "safe_cross_ventilate",
    };
  }

  const daytimeIndices: number[] = [];
  const allIndices: number[] = [];

  for (let i = 0; i < hourly.length - 1; i += 1) {
    allIndices.push(i);
    const h = hourly[i].hourIst;
    if (h >= 7 && h <= 20) {
      daytimeIndices.push(i);
    }
  }

  const candidateIndices = daytimeIndices.length > 0 ? daytimeIndices : allIndices;
  let bestIndex = candidateIndices[0];
  let bestScore = Number.POSITIVE_INFINITY;

  for (const idx of candidateIndices) {
    const a = hourly[idx];
    const b = hourly[idx + 1];
    const avgPm25Sub = (a.pm25SubIndex + b.pm25SubIndex) / 2;
    const avgO3Sub = (computeSubIndex("o3", a.o3) + computeSubIndex("o3", b.o3)) / 2;
    const ozoneExcess = Math.max(0, avgO3Sub - 100) * 0.65;
    const penalty = (inversionPenalty(a.inversionRisk) + inversionPenalty(b.inversionRisk)) / 2;
    const avgBlh = (a.boundaryLayerMeters + b.boundaryLayerMeters) / 2;
    const blhCredit = Math.min(avgBlh / 90, 10);

    const score = avgPm25Sub + ozoneExcess + penalty - blhCredit;
    if (score < bestScore) {
      bestScore = score;
      bestIndex = idx;
    }
  }

  const first = hourly[bestIndex];
  const second = hourly[bestIndex + 1];
  const avgPm25 = Number(((first.pm25 + second.pm25) / 2).toFixed(1));
  const avgPm25Naqi = Math.round((first.pm25SubIndex + second.pm25SubIndex) / 2);
  const avgOverallNaqi = Math.round((first.naqi + second.naqi) / 2);
  const avgO3 = Number((((first.o3 ?? 0) + (second.o3 ?? 0)) / 2).toFixed(1));
  const avgBlh = Math.round((first.boundaryLayerMeters + second.boundaryLayerMeters) / 2);
  const leadPollutant = resolvePairLeadPollutant(first, second);

  return {
    startIso: first.timeIso,
    endIso: second.timeIso,
    startLabelIst: first.labelIst,
    endLabelIst: second.labelIst,
    avgPm25,
    avgNaqi: avgOverallNaqi,
    avgPm25Naqi,
    avgOverallNaqi,
    avgO3,
    leadPollutant,
    avgBoundaryLayerMeters: avgBlh,
    windowType: avgPm25 > 120 || avgOverallNaqi > 220 ? "brief_flush_only" : "safe_cross_ventilate",
  };
}
