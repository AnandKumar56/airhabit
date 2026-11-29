import type { DomainDictionary } from "../../i18n/domainEn";
import type { UiDictionary } from "../../i18n/en";
import type { HourlyPoint } from "../../types/aqi";

interface ForecastDataTableProps {
  dict: UiDictionary;
  domain: DomainDictionary;
  hourly: readonly HourlyPoint[];
}

export function ForecastDataTable({ dict, domain, hourly }: ForecastDataTableProps) {
  const sampled = hourly.filter((_, idx) => idx % 3 === 0);

  function formatRisk(risk: HourlyPoint["inversionRisk"]): string {
    if (risk === "high") return dict.riskHigh;
    if (risk === "moderate") return dict.riskModerate;
    return dict.riskLow;
  }

  return (
    <div className="mt-4 overflow-x-auto border-t border-[#E2DFD7] pt-4">
      <table className="w-full border-collapse text-left text-xs">
        <caption className="sr-only">{dict.forecastCaption}</caption>
        <thead>
          <tr className="border-b border-[#E2DFD7] text-[#4F5451]">
            <th scope="col" className="py-2 pr-4 font-semibold">
              {domain.timeIstCol}
            </th>
            <th scope="col" className="py-2 pr-4 font-semibold">
              {domain.pm25UnitCol}
            </th>
            <th scope="col" className="py-2 pr-4 font-semibold">
              {domain.naqiCol}
            </th>
            <th scope="col" className="py-2 pr-4 font-semibold">
              {domain.blhCol}
            </th>
            <th scope="col" className="py-2 font-semibold">
              {domain.inversionCol}
            </th>
          </tr>
        </thead>
        <tbody>
          {sampled.map((pt) => (
            <tr key={pt.timeIso} className="border-b border-[#EFECE4] text-[#141615]">
              <td className="py-2 pr-4 font-telemetry">{pt.labelIst}</td>
              <td className="py-2 pr-4 font-telemetry font-semibold">{pt.pm25}</td>
              <td className="py-2 pr-4 font-telemetry">{pt.naqi}</td>
              <td className="py-2 pr-4 font-telemetry">{pt.boundaryLayerMeters} m</td>
              <td className="py-2">{formatRisk(pt.inversionRisk)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
