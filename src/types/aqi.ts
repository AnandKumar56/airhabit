export type AqiCategory =
  | "Good"
  | "Satisfactory"
  | "Moderate"
  | "Poor"
  | "Very Poor"
  | "Severe";

export type GrapStage = "None" | "Stage I" | "Stage II" | "Stage III" | "Stage IV";

export type PollutantKey = "pm25" | "pm10" | "no2" | "so2" | "o3" | "co";

export type InversionRegime =
  | "thermal_inversion_lid"
  | "shallow_mixing_layer"
  | "dispersive_mixing";

export interface PollutantReading {
  key: PollutantKey;
  label: string;
  value: number;
  unit: string;
  subIndex: number;
}

export interface InversionStatus {
  risk: "low" | "moderate" | "high";
  regime: InversionRegime;
  temp2mC: number;
  temp80mC: number;
  lapseDeltaC: number;
  boundaryLayerMeters: number;
  windSpeedKmh: number;
  humidityPct: number;
  sensorAnomaly?: boolean;
}

export interface HourlyPoint {
  timeIso: string;
  labelIst: string;
  hourIst: number;
  pm25: number;
  pm10: number;
  o3: number;
  pm25SubIndex: number;
  prominentPollutant: PollutantKey;
  naqi: number;
  temp2mC: number;
  temp80mC: number;
  boundaryLayerMeters: number;
  windSpeedKmh: number;
  inversionRisk: "low" | "moderate" | "high";
}

export interface VentilationWindow {
  startIso: string;
  endIso: string;
  startLabelIst: string;
  endLabelIst: string;
  avgPm25: number;
  avgNaqi: number;
  avgPm25Naqi: number;
  avgOverallNaqi: number;
  avgO3: number;
  leadPollutant: PollutantKey;
  avgBoundaryLayerMeters: number;
  windowType: "safe_cross_ventilate" | "brief_flush_only";
}

export interface LiveAqiSnapshot {
  cityName: string;
  stateName: string;
  latitude: number;
  longitude: number;
  naqi: number;
  category: AqiCategory;
  categoryHex: string;
  grapStage: GrapStage;
  prominentPollutant: PollutantKey;
  isOfficialMinimumMet: boolean;
  pollutants: PollutantReading[];
  inversion: InversionStatus;
  hourly48h: HourlyPoint[];
  safestVentilation: VentilationWindow;
  provenance: {
    sourceName: "WAQI CPCB Station + Open-Meteo" | "Open-Meteo Live Atmospheric Grid";
    stationOrGrid: string;
    stationDistanceKm?: number;
    updatedAtIst: string;
    cacheHit: boolean;
  };
}
