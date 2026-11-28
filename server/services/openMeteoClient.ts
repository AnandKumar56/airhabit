import { coUgM3ToMgM3, computeCpcbNaqi } from "../../src/lib/aqi/cpcbCalculator.js";
import { classifyInversionRisk } from "../../src/lib/aqi/inversionDetector.js";
import type { HourlyPoint } from "../../src/types/aqi.js";

interface OpenMeteoAqPayload {
  current?: {
    time?: string;
    pm2_5?: number | null;
    pm10?: number | null;
    nitrogen_dioxide?: number | null;
    sulphur_dioxide?: number | null;
    ozone?: number | null;
    carbon_monoxide?: number | null;
  };
  hourly?: {
    time?: string[];
    pm2_5?: Array<number | null>;
    pm10?: Array<number | null>;
    nitrogen_dioxide?: Array<number | null>;
    sulphur_dioxide?: Array<number | null>;
    ozone?: Array<number | null>;
    carbon_monoxide?: Array<number | null>;
  };
}

interface OpenMeteoWeatherPayload {
  current?: {
    time?: string;
    temperature_2m?: number | null;
    relative_humidity_2m?: number | null;
    wind_speed_10m?: number | null;
  };
  hourly?: {
    time?: string[];
    temperature_2m?: Array<number | null>;
    temperature_80m?: Array<number | null>;
    relative_humidity_2m?: Array<number | null>;
    wind_speed_10m?: Array<number | null>;
    boundary_layer_height?: Array<number | null>;
  };
}

export interface GeocodedCity {
  name: string;
  state: string;
  latitude: number;
  longitude: number;
}

async function fetchJsonWithTimeout<T>(url: string, timeoutMs = 8000): Promise<T> {
  const res = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
  if (!res.ok) throw new Error(`Upstream HTTP ${res.status}`);
  return (await res.json()) as T;
}

export async function searchIndiaCities(query: string): Promise<GeocodedCity[]> {
  const url =
    `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}` +
    `&count=10&language=en&format=json&countryCode=IN`;
  const data = await fetchJsonWithTimeout<{
    results?: Array<{
      name?: string;
      admin1?: string;
      latitude?: number;
      longitude?: number;
      country_code?: string;
    }>;
  }>(url);

  const list = data.results ?? [];
  return list
    .filter(
      (item) =>
        item.country_code === "IN" &&
        typeof item.name === "string" &&
        typeof item.latitude === "number" &&
        typeof item.longitude === "number"
    )
    .slice(0, 6)
    .map((item) => ({
      name: item.name as string,
      state: item.admin1 ?? "India",
      latitude: Number((item.latitude as number).toFixed(4)),
      longitude: Number((item.longitude as number).toFixed(4)),
    }));
}

function parseIstHour(timeIso: string): { hourIst: number; labelIst: string } {
  const parts = timeIso.split("T");
  const hhmm = parts[1] ? parts[1].slice(0, 5) : "12:00";
  const hourIst = Number.parseInt(hhmm.slice(0, 2), 10);
  return {
    hourIst: Number.isFinite(hourIst) ? hourIst : 12,
    labelIst: `${hhmm} IST`,
  };
}

export function findAlignedHourIndex(times: readonly string[], currentTimeIso?: string): number {
  if (times.length === 0) return 0;
  if (currentTimeIso && currentTimeIso.length >= 13) {
    const prefix = currentTimeIso.slice(0, 13);
    const exact = times.findIndex((t) => t.startsWith(prefix));
    if (exact >= 0) return exact;
  }
  const nowIstStr = new Date().toLocaleString("sv-SE", { timeZone: "Asia/Kolkata" }).replace(" ", "T");
  const nowPrefix = nowIstStr.slice(0, 13);
  const byClock = times.findIndex((t) => t.startsWith(nowPrefix));
  return byClock >= 0 ? byClock : 0;
}

