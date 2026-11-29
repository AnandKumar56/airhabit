/**
 * @fileoverview Custom hook coordinating intersection gates for below-the-fold lazy panels
 * and triggering deferred impact/plan/map computations strictly on viewport reveal.
 */

import { useEffect } from "react";
import { useInViewOnce } from "../lib/useInViewOnce.js";
import type { LiveAqiSnapshot } from "../types/aqi.js";
import type { HouseholdProfile, LocaleCode } from "../types/household.js";
import type { AiActionPlanResponse } from "../types/plan.js";

interface UseViewportGatesOptions {
  snapshot: LiveAqiSnapshot | null;
  profile: HouseholdProfile;
  locale: LocaleCode;
  plan: AiActionPlanResponse | null;
  generatingPlan: boolean;
  enableImpactComputation: () => void;
  runPlanSynthesis: (
    snap: LiveAqiSnapshot,
    prof: HouseholdProfile,
    loc: LocaleCode
  ) => Promise<void>;
  loadIndiaMetros: () => void;
}

/**
 * Manages interaction-armed visibility gates for deferred sections while keeping
 * initial hero hydration free of non-critical network or bundle downloads.
 */
export function useViewportGates({
  snapshot,
  profile,
  locale,
  plan,
  generatingPlan,
  enableImpactComputation,
  runPlanSynthesis,
  loadIndiaMetros,
}: UseViewportGatesOptions) {
  const forecastGate = useInViewOnce("160px");
  const familyGate = useInViewOnce("160px");
  const routineGate = useInViewOnce("160px");
  const mapGate = useInViewOnce("160px");
  const communityGate = useInViewOnce("160px");
  const indoorGate = useInViewOnce("160px");

  useEffect(() => {
    if (
      familyGate.inView ||
      routineGate.inView ||
      mapGate.inView ||
      communityGate.inView ||
      indoorGate.inView
    ) {
      enableImpactComputation();
    }
  }, [
    familyGate.inView,
    routineGate.inView,
    mapGate.inView,
    communityGate.inView,
    indoorGate.inView,
    enableImpactComputation,
  ]);

  useEffect(() => {
    if (snapshot && routineGate.inView && !plan && !generatingPlan) {
      void runPlanSynthesis(snapshot, profile, locale);
    }
  }, [snapshot, routineGate.inView, plan, generatingPlan, profile, locale, runPlanSynthesis]);

  useEffect(() => {
    if (snapshot && mapGate.inView) {
      loadIndiaMetros();
    }
  }, [snapshot, mapGate.inView, loadIndiaMetros]);

  return {
    forecastGate,
    familyGate,
    routineGate,
    mapGate,
    communityGate,
    indoorGate,
  };
}
