import type { InversionRegime, InversionStatus } from "../../types/aqi.js";

export interface InversionInput {
  temp2mC: number;
  temp80mC: number;
  boundaryLayerMeters: number;
  windSpeedKmh: number;
  humidityPct: number;
}

export function classifyInversionRisk(input: InversionInput): InversionStatus {
  const temp2mC = Number.isFinite(input.temp2mC) ? Number(input.temp2mC.toFixed(1)) : 20;
  const rawTemp80mC = Number.isFinite(input.temp80mC) ? Number(input.temp80mC.toFixed(1)) : temp2mC;
  const rawDelta = Number((rawTemp80mC - temp2mC).toFixed(1));

  // Physically across 78 m, a delta exceeding +/-8 C indicates misaligned sensor hours
  const sensorAnomaly = Math.abs(rawDelta) > 8;
  const temp80mC = sensorAnomaly ? temp2mC : rawTemp80mC;
  const lapseDeltaC = sensorAnomaly ? 0 : rawDelta;

  const boundaryLayerMeters = Number.isFinite(input.boundaryLayerMeters)
    ? Math.max(0, Math.round(input.boundaryLayerMeters))
    : 500;
  const windSpeedKmh = Number.isFinite(input.windSpeedKmh)
    ? Math.max(0, Number(input.windSpeedKmh.toFixed(1)))
    : 8;
  const humidityPct = Number.isFinite(input.humidityPct)
    ? Math.max(0, Math.min(100, Math.round(input.humidityPct)))
    : 55;

  let risk: "low" | "moderate" | "high" = "low";
  let regime: InversionRegime = "dispersive_mixing";

  // True thermal inversion lid requires positive lapse (warmer air aloft at 80m vs 2m)
  if (
    (lapseDeltaC > 0.3 && (boundaryLayerMeters < 450 || windSpeedKmh < 8)) ||
    lapseDeltaC >= 1.2
  ) {
    risk = "high";
    regime = "thermal_inversion_lid";
  } else if (lapseDeltaC > 0 || boundaryLayerMeters < 350 || windSpeedKmh < 6) {
    risk = "moderate";
    regime = "shallow_mixing_layer";
  } else if (boundaryLayerMeters < 600 && windSpeedKmh < 12) {
    risk = "moderate";
    regime = "shallow_mixing_layer";
  }

  return {
    risk,
    regime,
    temp2mC,
    temp80mC,
    lapseDeltaC,
    boundaryLayerMeters,
    windSpeedKmh,
    humidityPct,
    sensorAnomaly: sensorAnomaly || undefined,
  };
}
