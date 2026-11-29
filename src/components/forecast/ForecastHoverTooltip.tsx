/**
 * @fileoverview Floating tooltip card rendered for active hovered/focused 48h chart slices.
 */

import { FORECAST_CHART_BOX } from "../../lib/aqi/forecastChartGeometry.js";
import type { HourlyPoint } from "../../types/aqi.js";

interface ForecastHoverTooltipProps {
  point: HourlyPoint | null;
  coord: { x: number; y: number } | null;
}

/** Positioned floating badge showing IST timestamp, PM2.5, and NAQI for the active hour. */
export function ForecastHoverTooltip({ point, coord }: ForecastHoverTooltipProps) {
  if (!point || !coord) return null;
  const flipRight = coord.x > FORECAST_CHART_BOX.width * 0.65;

  return (
    <div
      className="pointer-events-none absolute top-2 z-10 rounded-[10px] border border-[#E2DFD7] bg-[#FFFFFF] px-3 py-1.5 text-xs shadow-sm"
      style={{
        left: flipRight ? "auto" : `${(coord.x / FORECAST_CHART_BOX.width) * 100}%`,
        right: flipRight ? "4px" : "auto",
      }}
    >
      <div className="font-semibold text-[#141615]">{point.labelIst}</div>
      <div className="font-telemetry text-[#4F5451]">
        PM2.5 {point.pm25} {"\u00b5g/m\u00b3"} | NAQI {point.naqi}
      </div>
    </div>
  );
}
