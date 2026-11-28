import type { DomainDictionary } from "../i18n/domainEn.js";
import { fetchReverseGeocode } from "./apiClient.js";
import { notifyToast } from "./notifyToast.js";

export interface GeoTarget {
  lat: number;
  lon: number;
  city: string;
  state: string;
}

export function requestIndiaGpsLocation(
  domain: DomainDictionary,
  onResolved: (target: GeoTarget) => void
): void {
  if (!navigator.geolocation) {
    notifyToast("error", domain.gpsUnsupported);
    return;
  }

  navigator.geolocation.getCurrentPosition(
    async (pos) => {
      const lat = Number(pos.coords.latitude.toFixed(4));
      const lon = Number(pos.coords.longitude.toFixed(4));
      if (lat < 6 || lat > 38 || lon < 68 || lon > 98) {
        notifyToast("error", domain.gpsOutsideIndia);
        return;
      }

      let resolvedCity = `Grid (${lat.toFixed(2)}, ${lon.toFixed(2)})`;
      let resolvedState = "India";
      try {
        const rev = await fetchReverseGeocode(lat, lon);
        resolvedCity = rev.city;
        resolvedState = rev.state;
      } catch {
        // Fallback to coordinate label if reverse geocode fails
      }

      notifyToast("success", `${domain.gpsResolvedPrefix}: ${resolvedCity}`);
      onResolved({ lat, lon, city: resolvedCity, state: resolvedState });
    },
    () => {
      notifyToast("error", domain.gpsDenied);
    },
    { timeout: 6000 }
  );
}