export async function fetchOpenMeteoAtmosphere(lat: number, lon: number) {
  const aqUrl =
    `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}` +
    `&current=pm2_5,pm10,nitrogen_dioxide,sulphur_dioxide,ozone,carbon_monoxide` +
    `&hourly=pm2_5,pm10,nitrogen_dioxide,sulphur_dioxide,ozone,carbon_monoxide` +
    `&forecast_days=3&timezone=Asia%2FKolkata`;

  const wxUrl =
    `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
    `&current=temperature_2m,relative_humidity_2m,wind_speed_10m` +
    `&hourly=temperature_2m,temperature_80m,relative_humidity_2m,wind_speed_10m,boundary_layer_height` +
    `&forecast_days=3&timezone=Asia%2FKolkata`;

  const [aq, wx] = await Promise.all([
    fetchJsonWithTimeout<OpenMeteoAqPayload>(aqUrl),
    fetchJsonWithTimeout<OpenMeteoWeatherPayload>(wxUrl),
  ]);

  const aqTimes = aq.hourly?.time ?? [];
  const wxTimes = wx.hourly?.time ?? [];
  const aqStart = findAlignedHourIndex(aqTimes, aq.current?.time);
  const wxStart = findAlignedHourIndex(wxTimes, wx.current?.time);
  const totalFuture = Math.min(48, Math.max(0, aqTimes.length - aqStart));
  const hourly48h: HourlyPoint[] = [];

  for (let offset = 0; offset < totalFuture; offset += 1) {
    const i = aqStart + offset;
    const wi = Math.min(wxStart + offset, Math.max(0, wxTimes.length - 1));
    const timeIso = aqTimes[i] ?? "";
    const pm25 = aq.hourly?.pm2_5?.[i] ?? aq.current?.pm2_5 ?? 0;
    const pm10 = aq.hourly?.pm10?.[i] ?? aq.current?.pm10 ?? 0;
    const no2 = aq.hourly?.nitrogen_dioxide?.[i] ?? aq.current?.nitrogen_dioxide ?? 0;
    const so2 = aq.hourly?.sulphur_dioxide?.[i] ?? aq.current?.sulphur_dioxide ?? 0;
    const o3 = aq.hourly?.ozone?.[i] ?? aq.current?.ozone ?? 0;
    const coUg = aq.hourly?.carbon_monoxide?.[i] ?? aq.current?.carbon_monoxide ?? 0;

    const t2m = wx.hourly?.temperature_2m?.[wi] ?? wx.current?.temperature_2m ?? 20;
    const t80m = wx.hourly?.temperature_80m?.[wi] ?? t2m;
    const blh = wx.hourly?.boundary_layer_height?.[wi] ?? 500;
    const wind = wx.hourly?.wind_speed_10m?.[wi] ?? wx.current?.wind_speed_10m ?? 8;
    const rh = wx.hourly?.relative_humidity_2m?.[wi] ?? wx.current?.relative_humidity_2m ?? 55;

    const cpcb = computeCpcbNaqi({ pm25, pm10, no2, so2, o3, coMgM3: coUgM3ToMgM3(coUg ?? 0) });
    const inv = classifyInversionRisk({
      temp2mC: t2m ?? 20,
      temp80mC: t80m ?? 20,
      boundaryLayerMeters: blh ?? 500,
      windSpeedKmh: wind ?? 8,
      humidityPct: rh ?? 55,
    });
    const { hourIst, labelIst } = parseIstHour(timeIso);
    const pm25Sub = cpcb.pollutants.find((p) => p.key === "pm25")?.subIndex ?? cpcb.naqi;

    hourly48h.push({
      timeIso,
      labelIst,
      hourIst,
      pm25: Number((pm25 ?? 0).toFixed(1)),
      pm10: Number((pm10 ?? 0).toFixed(1)),
      o3: Number((o3 ?? 0).toFixed(1)),
      pm25SubIndex: pm25Sub,
      prominentPollutant: cpcb.prominentPollutant,
      naqi: cpcb.naqi,
      temp2mC: inv.temp2mC,
      temp80mC: inv.temp80mC,
      boundaryLayerMeters: inv.boundaryLayerMeters,
      windSpeedKmh: inv.windSpeedKmh,
      inversionRisk: inv.risk,
    });
  }

  // Use aligned current hourly temperatures together so 2m vs 80m lapse rate matches the same instant
  const curTemp2m = wx.hourly?.temperature_2m?.[wxStart] ?? wx.current?.temperature_2m ?? hourly48h[0]?.temp2mC ?? 20;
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
