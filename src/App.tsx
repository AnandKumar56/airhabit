/**
 * @fileoverview Root AirHabit shell orchestrating above-the-fold hero telemetry,
 * accessible live region announcements, and interaction-gated lazy feature panels.
 */

import { lazy, Suspense, useEffect, useState } from "react";
import { ErrorBoundary } from "./components/common/ErrorBoundary.js";
import { SectionSkeleton } from "./components/common/GatedLazyPanel.js";
import { AqiHeroTelemetry } from "./components/hero/AqiHeroTelemetry.js";
import { LocationPresetBar } from "./components/hero/LocationPresetBar.js";
import { BelowFoldSections } from "./components/layout/BelowFoldSections.js";
import { LiveStatusAnnouncer } from "./components/layout/LiveStatusAnnouncer.js";
import { SkipLink } from "./components/layout/SkipLink.js";
import { TopBar } from "./components/layout/TopBar.js";
import { useViewportGates } from "./hooks/useViewportGates.js";
import { registerToastMount } from "./lib/notifyToast.js";
import { useAirHabitState } from "./lib/useAirHabitState.js";
import type { LiveAqiSnapshot } from "./types/aqi.js";

const LazyForecastChartSection = lazy(
  () => import("./components/forecast/ForecastChartSection.js")
);
const LazyFamilyShieldMatrix = lazy(() => import("./components/family/FamilyShieldMatrix.js"));
const LazyDailyRoutineSection = lazy(() => import("./components/routine/DailyRoutineSection.js"));
const LazyIndiaCorridorMap = lazy(() => import("./components/routine/IndiaCorridorMap.js"));
const LazyCommunityBriefCard = lazy(() => import("./components/routine/CommunityBriefCard.js"));
const LazyIndoorHacksSection = lazy(() => import("./components/indoor/IndoorHacksSection.js"));
const LazyToaster = lazy(() => import("sonner").then((m) => ({ default: m.Toaster })));

const SHELL_CLS = "mx-auto w-full max-w-[1440px] 2xl:max-w-[1600px] px-3 sm:px-6 lg:px-8 xl:px-10";

interface AppProps {
  initialAqi?: LiveAqiSnapshot | null;
}

/** Root application component wrapped in an error boundary and landmark regions. */
export default function App({ initialAqi = null }: AppProps) {
  const {
    locale,
    dict,
    domain,
    activePresetId,
    profile,
    setProfile,
    coords,
    snapshot,
    deterministicImpact,
    metros,
    plan,
    loadingAqi,
    aqiError,
    generatingPlan,
    aiError,
    statusAnnouncement,
    runPlanSynthesis,
    loadCityAtmosphere,
    loadIndiaMetros,
    enableImpactComputation,
    handleSelectPresetById,
    handleSelectCity,
    handleSelectMetro,
    handleUseGps,
    handleLocaleChange,
  } = useAirHabitState(initialAqi);

  const [showToaster, setShowToaster] = useState(false);
  const gates = useViewportGates({
    snapshot,
    profile,
    locale,
    plan,
    generatingPlan,
    enableImpactComputation,
    runPlanSynthesis,
    loadIndiaMetros,
  });

  useEffect(() => registerToastMount(() => setShowToaster(true)), []);

  return (
    <div id="top" className="min-h-screen bg-[#F7F5F0] text-[#141615]">
      <SkipLink label={dict.skipToContent} />
      <LiveStatusAnnouncer message={statusAnnouncement} />
      <TopBar
        dict={dict}
        locale={locale}
        onLocaleChange={handleLocaleChange}
        accentColor={snapshot?.categoryHex ?? "#1E6B4F"}
      />

      <ErrorBoundary>
        <main
          id="main-content"
          tabIndex={-1}
          className={`${SHELL_CLS} space-y-6 sm:space-y-8 py-6 sm:py-8`}
        >
          <LocationPresetBar
            dict={dict}
            domain={domain}
            activePresetId={activePresetId}
            onSelectPresetById={handleSelectPresetById}
            onSelectCity={handleSelectCity}
            onUseGps={handleUseGps}
            isLoading={loadingAqi}
          />

          <AqiHeroTelemetry
            dict={dict}
            domain={domain}
            snapshot={snapshot}
            executiveSummary={plan?.executiveSummary}
            inversionExplanation={plan?.inversionExplanation}
            isLoading={loadingAqi}
            errorMessage={aqiError}
            onRetry={() => void loadCityAtmosphere(coords, profile, locale)}
          />

          {!snapshot && !aqiError && (
            <div aria-busy="true" className="space-y-6 sm:space-y-8">
              <SectionSkeleton heightClass="min-h-[380px]" />
              <SectionSkeleton heightClass="min-h-[420px]" />
            </div>
          )}

          {snapshot && (
            <BelowFoldSections
              dict={dict}
              domain={domain}
              snapshot={snapshot}
              profile={profile}
              onChangeProfile={setProfile}
              deterministicImpact={deterministicImpact}
              metros={metros}
              plan={plan}
              generatingPlan={generatingPlan}
              aiError={aiError}
              onRefreshPlan={() => void runPlanSynthesis(snapshot, profile, locale)}
              onSelectMetro={handleSelectMetro}
              gates={gates}
              LazyForecastChartSection={LazyForecastChartSection}
              LazyFamilyShieldMatrix={LazyFamilyShieldMatrix}
              LazyDailyRoutineSection={LazyDailyRoutineSection}
              LazyIndiaCorridorMap={LazyIndiaCorridorMap}
              LazyCommunityBriefCard={LazyCommunityBriefCard}
              LazyIndoorHacksSection={LazyIndoorHacksSection}
            />
          )}
        </main>
      </ErrorBoundary>

      <footer className="border-t border-[#E2DFD7] py-6 text-xs text-[#4F5451]">
        <div className={`${SHELL_CLS} text-center`}>{dict.footerNote}</div>
      </footer>
      {showToaster && (
        <Suspense fallback={null}>
          <LazyToaster position="bottom-right" />
        </Suspense>
      )}
    </div>
  );
}
