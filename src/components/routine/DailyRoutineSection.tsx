import { ArrowsClockwise, Info } from "@phosphor-icons/react";
import * as Tooltip from "@radix-ui/react-tooltip";
import type { DomainDictionary } from "../../i18n/domainEn";
import type { UiDictionary } from "../../i18n/en";
import type { AiActionPlanResponse, DeterministicImpactBundle } from "../../types/plan";
import { AnimatedMetricValue } from "../common/AnimatedMetricValue";

interface DailyRoutineSectionProps {
  dict: UiDictionary;
  domain: DomainDictionary;
  impact: DeterministicImpactBundle;
  plan: AiActionPlanResponse | null;
  isGeneratingPlan: boolean;
  aiError: string | null;
  onRefreshPlan: () => void;
}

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
              <div key={block.slot} className="border-b border-[#EFECE4] pb-4 last:border-b-0 last:pb-0">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="text-sm font-semibold text-[#141615]">{block.headline}</h3>
                  <span className="font-telemetry text-xs text-[#4F5451]">{block.timeRangeIst}</span>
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
