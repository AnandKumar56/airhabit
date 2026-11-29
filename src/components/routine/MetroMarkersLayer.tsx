/**
 * @fileoverview Leaflet marker layer rendering Indian metro corridor pins and
 * an active selected city pin with inspect popups.
 */

import { Marker, Popup } from "react-leaflet";
import type { DomainDictionary } from "../../i18n/domainEn.js";
import type { MetroPinReading } from "../../lib/apiClient.js";
import type { AqiCategory, LiveAqiSnapshot } from "../../types/aqi.js";
import { createNaqiSvgIcon, markerAriaHandlers } from "./mapHelpers.js";

interface MetroMarkersLayerProps {
  domain: DomainDictionary;
  snapshot: LiveAqiSnapshot | null;
  metros: readonly MetroPinReading[];
  onSelectMetro: (metro: MetroPinReading) => void;
}

/** Renders accessible SVG markers and popups inside React-Leaflet `MapContainer`. */
export function MetroMarkersLayer({
  domain,
  snapshot,
  metros,
  onSelectMetro,
}: MetroMarkersLayerProps) {
  const snapshotMatchesMetro =
    snapshot !== null &&
    metros.some(
      (m) =>
        Math.abs(snapshot.latitude - m.latitude) < 0.15 &&
        Math.abs(snapshot.longitude - m.longitude) < 0.15
    );

  return (
    <>
      {metros.map((m) => {
        const isActive =
          snapshot !== null &&
          Math.abs(snapshot.latitude - m.latitude) < 0.15 &&
          Math.abs(snapshot.longitude - m.longitude) < 0.15;
        const cat = domain.categories[m.category as AqiCategory] ?? m.category;
        const markerLabel = `${m.cityName}: CPCB NAQI ${m.naqi}`;
        return (
          <Marker
            key={m.cityName}
            position={[m.latitude, m.longitude]}
            icon={createNaqiSvgIcon(m.naqi, m.categoryHex, isActive)}
            title={markerLabel}
            alt={markerLabel}
            eventHandlers={markerAriaHandlers(markerLabel)}
          >
            <Popup>
              <div className="space-y-1 text-xs">
                <div className="font-semibold text-[#141615]">{m.cityName}</div>
                <div className="font-telemetry">
                  {domain.naqiCol} {m.naqi} ({cat})
                </div>
                <div>
                  {domain.pm25Col}: {m.pm25} {"\u00b5g/m\u00b3"}
                </div>
                <button
                  type="button"
                  onClick={() => onSelectMetro(m)}
                  className="mt-1 rounded bg-[#141615] px-2.5 py-1 text-[11px] font-medium text-[#FFFFFF] cursor-pointer"
                >
                  {domain.inspectCityBtn}
                </button>
              </div>
            </Popup>
          </Marker>
        );
      })}
      {snapshot && !snapshotMatchesMetro && (
        <Marker
          position={[snapshot.latitude, snapshot.longitude]}
          icon={createNaqiSvgIcon(snapshot.naqi, snapshot.categoryHex, true)}
          title={`${snapshot.cityName}: CPCB NAQI ${snapshot.naqi}`}
          alt={`${snapshot.cityName}: CPCB NAQI ${snapshot.naqi}`}
          eventHandlers={markerAriaHandlers(`${snapshot.cityName}: CPCB NAQI ${snapshot.naqi}`)}
        >
          <Popup>
            <div className="text-xs font-semibold">
              {snapshot.cityName}: {domain.naqiCol} {snapshot.naqi} (
              {domain.categories[snapshot.category] ?? snapshot.category})
            </div>
          </Popup>
        </Marker>
      )}
    </>
  );
}
