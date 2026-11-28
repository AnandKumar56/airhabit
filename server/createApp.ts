import compression from "compression";
import express from "express";
import { aqiRouter } from "./routes/aqiRoute.js";
import { geocodeRouter } from "./routes/geocodeRoute.js";
import { healthRouter } from "./routes/healthRoute.js";
import { planRouter } from "./routes/planRoute.js";
import { createRateLimiter } from "./services/rateLimiter.js";
import { buildSecurityHeaders } from "./services/securityHeaders.js";

export function jsonErrorHandler(
  err: unknown,
  _req: express.Request,
  res: express.Response,
  _next: express.NextFunction
): void {
  const errObj =
    typeof err === "object" && err !== null ? (err as { status?: unknown; type?: unknown }) : null;
  if (errObj?.status === 413 || errObj?.type === "entity.too.large") {
    res.status(413).json({
      error: "PAYLOAD_TOO_LARGE",
      message: "Request JSON exceeds 32kb limit.",
    });
    return;
  }
  const status = err instanceof SyntaxError ? 400 : 500;
  res.status(status).json({
    error: status === 400 ? "INVALID_JSON" : "INTERNAL_ERROR",
    message: status === 400 ? "Malformed JSON request body." : "Unexpected server error.",
  });
}

export function createApiApp(): express.Express {
  const isProd = process.env.NODE_ENV === "production";
  const allowPreviewIframe = process.env.ALLOW_PREVIEW_IFRAME === "true";
  const securityHeaders = buildSecurityHeaders(isProd, allowPreviewIframe);

  const app = express();
  app.set("trust proxy", 1);
  app.disable("x-powered-by");

  app.use(compression());
  app.use((_req, res, next) => {
    for (const [header, value] of Object.entries(securityHeaders)) {
      res.setHeader(header, value);
    }
    next();
  });

  app.use(express.json({ limit: "32kb" }));

  const generalLimiter = createRateLimiter(90, 60 * 1000);
  const planLimiter = createRateLimiter(24, 60 * 1000);

  app.use("/api", generalLimiter);
  app.use("/api/health", healthRouter);
  app.use("/api/geocode", geocodeRouter);
  app.use("/api/aqi", aqiRouter);
  app.use("/api/plan", planLimiter, planRouter);
  app.use(jsonErrorHandler);

  return app;
}
