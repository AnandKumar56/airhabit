/**
 * @fileoverview Three-card deterministic impact receipt strip displaying commute CO2 avoided,
 * household PM2.5 inhalation cut, and cigarette-equivalent exposure savings.
 */

import { Info } from "@phosphor-icons/react";
import * as Tooltip from "@radix-ui/react-tooltip";
import type { DomainDictionary } from "../../i18n/domainEn.js";
import type { UiDictionary } from "../../i18n/en.js";
import type { DeterministicImpactBundle } from "../../types/plan.js";
import { AnimatedMetricValue } from "../common/AnimatedMetricValue.js";

interface ImpactReceiptRowProps {
  dict: UiDictionary;
  domain: DomainDictionary;
  impact: DeterministicImpactBundle;
}

/** Displays CO2, PM2.5 dose, and cigarette-equivalent avoided metrics with methodology tooltip. */
export function ImpactReceiptRow({ dict, domain, impact }: ImpactReceiptRowProps) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 border-b border-[#E2DFD7] pb-5">
      <div className="recessed-panel p-4">
        <div className="flex items-center justify-between text-xs text-[#4F5451]">
          <span>{dict.co2SavedTitle}</span>
          <Tooltip.Root>
            <Tooltip.Trigger asChild>
              <button
                type="button"
                aria-label={dict.co2InfoAria}
                className="text-[#4F5451] hover:text-[#141615] cursor-pointer"
              >
                <Info size={14} weight="regular" aria-hidden="true" />
              </button>
            </Tooltip.Trigger>
            <Tooltip.Portal>
              <Tooltip.Content
                sideOffset={6}
                className="z-50 max-w-xs rounded-[12px] border border-[#E2DFD7] bg-[#FFFFFF] p-3 text-xs text-[#141615] shadow-md"
              >
                {dict.co2FormulaNote}
              </Tooltip.Content>
            </Tooltip.Portal>
          </Tooltip.Root>
        </div>
        <div className="mt-1.5 font-telemetry text-2xl font-semibold text-[#1E6B4F]">
          <AnimatedMetricValue value={impact.commuteSwap.dailyCo2SavedGrams} /> g
        </div>
        <div className="mt-0.5 font-telemetry text-xs text-[#4F5451]">
          {impact.commuteSwap.monthlyCo2SavedKg} {domain.monthlySuffix}
        </div>
      </div>

      <div className="recessed-panel p-4">
        <div className="text-xs text-[#4F5451]">{dict.pm25SavedTitle}</div>
        <div className="mt-1.5 font-telemetry text-2xl font-semibold text-[#141615]">
          <AnimatedMetricValue value={impact.totalHouseholdPm25ReducedUgDay} /> {"\u00b5g"}
        </div>
        <div className="mt-0.5 text-xs text-[#4F5451]">{domain.perDayHousehold}</div>
      </div>

      <div className="recessed-panel p-4">
        <div className="text-xs text-[#4F5451]">{dict.cigsAvoidedTitle}</div>
        <div className="mt-1.5 font-telemetry text-2xl font-semibold text-[#141615]">
          <AnimatedMetricValue value={impact.totalHouseholdCigarettesAvoidedDay} />
        </div>
        <div className="mt-0.5 text-xs text-[#4F5451]">{domain.berkeleyRule}</div>
      </div>
    </div>
  );
}
