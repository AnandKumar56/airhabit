/**
 * @fileoverview Lazy-loaded interactive Leaflet map comparing live air quality across
 * Indian metros paired with an accessible HTML comparison data table.
 */

import { Table } from "@phosphor-icons/react";
import "leaflet/dist/leaflet.css";
import { useEffect, useMemo, useState } from "react";
import { MapContainer, TileLayer, useMap } from "react-leaflet";
import type { DomainDictionary } from "../../i18n/domainEn.js";
import type { UiDictionary } from "../../i18n/en.js";
import type { MetroPinReading } from "../../lib/apiClient.js";
import type { LiveAqiSnapshot } from "../../types/aqi.js";
import type { CommuteSwapSummary } from "../../types/plan.js";
import { CommuteSwapBanner } from "./CommuteSwapBanner.js";
import { MetroMarkersLayer } from "./MetroMarkersLayer.js";

/** Props accepted by IndiaCorridorMap. */
export interface IndiaCorridorMapProps {
  dict: UiDictionary;
  domain: DomainDictionary;
  snapshot: LiveAqiSnapshot | null;
  metros: readonly MetroPinReading[];
  commuteSwap: CommuteSwapSummary;
  onSelectMetro: (metro: MetroPinReading) => void;
}

function MapRecenter({ center }: { center: [number, number] }) {
  const map = useMap();
  useEffect(() => {
    map.setView(center, map.getZoom(), { animate: true });
  }, [map, center]);
  return null;
}

/** Interactive India corridor Leaflet map, commute swap banner, and toggleable metro table. */
export function IndiaCorridorMap({
  dict,
  domain,
  snapshot,
  metros,
  commuteSwap,
  onSelectMetro,
}: IndiaCorridorMapProps) {
  const [showTable, setShowTable] = useState(false);
  const center: [number, number] = useMemo(
    () => (snapshot ? [snapshot.latitude, snapshot.longitude] : [22.9734, 78.6569]),
    [snapshot]
  );

  return (
    <div className="surface-card p-4 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-2xl text-[#141615]">{dict.mapTitle}</h2>
        <button
          type="button"
          aria-expanded={showTable}
          onClick={() => setShowTable((prev) => !prev)}
          className="inline-flex items-center gap-1.5 rounded-[12px] border border-[#E2DFD7] bg-[#F7F5F0] px-3 py-1.5 text-xs font-semibold text-[#141615] hover:bg-[#EFECE4] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Table size={14} weight="regular" aria-hidden="true" />
          <span>{dict.mapTableToggle}</span>
        </button>
      </div>

      <div className="space-y-1.5">
        <div
          role="region"
          aria-label={dict.mapAria}
          className="h-[340px] w-full overflow-hidden rounded-[12px] border border-[#E2DFD7]"
        >
          <MapContainer
            center={center}
            zoom={5}
            scrollWheelZoom={false}
            attributionControl={false}
            style={{ height: "100%", width: "100%" }}
          >
            <MapRecenter center={center} />
            <TileLayer url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" />
            <MetroMarkersLayer
              domain={domain}
              snapshot={snapshot}
              metros={metros}
              onSelectMetro={onSelectMetro}
            />
          </MapContainer>
        </div>
        <p className="text-[11px] text-[#4F5451]">Map data: OpenStreetMap contributors | Leaflet</p>
      </div>

      <CommuteSwapBanner dict={dict} domain={domain} commuteSwap={commuteSwap} />

      {showTable && (
        <div className="overflow-x-auto border-t border-[#E2DFD7] pt-3">
          <table className="w-full border-collapse text-left text-xs">
            <caption className="sr-only">{dict.mapCaption}</caption>
            <thead>
              <tr className="border-b border-[#E2DFD7] text-[#4F5451]">
                <th scope="col" className="py-2 pr-3 font-semibold">
                  {domain.cityCol}
                </th>
                <th scope="col" className="py-2 pr-3 font-semibold">
                  {domain.naqiCol}
                </th>
                <th scope="col" className="py-2 pr-3 font-semibold">
                  {domain.pm25Col}
                </th>
                <th scope="col" className="py-2 font-semibold">
                  {domain.actionCol}
                </th>
              </tr>
            </thead>
            <tbody>
              {metros.map((m) => (
                <tr key={m.cityName} className="border-b border-[#EFECE4]">
                  <td className="py-2 pr-3 font-medium text-[#141615]">{m.cityName}</td>
                  <td
                    className="py-2 pr-3 font-telemetry font-semibold"
                    style={{ color: m.categoryHex }}
                  >
                    {m.naqi}
                  </td>
                  <td className="py-2 pr-3 font-telemetry">
                    {m.pm25} {"\u00b5g/m\u00b3"}
                  </td>
                  <td className="py-2">
                    <button
                      type="button"
                      onClick={() => onSelectMetro(m)}
                      className="underline text-[#141615] cursor-pointer"
                    >
                      {domain.selectBtn}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default IndiaCorridorMap;
