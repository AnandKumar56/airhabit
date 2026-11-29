import { Clock, Table } from "@phosphor-icons/react";
import { lazy, Suspense, useState } from "react";
import type { DomainDictionary } from "../../i18n/domainEn";
import type { UiDictionary } from "../../i18n/en";
import type { HourlyPoint, VentilationWindow } from "../../types/aqi";
import { ForecastSvgChart } from "./ForecastSvgChart";

const LazyForecastDataTable = lazy(() =>
  import("./ForecastDataTable").then((m) => ({ default: m.ForecastDataTable }))
);

export interface ForecastChartSectionProps {
  dict: UiDictionary;
  domain: DomainDictionary;
  hourly: readonly HourlyPoint[];
  safestVentilation: VentilationWindow;
  accentColor: string;
}

export function ForecastChartSection({
  dict,
  domain,
  hourly,
  safestVentilation,
  accentColor,
}: ForecastChartSectionProps) {
  const [showTable, setShowTable] = useState(false);

  const windowHeading =
    safestVentilation.windowType === "brief_flush_only"
      ? dict.forecastWindowFlush
      : dict.forecastWindowSafe;

  const pm25Naqi = safestVentilation.avgPm25Naqi ?? safestVentilation.avgNaqi;
  const overallNaqi = safestVentilation.avgOverallNaqi ?? safestVentilation.avgNaqi;
  const lead = safestVentilation.leadPollutant ?? "pm25";
  const showDualBreakdown = lead !== "pm25" && Math.abs(overallNaqi - pm25Naqi) > 5;

  return (
    <section
      id="forecast"
      aria-labelledby="forecast-heading"
      className="surface-card min-h-[380px] p-4 sm:p-6 lg:p-8 space-y-5"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 id="forecast-heading" className="font-display text-2xl text-[#141615]">
            {dict.forecastTitle}
          </h2>
          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-[#4F5451]">
            <Clock size={15} weight="duotone" className="text-[#1E6B4F]" aria-hidden="true" />
            <span className="font-semibold text-[#141615]">{windowHeading}:</span>
            <span className="font-telemetry font-semibold text-[#1E6B4F]">
              {safestVentilation.startLabelIst} - {safestVentilation.endLabelIst}
            </span>
            <span aria-hidden="true">/</span>
            <span className="font-telemetry">
              {showDualBreakdown
                ? `${domain.avgWord} ${safestVentilation.avgPm25} \u00b5g/m\u00b3 PM2.5 (${domain.pm25NaqiWord} ${pm25Naqi} | ${domain.overallNaqiWord} ${overallNaqi} ${domain.ledByWord} ${lead.toUpperCase()})`
                : `${domain.avgWord} ${safestVentilation.avgPm25} \u00b5g/m\u00b3 PM2.5 (${domain.overallNaqiWord} ${overallNaqi})`}
            </span>
          </div>
        </div>

        <button
          type="button"
          aria-expanded={showTable}
          onClick={() => setShowTable((prev) => !prev)}
          className="inline-flex items-center gap-1.5 rounded-[12px] border border-[#E2DFD7] bg-[#F7F5F0] px-3.5 py-2 text-xs font-semibold text-[#141615] hover:bg-[#EFECE4] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Table size={15} weight="regular" aria-hidden="true" />
          <span>{showTable ? dict.toggleTableHide : dict.toggleTableShow}</span>
        </button>
      </div>

      <div role="region" aria-label={dict.chartAria}>
        <ForecastSvgChart
          hourly={hourly}
          safestVentilation={safestVentilation}
          accentColor={accentColor}
          ariaLabel={dict.chartAria}
        />
      </div>

      {showTable && (
        <Suspense
          fallback={<div aria-busy="true" className="h-40 animate-pulse rounded bg-[#EFECE4]" />}
        >
          <LazyForecastDataTable dict={dict} domain={domain} hourly={hourly} />
        </Suspense>
      )}
    </section>
  );
}

export default ForecastChartSection;
