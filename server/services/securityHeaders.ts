/**
 * @fileoverview HTTP security header builder shared by Express middleware
 * and test assertions for CSP, HSTS, framing protection, and privacy policy.
 */

/**
 * Key-value map of HTTP response security headers applied to every response.
 */
export interface SecurityHeadersMap {
  [header: string]: string;
}

const TWO_YEAR_HSTS = "max-age=63072000; includeSubDomains; preload";

/**
 * Builds the environment-aware Content-Security-Policy header string.
 *
 * @param isProd Whether the server runs in production mode.
 * @param allowPreviewIframe Whether embedded preview sandbox framing is allowed.
 * @returns Semicolon-delimited CSP directive string.
 */
export function buildCspHeader(isProd: boolean, allowPreviewIframe = false): string {
  const connectSrc = isProd
    ? "connect-src 'self' https://tile.openstreetmap.org https://*.tile.openstreetmap.org"
    : "connect-src 'self' ws: wss: https://tile.openstreetmap.org https://*.tile.openstreetmap.org";

  const frameAncestors =
    isProd && !allowPreviewIframe
      ? "frame-ancestors 'none'"
      : "frame-ancestors 'self' https://aistudio.google.com https://*.googleusercontent.com https://*.google.com";

  return [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com data:",
    "img-src 'self' data: blob: https://tile.openstreetmap.org https://*.tile.openstreetmap.org https://unpkg.com",
    connectSrc,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    frameAncestors,
  ].join("; ");
}

/**
 * Produces the strict security header dictionary for AirHabit responses.
 *
 * @param isProd Whether strict standalone production framing and HSTS apply.
 * @param allowPreviewIframe Allows preview iframes when explicitly opted in.
 * @returns Header dictionary to apply onto Express HTTP responses.
 */
export function buildSecurityHeaders(
  isProd: boolean,
  allowPreviewIframe = process.env.ALLOW_PREVIEW_IFRAME === "true"
): SecurityHeadersMap {
  const headers: SecurityHeadersMap = {
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=(self)",
    "Content-Security-Policy": buildCspHeader(isProd, allowPreviewIframe),
  };

  if (isProd && !allowPreviewIframe) {
    headers["X-Frame-Options"] = "DENY";
    headers["Strict-Transport-Security"] = TWO_YEAR_HSTS;
  }

  return headers;
}
