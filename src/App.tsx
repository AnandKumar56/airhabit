import * as Tooltip from "@radix-ui/react-tooltip";
import { MotionConfig } from "motion/react";
import { lazy, Suspense, useEffect } from "react";
import { Toaster } from "sonner";
import { ErrorBoundary } from "./components/common/ErrorBoundary";
import { ForecastChartSection } from "./components/forecast/ForecastChartSection";
import { AqiHeroTelemetry } from "./components/hero/AqiHeroTelemetry";
import { LocationPresetBar } from "./components/hero/LocationPresetBar";
import { SkipLink } from "./components/layout/SkipLink";
import { TopBar } from "./components/layout/TopBar";
import { CommunityBriefCard } from "./components/routine/CommunityBriefCard";
import { DailyRoutineSection } from "./components/routine/DailyRoutineSection";
import { useAirHabitState } from "./lib/useAirHabitState";
import { useInViewOnce } from "./lib/useInViewOnce";

const LazyFamilyShieldMatrix = lazy(() => import("./components/family/FamilyShieldMatrix"));
const LazyIndiaCorridorMap = lazy(() => import("./components/routine/IndiaCorridorMap"));
const LazyIndoorHacksSection = lazy(() => import("./components/indoor/IndoorHacksSection"));

const SHELL_CLS = "mx-auto w-full max-w-[1440px] 2xl:max-w-[1600px] px-3 sm:px-6 lg:px-8 xl:px-10";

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
    loadIndiaMetros,
    handleSelectPreset,
    handleSelectCity,
    handleSelectMetro,
    handleUseGps,
    handleLocaleChange,
  } = useAirHabitState();

  const mapGate = useInViewOnce("250px");

  useEffect(() => {
    if (snapshot && mapGate.inView) {
      loadIndiaMetros();
    }
  }, [snapshot, mapGate.inView, loadIndiaMetros]);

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
            <main id="main-content" className={`${SHELL_CLS} space-y-6 sm:space-y-8 py-6 sm:py-8`}>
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
                <div aria-busy="true" className="space-y-6 sm:space-y-8">
                  <div className="surface-card min-h-[340px] animate-pulse bg-[#EFECE4]/60 p-4 sm:p-6 lg:p-8" />
                  <div className="surface-card min-h-[320px] animate-pulse bg-[#EFECE4]/60 p-4 sm:p-6 lg:p-8" />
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

                  <Suspense
                    fallback={
                      <div aria-busy="true" className="surface-card min-h-[380px] animate-pulse bg-[#EFECE4]/60 p-4 sm:p-6 lg:p-8" />
                    }
                  >
                    <LazyFamilyShieldMatrix
                      dict={dict}
                      domain={domain}
                      profile={profile}
                      onChangeProfile={setProfile}
                      verdicts={deterministicImpact.memberVerdicts}
                      guidance={plan?.memberGuidance}
                    />
                  </Suspense>

                  <section
                    aria-labelledby="routine-heading"
                    className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start"
                  >
                    <div className="lg:col-span-6 xl:col-span-6">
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
                    <div className="lg:col-span-6 xl:col-span-6 flex flex-col gap-6">
                      <div ref={mapGate.ref} className="min-h-[520px]">
                        <ErrorBoundary fallbackTitle={dict.mapUnavailable}>
                          {mapGate.inView ? (
                            <Suspense
                              fallback={
                                <div aria-busy="true" className="surface-card min-h-[520px] animate-pulse bg-[#EFECE4]/60 p-4 sm:p-6" />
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
                          ) : (
                            <div aria-busy="true" className="surface-card min-h-[520px] animate-pulse bg-[#EFECE4]/60 p-4 sm:p-6" />
                          )}
                        </ErrorBoundary>
                      </div>

                      <CommunityBriefCard
                        dict={dict}
                        domain={domain}
                        snapshot={snapshot}
                        commuteSwap={deterministicImpact.commuteSwap}
                      />
                    </div>
                  </section>

                  <Suspense
                    fallback={
                      <div aria-busy="true" className="surface-card min-h-[380px] animate-pulse bg-[#EFECE4]/60 p-4 sm:p-6 lg:p-8" />
                    }
                  >
                    <LazyIndoorHacksSection
                      dict={dict}
                      domain={domain}
                      roomSqFt={profile.roomSqFt}
                      onChangeRoomSqFt={(roomSqFt) => setProfile({ ...profile, roomSqFt })}
                      sizing={deterministicImpact.hepaSizing}
                      safestVentilation={snapshot.safestVentilation}
                      plan={plan}
                    />
                  </Suspense>
                </>
              )}
            </main>
          </ErrorBoundary>

          <footer className="border-t border-[#E2DFD7] py-6 text-xs text-[#4F5451]">
            <div className={`${SHELL_CLS} text-center`}>{dict.footerNote}</div>
          </footer>
          <Toaster position="bottom-right" />
        </div>
      </Tooltip.Provider>
    </MotionConfig>
  );
}
