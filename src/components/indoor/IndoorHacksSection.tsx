/**
 * @fileoverview Budget-tiered Indian indoor air hacks and room CADR calculator
 * with full WAI-ARIA keyboard tab navigation (`ArrowLeft`, `ArrowRight`, `Home`, `End`).
 */

import { HouseLine } from "@phosphor-icons/react";
import * as Tabs from "@radix-ui/react-tabs";
import { useRef, useState, type KeyboardEvent } from "react";
import type { DomainDictionary } from "../../i18n/domainEn.js";
import type { UiDictionary } from "../../i18n/en.js";
import type { VentilationWindow } from "../../types/aqi.js";
import type { AiActionPlanResponse, HepaSizingSummary } from "../../types/plan.js";
import { CadrCalculatorPanel } from "./CadrCalculatorPanel.js";
import { IndoorTabPanels } from "./IndoorTabPanels.js";

type IndoorTabId = "zero" | "diy" | "schedule";
const TAB_ORDER: readonly IndoorTabId[] = ["zero", "diy", "schedule"];

/** Props accepted by IndoorHacksSection. */
export interface IndoorHacksSectionProps {
  dict: UiDictionary;
  domain: DomainDictionary;
  roomSqFt: number;
  onChangeRoomSqFt: (sqFt: number) => void;
  sizing: HepaSizingSummary;
  safestVentilation: VentilationWindow;
  plan: AiActionPlanResponse | null;
}

/** Accessible tabbed guide for zero-cost hacks, Rs 1,500 DIY HEPA builds, and flush schedules. */
export function IndoorHacksSection({
  dict,
  domain,
  roomSqFt,
  onChangeRoomSqFt,
  sizing,
  safestVentilation,
  plan,
}: IndoorHacksSectionProps) {
  const [activeTab, setActiveTab] = useState<IndoorTabId>("zero");
  const tabButtonRefs = useRef<Partial<Record<IndoorTabId, HTMLButtonElement | null>>>({});

  const zeroCostList = plan?.indoorHacks.zeroCost ?? domain.zeroCostDefaults;
  const diySteps = plan?.indoorHacks.diyHepaSteps ?? domain.diyStepsDefaults;
  const defaultTip = domain.purifierTipTemplate
    .replaceAll("{min}", String(sizing.tadkaClearMinutes))
    .replaceAll("{win}", safestVentilation.startLabelIst);

  const tabs: ReadonlyArray<{ id: IndoorTabId; label: string }> = [
    { id: "zero", label: dict.tabZeroCost },
    { id: "diy", label: dict.tabDiyHepa },
    { id: "schedule", label: dict.tabScheduler },
  ];

  function handleTabKeyDown(e: KeyboardEvent<HTMLButtonElement>, currentId: IndoorTabId) {
    const curIndex = TAB_ORDER.indexOf(currentId);
    let nextId: IndoorTabId | null = null;
    if (e.key === "ArrowRight") nextId = TAB_ORDER[(curIndex + 1) % TAB_ORDER.length] ?? null;
    else if (e.key === "ArrowLeft")
      nextId = TAB_ORDER[(curIndex - 1 + TAB_ORDER.length) % TAB_ORDER.length] ?? null;
    else if (e.key === "Home") nextId = TAB_ORDER[0] ?? null;
    else if (e.key === "End") nextId = TAB_ORDER[TAB_ORDER.length - 1] ?? null;

    if (nextId) {
      e.preventDefault();
      setActiveTab(nextId);
      tabButtonRefs.current[nextId]?.focus();
    }
  }

  return (
    <section
      id="indoor"
      aria-labelledby="indoor-heading"
      className="surface-card p-4 sm:p-6 lg:p-8 space-y-6"
    >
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

      <Tabs.Root value={activeTab} onValueChange={(v) => setActiveTab(v as IndoorTabId)}>
        <Tabs.List
          aria-label={dict.indoorTabsAria}
          className="inline-flex flex-wrap gap-1 rounded-[12px] bg-[#EFECE4] p-1"
        >
          {tabs.map((tab) => {
            const isSelected = activeTab === tab.id;
            return (
              <Tabs.Trigger
                key={tab.id}
                ref={(el) => {
                  tabButtonRefs.current[tab.id] = el;
                }}
                id={`indoor-tab-${tab.id}`}
                value={tab.id}
                aria-controls={`indoor-panel-${tab.id}`}
                tabIndex={isSelected ? 0 : -1}
                onKeyDown={(e) => handleTabKeyDown(e, tab.id)}
                className={`relative rounded-[10px] px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isSelected ? "text-[#141615]" : "text-[#4F5451] hover:text-[#141615]"
                }`}
              >
                {isSelected && (
                  <span className="absolute inset-0 rounded-[10px] bg-[#FFFFFF] shadow-xs transition-opacity duration-150" />
                )}
                <span className="relative z-10">{tab.label}</span>
              </Tabs.Trigger>
            );
          })}
        </Tabs.List>

        <IndoorTabPanels
          domain={domain}
          zeroCostList={zeroCostList}
          diySteps={diySteps}
          safestVentilation={safestVentilation}
          plan={plan}
          defaultTip={defaultTip}
        />
      </Tabs.Root>
    </section>
  );
}

export default IndoorHacksSection;
