/**
 * @fileoverview Leaflet marker SVG icon generator with sanitized hex/numeric escaping
 * and ARIA label registration helpers.
 */

import L from "leaflet";

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

/**
 * Generates a color-coded circular SVG marker icon displaying the station NAQI value.
 *
 * @param naqi Indian CPCB NAQI score (`0..500`).
 * @param hex Category hex fill validated against `#RRGGBB`.
 * @param isActive Whether the station matches the active selected city.
 * @returns Configured Leaflet `DivIcon`.
 */
export function createNaqiSvgIcon(naqi: number, hex: string, isActive: boolean): L.DivIcon {
  const safeNaqi = Number.isFinite(naqi) ? Math.max(0, Math.min(500, Math.round(naqi))) : 0;
  const safeHex = HEX_COLOR_RE.test(hex) ? hex : "#1E6B4F";
  const size = isActive ? 34 : 28;
  const stroke = isActive ? "#141615" : "#FFFFFF";
  const html = `<svg width="${size}" height="${size}" viewBox="0 0 36 36" xmlns="http://www.w3.org/2000/svg">
    <circle cx="18" cy="18" r="15" fill="${safeHex}" stroke="${stroke}" stroke-width="2.5" />
    <text x="18" y="22" text-anchor="middle" fill="#FFFFFF" font-family="JetBrains Mono, monospace" font-size="11" font-weight="600">${safeNaqi}</text>
  </svg>`;
  return L.divIcon({
    html,
    className: "airhabit-map-pin",
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
}

/**
 * Attaches an accessible `aria-label` attribute to Leaflet marker DOM nodes on mount.
 */
export function markerAriaHandlers(label: string) {
  return {
    add: (event: L.LeafletEvent) => {
      const marker = event.target as L.Marker;
      const el = marker.getElement();
      if (el) el.setAttribute("aria-label", label);
    },
  };
}
