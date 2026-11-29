# AirHabit - Urban Air Quality Assistant for Indian Families

AirHabit is a full-stack Urban Air Quality Assistant built for Indian households and Resident Welfare Associations (RWAs) navigating seasonal smog, thermal inversions, and urban particulate exposure. It combines deterministic Indian CPCB environmental physics with grounded daily routines across English (`en`), Hindi (`hi`), and Bengali (`bn`).

## 1-Minute Evaluator Guide

Start the app (`npm run dev`) or open the deployed preview, then step through the 4 household presets in the top bar:

1. **Delhi Severe Smog Family (`New Delhi - Anand Vihar`, EN)**: Loads 3 family members (7-year-old child, 70-year-old senior, 36-year-old petrol-car commuter, 24 km round trip, gas tadka, evening incense). Observe diverging member verdicts (`Stay Indoors` vs `Modify`), fitted N95 sizing, 48-hour thermal inversion risk, and Metro commute CO2 savings.
2. **Mumbai Coastal Commuter (`Mumbai - BKC`, EN)**: Demonstrates coastal wind dispersion, 18 km auto-rickshaw commute swap to Metro/bus, and single-commuter exposure math.
3. **Kolkata Elderly + Asthma (`Kolkata - Ballygunge`, BN default)**: Automatically switches `<html lang="bn">` and the entire UI + AI routine into Bengali for a 72-year-old senior and 44-year-old asthma patient.
4. **Bengaluru School Parent (`Bengaluru - BTM / Silk Board`, EN)**: Shows induction cooking vs gas tadka contrast, 16 km two-wheeler swap math, and child school-hour exposure guidance.

You can also search any Indian city (e.g., Patna, Pune, Lucknow), switch languages (`EN` / `HI` / `BN`) without re-fetching AQI, toggle the accessible data tables under the 48-hour chart and India corridor map, and copy the 1-click RWA WhatsApp brief.

## Problem Alignment Matrix

| Challenge Requirement | Implementation & Proof | Core Modules |
| :--- | :--- | :--- |
| Live India AQI & Provenance | 35 km Haversine WAQI CPCB station gate + automatic Open-Meteo 11 km live grid fallback; displays `sourceName`, `stationOrGrid`, and IST timestamp | `server/routes/aqiRoute.ts`, `server/services/waqiClient.ts`, `server/services/openMeteoClient.ts` |
| Official Indian CPCB NAQI | Piecewise linear sub-indices (0-500) for PM2.5, PM10, NO2, SO2, O3, CO; prominent pollutant & GRAP stage (I-IV) | `src/lib/aqi/cpcbCalculator.ts`, `src/lib/aqi/cpcbBreakpoints.ts`, `src/constants/airQuality.ts` |
| Inversion & 48h Ventilation | 80m vs 2m thermal lapse delta, boundary layer height, and 48h IST safest cross-ventilation window | `src/lib/aqi/inversionDetector.ts`, `src/lib/aqi/ventilationWindow.ts`, `src/components/forecast/` |
| Multi-Member Family Shield | Diverging `Go`, `Modify`, `Stay Indoors` verdicts and mask fit by age, respiratory profile, and outdoor hours | `src/lib/impact/memberVerdictEngine.ts`, `src/components/family/` |
| Low-Emission Commute & Receipts | WRI India g/km emission swap savings, household PM2.5 ug/day avoided, and Berkeley Earth cigarette-equivalents | `src/lib/impact/commuteImpact.ts`, `src/components/routine/IndiaCorridorMap.tsx` |
| Budget Indoor Air Hacks & CADR | Zero-cost tadka/seal steps, DIY Rs 1,500 box-fan HEPA build, and room-area CADR + tadka clear-time calculator | `src/lib/impact/hepaCadrCalculator.ts`, `src/components/indoor/` |
| Community RWA Alert | 1-click localized WhatsApp brief with verified city NAQI, safest window, and shared commute tips | `src/components/routine/CommunityBriefCard.tsx` |
| Multilingual Accessibility | Full EN / HI / BN parity, dynamic `<html lang>` sync, live `role="status"` announcements, keyboard WAI-ARIA tabs/chart, and WCAG 2.1 AA contrast verified via `axe-core` | `src/i18n/*`, `src/lib/useAirHabitState.ts`, `src/components/layout/LiveStatusAnnouncer.tsx` |

