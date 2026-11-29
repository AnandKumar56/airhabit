import type { AddressInfo } from "node:net";

export interface HarnessFlags {
  failOpenMeteoForLat26: boolean;
  failWaqi: boolean;
  failGeocode: boolean;
  failNominatim: boolean;
}

export function createDefaultHarnessFlags(): HarnessFlags {
  return {
    failOpenMeteoForLat26: false,
    failWaqi: true,
    failGeocode: false,
    failNominatim: false,
  };
}

export function restoreEnvKeys(
  savedGemini: string | undefined,
  savedWaqi: string | undefined
): void {
  globalThis.fetch = origFetch;
  if (savedGemini === undefined) delete process.env.GEMINI_API_KEY;
  else process.env.GEMINI_API_KEY = savedGemini;
  if (savedWaqi === undefined) delete process.env.WAQI_TOKEN;
  else process.env.WAQI_TOKEN = savedWaqi;
}

export const origFetch = globalThis.fetch;

function buildFakeHourlyPayload() {
  const times: string[] = [];
  const pm25: number[] = [];
  const pm10: number[] = [];
  const o3: number[] = [];
  const t2: number[] = [];
  const t80: number[] = [];
  const blh: number[] = [];
  const wind: number[] = [];
  const rh: number[] = [];
  const baseMs = Date.now();
  for (let i = 0; i < 60; i += 1) {
    const iso =
      new Date(baseMs + i * 3600 * 1000)
        .toLocaleString("sv-SE", { timeZone: "Asia/Kolkata" })
        .replace(" ", "T")
        .slice(0, 13) + ":00";
    times.push(iso);
    pm25.push(95 + (i % 6) * 5);
    pm10.push(145 + (i % 6) * 8);
    o3.push(42);
    t2.push(18);
    t80.push(19.5);
    blh.push(320);
    wind.push(6);
    rh.push(62);
  }
  return { times, pm25, pm10, o3, t2, t80, blh, wind, rh };
}

export async function startEphemeralServer(flags: HarnessFlags) {
  globalThis.fetch = async (input: string | URL | Request, init?: RequestInit) => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    if (url.startsWith("http://127.0.0.1:")) return origFetch(input, init);
    if (url.includes("api.waqi.info")) {
      if (flags.failWaqi) return new Response("upstream error", { status: 500 });
      return Response.json({
        status: "ok",
        data: { city: { name: "Mock Station", geo: [28.65, 77.32] }, iaqi: { pm25: { v: 180 } } },
      });
    }
    if (url.includes("air-quality-api.open-meteo.com")) {
      if (flags.failOpenMeteoForLat26 && url.includes("latitude=26.91"))
        return new Response("fail", { status: 503 });
      const h = buildFakeHourlyPayload();
      return Response.json({
        current: {
          time: h.times[0],
          pm2_5: 112,
          pm10: 165,
          nitrogen_dioxide: 38,
          sulphur_dioxide: 12,
          ozone: 40,
          carbon_monoxide: 900,
        },
        hourly: {
          time: h.times,
          pm2_5: h.pm25,
          pm10: h.pm10,
          nitrogen_dioxide: h.o3,
          sulphur_dioxide: h.o3,
          ozone: h.o3,
          carbon_monoxide: h.pm10,
        },
      });
    }
    if (url.includes("api.open-meteo.com/v1/forecast")) {
      if (flags.failOpenMeteoForLat26 && url.includes("latitude=26.91"))
        return new Response("fail", { status: 503 });
      const h = buildFakeHourlyPayload();
      return Response.json({
        current: {
          time: h.times[0],
          temperature_2m: 18,
          relative_humidity_2m: 62,
          wind_speed_10m: 6,
        },
        hourly: {
          time: h.times,
          temperature_2m: h.t2,
          temperature_80m: h.t80,
          relative_humidity_2m: h.rh,
          wind_speed_10m: h.wind,
          boundary_layer_height: h.blh,
        },
      });
    }
    if (url.includes("geocoding-api.open-meteo.com")) {
      if (flags.failGeocode) return new Response("fail", { status: 503 });
      return Response.json({
        results: [
          {
            name: "Patna",
            admin1: "Bihar",
            latitude: 25.5941,
            longitude: 85.1376,
            country_code: "IN",
          },
        ],
      });
    }
    if (url.includes("nominatim.openstreetmap.org")) {
      if (flags.failNominatim) return new Response("fail", { status: 503 });
      return Response.json({ address: { city: "New Delhi", state: "Delhi" } });
    }
    return new Response("not mocked", { status: 404 });
  };

  const { createApiApp } = await import("../server/createApp.js");
  const app = createApiApp();
  return new Promise<{ baseUrl: string; close: () => Promise<void> }>((resolve) => {
    const srv = app.listen(0, "127.0.0.1", () => {
      const addr = srv.address() as AddressInfo;
      resolve({
        baseUrl: `http://127.0.0.1:${addr.port}`,
        close: () => new Promise<void>((done) => srv.close(() => done())),
      });
    });
  });
}
