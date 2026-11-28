import { Router } from "express";
import { z } from "zod";
import { BoundedLruCache } from "../services/boundedCache.js";
import { searchIndiaCities } from "../services/openMeteoClient.js";
import { reverseGeocodeIndia } from "../services/reverseGeocodeClient.js";

const GeocodeQuerySchema = z.object({
  q: z.string().trim().min(2, "Enter at least 2 characters.").max(80),
});

const ReverseQuerySchema = z.object({
  lat: z.coerce.number().min(6.0, "Latitude must be within India.").max(38.0),
  lon: z.coerce.number().min(68.0, "Longitude must be within India.").max(98.0),
});

const geocodeCache = new BoundedLruCache<Awaited<ReturnType<typeof searchIndiaCities>>>(
  30 * 60 * 1000,
  200
);

const CACHE_CONTROL_PUBLIC = "public, max-age=300, stale-while-revalidate=60";

export const geocodeRouter = Router();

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
