import { HouseLine } from "@phosphor-icons/react";
import * as Tabs from "@radix-ui/react-tabs";
import { motion } from "motion/react";
import { useState } from "react";
import type { DomainDictionary } from "../../i18n/domainEn";
import type { UiDictionary } from "../../i18n/en";
import type { VentilationWindow } from "../../types/aqi";
import type { AiActionPlanResponse, HepaSizingSummary } from "../../types/plan";
import { CadrCalculatorPanel } from "./CadrCalculatorPanel";

interface IndoorHacksSectionProps {
  dict: UiDictionary;
  domain: DomainDictionary;
  roomSqFt: number;
  onChangeRoomSqFt: (sqFt: number) => void;
  sizing: HepaSizingSummary;
  safestVentilation: VentilationWindow;
  plan: AiActionPlanResponse | null;
}

export function IndoorHacksSection({
  dict,
  domain,
  roomSqFt,
  onChangeRoomSqFt,
  sizing,
  safestVentilation,
  plan,
}: IndoorHacksSectionProps) {
  const [activeTab, setActiveTab] = useState<"zero" | "diy" | "schedule">("zero");
  const zeroCostList = plan?.indoorHacks.zeroCost ?? domain.zeroCostDefaults;
  const diySteps = plan?.indoorHacks.diyHepaSteps ?? domain.diyStepsDefaults;
  const defaultTip = domain.purifierTipTemplate
    .replaceAll("{min}", String(sizing.tadkaClearMinutes))
    .replaceAll("{win}", safestVentilation.startLabelIst);

  return (
    <section id="indoor" aria-labelledby="indoor-heading" className="surface-card p-4 sm:p-6 lg:p-8 space-y-6">
      <div className="flex items-center gap-2.5">
        <HouseLine size={22} weight="duotone" className="text-[#141615]" aria-hidden="true" />
        <h2 id="indoor-heading" className="font-display text-2xl text-[#141615]">
          {dict.indoorTitle}
        </h2>
      </div>

      <CadrCalculatorPanel
        dict={dict}
        domain={domain}
        roomSqFt={roomSqFt}
        onChangeRoomSqFt={onChangeRoomSqFt}
        sizing={sizing}
      />

      <Tabs.Root value={activeTab} onValueChange={(v) => setActiveTab(v as "zero" | "diy" | "schedule")}>
        <Tabs.List
          aria-label={dict.indoorTabsAria}
          className="inline-flex flex-wrap gap-1 rounded-[12px] bg-[#EFECE4] p-1"
        >
          {(
            [
              { id: "zero", label: dict.tabZeroCost },
              { id: "diy", label: dict.tabDiyHepa },
              { id: "schedule", label: dict.tabScheduler },
            ] as const
          ).map((tab) => {
            const isSelected = activeTab === tab.id;
            return (
              <Tabs.Trigger
                key={tab.id}
                value={tab.id}
                className={`relative rounded-[10px] px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isSelected ? "text-[#141615]" : "text-[#4F5451] hover:text-[#141615]"
                }`}
              >
                {isSelected && (
                  <motion.span
                    layoutId="active-indoor-tab"
                    transition={{ type: "spring", stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-[10px] bg-[#FFFFFF] shadow-xs"
                  />
                )}
                <span className="relative z-10">{tab.label}</span>
              </Tabs.Trigger>
            );
          })}
        </Tabs.List>

        <Tabs.Content value="zero" className="mt-5 grid grid-cols-1 gap-4 sm:gap-5 md:grid-cols-3">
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

        <Tabs.Content value="diy" className="mt-5 recessed-panel p-5 space-y-3">
          <ol className="list-decimal pl-5 space-y-2 text-xs text-[#141615]">
            {diySteps.map((step, idx) => (
              <li key={idx} className="leading-relaxed">
                {step}
              </li>
            ))}
          </ol>
        </Tabs.Content>

        <Tabs.Content value="schedule" className="mt-5 recessed-panel p-5 space-y-3 text-xs text-[#141615]">
          <p className="font-semibold">
            {domain.nextWindowLabel}: {safestVentilation.startLabelIst} - {safestVentilation.endLabelIst}
          </p>
          <p className="leading-relaxed text-[#4F5451]">
            {plan?.indoorHacks.purifierScheduleTip ?? defaultTip}
          </p>
        </Tabs.Content>
      </Tabs.Root>
    </section>
  );
}

export default IndoorHacksSection;
