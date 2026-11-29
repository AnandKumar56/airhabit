/**
 * @fileoverview Commute mode swap summary card highlighting daily CO2 reduction metrics.
 */

import { Bicycle, Train } from "@phosphor-icons/react";
import type { DomainDictionary } from "../../i18n/domainEn.js";
import type { UiDictionary } from "../../i18n/en.js";
import type { CommuteSwapSummary } from "../../types/plan.js";

interface CommuteSwapBannerProps {
  dict: UiDictionary;
  domain: DomainDictionary;
  commuteSwap: CommuteSwapSummary;
}

/** Displays recommended transit upgrade and daily CO2 savings in grams/day. */
export function CommuteSwapBanner({ dict, domain, commuteSwap }: CommuteSwapBannerProps) {
  const isOptimalTransit =
    commuteSwap.currentMode === commuteSwap.recommendedMode || commuteSwap.dailyCo2SavedGrams === 0;

  return (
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
                {domain.dropsEmissionsFrom} {commuteSwap.currentDailyCo2Grams} g {domain.swapTo}{" "}
                {commuteSwap.recommendedDailyCo2Grams} g CO2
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
  );
}
