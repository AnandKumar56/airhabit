# AirHabit System Architecture

AirHabit enforces a strict client/server boundary: all external API tokens (`GEMINI_API_KEY`, `WAQI_TOKEN`), rate limiting, caching, and upstream network calls execute exclusively inside Node/Express (`server.ts`, `server/createApp.ts`, `server/routes/*`, `server/services/*`). Browser bundles under `src/` never access API secrets or call LLM endpoints directly.

## 1. Live India-Wide Telemetry Cascade

1. **Primary Station Gate (`server/services/waqiClient.ts`)**: When `WAQI_TOKEN` is configured, queries WAQI for the nearest CPCB station and computes great-circle Haversine distance. Readings beyond `35 km` are rejected to avoid misrepresenting distant stations as hyperlocal conditions.
2. **Automatic Live Atmospheric Grid (`server/services/openMeteoClient.ts`)**: Always fetched (zero API key required) using an 8-second `AbortSignal.timeout(8000)` to obtain current and 48-hour hourly PM2.5, PM10, NO2, SO2, O3, CO, 2m temperature, 80m temperature, boundary layer height, humidity, and wind speed.
3. **Provenance Contract**: Every snapshot includes `sourceName`, `stationOrGrid`, optional `stationDistanceKm`, `updatedAtIst`, and `cacheHit`.

## 2. Deterministic Environmental & Health Engines

All numerical metrics are computed in pure, unit-tested TypeScript modules under `src/lib/`:

- **`src/lib/aqi/cpcbCalculator.ts`**: Official Indian CPCB 24h/8h/1h piecewise linear sub-indices across 6 pollutants, prominent pollutant selection, category mapping, and GRAP stage triggers.
- **`src/lib/aqi/inversionDetector.ts`**: Computes `lapseDeltaC = temp80mC - temp2mC`. Positive lapse deltas paired with low boundary layer height and low wind flag `thermal_inversion_lid` (`high` risk), while neutral/negative deltas with low mixing height flag `shallow_mixing_layer` (`moderate` risk).
- **`src/lib/aqi/ventilationWindow.ts`**: Slides over future 48-hour IST slices, scoring PM2.5 NAQI, ozone excess, and inversion penalties to locate the safest 3-hour cross-ventilation window (or a 10-minute brief flush alert when outdoor air stays severe).
- **`src/lib/impact/memberVerdictEngine.ts`**: Evaluates per-member vulnerability weights (child, senior, asthma, commuter) against live NAQI and outdoor hours to emit `Go`, `Modify`, or `Stay Indoors` verdicts and mask recommendations.
- **`src/lib/impact/commuteCalculator.ts` & `indoorHepaSizing.ts`**: Calculates WRI India g/km commute CO2 savings, household PM2.5 inhalation cuts, Berkeley Earth cigarette-equivalents (`22 ug/m3` PM2.5 baseline), and room CADR + tadka clear-time estimates.

## 3. GenAI Grounding & Guardrails

- **Model Routing (`server/services/geminiClient.ts`)**: Calls `gemini-4-hydrogen` with strict `responseMimeType: "application/json"`, `responseSchema`, `thinkingConfig: { thinkingLevel: "low" }`, and `maxOutputTokens: 8192`. Automatically falls back to `gemini-3.5-flash-lite` on `429` or `503` responses.
- **Prompt Injection Defense**: User-controlled household fields (`cityName`, member labels) are wrapped inside `<untrusted_user_context>` XML delimiters with explicit system-instruction isolation.
- **Numeric Guardrail (`server/services/planGuardrail.ts`)**: Verifies LLM narrative output against deterministic ground truth before returning JSON to the browser.
- **Zero-Wait UX (`src/lib/instantBrief.ts`)**: Renders an immediate deterministic brief in the active locale while `/api/plan` synthesizes, and uses `/api/plan/translate` when only the display language changes.

## 4. Caching, Rate Limiting & Security

- **Bounded LRU Caches (`server/services/boundedCache.ts`)**: Max 200 entries per cache (`aqiCache` 10 min TTL, `geocodeCache` 30 min TTL, `planCache` 15 min TTL, plus reverse geocode and rate-limit buckets).
- **Rate Limiting (`server/services/rateLimiter.ts`)**: Fixed-window IP limiter with `Retry-After` headers (`90 req/min` on `/api/*`, `24 req/min` on `/api/plan*`).
- **Security Headers (`server/services/securityHeaders.ts`)**: Sets `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, strict CSP, and environment-aware framing (`X-Frame-Options: DENY` + HSTS in standalone production; preview framing allowed only when `ALLOW_PREVIEW_IFRAME=true`).
- **Bundle Splitting (`vite.config.ts`)**: Lazy-loads Leaflet (`vendor-leaflet`) and isolates Recharts (`vendor-recharts`) for fast initial paint.
