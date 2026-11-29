/**
 * @fileoverview Indian city geocoding and reverse-GPS coordinate lookup routes.
 */

import { Router } from "express";
import { z } from "zod";
import { API_LIMITS, INDIA_BOUNDS } from "../../src/constants/airQuality.js";
import { BoundedLruCache } from "../services/boundedCache.js";
import { requireHttpMethods } from "../services/httpMethodGuard.js";
import { searchIndiaCities } from "../services/openMeteoClient.js";
import { reverseGeocodeIndia } from "../services/reverseGeocodeClient.js";

const GeocodeQuerySchema = z.object({
  q: z.string().trim().min(2, "Enter at least 2 characters.").max(API_LIMITS.maxCityNameLength),
});

const ReverseQuerySchema = z.object({
  lat: z.coerce
    .number()
    .finite()
    .min(INDIA_BOUNDS.latMin, "Latitude must be within India.")
    .max(INDIA_BOUNDS.latMax),
  lon: z.coerce
    .number()
    .finite()
    .min(INDIA_BOUNDS.lonMin, "Longitude must be within India.")
    .max(INDIA_BOUNDS.lonMax),
});

const geocodeCache = new BoundedLruCache<Awaited<ReturnType<typeof searchIndiaCities>>>(
  API_LIMITS.cacheTtlGeocodeMs,
  API_LIMITS.maxCacheEntries
);

const CACHE_CONTROL_PUBLIC = "public, max-age=300, stale-while-revalidate=60";

/** Express router for `/api/geocode` and `/api/geocode/reverse`. */
export const geocodeRouter = Router();

geocodeRouter.all("/", requireHttpMethods(["GET"]));
geocodeRouter.all("/reverse", requireHttpMethods(["GET"]));

geocodeRouter.get("/", async (req, res) => {
  const parsed = GeocodeQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({
      error: "INVALID_QUERY",
      message: parsed.error.issues[0]?.message ?? "Invalid city search query.",
    });
    return;
  }

  const key = parsed.data.q.toLowerCase();
  const cached = geocodeCache.get(key);
  if (cached) {
    res.setHeader("Cache-Control", CACHE_CONTROL_PUBLIC);
    res.json({ results: cached });
    return;
  }

  try {
    const results = await searchIndiaCities(parsed.data.q);
    geocodeCache.set(key, results);
    res.setHeader("Cache-Control", CACHE_CONTROL_PUBLIC);
    res.json({ results });
  } catch {
    res.status(502).json({
      error: "GEOCODE_UNAVAILABLE",
      message: "City search service is temporarily unreachable. Please try again.",
    });
  }
});

geocodeRouter.get("/reverse", async (req, res) => {
  const parsed = ReverseQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({
      error: "INVALID_COORDINATES",
      message: parsed.error.issues[0]?.message ?? "Coordinates must lie within India.",
    });
    return;
  }

  const result = await reverseGeocodeIndia(parsed.data.lat, parsed.data.lon);
  res.setHeader("Cache-Control", CACHE_CONTROL_PUBLIC);
  res.json(result);
});
