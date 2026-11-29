/**
 * @fileoverview Accessible Radix Tabs.Content panels rendering zero-cost home hacks,
 * DIY Rs 1,500 box-fan HEPA instructions, and purifier flush schedules.
 */

import * as Tabs from "@radix-ui/react-tabs";
import type { DomainDictionary } from "../../i18n/domainEn.js";
import type { VentilationWindow } from "../../types/aqi.js";
import type { AiActionPlanResponse } from "../../types/plan.js";

interface IndoorTabPanelsProps {
  domain: DomainDictionary;
  zeroCostList: ReadonlyArray<{ title: string; action: string; impactWhy: string }>;
  diySteps: readonly string[];
  safestVentilation: VentilationWindow;
  plan: AiActionPlanResponse | null;
  defaultTip: string;
}

/** Accessible tabpanels paired with `IndoorHacksSection` via `aria-labelledby`. */
export function IndoorTabPanels({
  domain,
  zeroCostList,
  diySteps,
  safestVentilation,
  plan,
  defaultTip,
}: IndoorTabPanelsProps) {
  return (
    <>
      <Tabs.Content
        id="indoor-panel-zero"
        aria-labelledby="indoor-tab-zero"
        value="zero"
        className="mt-5 grid grid-cols-1 gap-4 sm:gap-5 md:grid-cols-3"
      >
        {zeroCostList.map((hack) => (
          <article key={hack.title} className="recessed-panel p-4 sm:p-5 space-y-2">
            <h3 className="text-sm font-semibold text-[#141615]">{hack.title}</h3>
            <p className="text-xs leading-relaxed text-[#141615]">{hack.action}</p>
            <p className="text-xs text-[#4F5451]">
              <span className="font-semibold text-[#141615]">{domain.impactLabel}: </span>
              {hack.impactWhy}
            </p>
          </article>
        ))}
      </Tabs.Content>

      <Tabs.Content
        id="indoor-panel-diy"
        aria-labelledby="indoor-tab-diy"
        value="diy"
        className="mt-5 recessed-panel p-5 space-y-3"
      >
        <ol className="list-decimal pl-5 space-y-2 text-xs text-[#141615]">
          {diySteps.map((step, idx) => (
            <li key={idx} className="leading-relaxed">
              {step}
            </li>
          ))}
        </ol>
      </Tabs.Content>

      <Tabs.Content
        id="indoor-panel-schedule"
        aria-labelledby="indoor-tab-schedule"
        value="schedule"
        className="mt-5 recessed-panel p-5 space-y-3 text-xs text-[#141615]"
      >
        <p className="font-semibold">
          {domain.nextWindowLabel}: {safestVentilation.startLabelIst} -{" "}
          {safestVentilation.endLabelIst}
        </p>
        <p className="leading-relaxed text-[#4F5451]">
          {plan?.indoorHacks.purifierScheduleTip ?? defaultTip}
        </p>
      </Tabs.Content>
    </>
  );
}
