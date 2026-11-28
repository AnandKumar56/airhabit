import { Clock, Table } from "@phosphor-icons/react";
import { useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { DomainDictionary } from "../../i18n/domainEn";
import type { UiDictionary } from "../../i18n/en";
import type { HourlyPoint, VentilationWindow } from "../../types/aqi";
import { ForecastDataTable } from "./ForecastDataTable";

interface ForecastChartSectionProps {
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
    <section id="forecast" aria-labelledby="forecast-heading" className="surface-card p-6 sm:p-8 space-y-5">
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

      <div className="h-64 w-full" role="region" aria-label={dict.chartAria}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={[...hourly]} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#E2DFD7" vertical={false} />
            <XAxis
              dataKey="timeIso"
              tickFormatter={(iso: string) => (iso.includes("T") ? iso.split("T")[1].slice(0, 5) : iso)}
              tick={{ fontSize: 11, fill: "#4F5451" }}
              interval={7}
              stroke="#E2DFD7"
            />
            <YAxis tick={{ fontSize: 11, fill: "#4F5451" }} stroke="#E2DFD7" width={40} unit="" />
            <Tooltip
              labelFormatter={(iso) => {
                const match = hourly.find((h) => h.timeIso === String(iso));
                return match ? match.labelIst : String(iso);
              }}
              contentStyle={{
                backgroundColor: "#FFFFFF",
                border: "1px solid #E2DFD7",
                borderRadius: "12px",
                fontSize: "12px",
              }}
            />
            {safestVentilation.startIso && safestVentilation.endIso && (
              <ReferenceArea
                x1={safestVentilation.startIso}
                x2={safestVentilation.endIso}
                fill="#1E6B4F"
                fillOpacity={0.22}
                stroke="#1E6B4F"
                strokeOpacity={0.5}
              />
            )}
            <ReferenceLine y={60} stroke="#1E6B4F" strokeDasharray="4 4" />
            <ReferenceLine y={120} stroke="#C2410C" strokeDasharray="4 4" />
            <Area
              type="monotone"
              dataKey="pm25"
              name={"PM2.5 (\u00b5g/m\u00b3)"}
              stroke={accentColor}
              strokeWidth={2}
              fill={accentColor}
              fillOpacity={0.14}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {showTable && <ForecastDataTable dict={dict} domain={domain} hourly={hourly} />}
    </section>
  );
}
