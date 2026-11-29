/**
 * @fileoverview Express HTTP method and API 404 guards ensuring REST routes
 * reject unsupported verbs with explicit Allow headers and JSON payloads.
 */

import type { NextFunction, Request, RequestHandler, Response } from "express";

/**
 * Creates middleware enforcing an explicit allowlist of HTTP methods for a route path.
 *
 * @param allowedMethods Uppercase HTTP method names accepted by the endpoint.
 * @returns Express middleware emitting 405 Method Not Allowed when mismatched.
 */
export function requireHttpMethods(allowedMethods: readonly string[]): RequestHandler {
  const allowedSet = new Set(allowedMethods.map((m) => m.toUpperCase()));
  const allowHeader = Array.from(allowedSet).join(", ");

  return (req: Request, res: Response, next: NextFunction): void => {
    if (allowedSet.has(req.method.toUpperCase())) {
      next();
      return;
    }
    res.setHeader("Allow", allowHeader);
    res.status(405).json({
      error: "METHOD_NOT_ALLOWED",
      message: `HTTP method ${req.method} is not allowed on this endpoint.`,
      allowedMethods: Array.from(allowedSet),
    });
  };
}

/**
 * Terminal JSON 404 handler for unmatched `/api/*` paths.
 *
 * @param _req Incoming Express request.
 * @param res Express response object.
 */
export function apiNotFoundHandler(_req: Request, res: Response): void {
  res.status(404).json({
    error: "NOT_FOUND",
    message: "Requested API endpoint does not exist.",
  });
}
