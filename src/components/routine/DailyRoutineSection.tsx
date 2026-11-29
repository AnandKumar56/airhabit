/**
 * @fileoverview Daily routine action card pairing deterministic impact receipts with
 * localized IST schedule blocks synthesized via Gemini or deterministic fallback.
 */

import { ArrowsClockwise } from "@phosphor-icons/react";
import * as Tooltip from "@radix-ui/react-tooltip";
import type { DomainDictionary } from "../../i18n/domainEn.js";
import type { UiDictionary } from "../../i18n/en.js";
import type { AiActionPlanResponse, DeterministicImpactBundle } from "../../types/plan.js";
import { ImpactReceiptRow } from "./ImpactReceiptRow.js";

/** Props accepted by DailyRoutineSection. */
export interface DailyRoutineSectionProps {
  dict: UiDictionary;
  domain: DomainDictionary;
  impact: DeterministicImpactBundle;
  plan: AiActionPlanResponse | null;
  isGeneratingPlan: boolean;
  aiError: string | null;
  onRefreshPlan: () => void;
}

/** Displays personalized daily clean-air routine blocks and quantified savings receipts. */
export function DailyRoutineSection({
  dict,
  domain,
  impact,
  plan,
  isGeneratingPlan,
  aiError,
  onRefreshPlan,
}: DailyRoutineSectionProps) {
  return (
    <Tooltip.Provider delayDuration={200}>
      <div className="surface-card p-4 sm:p-6 lg:p-8 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 id="routine-heading" className="font-display text-2xl text-[#141615]">
              {dict.routineTitle}
            </h2>
            {plan && (
              <p className="mt-1 text-xs text-[#4F5451]">
                {domain.modelLabel}: {plan.modelUsed} / {plan.generatedAtIst}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={onRefreshPlan}
            disabled={isGeneratingPlan}
            className="inline-flex items-center gap-1.5 rounded-[12px] bg-[#141615] px-4 py-2 text-xs font-semibold text-[#FFFFFF] hover:bg-[#2A2D2B] disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowsClockwise
              size={15}
              weight="regular"
              className={isGeneratingPlan ? "animate-spin" : ""}
              aria-hidden="true"
            />
            <span>{isGeneratingPlan ? dict.refreshingAi : dict.refreshAiBtn}</span>
          </button>
        </div>

        <ImpactReceiptRow dict={dict} domain={domain} impact={impact} />

        {aiError && (
          <div role="status" className="recessed-panel p-4 text-xs text-[#991B1B]">
            {dict.aiDegradedNotice} ({aiError})
          </div>
        )}

        {isGeneratingPlan && !plan ? (
          <div aria-busy="true" className="space-y-3">
            <div className="h-20 animate-pulse rounded-[12px] bg-[#EFECE4]" />
            <div className="h-20 animate-pulse rounded-[12px] bg-[#EFECE4]" />
          </div>
        ) : (
          plan && (
            <div className="space-y-4">
              {plan.routineBlocks.map((block) => (
                <div
                  key={block.slot}
                  className="border-b border-[#EFECE4] pb-4 last:border-b-0 last:pb-0"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="text-sm font-semibold text-[#141615]">{block.headline}</h3>
                    <span className="font-telemetry text-xs text-[#4F5451]">
                      {block.timeRangeIst}
                    </span>
                  </div>
                  <ul className="mt-2 list-disc pl-5 space-y-1 text-xs text-[#141615]">
                    {block.steps.map((step, idx) => (
                      <li key={idx}>{step}</li>
                    ))}
                  </ul>
                  <p className="mt-2 text-xs text-[#4F5451]">
                    <span className="font-semibold text-[#141615]">{domain.whyLabel}: </span>
                    {block.whyItMatters}
                  </p>
                </div>
              ))}
              <p className="recessed-panel p-4 text-xs leading-relaxed text-[#141615]">
                <span className="font-semibold">{domain.commuteImpactLabel}: </span>
                {plan.sustainableSwapJustification}
              </p>
            </div>
          )
        )}
      </div>
    </Tooltip.Provider>
  );
}

export default DailyRoutineSection;
