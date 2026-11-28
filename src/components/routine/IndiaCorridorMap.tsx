import { Bicycle, Table, Train } from "@phosphor-icons/react";
import L from "leaflet";
import { useEffect, useMemo, useState } from "react";
import { MapContainer, Marker, Popup, TileLayer, useMap } from "react-leaflet";
import type { DomainDictionary } from "../../i18n/domainEn";
import type { UiDictionary } from "../../i18n/en";
import type { MetroPinReading } from "../../lib/apiClient";
import type { AqiCategory, LiveAqiSnapshot } from "../../types/aqi";
import type { CommuteSwapSummary } from "../../types/plan";

interface IndiaCorridorMapProps {
  dict: UiDictionary;
  domain: DomainDictionary;
  snapshot: LiveAqiSnapshot | null;
  metros: readonly MetroPinReading[];
  commuteSwap: CommuteSwapSummary;
  onSelectMetro: (metro: MetroPinReading) => void;
}

function createNaqiSvgIcon(naqi: number, hex: string, isActive: boolean): L.DivIcon {
  const size = isActive ? 38 : 32;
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

function MapRecenter({ center }: { center: [number, number] }) {
  const map = useMap();
  useEffect(() => {
    map.setView(center, map.getZoom(), { animate: true });
  }, [map, center]);
  return null;
}

export function IndiaCorridorMap({
  dict,
  domain,
  snapshot,
  metros,
  commuteSwap,
  onSelectMetro,
}: IndiaCorridorMapProps) {
  const [showTable, setShowTable] = useState(false);

  const center: [number, number] = useMemo(() => {
    if (snapshot) return [snapshot.latitude, snapshot.longitude];
    return [22.9734, 78.6569];
  }, [snapshot]);

  const isOptimalTransit =
    commuteSwap.currentMode === commuteSwap.recommendedMode ||
    commuteSwap.dailyCo2SavedGrams === 0;

  return (
    <div className="surface-card p-6 sm:p-8 space-y-5">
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

      <div
        role="region"
        aria-label={dict.mapAria}
        className="h-72 w-full overflow-hidden rounded-[12px] border border-[#E2DFD7]"
      >
        <MapContainer
          center={center}
          zoom={5}
          scrollWheelZoom={false}
          style={{ height: "100%", width: "100%" }}
        >
          <MapRecenter center={center} />
          <TileLayer
            attribution="&copy; OpenStreetMap contributors &copy; CARTO"
            url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png"
          />
          {metros.map((m) => {
            const isActive =
              snapshot !== null &&
              Math.abs(snapshot.latitude - m.latitude) < 0.15 &&
              Math.abs(snapshot.longitude - m.longitude) < 0.15;
            const cat = domain.categories[m.category as AqiCategory] ?? m.category;
            return (
              <Marker
                key={m.cityName}
                position={[m.latitude, m.longitude]}
                icon={createNaqiSvgIcon(m.naqi, m.categoryHex, isActive)}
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
          {snapshot &&
            !metros.some(
              (m) =>
                Math.abs(snapshot.latitude - m.latitude) < 0.15 &&
                Math.abs(snapshot.longitude - m.longitude) < 0.15
            ) && (
              <Marker
                position={[snapshot.latitude, snapshot.longitude]}
                icon={createNaqiSvgIcon(snapshot.naqi, snapshot.categoryHex, true)}
              >
                <Popup>
                  <div className="text-xs font-semibold">
                    {snapshot.cityName}: {domain.naqiCol} {snapshot.naqi} (
                    {domain.categories[snapshot.category] ?? snapshot.category})
                  </div>
                </Popup>
              </Marker>
            )}
        </MapContainer>
      </div>

      <div className="recessed-panel p-4 flex flex-wrap items-center justify-between gap-4 text-xs">
        <div className="flex items-center gap-2">
          <Train size={18} weight="duotone" className="text-[#1E6B4F]" aria-hidden="true" />
          <div>
            {isOptimalTransit ? (
              <>
                <div className="font-semibold text-[#141615]">{domain.optimalTransitHeadline}</div>
                <div className="text-[#4F5451]">{domain.optimalTransitSub}</div>
              </>
            ) : (
              <>
                <div className="font-semibold text-[#141615]">
                  {domain.swapVerb} {domain.commuteShort[commuteSwap.currentMode]} {domain.swapTo}{" "}
                  {domain.commuteShort[commuteSwap.recommendedMode]}
                </div>
                <div className="text-[#4F5451]">
                  {domain.dropsEmissionsFrom} {commuteSwap.currentDailyCo2Grams} g{" "}
                  {domain.swapTo} {commuteSwap.recommendedDailyCo2Grams} g CO2
                </div>
              </>
            )}
          </div>
        </div>
        <div className="flex items-center gap-1.5 font-telemetry font-semibold text-[#1E6B4F]">
          <Bicycle size={16} weight="duotone" aria-hidden="true" />
          <span>
            {isOptimalTransit
              ? `${commuteSwap.currentDailyCo2Grams} ${domain.optimalDailyUnit}`
              : `-${commuteSwap.dailyCo2SavedGrams} ${dict.gPerDayUnit}`}
          </span>
        </div>
      </div>

      {showTable && (
        <div className="overflow-x-auto border-t border-[#E2DFD7] pt-3">
          <table className="w-full border-collapse text-left text-xs">
            <caption className="sr-only">{dict.mapCaption}</caption>
            <thead>
              <tr className="border-b border-[#E2DFD7] text-[#4F5451]">
                <th scope="col" className="py-2 pr-3 font-semibold">{domain.cityCol}</th>
                <th scope="col" className="py-2 pr-3 font-semibold">{domain.naqiCol}</th>
                <th scope="col" className="py-2 pr-3 font-semibold">{domain.pm25Col}</th>
                <th scope="col" className="py-2 font-semibold">{domain.actionCol}</th>
              </tr>
            </thead>
            <tbody>
              {metros.map((m) => (
                <tr key={m.cityName} className="border-b border-[#EFECE4]">
                  <td className="py-2 pr-3 font-medium text-[#141615]">{m.cityName}</td>
                  <td className="py-2 pr-3 font-telemetry font-semibold" style={{ color: m.categoryHex }}>
                    {m.naqi}
                  </td>
                  <td className="py-2 pr-3 font-telemetry">{m.pm25} {"\u00b5g/m\u00b3"}</td>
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
