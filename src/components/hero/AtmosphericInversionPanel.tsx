/**
 * @fileoverview Vertical thermal-lapse atmospheric trapping panel and pollutant breakdown.
 */

import { Thermometer, Wind } from "@phosphor-icons/react";
import type { DomainDictionary } from "../../i18n/domainEn.js";
import type { UiDictionary } from "../../i18n/en.js";
import type { LiveAqiSnapshot } from "../../types/aqi.js";
import { PollutantStrip } from "./PollutantStrip.js";

interface AtmosphericInversionPanelProps {
  dict: UiDictionary;
  domain: DomainDictionary;
  snapshot: LiveAqiSnapshot;
  inversionExplanation?: string;
}

/** Displays boundary-layer inversion risk, lapse rate delta, wind speed, and 6 pollutants. */
export function AtmosphericInversionPanel({
  dict,
  domain,
  snapshot,
  inversionExplanation,
}: AtmosphericInversionPanelProps) {
  const invText =
    snapshot.inversion.regime === "thermal_inversion_lid"
      ? dict.inversionHigh
      : snapshot.inversion.regime === "shallow_mixing_layer"
        ? dict.inversionModerate
        : dict.inversionLow;

  return (
    <div className="lg:col-span-5 space-y-5 lg:border-l lg:border-[#E2DFD7] lg:pl-8">
      <div className="space-y-2.5">
        <div className="flex items-center gap-2 text-sm font-semibold text-[#141615]">
          <Thermometer size={18} weight="duotone" aria-hidden="true" />
          <span>{dict.inversionHeading}</span>
        </div>
        <p className="text-sm font-medium text-[#141615]">{invText}</p>
        {inversionExplanation && (
          <p className="max-w-[68ch] text-xs leading-relaxed text-[#4F5451]">
            {inversionExplanation}
          </p>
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
  );
}
