/**
 * @fileoverview Pure SVG geometry and keyboard cursor navigation helpers
 * powering the lightweight accessible 48-hour PM2.5 forecast chart.
 */

import type { HourlyPoint, VentilationWindow } from "../../types/aqi.js";

/** Fixed SVG viewBox coordinates shared between geometry math and rendering. */
export const FORECAST_CHART_BOX = {
  width: 1000,
  height: 240,
  padTop: 12,
  padBottom: 10,
} as const;

const PLOT_HEIGHT =
  FORECAST_CHART_BOX.height - FORECAST_CHART_BOX.padTop - FORECAST_CHART_BOX.padBottom;

/** Calculated SVG paths, tick markers, and safe-ventilation band rectangle. */
export interface ForecastChartLayout {
  maxY: number;
  toY: (val: number) => number;
  coords: Array<{ x: number; y: number }>;
  paths: { line: string; area: string };
  bandX1: number | null;
  bandX2: number | null;
  sliceW: number;
  xTicks: Array<{ idx: number; label: string }>;
}

/**
 * Generates smooth cubic-Hermite SVG path strings for line and shaded area fill.
 */
export function buildSmoothSvgPaths(points: readonly { x: number; y: number }[]): {
  line: string;
  area: string;
} {
  const first = points[0];
  if (!first) return { line: "", area: "" };
  const base = FORECAST_CHART_BOX.height - FORECAST_CHART_BOX.padBottom;
  if (points.length === 1) {
    return {
      line: `M ${first.x} ${first.y}`,
      area: `M ${first.x} ${base} L ${first.x} ${first.y} Z`,
    };
  }

  let line = `M ${first.x.toFixed(1)} ${first.y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[Math.max(0, i - 1)] ?? first;
    const p1 = points[i] ?? first;
    const p2 = points[i + 1] ?? first;
    const p3 = points[Math.min(points.length - 1, i + 2)] ?? p2;
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    line += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }

  const last = points[points.length - 1] ?? first;
  const area = `${line} L ${last.x.toFixed(1)} ${base} L ${first.x.toFixed(1)} ${base} Z`;
  return { line, area };
}

/**
 * Computes responsive SVG plot geometry, axis bounds, ticks, and safest window band.
 *
 * @param hourly Future 48-hour forecast timeline.
 * @param safestVentilation Resolved optimal ventilation interval.
 * @returns Deterministic SVG layout metrics.
 */
export function computeForecastChartLayout(
  hourly: readonly HourlyPoint[],
  safestVentilation: VentilationWindow
): ForecastChartLayout {
  const peak = hourly.reduce((max, pt) => Math.max(max, pt.pm25), 120);
  const maxY = Math.max(160, Math.ceil(peak / 50) * 50);
  const denom = Math.max(1, hourly.length - 1);
  const toY = (val: number) =>
    FORECAST_CHART_BOX.padTop + PLOT_HEIGHT - (Math.max(0, val) / maxY) * PLOT_HEIGHT;

  const coords = hourly.map((pt, idx) => ({
    x: (idx / denom) * FORECAST_CHART_BOX.width,
    y: toY(pt.pm25),
  }));
  const paths = buildSmoothSvgPaths(coords);
  const startIdx = hourly.findIndex((pt) => pt.timeIso === safestVentilation.startIso);
  const endIdx = hourly.findIndex((pt) => pt.timeIso === safestVentilation.endIso);
  const bandX1 = startIdx >= 0 ? (startIdx / denom) * FORECAST_CHART_BOX.width : null;
  const bandX2 = endIdx >= 0 ? (endIdx / denom) * FORECAST_CHART_BOX.width : null;
  const sliceW =
    hourly.length > 0 ? FORECAST_CHART_BOX.width / hourly.length : FORECAST_CHART_BOX.width;

  const xTicks: Array<{ idx: number; label: string }> = [];
  for (let i = 0; i < hourly.length; i += 8) {
    const item = hourly[i];
    if (!item) continue;
    const iso = item.timeIso;
    const timePart = iso.includes("T") ? (iso.split("T")[1] ?? "") : iso;
    xTicks.push({ idx: i, label: timePart.slice(0, 5) });
  }

  return { maxY, toY, coords, paths, bandX1, bandX2, sliceW, xTicks };
}

/**
 * Resolves the next focused hourly slice index for accessible keyboard inspection.
 */
export function resolveForecastKeyIndex(
  key: string,
  prev: number | null,
  length: number
): number | null | undefined {
  if (length === 0) return undefined;
  switch (key) {
    case "ArrowRight":
      return prev === null ? 0 : Math.min(length - 1, prev + 1);
    case "ArrowLeft":
      return prev === null ? length - 1 : Math.max(0, prev - 1);
    case "Home":
      return 0;
    case "End":
      return length - 1;
    case "Escape":
      return null;
    default:
      return undefined;
  }
}
