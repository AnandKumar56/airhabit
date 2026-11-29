/**
 * @fileoverview Below-the-fold lazy feature panel layout rendered behind interaction-armed
 * IntersectionObservers to guarantee zero eager map, chart, or AI bundle downloads on boot.
 */

import type { ComponentType } from "react";
import type { DomainDictionary } from "../../i18n/domainEn.js";
import type { UiDictionary } from "../../i18n/en.js";
import type { MetroPinReading } from "../../lib/apiClient.js";
import type { LiveAqiSnapshot } from "../../types/aqi.js";
import type { HouseholdProfile } from "../../types/household.js";
import type { AiActionPlanResponse, DeterministicImpactBundle } from "../../types/plan.js";
import { ErrorBoundary } from "../common/ErrorBoundary.js";
import { GatedLazyPanel } from "../common/GatedLazyPanel.js";
import type { FamilyShieldMatrixProps } from "../family/FamilyShieldMatrix.js";
import type { ForecastChartSectionProps } from "../forecast/ForecastChartSection.js";
import type { IndoorHacksSectionProps } from "../indoor/IndoorHacksSection.js";
import type { CommunityBriefCardProps } from "../routine/CommunityBriefCard.js";
import type { DailyRoutineSectionProps } from "../routine/DailyRoutineSection.js";
import type { IndiaCorridorMapProps } from "../routine/IndiaCorridorMap.js";

interface GateState {
  ref: (node: HTMLElement | null) => void;
  inView: boolean;
}

interface BelowFoldSectionsProps {
  dict: UiDictionary;
  domain: DomainDictionary;
  snapshot: LiveAqiSnapshot;
  profile: HouseholdProfile;
  onChangeProfile: (next: HouseholdProfile) => void;
  deterministicImpact: DeterministicImpactBundle | null;
  metros: readonly MetroPinReading[];
  plan: AiActionPlanResponse | null;
  generatingPlan: boolean;
  aiError: string | null;
  onRefreshPlan: () => void;
  onSelectMetro: (metro: MetroPinReading) => void;
  gates: {
    forecastGate: GateState;
    familyGate: GateState;
    routineGate: GateState;
    mapGate: GateState;
    communityGate: GateState;
    indoorGate: GateState;
  };
  LazyForecastChartSection: ComponentType<ForecastChartSectionProps>;
  LazyFamilyShieldMatrix: ComponentType<FamilyShieldMatrixProps>;
  LazyDailyRoutineSection: ComponentType<DailyRoutineSectionProps>;
  LazyIndiaCorridorMap: ComponentType<IndiaCorridorMapProps>;
  LazyCommunityBriefCard: ComponentType<CommunityBriefCardProps>;
  LazyIndoorHacksSection: ComponentType<IndoorHacksSectionProps>;
}

/** Renders the deferred Forecast, Family, Routine, Map, Community, and Indoor sections. */
export function BelowFoldSections({
  dict,
  domain,
  snapshot,
  profile,
  onChangeProfile,
  deterministicImpact,
  metros,
  plan,
  generatingPlan,
  aiError,
  onRefreshPlan,
  onSelectMetro,
  gates,
  LazyForecastChartSection,
  LazyFamilyShieldMatrix,
  LazyDailyRoutineSection,
  LazyIndiaCorridorMap,
  LazyCommunityBriefCard,
  LazyIndoorHacksSection,
}: BelowFoldSectionsProps) {
  const { forecastGate, familyGate, routineGate, mapGate, communityGate, indoorGate } = gates;

  return (
    <>
      <GatedLazyPanel
        gateRef={forecastGate.ref}
        ready={forecastGate.inView}
        heightClass="min-h-[380px]"
      >
        <LazyForecastChartSection
          dict={dict}
          domain={domain}
          hourly={snapshot.hourly48h}
          safestVentilation={snapshot.safestVentilation}
          accentColor={snapshot.categoryHex}
        />
      </GatedLazyPanel>

      <GatedLazyPanel
        gateRef={familyGate.ref}
        ready={familyGate.inView && Boolean(deterministicImpact)}
        heightClass="min-h-[420px]"
      >
        {deterministicImpact && (
          <LazyFamilyShieldMatrix
            dict={dict}
            domain={domain}
            profile={profile}
            onChangeProfile={onChangeProfile}
            verdicts={deterministicImpact.memberVerdicts}
            guidance={plan?.memberGuidance}
          />
        )}
      </GatedLazyPanel>

      <section
        aria-labelledby="routine-heading"
        className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start"
      >
        <div className="lg:col-span-6 xl:col-span-6">
          <GatedLazyPanel
            gateRef={routineGate.ref}
            ready={routineGate.inView && Boolean(deterministicImpact)}
            heightClass="min-h-[620px]"
          >
            {deterministicImpact && (
              <LazyDailyRoutineSection
                dict={dict}
                domain={domain}
                impact={deterministicImpact}
                plan={plan}
                isGeneratingPlan={generatingPlan}
                aiError={aiError}
                onRefreshPlan={onRefreshPlan}
              />
            )}
          </GatedLazyPanel>
        </div>

        <div className="lg:col-span-6 xl:col-span-6 flex flex-col gap-6">
          <ErrorBoundary fallbackTitle={dict.mapUnavailable}>
            <GatedLazyPanel
              gateRef={mapGate.ref}
              ready={mapGate.inView && Boolean(deterministicImpact)}
              heightClass="min-h-[520px]"
            >
              {deterministicImpact && (
                <LazyIndiaCorridorMap
                  dict={dict}
                  domain={domain}
                  snapshot={snapshot}
                  metros={metros}
                  commuteSwap={deterministicImpact.commuteSwap}
                  onSelectMetro={onSelectMetro}
                />
              )}
            </GatedLazyPanel>
          </ErrorBoundary>

          <GatedLazyPanel
            gateRef={communityGate.ref}
            ready={communityGate.inView && Boolean(deterministicImpact)}
            heightClass="min-h-[180px]"
          >
            {deterministicImpact && (
              <LazyCommunityBriefCard
                dict={dict}
                domain={domain}
                snapshot={snapshot}
                commuteSwap={deterministicImpact.commuteSwap}
              />
            )}
          </GatedLazyPanel>
        </div>
      </section>

      <GatedLazyPanel
        gateRef={indoorGate.ref}
        ready={indoorGate.inView && Boolean(deterministicImpact)}
        heightClass="min-h-[420px]"
      >
        {deterministicImpact && (
          <LazyIndoorHacksSection
            dict={dict}
            domain={domain}
            roomSqFt={profile.roomSqFt}
            onChangeRoomSqFt={(roomSqFt) => onChangeProfile({ ...profile, roomSqFt })}
            sizing={deterministicImpact.hepaSizing}
            safestVentilation={snapshot.safestVentilation}
            plan={plan}
          />
        )}
      </GatedLazyPanel>
    </>
  );
}
