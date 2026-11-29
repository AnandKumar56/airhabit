/**
 * @fileoverview Accessible 48-hour PM2.5 trend SVG chart with interactive hover slices,
 * keyboard arrow scrubber control, and semantic `<title>` / `<desc>` metadata.
 */

import { useMemo, useState, type KeyboardEvent } from "react";
import {
  computeForecastChartLayout,
  FORECAST_CHART_BOX,
  resolveForecastKeyIndex,
} from "../../lib/aqi/forecastChartGeometry.js";
import type { HourlyPoint, VentilationWindow } from "../../types/aqi.js";
import { ForecastHoverTooltip } from "./ForecastHoverTooltip.js";

interface ForecastSvgChartProps {
  hourly: readonly HourlyPoint[];
  safestVentilation: VentilationWindow;
  accentColor: string;
  ariaLabel: string;
}

const GRID_FRACTIONS = [0, 0.5, 1] as const;

/** Renders the lightweight interactive 48-hour PM2.5 SVG visualization. */
export function ForecastSvgChart({
  hourly,
  safestVentilation,
  accentColor,
  ariaLabel,
}: ForecastSvgChartProps) {
  const [activeIdx, setActiveIdx] = useState<number | null>(null);
  const chart = useMemo(
    () => computeForecastChartLayout(hourly, safestVentilation),
    [hourly, safestVentilation]
  );

  const activePoint = activeIdx !== null ? (hourly[activeIdx] ?? null) : null;
  const activeCoord = activeIdx !== null ? (chart.coords[activeIdx] ?? null) : null;
  const descText = `${ariaLabel}. Safest window: ${safestVentilation.startLabelIst} to ${safestVentilation.endLabelIst}, average PM2.5 ${safestVentilation.avgPm25} ug/m3.`;
  const plotH =
    FORECAST_CHART_BOX.height - FORECAST_CHART_BOX.padTop - FORECAST_CHART_BOX.padBottom;

  function handleKeyDown(e: KeyboardEvent<HTMLButtonElement>) {
    const nextIdx = resolveForecastKeyIndex(e.key, activeIdx, hourly.length);
    if (nextIdx !== undefined) {
      e.preventDefault();
      setActiveIdx(nextIdx);
    }
  }

  return (
    <div
      onBlur={() => setActiveIdx(null)}
      onMouseLeave={() => setActiveIdx(null)}
      className="relative flex h-[240px] sm:h-[260px] w-full flex-col justify-between rounded-[8px]"
    >
      <button
        type="button"
        aria-label={`${ariaLabel}. Use left and right arrow keys to inspect hourly values.`}
        onKeyDown={handleKeyDown}
        className="sr-only focus:not-sr-only focus:mb-1 focus:self-start rounded bg-[#141615] px-2.5 py-1 text-[11px] font-medium text-[#FFFFFF]"
      >
        {activePoint
          ? `${activePoint.labelIst}: PM2.5 ${activePoint.pm25} ug/m3, NAQI ${activePoint.naqi}`
          : ariaLabel}
      </button>

      <div className="relative flex min-h-0 flex-1 items-stretch gap-2">
        <div className="flex w-8 shrink-0 flex-col justify-between py-1 text-right font-telemetry text-[11px] text-[#4F5451] select-none">
          <span>{chart.maxY}</span>
          <span>{Math.round(chart.maxY / 2)}</span>
          <span>0</span>
        </div>

        <div className="relative flex-1 min-w-0">
          <svg
            viewBox={`0 0 ${FORECAST_CHART_BOX.width} ${FORECAST_CHART_BOX.height}`}
            preserveAspectRatio="none"
            role="img"
            aria-labelledby="forecast-svg-title forecast-svg-desc"
            className="h-full w-full overflow-visible"
          >
            <title id="forecast-svg-title">{ariaLabel}</title>
            <desc id="forecast-svg-desc">{descText}</desc>
            {GRID_FRACTIONS.map((frac) => (
              <line
                key={frac}
                x1={0}
                y1={FORECAST_CHART_BOX.padTop + plotH * frac}
                x2={FORECAST_CHART_BOX.width}
                y2={FORECAST_CHART_BOX.padTop + plotH * frac}
                stroke="#E2DFD7"
                strokeDasharray="3 3"
                strokeWidth={1}
                vectorEffect="non-scaling-stroke"
              />
            ))}
            {chart.bandX1 !== null && chart.bandX2 !== null && (
              <rect
                x={Math.min(chart.bandX1, chart.bandX2)}
                y={FORECAST_CHART_BOX.padTop}
                width={Math.max(12, Math.abs(chart.bandX2 - chart.bandX1))}
                height={plotH}
                fill="#1E6B4F"
                fillOpacity={0.2}
                stroke="#1E6B4F"
                strokeOpacity={0.5}
                vectorEffect="non-scaling-stroke"
              />
            )}
            <line
              x1={0}
              y1={chart.toY(60)}
              x2={FORECAST_CHART_BOX.width}
              y2={chart.toY(60)}
              stroke="#1E6B4F"
              strokeDasharray="4 4"
              strokeWidth={1.2}
              vectorEffect="non-scaling-stroke"
            />
            <line
              x1={0}
              y1={chart.toY(120)}
              x2={FORECAST_CHART_BOX.width}
              y2={chart.toY(120)}
              stroke="#C2410C"
              strokeDasharray="4 4"
              strokeWidth={1.2}
              vectorEffect="non-scaling-stroke"
            />
            {chart.paths.area && (
              <path d={chart.paths.area} fill={accentColor} fillOpacity={0.14} />
            )}
            {chart.paths.line && (
              <path
                d={chart.paths.line}
                fill="none"
                stroke={accentColor}
                strokeWidth={2}
                vectorEffect="non-scaling-stroke"
              />
            )}
            {activeCoord && (
              <line
                x1={activeCoord.x}
                y1={FORECAST_CHART_BOX.padTop}
                x2={activeCoord.x}
                y2={FORECAST_CHART_BOX.height - FORECAST_CHART_BOX.padBottom}
                stroke="#141615"
                strokeWidth={1}
                strokeDasharray="2 2"
                vectorEffect="non-scaling-stroke"
              />
            )}
            {hourly.map((pt, idx) => (
              <rect
                key={pt.timeIso}
                x={Math.max(0, (chart.coords[idx]?.x ?? 0) - chart.sliceW / 2)}
                y={0}
                width={chart.sliceW}
                height={FORECAST_CHART_BOX.height}
                fill="transparent"
                onMouseEnter={() => setActiveIdx(idx)}
                onPointerDown={() => setActiveIdx(idx)}
              />
            ))}
          </svg>
          <ForecastHoverTooltip point={activePoint} coord={activeCoord} />
        </div>
      </div>

      <div className="ml-10 flex items-center justify-between pt-1.5 font-telemetry text-[11px] text-[#4F5451] select-none">
        {chart.xTicks.map((tick) => (
          <span key={tick.idx}>{tick.label}</span>
        ))}
      </div>

      <div aria-live="polite" className="sr-only">
        {activePoint
          ? `${activePoint.labelIst}: PM2.5 ${activePoint.pm25} ug/m3, NAQI ${activePoint.naqi}`
          : ""}
      </div>
    </div>
  );
}
