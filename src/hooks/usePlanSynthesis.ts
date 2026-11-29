/**
 * @fileoverview Custom hook coordinating AI action-plan synthesis, session caching,
 * instant deterministic fallback hydration, and stale-request abort handling.
 */

import { startTransition, useCallback, useRef, useState } from "react";
import { getDictionary } from "../i18n/index.js";
import { STATUS_ANNOUNCER_COPY } from "../i18n/statusAnnouncer.js";
import { PlanServiceError } from "../lib/apiClient.js";
import {
  computeClientProfileHash,
  getCachedSessionPlan,
  setCachedSessionPlan,
} from "../lib/planSessionCache.js";
import type { LiveAqiSnapshot } from "../types/aqi.js";
import type { HouseholdProfile, LocaleCode } from "../types/household.js";
import type { AiActionPlanResponse, DeterministicImpactBundle } from "../types/plan.js";

interface UsePlanSynthesisOptions {
  activeLocaleRef: React.RefObject<LocaleCode>;
  activeCityRef: React.RefObject<string>;
  onImpactComputed: (impact: DeterministicImpactBundle) => void;
  onAnnounce: (msg: string) => void;
}

/**
 * Manages asynchronous `/api/plan` and `/api/plan/translate` workflows while immediately
 * rendering verified deterministic guidance to avoid blocking UI transitions.
 */
export function usePlanSynthesis({
  activeLocaleRef,
  activeCityRef,
  onImpactComputed,
  onAnnounce,
}: UsePlanSynthesisOptions) {
  const [plan, setPlan] = useState<AiActionPlanResponse | null>(null);
  const [generatingPlan, setGeneratingPlan] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const planAbortRef = useRef<AbortController | null>(null);
  const planReqIdRef = useRef(0);
  const planRequestedRef = useRef(false);

  const abortAndClearPlan = useCallback(() => {
    planAbortRef.current?.abort();
    planReqIdRef.current += 1;
    setAiError(null);
    setPlan(null);
  }, []);

  const runPlanSynthesis = useCallback(
    async (
      snap: LiveAqiSnapshot,
      prof: HouseholdProfile,
      loc: LocaleCode,
      translateSource?: AiActionPlanResponse | null
    ) => {
      planRequestedRef.current = true;
      planAbortRef.current?.abort();
      const controller = new AbortController();
      planAbortRef.current = controller;
      const reqId = ++planReqIdRef.current;

      const profileHash = computeClientProfileHash(prof);
      const cached = getCachedSessionPlan(
        snap.cityName,
        snap.latitude,
        snap.longitude,
        profileHash,
        loc
      );
      if (cached && cached.meta?.locale === loc && cached.meta?.cityName === snap.cityName) {
        startTransition(() => setPlan(cached));
        setAiError(null);
        setGeneratingPlan(false);
        onAnnounce(STATUS_ANNOUNCER_COPY[loc].planUpdated(snap.cityName));
        return;
      }

      setGeneratingPlan(true);
      setAiError(null);
      try {
        const [
          { buildDeterministicImpactBundle },
          { buildInstantDeterministicPlan },
          { resolveServerPlan },
        ] = await Promise.all([
          import("../lib/impact/memberVerdictEngine.js"),
          import("../lib/instantBrief.js"),
          import("../lib/planSynthHelper.js"),
        ]);
        if (controller.signal.aborted || reqId !== planReqIdRef.current) return;

        const impactNow = buildDeterministicImpactBundle(snap, prof);
        startTransition(() => {
          onImpactComputed(impactNow);
          setPlan(buildInstantDeterministicPlan(snap, prof, impactNow, loc, profileHash));
        });

        const nextPlan = await resolveServerPlan(
          snap,
          prof,
          loc,
          controller.signal,
          translateSource
        );
        const stale =
          controller.signal.aborted ||
          reqId !== planReqIdRef.current ||
          activeLocaleRef.current !== loc ||
          activeCityRef.current !== snap.cityName;
        if (stale) return;

        setCachedSessionPlan(
          snap.cityName,
          snap.latitude,
          snap.longitude,
          profileHash,
          loc,
          nextPlan
        );
        startTransition(() => setPlan(nextPlan));
        onAnnounce(STATUS_ANNOUNCER_COPY[loc].planUpdated(snap.cityName));
      } catch (err) {
        if (controller.signal.aborted || reqId !== planReqIdRef.current) return;
        setAiError(
          err instanceof PlanServiceError ? err.message : getDictionary(loc).errPlanFallback
        );
      } finally {
        if (reqId === planReqIdRef.current) setGeneratingPlan(false);
      }
    },
    [activeCityRef, activeLocaleRef, onAnnounce, onImpactComputed]
  );

  return {
    plan,
    generatingPlan,
    aiError,
    planRequestedRef,
    planAbortRef,
    runPlanSynthesis,
    abortAndClearPlan,
  };
}
