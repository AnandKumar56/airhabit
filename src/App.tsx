import { lazy, Suspense, useEffect, useState } from "react";
import { ErrorBoundary } from "./components/common/ErrorBoundary";
import { GatedLazyPanel, SectionSkeleton } from "./components/common/GatedLazyPanel";
import { AqiHeroTelemetry } from "./components/hero/AqiHeroTelemetry";
import { LocationPresetBar } from "./components/hero/LocationPresetBar";
import { SkipLink } from "./components/layout/SkipLink";
import { TopBar } from "./components/layout/TopBar";
import { registerToastMount } from "./lib/notifyToast";
import { useAirHabitState } from "./lib/useAirHabitState";
import { useInViewOnce } from "./lib/useInViewOnce";
import type { LiveAqiSnapshot } from "./types/aqi";

const LazyForecastChartSection = lazy(() => import("./components/forecast/ForecastChartSection"));
const LazyFamilyShieldMatrix = lazy(() => import("./components/family/FamilyShieldMatrix"));
const LazyDailyRoutineSection = lazy(() => import("./components/routine/DailyRoutineSection"));
const LazyIndiaCorridorMap = lazy(() => import("./components/routine/IndiaCorridorMap"));
const LazyCommunityBriefCard = lazy(() => import("./components/routine/CommunityBriefCard"));
const LazyIndoorHacksSection = lazy(() => import("./components/indoor/IndoorHacksSection"));
const LazyToaster = lazy(() => import("sonner").then((m) => ({ default: m.Toaster })));

const SHELL_CLS = "mx-auto w-full max-w-[1440px] 2xl:max-w-[1600px] px-3 sm:px-6 lg:px-8 xl:px-10";

interface AppProps {
  initialAqi?: LiveAqiSnapshot | null;
}

export default function App({ initialAqi = null }: AppProps) {
  const {
    locale, dict, domain, activePresetId, profile, setProfile, coords, snapshot,
    deterministicImpact, metros, plan, loadingAqi, aqiError, generatingPlan, aiError,
    runPlanSynthesis, loadCityAtmosphere, loadIndiaMetros, enableImpactComputation,
    handleSelectPresetById, handleSelectCity, handleSelectMetro, handleUseGps, handleLocaleChange,
  } = useAirHabitState(initialAqi);

  const [showToaster, setShowToaster] = useState(false);

  const forecastGate = useInViewOnce("160px");
  const familyGate = useInViewOnce("160px");
  const routineGate = useInViewOnce("160px");
  const mapGate = useInViewOnce("160px");
  const communityGate = useInViewOnce("160px");
  const indoorGate = useInViewOnce("160px");

  useEffect(() => registerToastMount(() => setShowToaster(true)), []);

  useEffect(() => {
    if (familyGate.inView || routineGate.inView || mapGate.inView || communityGate.inView || indoorGate.inView) {
      enableImpactComputation();
    }
  }, [familyGate.inView, routineGate.inView, mapGate.inView, communityGate.inView, indoorGate.inView, enableImpactComputation]);

  useEffect(() => {
    if (snapshot && routineGate.inView && !plan && !generatingPlan) {
      void runPlanSynthesis(snapshot, profile, locale);
    }
  }, [snapshot, routineGate.inView, plan, generatingPlan, profile, locale, runPlanSynthesis]);

  useEffect(() => {
    if (snapshot && mapGate.inView) loadIndiaMetros();
  }, [snapshot, mapGate.inView, loadIndiaMetros]);

  return (
    <div id="top" className="min-h-screen bg-[#F7F5F0] text-[#141615]">
      <SkipLink label={dict.skipToContent} />
      <TopBar dict={dict} locale={locale} onLocaleChange={handleLocaleChange} accentColor={snapshot?.categoryHex ?? "#1E6B4F"} />

      <ErrorBoundary>
        <main id="main-content" className={`${SHELL_CLS} space-y-6 sm:space-y-8 py-6 sm:py-8`}>
          <LocationPresetBar
            dict={dict} domain={domain} activePresetId={activePresetId}
            onSelectPresetById={handleSelectPresetById} onSelectCity={handleSelectCity}
            onUseGps={handleUseGps} isLoading={loadingAqi}
          />

          <AqiHeroTelemetry
            dict={dict} domain={domain} snapshot={snapshot}
            executiveSummary={plan?.executiveSummary} inversionExplanation={plan?.inversionExplanation}
            isLoading={loadingAqi} errorMessage={aqiError}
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
              <GatedLazyPanel gateRef={forecastGate.ref} ready={forecastGate.inView} heightClass="min-h-[380px]">
                <LazyForecastChartSection
                  dict={dict}
                  domain={domain}
                  hourly={snapshot.hourly48h}
                  safestVentilation={snapshot.safestVentilation}
                  accentColor={snapshot.categoryHex}
                />
              </GatedLazyPanel>

              <GatedLazyPanel gateRef={familyGate.ref} ready={familyGate.inView && Boolean(deterministicImpact)} heightClass="min-h-[420px]">
                {deterministicImpact && (
                  <LazyFamilyShieldMatrix
                    dict={dict} domain={domain} profile={profile} onChangeProfile={setProfile}
                    verdicts={deterministicImpact.memberVerdicts} guidance={plan?.memberGuidance}
                  />
                )}
              </GatedLazyPanel>

              <section aria-labelledby="routine-heading" className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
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
                        onRefreshPlan={() => void runPlanSynthesis(snapshot, profile, locale)}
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
                          onSelectMetro={handleSelectMetro}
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

              <GatedLazyPanel gateRef={indoorGate.ref} ready={indoorGate.inView && Boolean(deterministicImpact)} heightClass="min-h-[420px]">
                {deterministicImpact && (
                  <LazyIndoorHacksSection
                    dict={dict} domain={domain} roomSqFt={profile.roomSqFt}
                    onChangeRoomSqFt={(roomSqFt) => setProfile({ ...profile, roomSqFt })}
                    sizing={deterministicImpact.hepaSizing} safestVentilation={snapshot.safestVentilation} plan={plan}
                  />
                )}
              </GatedLazyPanel>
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
