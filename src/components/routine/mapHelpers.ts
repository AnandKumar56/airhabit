import L from "leaflet";

export function createNaqiSvgIcon(naqi: number, hex: string, isActive: boolean): L.DivIcon {
  const size = isActive ? 34 : 28;
  const stroke = isActive ? "#141615" : "#FFFFFF";
  const html = `<svg width="${size}" height="${size}" viewBox="0 0 36 36" xmlns="http://www.w3.org/2000/svg">
    <circle cx="18" cy="18" r="15" fill="${hex}" stroke="${stroke}" stroke-width="2.5" />
    <text x="18" y="22" text-anchor="middle" fill="#FFFFFF" font-family="JetBrains Mono, monospace" font-size="11" font-weight="600">${naqi}</text>
  </svg>`;
  return L.divIcon({
    html,
    className: "airhabit-map-pin",
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
}

export function markerAriaHandlers(label: string) {
  return {
    add: (event: L.LeafletEvent) => {
      const marker = event.target as L.Marker;
      const el = marker.getElement();
      if (el) el.setAttribute("aria-label", label);
    },
  };
}