## System Architecture

```mermaid
flowchart LR
  UI["React 19 SPA (EN / HI / BN)"] -->|"GET /api/aqi, /api/geocode"| API["Express API + Zod + Rate Limiter"]
  UI -->|"POST /api/plan, /api/plan/translate"| API
  API -->|"<= 35 km Haversine"| WAQI["WAQI / CPCB Station Feed"]
  API -->|"Live 48h Grid + Weather"| METEO["Open-Meteo Air Quality & Forecast"]
  API -->|"Deterministic Physics + Impact"| MATH["TypeScript Engines (src/lib/aqi, src/lib/impact)"]
  MATH -->|"Immutable Ground-Truth Metrics"| GEMINI["Gemini 4 Hydrogen -> 3.5 Flash Lite Fallback"]
  GEMINI -->|"JSON Schema + Output Sanitizer + Guardrail"| API
```

### Security, Testing & Accessibility Proof

- **Security**: Strict `405 Method Not Allowed` with `Allow` headers across API routes, per-IP sliding-window rate limiters (`90/min` API, `60/min` AQI, `24/min` AI), `32kb` JSON payload cap, `AbortSignal.timeout` on every upstream HTTP and Gemini call, `<untrusted_household_input>` + `<untrusted_user_context>` prompt-injection isolation, response sanitization (`sanitizeModelOutputText`), 2-year HSTS (`max-age=63072000`), and strict CSP (`vercel.json` + `securityHeaders.ts`). Zero vulnerabilities reported by `npm audit --omit=dev`.
- **Testing & Coverage**: Automated Vitest suite covering CPCB environmental physics, API routes/rate limiting/method enforcement/prompt-injection neutralization, interactive UI state (`LocationPresetBar`, `FamilyShieldMatrix`, `IndoorHacksSection`, `ForecastChartSection`, `ErrorBoundary`), and zero-violation `axe-core` WCAG accessibility checks.
- **Performance**: Production build isolates React (`vendor-react`), defers Leaflet (`vendor-leaflet`) and below-the-fold modules behind interaction-armed `useInViewOnce`, inlines small entry CSS into `dist/index.html`, and preloads live `/api/aqi`.

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and [docs/API_CONTRACT.md](docs/API_CONTRACT.md) for full specifications.

## Local Run & Verification

```bash
npm install
npm run dev              # Starts Express + Vite dev server on http://localhost:3000
npm run typecheck        # Strict TypeScript check with noUncheckedIndexedAccess
npm run lint             # ESLint across src, server, api, server.ts, and tests (including jsx-a11y)
npm run format:check     # Prettier formatting verification
npm run test:coverage    # Runs Vitest unit, API, React UI, and axe-core accessibility tests with coverage thresholds
npm run build            # Builds Vite production bundle with inline entry CSS and lazy-loaded Leaflet chunks
npm run verify           # Runs typecheck, lint, format:check, test:coverage, and build sequentially
```

## Vercel Deployment & Environment Variables

`api/index.ts` exports the Express `app` from `server/createApp.ts` for Vercel Serverless Functions while `vercel.json` routes `/api/*` to Express and SPA routes to `dist/`.

| Variable | Required | Purpose |
| :--- | :--- | :--- |
| `GEMINI_API_KEY` | Recommended | Server-side Gemini API key for `/api/plan` and `/api/plan/translate` (app remains functional via deterministic fallback if unset) |
| `WAQI_TOKEN` | Optional | Live WAQI/CPCB station token; Open-Meteo Live Grid operates automatically with zero API key |
| `NODE_ENV` | Production: `production` | Enables strict 2-year HSTS + `X-Frame-Options: DENY` headers and static `dist/` serving |
| `ALLOW_PREVIEW_IFRAME` | Optional (`false` in prod) | Set `true` only for embedded preview sandboxes; keep `false` on standalone Vercel production |
| `APP_URL` | Optional | Canonical deployment origin for reference |
