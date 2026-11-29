/**
 * @fileoverview Pure assembler merging WAQI CPCB ground readings with Open-Meteo
 * atmospheric forecasts into the canonical LiveAqiSnapshot contract.
 */

import { coUgM3ToMgM3, computeCpcbNaqi } from "../../src/lib/aqi/cpcbCalculator.js";
import { findSafestVentilationWindow } from "../../src/lib/aqi/ventilationWindow.js";
import type { LiveAqiSnapshot } from "../../src/types/aqi.js";
import type { fetchOpenMeteoAtmosphere } from "./openMeteoClient.js";
import { formatIstTimestamp } from "./ttlCache.js";
import type { WaqiStationData } from "./waqiClient.js";

/**
 * Combines Open-Meteo grid data and optional 35 km WAQI CPCB station readings into a snapshot.
 *
 * @param lat Target latitude.
 * @param lon Target longitude.
 * @param cityName Display city label.
 * @param stateName Display state label.
 * @param meteo Mapped Open-Meteo pollutant and vertical thermal telemetry.
 * @param waqi Optional WAQI station reading gated by distance.
 * @returns Complete LiveAqiSnapshot with provenance and safest ventilation window.
 */
export function assembleLiveAqiSnapshot(
  lat: number,
  lon: number,
  cityName: string,
  stateName: string,
  meteo: Awaited<ReturnType<typeof fetchOpenMeteoAtmosphere>>,
  waqi: WaqiStationData | null
): LiveAqiSnapshot {
  const waqiAccepted = Boolean(waqi && waqi.accepted);

  const pm25 = (waqiAccepted ? waqi?.pm25UgM3 : null) ?? meteo.currentAq.pm2_5 ?? null;
  const pm10 = (waqiAccepted ? waqi?.pm10UgM3 : null) ?? meteo.currentAq.pm10 ?? null;
  const no2 = meteo.currentAq.nitrogen_dioxide ?? null;
  const so2 = meteo.currentAq.sulphur_dioxide ?? null;
  const o3 = meteo.currentAq.ozone ?? null;
  const coMgM3 =
    typeof meteo.currentAq.carbon_monoxide === "number"
      ? coUgM3ToMgM3(meteo.currentAq.carbon_monoxide)
      : null;

  const cpcb = computeCpcbNaqi({ pm25, pm10, no2, so2, o3, coMgM3 });
  const safestVentilation = findSafestVentilationWindow(meteo.hourly48h);

  let stationOrGrid = `Grid ${lat.toFixed(2)}N, ${lon.toFixed(2)}E`;
  if (waqiAccepted && waqi) {
    stationOrGrid =
      waqi.stationDistanceKm !== null
        ? `${waqi.stationName} (${waqi.stationDistanceKm} km)`
        : waqi.stationName;
  } else if (waqi && !waqi.accepted && waqi.stationDistanceKm !== null) {
    stationOrGrid = `Open-Meteo 11 km Grid (nearest CPCB station ${Math.round(waqi.stationDistanceKm)} km away)`;
  }

  return {
    cityName: cityName || `Grid (${lat.toFixed(2)}, ${lon.toFixed(2)})`,
    stateName: stateName || "India",
    latitude: Number(lat.toFixed(4)),
    longitude: Number(lon.toFixed(4)),
    ...cpcb,
    inversion: meteo.currentInversion,
    hourly48h: meteo.hourly48h,
    safestVentilation,
    provenance: {
      sourceName: waqiAccepted
        ? "WAQI CPCB Station + Open-Meteo"
        : "Open-Meteo Live Atmospheric Grid",
      stationOrGrid,
      stationDistanceKm: waqi?.stationDistanceKm ?? undefined,
      updatedAtIst: formatIstTimestamp(),
      cacheHit: false,
    },
  };
}
