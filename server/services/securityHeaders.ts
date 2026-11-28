export interface SecurityHeadersMap {
  [header: string]: string;
}

export function buildCspHeader(isProd: boolean, allowPreviewIframe = false): string {
  const connectSrc = isProd
    ? "connect-src 'self' https://*.basemaps.cartocdn.com https://*.tile.openstreetmap.org"
    : "connect-src 'self' ws: wss: https://*.basemaps.cartocdn.com https://*.tile.openstreetmap.org";

  const frameAncestors =
    isProd && !allowPreviewIframe
      ? "frame-ancestors 'none'"
      : "frame-ancestors 'self' https://aistudio.google.com https://*.googleusercontent.com https://*.google.com";

  return [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline'",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com data:",
    "img-src 'self' data: blob: https://*.basemaps.cartocdn.com https://*.tile.openstreetmap.org https://unpkg.com",
    connectSrc,
    frameAncestors,
  ].join("; ");
}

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
    headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains";
  }

  return headers;
}
