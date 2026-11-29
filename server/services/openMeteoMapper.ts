/**
 * @fileoverview Pure Open-Meteo response alignment and 48-hour CPCB/inversion mapping helpers.
 */

import { coUgM3ToMgM3, computeCpcbNaqi } from "../../src/lib/aqi/cpcbCalculator.js";
import { classifyInversionRisk } from "../../src/lib/aqi/inversionDetector.js";
import type { HourlyPoint, InversionStatus } from "../../src/types/aqi.js";
import type { OpenMeteoAqPayload, OpenMeteoWeatherPayload } from "../schemas/openMeteoTypes.js";
export type { OpenMeteoAqPayload, OpenMeteoWeatherPayload } from "../schemas/openMeteoTypes.js";

function parseIstHour(timeIso: string): { hourIst: number; labelIst: string } {
  const parts = timeIso.split("T");
  const hhmm = parts[1] ? parts[1].slice(0, 5) : "12:00";
  const hourIst = Number.parseInt(hhmm.slice(0, 2), 10);
  return {
    hourIst: Number.isFinite(hourIst) ? hourIst : 12,
    labelIst: `${hhmm} IST`,
  };
}

/**
 * Resolves the starting array index aligned to current IST hour timestamps.
 */
export function findAlignedHourIndex(times: readonly string[], currentTimeIso?: string): number {
  if (times.length === 0) return 0;
  if (currentTimeIso && currentTimeIso.length >= 13) {
    const prefix = currentTimeIso.slice(0, 13);
    const exact = times.findIndex((t) => t.startsWith(prefix));
    if (exact >= 0) return exact;
  }
  const nowIstStr = new Date()
    .toLocaleString("sv-SE", { timeZone: "Asia/Kolkata" })
    .replace(" ", "T");
  const nowPrefix = nowIstStr.slice(0, 13);
  const byClock = times.findIndex((t) => t.startsWith(nowPrefix));
  return byClock >= 0 ? byClock : 0;
}

function mapSingleHourlySlice(
  aq: OpenMeteoAqPayload,
  wx: OpenMeteoWeatherPayload,
  i: number,
  wi: number,
  timeIso: string
): HourlyPoint {
  const pm25 = aq.hourly?.pm2_5?.[i] ?? aq.current?.pm2_5 ?? 0;
  const pm10 = aq.hourly?.pm10?.[i] ?? aq.current?.pm10 ?? 0;
  const no2 = aq.hourly?.nitrogen_dioxide?.[i] ?? aq.current?.nitrogen_dioxide ?? 0;
  const so2 = aq.hourly?.sulphur_dioxide?.[i] ?? aq.current?.sulphur_dioxide ?? 0;
  const o3 = aq.hourly?.ozone?.[i] ?? aq.current?.ozone ?? 0;
  const coUg = aq.hourly?.carbon_monoxide?.[i] ?? aq.current?.carbon_monoxide ?? 0;

  const t2m = wx.hourly?.temperature_2m?.[wi] ?? wx.current?.temperature_2m ?? 20;
  const t80m = wx.hourly?.temperature_80m?.[wi] ?? t2m;
  const cpcb = computeCpcbNaqi({ pm25, pm10, no2, so2, o3, coMgM3: coUgM3ToMgM3(coUg) });
  const inv = classifyInversionRisk({
    temp2mC: t2m,
    temp80mC: t80m,
    boundaryLayerMeters: wx.hourly?.boundary_layer_height?.[wi] ?? 500,
    windSpeedKmh: wx.hourly?.wind_speed_10m?.[wi] ?? wx.current?.wind_speed_10m ?? 8,
    humidityPct: wx.hourly?.relative_humidity_2m?.[wi] ?? wx.current?.relative_humidity_2m ?? 55,
  });
  const { hourIst, labelIst } = parseIstHour(timeIso);
  const pm25Sub = cpcb.pollutants.find((p) => p.key === "pm25")?.subIndex ?? cpcb.naqi;

  return {
    timeIso,
    labelIst,
    hourIst,
    pm25: Number(pm25.toFixed(1)),
    pm10: Number(pm10.toFixed(1)),
    o3: Number(o3.toFixed(1)),
    pm25SubIndex: pm25Sub,
    prominentPollutant: cpcb.prominentPollutant,
    naqi: cpcb.naqi,
    temp2mC: inv.temp2mC,
    temp80mC: inv.temp80mC,
    boundaryLayerMeters: inv.boundaryLayerMeters,
    windSpeedKmh: inv.windSpeedKmh,
    inversionRisk: inv.risk,
  };
}

/**
 * Combines Open-Meteo AQ and weather responses into aligned 48h CPCB hourly points and inversion state.
 */
export function mapOpenMeteoAtmosphere(
  aq: OpenMeteoAqPayload,
  wx: OpenMeteoWeatherPayload
): {
  currentAq: NonNullable<OpenMeteoAqPayload["current"]>;
  currentInversion: InversionStatus;
  hourly48h: HourlyPoint[];
} {
  const aqTimes = aq.hourly?.time ?? [];
  const wxTimes = wx.hourly?.time ?? [];
  const aqStart = findAlignedHourIndex(aqTimes, aq.current?.time);
  const wxStart = findAlignedHourIndex(wxTimes, wx.current?.time);
  const totalFuture = Math.min(48, Math.max(0, aqTimes.length - aqStart));
  const hourly48h: HourlyPoint[] = [];

  for (let offset = 0; offset < totalFuture; offset += 1) {
    const i = aqStart + offset;
    const wi = Math.min(wxStart + offset, Math.max(0, wxTimes.length - 1));
    hourly48h.push(mapSingleHourlySlice(aq, wx, i, wi, aqTimes[i] ?? ""));
  }

  // Pair aligned 2m and 80m temperatures at wxStart so vertical lapse matches one instant.
  const curTemp2m =
    wx.hourly?.temperature_2m?.[wxStart] ??
    wx.current?.temperature_2m ??
    hourly48h[0]?.temp2mC ??
    20;
  const curTemp80m = wx.hourly?.temperature_80m?.[wxStart] ?? curTemp2m;
  const currentInversion = classifyInversionRisk({
    temp2mC: curTemp2m,
    temp80mC: curTemp80m,
    boundaryLayerMeters: wx.hourly?.boundary_layer_height?.[wxStart] ?? 500,
    windSpeedKmh: wx.hourly?.wind_speed_10m?.[wxStart] ?? wx.current?.wind_speed_10m ?? 8,
    humidityPct: wx.current?.relative_humidity_2m ?? 55,
  });

  return { currentAq: aq.current ?? {}, currentInversion, hourly48h };
}
