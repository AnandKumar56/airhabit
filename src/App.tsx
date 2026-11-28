import { lazy, Suspense, useEffect, useState } from "react";
import { ErrorBoundary } from "./components/common/ErrorBoundary";
import { ForecastChartSection } from "./components/forecast/ForecastChartSection";
import { AqiHeroTelemetry } from "./components/hero/AqiHeroTelemetry";
import { LocationPresetBar } from "./components/hero/LocationPresetBar";
import { SkipLink } from "./components/layout/SkipLink";
import { TopBar } from "./components/layout/TopBar";
import { registerToastMount } from "./lib/notifyToast";
import { useAirHabitState } from "./lib/useAirHabitState";
import { useInViewOnce } from "./lib/useInViewOnce";

const LazyToaster = lazy(() => import("sonner").then((m) => ({ default: m.Toaster })));

const LazyFamilyShieldMatrix = lazy(() => import("./components/family/FamilyShieldMatrix"));
const LazyDailyRoutineSection = lazy(() => import("./components/routine/DailyRoutineSection"));
const LazyIndiaCorridorMap = lazy(() => import("./components/routine/IndiaCorridorMap"));
const LazyCommunityBriefCard = lazy(() => import("./components/routine/CommunityBriefCard"));
const LazyIndoorHacksSection = lazy(() => import("./components/indoor/IndoorHacksSection"));

const SHELL_CLS = "mx-auto w-full max-w-[1440px] 2xl:max-w-[1600px] px-3 sm:px-6 lg:px-8 xl:px-10";

function SectionSkeleton({ heightClass }: { heightClass: string }) {
  return (
    <div
      aria-busy="true"
      className={`surface-card ${heightClass} animate-pulse bg-[#EFECE4]/60 p-4 sm:p-6 lg:p-8`}
    />
  );
}

export default function App() {
  const {
    locale, dict, domain, activePresetId, profile, setProfile, coords, snapshot,
    metros, plan, loadingAqi, aqiError, generatingPlan, aiError, deterministicImpact,
    runPlanSynthesis, loadCityAtmosphere, loadIndiaMetros, handleSelectPreset,
    handleSelectCity, handleSelectMetro, handleUseGps, handleLocaleChange,
  } = useAirHabitState();

  const [showToaster, setShowToaster] = useState(false);

  const familyGate = useInViewOnce("120px");
  const routineGate = useInViewOnce("120px");
  const mapGate = useInViewOnce("120px");
  const indoorGate = useInViewOnce("120px");

  useEffect(() => registerToastMount(() => setShowToaster(true)), []);

  useEffect(() => {
    if (snapshot && mapGate.inView) {
      loadIndiaMetros();
    }
  }, [snapshot, mapGate.inView, loadIndiaMetros]);

  return (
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
              <SectionSkeleton heightClass="min-h-[380px]" />
              <SectionSkeleton heightClass="min-h-[420px]" />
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

              <div ref={familyGate.ref} className="min-h-[420px]">
                {familyGate.inView ? (
                  <Suspense fallback={<SectionSkeleton heightClass="min-h-[420px]" />}>
                    <LazyFamilyShieldMatrix
                      dict={dict}
                      domain={domain}
                      profile={profile}
                      onChangeProfile={setProfile}
                      verdicts={deterministicImpact.memberVerdicts}
                      guidance={plan?.memberGuidance}
                    />
                  </Suspense>
                ) : (
                  <SectionSkeleton heightClass="min-h-[420px]" />
                )}
              </div>

              <section
                aria-labelledby="routine-heading"
                className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start"
              >
                <div ref={routineGate.ref} className="lg:col-span-6 xl:col-span-6 min-h-[620px]">
                  {routineGate.inView ? (
                    <Suspense fallback={<SectionSkeleton heightClass="min-h-[620px]" />}>
                      <LazyDailyRoutineSection
                        dict={dict}
                        domain={domain}
                        impact={deterministicImpact}
                        plan={plan}
                        isGeneratingPlan={generatingPlan}
                        aiError={aiError}
                        onRefreshPlan={() => void runPlanSynthesis(snapshot, profile, locale)}
                      />
                    </Suspense>
                  ) : (
                    <SectionSkeleton heightClass="min-h-[620px]" />
                  )}
                </div>

                <div className="lg:col-span-6 xl:col-span-6 flex flex-col gap-6">
                  <div ref={mapGate.ref} className="min-h-[520px]">
                    <ErrorBoundary fallbackTitle={dict.mapUnavailable}>
                      {mapGate.inView ? (
                        <Suspense fallback={<SectionSkeleton heightClass="min-h-[520px]" />}>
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
                        <SectionSkeleton heightClass="min-h-[520px]" />
                      )}
                    </ErrorBoundary>
                  </div>

                  {mapGate.inView ? (
                    <Suspense fallback={<SectionSkeleton heightClass="min-h-[180px]" />}>
                      <LazyCommunityBriefCard
                        dict={dict}
                        domain={domain}
                        snapshot={snapshot}
                        commuteSwap={deterministicImpact.commuteSwap}
                      />
                    </Suspense>
                  ) : (
                    <SectionSkeleton heightClass="min-h-[180px]" />
                  )}
                </div>
              </section>

              <div ref={indoorGate.ref} className="min-h-[420px]">
                {indoorGate.inView ? (
                  <Suspense fallback={<SectionSkeleton heightClass="min-h-[420px]" />}>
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
                ) : (
                  <SectionSkeleton heightClass="min-h-[420px]" />
                )}
              </div>
            </>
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
