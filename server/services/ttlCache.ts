/**
 * @fileoverview Shared IST timestamp formatter and grid coordinate cache key helpers.
 */

export { BoundedLruCache as TtlCache, BoundedLruCache } from "./boundedCache.js";

/**
 * Formats a Date into an Asia/Kolkata 24-hour timestamp string suffixed with `IST`.
 *
 * @param date Timestamp to format (defaults to current time).
 * @returns Human-readable IST timestamp.
 */
export function formatIstTimestamp(date: Date = new Date()): string {
  const formatted = new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
  return `${formatted} IST`;
}

/**
 * Generates a 2-decimal rounded grid key for spatial caching (~1.1 km resolution).
 *
 * @param lat Latitude in decimal degrees.
 * @param lon Longitude in decimal degrees.
 * @returns Normalized cache key `lat,lon`.
 */
export function coordCacheKey(lat: number, lon: number): string {
  return `${lat.toFixed(2)},${lon.toFixed(2)}`;
}
