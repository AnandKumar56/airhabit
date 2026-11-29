import { MapPin, Thermometer, Wind } from "@phosphor-icons/react";
import type { DomainDictionary } from "../../i18n/domainEn";
import type { UiDictionary } from "../../i18n/en";
import type { LiveAqiSnapshot } from "../../types/aqi";
import { AnimatedMetricValue } from "../common/AnimatedMetricValue";
import { PollutantStrip } from "./PollutantStrip";

interface AqiHeroTelemetryProps {
  dict: UiDictionary;
  domain: DomainDictionary;
  snapshot: LiveAqiSnapshot | null;
  executiveSummary?: string;
  inversionExplanation?: string;
  isLoading: boolean;
  errorMessage: string | null;
  onRetry: () => void;
}

export function AqiHeroTelemetry({
  dict,
  domain,
  snapshot,
  executiveSummary,
  inversionExplanation,
  isLoading,
  errorMessage,
  onRetry,
}: AqiHeroTelemetryProps) {
  if (errorMessage && !snapshot) {
    return (
      <section role="alert" className="surface-card p-6 space-y-3">
        <p className="text-sm font-medium text-[#991B1B]">{errorMessage}</p>
        <button
          type="button"
          onClick={onRetry}
          className="rounded-[12px] bg-[#141615] px-4 py-2 text-sm font-medium text-[#FFFFFF] cursor-pointer"
        >
          {dict.retryLoad}
        </button>
      </section>
    );
  }

  if (!snapshot || isLoading) {
    return (
      <section aria-busy="true" className="surface-card min-h-[400px] p-4 sm:p-6 lg:p-8 space-y-4">
        <div className="h-6 w-48 animate-pulse rounded bg-[#EFECE4]" />
        <div className="h-14 w-64 animate-pulse rounded bg-[#EFECE4]" />
        <div className="h-20 w-full animate-pulse rounded bg-[#EFECE4]" />
      </section>
    );
  }

  const invText =
    snapshot.inversion.regime === "thermal_inversion_lid"
      ? dict.inversionHigh
      : snapshot.inversion.regime === "shallow_mixing_layer"
      ? dict.inversionModerate
      : dict.inversionLow;

  const localizedCategory = domain.categories[snapshot.category] ?? snapshot.category;
  const localizedGrap = domain.grap[snapshot.grapStage] ?? snapshot.grapStage;
  const winHeading =
    snapshot.safestVentilation.windowType === "brief_flush_only"
      ? dict.forecastWindowFlush
      : dict.forecastWindowSafe;
  const deterministicSummary = `${dict.heroSubtitle} ${winHeading}: ${snapshot.safestVentilation.startLabelIst} - ${snapshot.safestVentilation.endLabelIst}.`;

  return (
    <section
      aria-live="polite"
      style={{ borderTopWidth: "3px", borderTopColor: snapshot.categoryHex }}
      className="surface-card min-h-[400px] p-4 sm:p-6 lg:p-8"
    >
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 lg:grid-cols-12 lg:items-start xl:gap-8">
        <div className="lg:col-span-7 space-y-5">
          <div className="flex min-h-[20px] flex-wrap items-center gap-2 text-xs leading-5 text-[#4F5451]">
            <MapPin size={15} weight="duotone" className="text-[#141615]" aria-hidden="true" />
            <span className="font-medium text-[#141615]">{snapshot.stateName}</span>
            <span aria-hidden="true">/</span>
            <span>{snapshot.provenance.sourceName}</span>
            <span aria-hidden="true">/</span>
            <span>{snapshot.provenance.stationOrGrid}</span>
            <span aria-hidden="true">/</span>
            <span className="font-telemetry">{snapshot.provenance.updatedAtIst}</span>
          </div>

          <div className="min-h-[116px] sm:min-h-[124px]">
            <h1 className="font-display text-3xl leading-[1.15] sm:text-5xl sm:leading-[1.1] text-[#141615]">
              {snapshot.cityName}
            </h1>
            <p className="mt-2 min-h-[44px] max-w-[68ch] text-sm leading-[1.45] sm:text-base text-[#4F5451]">
              {executiveSummary ?? deterministicSummary}
            </p>
          </div>

          <div className="flex flex-wrap items-end gap-6 pt-1">
            <div>
              <div className="text-xs font-medium text-[#4F5451]">{dict.cpcbLabel}</div>
              <div className="mt-1 flex items-baseline gap-3">
                <span
                  className="font-telemetry text-5xl sm:text-6xl font-semibold tracking-tight"
                  style={{ color: snapshot.categoryHex }}
                >
                  <AnimatedMetricValue value={snapshot.naqi} />
                </span>
                <span
                  className="text-lg font-semibold"
                  style={{ color: snapshot.categoryHex }}
                >
                  {localizedCategory}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap gap-6 border-l border-[#E2DFD7] pl-6 text-xs text-[#4F5451]">
              <div>
                <div>{dict.prominentLabel}</div>
                <div className="mt-1 text-sm font-semibold text-[#141615]">
                  {snapshot.prominentPollutant === "pm25"
                    ? "PM2.5"
                    : snapshot.prominentPollutant.toUpperCase()}
                </div>
              </div>
              <div>
                <div>{dict.grapLabel}</div>
                <div className="mt-1 font-telemetry text-sm font-semibold text-[#141615]">
                  {localizedGrap}
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 space-y-5 lg:border-l lg:border-[#E2DFD7] lg:pl-8">
          <div className="space-y-2.5">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#141615]">
              <Thermometer size={18} weight="duotone" aria-hidden="true" />
              <span>{dict.inversionHeading}</span>
            </div>
            <p className="text-sm font-medium text-[#141615]">{invText}</p>
            {inversionExplanation && (
              <p className="max-w-[68ch] text-xs leading-relaxed text-[#4F5451]">{inversionExplanation}</p>
            )}
            <div className="grid grid-cols-3 gap-3 pt-1 text-xs">
              <div>
                <div className="text-[#4F5451]">{dict.lapseLabel}</div>
                <div className="mt-0.5 font-telemetry text-sm font-semibold text-[#141615]">
                  {snapshot.inversion.lapseDeltaC > 0 ? "+" : ""}
                  {snapshot.inversion.lapseDeltaC} {"\u00b0C"}
                </div>
              </div>
              <div>
                <div className="text-[#4F5451]">{dict.blhLabel}</div>
                <div className="mt-0.5 font-telemetry text-sm font-semibold text-[#141615]">
                  {snapshot.inversion.boundaryLayerMeters} m
                </div>
              </div>
              <div>
                <div className="text-[#4F5451]">{dict.windLabel}</div>
                <div className="mt-0.5 flex items-center gap-1 font-telemetry text-sm font-semibold text-[#141615]">
                  <Wind size={14} weight="regular" aria-hidden="true" />
                  <span>{snapshot.inversion.windSpeedKmh} km/h</span>
                </div>
              </div>
            </div>
          </div>

          <PollutantStrip
            domain={domain}
            pollutants={snapshot.pollutants}
            prominentPollutant={snapshot.prominentPollutant}
          />
        </div>
      </div>
    </section>
  );
}
