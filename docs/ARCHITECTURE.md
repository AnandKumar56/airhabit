# AirHabit System Architecture

AirHabit enforces a strict client/server security and performance boundary. All external API tokens (`GEMINI_API_KEY`, `WAQI_TOKEN`), sliding-window rate limiting, bounded LRU caches, and upstream fetches execute exclusively on the server (`server.ts`, `server/createApp.ts`, `server/routes/*`, `server/services/*`). Browser bundles under `src/` never access API secrets or contact LLM endpoints directly.

## 1. System Data Flow

```mermaid
flowchart LR
  UI["React 19 SPA (EN / HI / BN)"] -->|"GET /api/aqi, /api/aqi/metros, /api/geocode"| API["Express API + Zod + Rate Limiter"]
  UI -->|"POST /api/plan, /api/plan/translate"| API
  API -->|"<= 35 km Haversine Gate"| WAQI["WAQI / CPCB Station Feed (8s Timeout)"]
  API -->|"Live 48h Grid + Boundary Weather"| METEO["Open-Meteo Air Quality & Forecast (8s Timeout)"]
  API -->|"Deterministic Physics + Impact"| MATH["TypeScript Engines (src/constants, src/lib/aqi, src/lib/impact)"]
  MATH -->|"Immutable Ground-Truth Metrics + XML Isolation"| GEMINI["Gemini 4 Hydrogen -> Flash Lite Fallback (15s Timeout)"]
  GEMINI -->|"JSON Schema + Output Sanitizer + Guardrail"| API
```

## 2. Live India-Wide Telemetry Cascade

1. **Primary Station Gate (`server/services/waqiClient.ts`)**: When `WAQI_TOKEN` is configured, queries WAQI for the nearest CPCB station and computes Haversine distance. Readings beyond `35 km` (`MAX_WAQI_STATION_DISTANCE_KM`) are rejected cleanly to avoid distant-station misrepresentation.
2. **Automatic Live Atmospheric Grid (`server/services/openMeteoClient.ts`, `openMeteoMapper.ts`)**: Always fetched with `AbortSignal.timeout(8000)` to obtain current and 48-hour IST hourly PM2.5, PM10, NO2, SO2, O3, CO, 2m vs 80m temperatures, boundary layer height, humidity, and wind speed.
3. **Provenance Contract**: Every snapshot includes `sourceName`, `stationOrGrid`, optional `stationDistanceKm`, `updatedAtIst`, and `cacheHit`.

## 3. Deterministic Environmental & Health Engines

All quantitative outputs execute inside pure, strongly-typed TypeScript modules backed by centralized constants (`src/constants/airQuality.ts`):

- **`src/lib/aqi/cpcbCalculator.ts` & `cpcbBreakpoints.ts`**: Official Indian CPCB sub-indices (`0..500`) across 6 pollutants, prominent pollutant selection, and GRAP stage triggers (`None`, `Stage I` to `Stage IV`).
- **`src/lib/aqi/inversionDetector.ts`**: Evaluates `lapseDeltaC = temp80mC - temp2mC`, boundary layer height, and wind speed into `thermal_inversion_lid`, `shallow_mixing_layer`, or `dispersive_mixing`.
- **`src/lib/aqi/ventilationWindow.ts`**: Scores future 48-hour IST pairs on PM2.5, ozone excess, boundary layer depth, and inversion risk to identify the safest cross-ventilation window or brief-flush advisory.
- **`src/lib/aqi/forecastChartGeometry.ts`**: Computes cubic SVG paths and keyboard slice navigation geometry for the dependency-free `ForecastSvgChart` component.
- **`src/lib/impact/memberVerdictEngine.ts`, `exposureCalculator.ts`, `commuteImpact.ts`, `hepaCadrCalculator.ts`**: Calculate person-specific verdicts (`Go`, `Modify`, `Stay Indoors`), mask fit recommendations, WRI India commute CO2 avoided, Berkeley Earth cigarette-equivalents (`22 ug/m3`), room CADR (`m3/h` / `CFM`), and tadka smoke clearance times.

## 4. API Endpoint Contract Summary

| Endpoint | Method | Rate Limit (/min per IP) | Cache-Control | Error Codes |
| :--- | :--- | :--- | :--- | :--- |
| `/api/health` | `GET` | 90 (global `/api`) | `no-store` | `405`, `429` |
| `/api/geocode` | `GET` | 90 (global `/api`) | `public, max-age=300, stale-while-revalidate=60` | `400`, `405`, `429`, `502` |
| `/api/geocode/reverse` | `GET` | 90 (global `/api`) | `public, max-age=300, stale-while-revalidate=60` | `400`, `405`, `429` |
| `/api/aqi` | `GET` | 60 (`/api/aqi` limiter) | `public, max-age=300, stale-while-revalidate=60` | `400`, `405`, `429`, `502` |
| `/api/aqi/metros` | `GET` | 60 (`/api/aqi` limiter) | `public, max-age=300, stale-while-revalidate=60` | `405`, `429`, `502` |
| `/api/plan` | `POST` | 24 (`/api/plan` limiter) | `no-store` | `400`, `405`, `413`, `429`, `503` |
| `/api/plan/translate` | `POST` | 24 (`/api/plan` limiter) | `no-store` | `400`, `405`, `413`, `429`, `503` |

## 5. Security & Prompt-Injection Defense

- **HTTP Method & Body Guards**: `requireHttpMethods` rejects unsupported verbs with `405 Method Not Allowed` + `Allow` headers. `express.json({ limit: "32kb" })` rejects oversized requests (`413`) and malformed JSON (`400`) cleanly without stack-trace leaks.
- **Prompt Injection Defense (`server/services/planSchema.ts`, `planGuardrail.ts`)**: Dynamic user/household fields (`cityName`, `stateName`, member labels) are sanitized against control characters and angle brackets, enclosed inside `<untrusted_household_input>` inside `<untrusted_user_context>`, and system-instructed as inert data. All LLM strings pass `sanitizeModelOutputText` (stripping markup, control bytes, script tags, and dashes) and numerical drift checks before delivery.
- **Transport & Framing Headers (`server/services/securityHeaders.ts`, `vercel.json`)**: Production enforces 2-year HSTS (`max-age=63072000; includeSubDomains; preload`), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=(self)`, and tight CSP (`object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'`).

## 6. Performance Budget & Lazy Architecture

- **Initial Transfer Budget**: Strict `<= 170 KiB` gzipped first-load payload targeting Mobile Lighthouse Performance `>= 97` and `0` CLS.
- **Render Optimizations (`vite.config.ts`, `index.html`)**: Fetches `/api/aqi` early via `<link rel="preload" as="fetch">`, inlines critical entry CSS cleanly in `dist/index.html`, renders a static layout-matched hero shell before hydration, splits `vendor-react` (`react`/`react-dom`), isolates `vendor-leaflet`, and defers below-the-fold sections behind `GatedLazyPanel` + interaction-armed `useInViewOnce("160px")`.
