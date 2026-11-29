/**
 * @fileoverview Sliding-window per-IP Express rate limiter backed by bounded LRU buckets.
 */

import type { NextFunction, Request, Response } from "express";
import { BoundedLruCache } from "./boundedCache.js";

interface Bucket {
  timestamps: number[];
}

/**
 * Creates Express middleware limiting requests per IP within a rolling time window.
 * Emits 429 Too Many Requests with a standards-compliant `Retry-After` header.
 *
 * @param maxRequests Maximum requests allowed per IP inside `windowMs`.
 * @param windowMs Sliding window duration in milliseconds.
 * @returns Express middleware handler.
 */
export function createRateLimiter(maxRequests: number, windowMs: number) {
  const buckets = new BoundedLruCache<Bucket>(windowMs, 200);

  return (req: Request, res: Response, next: NextFunction): void => {
    const ip = req.ip || "unknown";
    const now = Date.now();
    const cutoff = now - windowMs;

    const existing = buckets.get(ip);
    const activeTimestamps = existing ? existing.timestamps.filter((t) => t > cutoff) : [];

    if (activeTimestamps.length >= maxRequests) {
      const oldest = activeTimestamps[0] ?? now;
      const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
      res.setHeader("Retry-After", String(retryAfterSec));
      res.status(429).json({
        error: "RATE_LIMITED",
        message: "Too many requests. Please wait a few seconds and try again.",
        retryAfterSec,
      });
      return;
    }

    activeTimestamps.push(now);
    buckets.set(ip, { timestamps: activeTimestamps }, windowMs);
    next();
  };
}
