import * as Tooltip from "@radix-ui/react-tooltip";
import { MotionConfig } from "motion/react";
import { lazy, Suspense } from "react";
import { Toaster } from "sonner";
import { ErrorBoundary } from "./components/common/ErrorBoundary";
import { FamilyShieldMatrix } from "./components/family/FamilyShieldMatrix";
import { ForecastChartSection } from "./components/forecast/ForecastChartSection";
import { AqiHeroTelemetry } from "./components/hero/AqiHeroTelemetry";
import { LocationPresetBar } from "./components/hero/LocationPresetBar";
import { IndoorHacksSection } from "./components/indoor/IndoorHacksSection";
import { SkipLink } from "./components/layout/SkipLink";
import { TopBar } from "./components/layout/TopBar";
import { CommunityBriefCard } from "./components/routine/CommunityBriefCard";
import { DailyRoutineSection } from "./components/routine/DailyRoutineSection";
import { useAirHabitState } from "./lib/useAirHabitState";

const LazyIndiaCorridorMap = lazy(() => import("./components/routine/IndiaCorridorMap"));

export default function App() {
  const {
    locale,
    dict,
    domain,
    activePresetId,
    profile,
    setProfile,
    coords,
    snapshot,
    metros,
    plan,
    loadingAqi,
    aqiError,
    generatingPlan,
    aiError,
    deterministicImpact,
    runPlanSynthesis,
    loadCityAtmosphere,
    handleSelectPreset,
    handleSelectCity,
    handleSelectMetro,
    handleUseGps,
    handleLocaleChange,
  } = useAirHabitState();

  return (
    <MotionConfig reducedMotion="user">
      <Tooltip.Provider delayDuration={200}>
        <div id="top" className="min-h-screen bg-[#F7F5F0] text-[#141615]">
          <SkipLink label={dict.skipToContent} />
          <TopBar
            dict={dict}
            locale={locale}
            onLocaleChange={handleLocaleChange}
            accentColor={snapshot?.categoryHex ?? "#1E6B4F"}
          />

          <ErrorBoundary>
            <main id="main-content" className="mx-auto max-w-[1200px] space-y-8 px-4 py-8 sm:px-6">
              <LocationPresetBar
                dict={dict}
                domain={domain}
                activePresetId={activePresetId}
                onSelectPreset={handleSelectPreset}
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
                <div aria-busy="true" className="space-y-8">
                  <div className="surface-card min-h-[340px] animate-pulse bg-[#EFECE4]/60 p-6 sm:p-8" />
                  <div className="surface-card min-h-[320px] animate-pulse bg-[#EFECE4]/60 p-6 sm:p-8" />
                </div>
              )}

              {snapshot && (
                <>
                  <ForecastChartSection
                    dict={dict}
                    domain={domain}
                    hourly={snapshot.hourly48h}
                    safestVentilation={snapshot.safestVentilation}
                    accentColor={snapshot.categoryHex}
                  />

                  <FamilyShieldMatrix
                    dict={dict}
                    domain={domain}
                    profile={profile}
                    onChangeProfile={setProfile}
                    verdicts={deterministicImpact.memberVerdicts}
                    guidance={plan?.memberGuidance}
                  />

                  <section
                    aria-labelledby="routine-heading"
                    className="grid grid-cols-1 gap-8 lg:grid-cols-12 items-stretch"
                  >
                    <div className="lg:col-span-7">
                      <DailyRoutineSection
                        dict={dict}
                        domain={domain}
                        impact={deterministicImpact}
                        plan={plan}
                        isGeneratingPlan={generatingPlan}
                        aiError={aiError}
                        onRefreshPlan={() => void runPlanSynthesis(snapshot, profile, locale)}
                      />
                    </div>
                    <div className="lg:col-span-5">
                      <ErrorBoundary fallbackTitle={dict.mapUnavailable}>
                        <Suspense
                          fallback={
                            <div aria-busy="true" className="surface-card h-96 animate-pulse bg-[#EFECE4]" />
                          }
                        >
                          <LazyIndiaCorridorMap
                            dict={dict}
                            domain={domain}
                            snapshot={snapshot}
                            metros={metros}
                            commuteSwap={deterministicImpact.commuteSwap}
                            onSelectMetro={handleSelectMetro}
                          />
                        </Suspense>
                      </ErrorBoundary>
                    </div>
                  </section>

                  <CommunityBriefCard
                    dict={dict}
                    domain={domain}
                    snapshot={snapshot}
                    commuteSwap={deterministicImpact.commuteSwap}
                  />

                  <IndoorHacksSection
                    dict={dict}
                    domain={domain}
                    roomSqFt={profile.roomSqFt}
                    onChangeRoomSqFt={(roomSqFt) => setProfile({ ...profile, roomSqFt })}
                    sizing={deterministicImpact.hepaSizing}
                    safestVentilation={snapshot.safestVentilation}
                    plan={plan}
                  />
                </>
              )}
            </main>
          </ErrorBoundary>

          <footer className="border-t border-[#E2DFD7] py-6 text-center text-xs text-[#4F5451]">
            {dict.footerNote}
          </footer>
          <Toaster position="bottom-right" />
        </div>
      </Tooltip.Provider>
    </MotionConfig>
  );
}
