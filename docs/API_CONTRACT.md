# AirHabit HTTP API Contract

All API routes are mounted under `/api/*`, disable `X-Powered-By`, enforce a `32kb` JSON body cap, and validate inputs with `zod`.

## Rate Limits & Global Errors

- **General `/api/*` limit**: `90` requests per `60s` window per IP.
- **`/api/plan*` limit**: `24` requests per `60s` window per IP.
- **`429 TOO_MANY_REQUESTS`**: Includes `Retry-After` (seconds) and JSON `{ "error": "RATE_LIMIT_EXCEEDED", "message": "..." }`.
- **`400 INVALID_JSON`**: Returned when a request body has malformed JSON.

---

## 1. `GET /api/health`

Diagnostic readiness check without exposing secret values.

- **Cache-Control**: `no-store`
- **Response (`200 OK`)**:
  ```json
  {
    "ok": true,
    "geminiConfigured": true,
    "waqiConfigured": false,
    "timestampIst": "28 Nov, 04:45 PM IST"
  }
  ```

---

## 2. `GET /api/geocode?q=<city>`

Searches Indian cities via Open-Meteo Geocoding (`30 min` server LRU cache, max 200 entries).

- **Query Validation**: `q` trimmed string, length `2..80`.
- **Cache-Control**: `public, max-age=300, stale-while-revalidate=60`
- **Responses**:
  - `200 OK`: `{ "results": [{ "name": "Patna", "state": "Bihar", "latitude": 25.5941, "longitude": 85.1376 }] }`
  - `400 INVALID_QUERY`: Validation error JSON.
  - `502 GEOCODE_UNAVAILABLE`: Upstream geocode provider unreachable.

## 3. `GET /api/geocode/reverse?lat=<lat>&lon=<lon>`

Resolves GPS coordinates inside India (`lat: 6.0..38.0`, `lon: 68.0..98.0`) to city/state metadata.

- **Cache-Control**: `public, max-age=300, stale-while-revalidate=60`
- **Responses**:
  - `200 OK`: `{ "city": "...", "state": "...", "latitude": 28.6469, "longitude": 77.3164 }`
  - `400 INVALID_COORDINATES`: Out-of-bounds India coordinates.

---

## 4. `GET /api/aqi?lat=<lat>&lon=<lon>&city=<optional>&state=<optional>`

Returns a full `LiveAqiSnapshot` with CPCB NAQI, 6 pollutant sub-indices, thermal inversion regime, 48-hour hourly forecast, safest ventilation window, and source provenance (`10 min` server LRU cache keyed by rounded coordinates).

- **Query Validation**: `lat` (`6.0..38.0`), `lon` (`68.0..98.0`), optional `city`/`state` (`max 80`).
- **Cache-Control**: `public, max-age=300, stale-while-revalidate=60`
- **Responses**:
  - `200 OK`: `LiveAqiSnapshot` JSON (`naqi`, `category`, `categoryHex`, `grapStage`, `prominentPollutant`, `pollutants`, `inversion`, `hourly48h`, `safestVentilation`, `provenance`).
  - `400 INVALID_COORDINATES`: Coordinates outside India bounding box.
  - `502 UPSTREAM_UNAVAILABLE`: Upstream Open-Meteo atmospheric feed unreachable.

## 5. `GET /api/aqi/metros`

Aggregates live snapshots for major Indian metro corridor pins displayed on the interactive map.

- **Cache-Control**: `public, max-age=300, stale-while-revalidate=60`
- **Responses**:
  - `200 OK`: `{ "metros": MetroPinReading[], "updatedAtIst": "..." }`
  - `502 UPSTREAM_UNAVAILABLE`: All metro fetches failed upstream.

---

## 6. `POST /api/plan`

Computes deterministic household impact metrics and synthesizes localized, grounded routine guidance via Gemini (`15 min` server LRU cache keyed by coordinates, rounded NAQI, locale, and profile hash).

- **Body Schema**: `{ "locale": "en" | "hi" | "bn", "profile": HouseholdProfile, "snapshot": LiveAqiSnapshotSummary }`
  - `profile.members`: `1..8` items (`role`: `child | senior | asthma | commuter`, `ageYears`: `1..110`, `outdoorHoursPerDay`: `0.2..14`, `currentMask`: `none | cloth | surgical | n95`).
  - `profile.roundTripKm`: `0..120`; `profile.roomSqFt`: `60..800`.
- **Cache-Control**: `no-store`
- **Responses**:
  - `200 OK`: `{ "impact": DeterministicImpactBundle, "plan": AiActionPlanResponse }`
  - `400 INVALID_PLAN_REQUEST`: Zod validation failure.
  - `503 AI_SYNTHESIS_UNAVAILABLE`: Gemini unavailable; returns `{ "error": "AI_SYNTHESIS_UNAVAILABLE", "message": "...", "impact": DeterministicImpactBundle }` so deterministic guidance remains intact.

## 7. `POST /api/plan/translate`

Fast translation of an already-synthesized `AiActionPlanResponse` when the user switches between `en`, `hi`, and `bn` without changing city or household inputs.

- **Body Schema**: `{ "targetLocale": "en" | "hi" | "bn", "profile": HouseholdProfile, "snapshot": LiveAqiSnapshotSummary, "sourcePlan": AiActionPlanResponse }`
- **Cache-Control**: `no-store`
- **Responses**:
  - `200 OK`: `{ "plan": AiActionPlanResponse }`
  - `400 INVALID_TRANSLATE_REQUEST`: Zod validation failure.
  - `503 AI_TRANSLATE_UNAVAILABLE`: Translation service temporarily unavailable.
