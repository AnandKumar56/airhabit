import { useMemo, useState, type KeyboardEvent } from "react";
import type { HourlyPoint, VentilationWindow } from "../../types/aqi";

interface ForecastSvgChartProps {
  hourly: readonly HourlyPoint[];
  safestVentilation: VentilationWindow;
  accentColor: string;
  ariaLabel: string;
}

const VB_W = 1000;
const VB_H = 240;
const PAD_TOP = 12;
const PAD_BOTTOM = 10;
const PLOT_H = VB_H - PAD_TOP - PAD_BOTTOM;

function buildSmoothPaths(points: readonly { x: number; y: number }[]) {
  if (points.length === 0) return { line: "", area: "" };
  if (points.length === 1) {
    const p = points[0];
    return { line: `M ${p.x} ${p.y}`, area: `M ${p.x} ${VB_H - PAD_BOTTOM} L ${p.x} ${p.y} Z` };
  }
  let line = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    line += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  const base = VB_H - PAD_BOTTOM;
  const last = points[points.length - 1];
  const area = `${line} L ${last.x.toFixed(1)} ${base} L ${points[0].x.toFixed(1)} ${base} Z`;
  return { line, area };
}

export function ForecastSvgChart({
  hourly,
  safestVentilation,
  accentColor,
  ariaLabel,
}: ForecastSvgChartProps) {
  const [activeIdx, setActiveIdx] = useState<number | null>(null);

  const chart = useMemo(() => {
    const peak = hourly.reduce((max, pt) => Math.max(max, pt.pm25), 120);
    const maxY = Math.max(160, Math.ceil(peak / 50) * 50);
    const denom = Math.max(1, hourly.length - 1);
    const toY = (val: number) => PAD_TOP + PLOT_H - (Math.max(0, val) / maxY) * PLOT_H;
    const coords = hourly.map((pt, idx) => ({
      x: (idx / denom) * VB_W,
      y: toY(pt.pm25),
    }));
    const paths = buildSmoothPaths(coords);
    const startIdx = hourly.findIndex((pt) => pt.timeIso === safestVentilation.startIso);
    const endIdx = hourly.findIndex((pt) => pt.timeIso === safestVentilation.endIso);
    const bandX1 = startIdx >= 0 ? (startIdx / denom) * VB_W : null;
    const bandX2 = endIdx >= 0 ? (endIdx / denom) * VB_W : null;
    const sliceW = hourly.length > 0 ? VB_W / hourly.length : VB_W;
    return { maxY, toY, coords, paths, bandX1, bandX2, sliceW };
  }, [hourly, safestVentilation.startIso, safestVentilation.endIso]);

  const xTicks = useMemo(() => {
    const out: Array<{ idx: number; label: string }> = [];
    for (let i = 0; i < hourly.length; i += 8) {
      const iso = hourly[i].timeIso;
      out.push({ idx: i, label: iso.includes("T") ? iso.split("T")[1].slice(0, 5) : iso });
    }
    return out;
  }, [hourly]);

  const activePoint = activeIdx !== null ? hourly[activeIdx] ?? null : null;
  const activeCoord = activeIdx !== null ? chart.coords[activeIdx] ?? null : null;

  function handleKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (hourly.length === 0) return;
    if (e.key === "ArrowRight") {
      e.preventDefault();
      setActiveIdx((prev) => (prev === null ? 0 : Math.min(hourly.length - 1, prev + 1)));
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      setActiveIdx((prev) => (prev === null ? hourly.length - 1 : Math.max(0, prev - 1)));
    } else if (e.key === "Home") {
      e.preventDefault();
      setActiveIdx(0);
    } else if (e.key === "End") {
      e.preventDefault();
      setActiveIdx(hourly.length - 1);
    } else if (e.key === "Escape") {
      setActiveIdx(null);
    }
  }

  return (
    <div
      tabIndex={0}
      onKeyDown={handleKeyDown}
      onBlur={() => setActiveIdx(null)}
      onMouseLeave={() => setActiveIdx(null)}
      className="relative flex h-[240px] sm:h-[260px] w-full flex-col justify-between outline-none focus-visible:ring-2 focus-visible:ring-[#141615] rounded-[8px]"
    >
      <div className="relative flex min-h-0 flex-1 items-stretch gap-2">
        <div className="flex w-8 shrink-0 flex-col justify-between py-1 text-right font-telemetry text-[11px] text-[#4F5451] select-none">
          <span>{chart.maxY}</span>
          <span>{Math.round(chart.maxY / 2)}</span>
          <span>0</span>
        </div>

        <div className="relative flex-1 min-w-0">
          <svg
            viewBox={`0 0 ${VB_W} ${VB_H}`}
            preserveAspectRatio="none"
            role="img"
            aria-label={ariaLabel}
            className="h-full w-full overflow-visible"
          >
            {[0, 0.5, 1].map((frac) => {
              const y = PAD_TOP + PLOT_H * frac;
              return (
                <line
                  key={frac}
                  x1={0} y1={y} x2={VB_W} y2={y}
                  stroke="#E2DFD7" strokeDasharray="3 3" strokeWidth={1}
                  vectorEffect="non-scaling-stroke"
                />
              );
            })}
            {chart.bandX1 !== null && chart.bandX2 !== null && (
              <rect
                x={Math.min(chart.bandX1, chart.bandX2)}
                y={PAD_TOP}
                width={Math.max(12, Math.abs(chart.bandX2 - chart.bandX1))}
                height={PLOT_H}
                fill="#1E6B4F"
                fillOpacity={0.2}
                stroke="#1E6B4F"
                strokeOpacity={0.5}
                vectorEffect="non-scaling-stroke"
              />
            )}
            <line
              x1={0} y1={chart.toY(60)} x2={VB_W} y2={chart.toY(60)}
              stroke="#1E6B4F" strokeDasharray="4 4" strokeWidth={1.2}
              vectorEffect="non-scaling-stroke"
            />
            <line
              x1={0} y1={chart.toY(120)} x2={VB_W} y2={chart.toY(120)}
              stroke="#C2410C" strokeDasharray="4 4" strokeWidth={1.2}
              vectorEffect="non-scaling-stroke"
            />
            {chart.paths.area && <path d={chart.paths.area} fill={accentColor} fillOpacity={0.14} />}
            {chart.paths.line && (
              <path
                d={chart.paths.line} fill="none" stroke={accentColor}
                strokeWidth={2} vectorEffect="non-scaling-stroke"
              />
            )}
            {activeCoord && (
              <line
                x1={activeCoord.x} y1={PAD_TOP} x2={activeCoord.x} y2={VB_H - PAD_BOTTOM}
                stroke="#141615" strokeWidth={1} strokeDasharray="2 2"
                vectorEffect="non-scaling-stroke"
              />
            )}
            {hourly.map((pt, idx) => (
              <rect
                key={pt.timeIso}
                x={Math.max(0, (chart.coords[idx]?.x ?? 0) - chart.sliceW / 2)}
                y={0}
                width={chart.sliceW}
                height={VB_H}
                fill="transparent"
                onMouseEnter={() => setActiveIdx(idx)}
                onClick={() => setActiveIdx(idx)}
              />
            ))}
          </svg>

          {activePoint && activeCoord && (
            <div
              className="pointer-events-none absolute top-2 z-10 rounded-[10px] border border-[#E2DFD7] bg-[#FFFFFF] px-3 py-1.5 text-xs shadow-sm"
              style={{
                left: activeCoord.x > VB_W * 0.65 ? "auto" : `${(activeCoord.x / VB_W) * 100}%`,
                right: activeCoord.x > VB_W * 0.65 ? "4px" : "auto",
              }}
            >
              <div className="font-semibold text-[#141615]">{activePoint.labelIst}</div>
              <div className="font-telemetry text-[#4F5451]">
                PM2.5 {activePoint.pm25} {"\u00b5g/m\u00b3"} | NAQI {activePoint.naqi}
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="ml-10 flex items-center justify-between pt-1.5 font-telemetry text-[11px] text-[#4F5451] select-none">
        {xTicks.map((tick) => (
          <span key={tick.idx}>{tick.label}</span>
        ))}
      </div>

      <div aria-live="polite" className="sr-only">
        {activePoint ? `${activePoint.labelIst}: PM2.5 ${activePoint.pm25} ug/m3, NAQI ${activePoint.naqi}` : ""}
      </div>
    </div>
  );
}
