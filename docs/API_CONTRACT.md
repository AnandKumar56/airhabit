# AirHabit HTTP API Contract

All API routes are mounted under `/api/*`, disable `X-Powered-By`, enforce a `32kb` JSON body cap (`413` on overflow), validate inputs with `zod`, reject unsupported HTTP methods (`405 Method Not Allowed` with `Allow`), and enforce per-IP sliding-window rate limits.

## Rate Limits & Global Errors

- **General `/api/*` limit**: `90` requests per `60s` window per IP.
- **`/api/aqi*` limit**: `60` requests per `60s` window per IP.
- **`/api/plan*` limit**: `24` requests per `60s` window per IP.
- **`405 METHOD_NOT_ALLOWED`**: Includes `Allow` header when calling a route with an unsupported HTTP verb.
- **`429 RATE_LIMITED`**: Includes `Retry-After` (seconds) and JSON `{ "error": "RATE_LIMITED", "message": "...", "retryAfterSec": 60 }`.
- **`400 INVALID_JSON`**: Returned when a request body has malformed JSON.
- **`413 PAYLOAD_TOO_LARGE`**: Returned when JSON payload exceeds `32kb`.

---

## 1. `GET /api/health`

Diagnostic readiness check without exposing secret values.

- **Allowed Methods**: `GET`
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

- **Allowed Methods**: `GET`
- **Query Validation**: `q` trimmed string, length `2..80`.
- **Cache-Control**: `public, max-age=300, stale-while-revalidate=60`
- **Responses**:
  - `200 OK`: `{ "results": [{ "name": "Patna", "state": "Bihar", "latitude": 25.5941, "longitude": 85.1376 }] }`
  - `400 INVALID_QUERY`: Validation error JSON.
  - `502 GEOCODE_UNAVAILABLE`: Upstream geocode provider unreachable.

## 3. `GET /api/geocode/reverse?lat=<lat>&lon=<lon>`

Resolves GPS coordinates inside India (`lat: 6.0..38.0`, `lon: 68.0..98.0`) to city/state metadata.

- **Allowed Methods**: `GET`
- **Cache-Control**: `public, max-age=300, stale-while-revalidate=60`
- **Responses**:
  - `200 OK`: `{ "city": "...", "state": "...", "latitude": 28.6469, "longitude": 77.3164, "resolvedBy": "nominatim" }`
  - `400 INVALID_COORDINATES`: Out-of-bounds India coordinates.

---

## 4. `GET /api/aqi?lat=<lat>&lon=<lon>&city=<optional>&state=<optional>`

Returns a full `LiveAqiSnapshot` with CPCB NAQI, 6 pollutant sub-indices, thermal inversion regime, 48-hour hourly forecast, safest ventilation window, and source provenance (`10 min` server LRU cache keyed by rounded coordinates).

- **Allowed Methods**: `GET`
- **Query Validation**: `lat` (`6.0..38.0`), `lon` (`68.0..98.0`), optional `city`/`state` (`max 80`).
- **Cache-Control**: `public, max-age=300, stale-while-revalidate=60`
- **Responses**:
  - `200 OK`: `LiveAqiSnapshot` JSON (`naqi`, `category`, `categoryHex`, `grapStage`, `prominentPollutant`, `pollutants`, `inversion`, `hourly48h`, `safestVentilation`, `provenance`).
  - `400 INVALID_COORDINATES`: Coordinates outside India bounding box.
  - `502 UPSTREAM_UNAVAILABLE`: Upstream Open-Meteo atmospheric feed unreachable.

## 5. `GET /api/aqi/metros`

Aggregates live snapshots for major Indian metro corridor pins displayed on the interactive map.

- **Allowed Methods**: `GET`
- **Cache-Control**: `public, max-age=300, stale-while-revalidate=60`
- **Responses**:
  - `200 OK`: `{ "metros": MetroPinReading[], "updatedAtIst": "..." }`
  - `502 UPSTREAM_UNAVAILABLE`: All metro fetches failed upstream.

---

## 6. `POST /api/plan`

Computes deterministic household impact metrics and synthesizes localized, grounded routine guidance via Gemini (`15 min` server LRU cache keyed by coordinates, rounded NAQI, locale, and profile hash). Dynamic user text is sanitized and XML-delimited (`<untrusted_household_input>` inside `<untrusted_user_context>`), and LLM responses undergo markup/injection stripping and numeric verification.

- **Allowed Methods**: `POST`
- **Body Schema**: `{ "locale": "en" | "hi" | "bn", "profile": HouseholdProfile, "snapshot": LiveAqiSnapshotSummary }`
  - `profile.members`: `1..8` items (`role`: `child | senior | asthma | commuter`, `ageYears`: `1..110`, `outdoorHoursPerDay`: `0.2..14`, `currentMask`: `none | cloth | surgical | n95`).
  - `profile.roundTripKm`: `0..120`; `profile.roomSqFt`: `60..800`.
- **Cache-Control**: `no-store`
- **Responses**:
  - `200 OK`: `{ "impact": DeterministicImpactBundle, "plan": AiActionPlanResponse }`
  - `400 INVALID_PLAN_REQUEST`: Zod validation failure.
  - `503 AI_SYNTHESIS_UNAVAILABLE`: Gemini unavailable; returns `{ "error": "AI_SYNTHESIS_UNAVAILABLE", "message": "...", "impact": DeterministicImpactBundle }` without exposing raw stack traces or keys.

## 7. `POST /api/plan/translate`

Fast translation of an already-synthesized `AiActionPlanResponse` when the user switches between `en`, `hi`, and `bn` without changing city or household inputs.

- **Allowed Methods**: `POST`
- **Body Schema**: `{ "targetLocale": "en" | "hi" | "bn", "profile": HouseholdProfile, "snapshot": LiveAqiSnapshotSummary, "sourcePlan": AiActionPlanResponse }`
- **Cache-Control**: `no-store`
- **Responses**:
  - `200 OK`: `{ "plan": AiActionPlanResponse }`
  - `400 INVALID_TRANSLATE_REQUEST`: Zod validation failure.
  - `503 AI_TRANSLATE_UNAVAILABLE`: Translation service temporarily unavailable.
