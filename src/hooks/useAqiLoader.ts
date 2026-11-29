/**
 * @fileoverview Custom hook managing live city AQI telemetry loading, initial
 * prefetch hydration, metro pin loading, and abort synchronization.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { getDictionary, getDomainDictionary } from "../i18n/index.js";
import { STATUS_ANNOUNCER_COPY } from "../i18n/statusAnnouncer.js";
import { fetchIndiaMetros, fetchLiveAqi, type MetroPinReading } from "../lib/apiClient.js";
import type { GeoTarget } from "../lib/gpsResolver.js";
import { getInFlightInitialAqi } from "../lib/initialAqiPrefetch.js";
import type { LiveAqiSnapshot } from "../types/aqi.js";
import type { HouseholdProfile, LocaleCode } from "../types/household.js";

interface UseAqiLoaderOptions {
  initialAqi: LiveAqiSnapshot | null;
  coords: GeoTarget;
  profile: HouseholdProfile;
  locale: LocaleCode;
  activeCityRef: React.RefObject<string>;
  activeLocaleRef: React.RefObject<LocaleCode>;
  planRequestedRef: React.RefObject<boolean>;
  abortAndClearPlan: () => void;
  runPlanSynthesis: (
    snap: LiveAqiSnapshot,
    prof: HouseholdProfile,
    loc: LocaleCode,
    translateSource?: null
  ) => Promise<void>;
  onAnnounce: (msg: string) => void;
}

/** Fetches and caches live telemetry snapshots and India metro corridor pins. */
export function useAqiLoader({
  initialAqi,
  coords,
  profile,
  locale,
  activeCityRef,
  activeLocaleRef,
  planRequestedRef,
  abortAndClearPlan,
  runPlanSynthesis,
  onAnnounce,
}: UseAqiLoaderOptions) {
  const [snapshot, setSnapshot] = useState<LiveAqiSnapshot | null>(initialAqi);
  const [metros, setMetros] = useState<MetroPinReading[]>([]);
  const [loadingAqi, setLoadingAqi] = useState(!initialAqi);
  const [aqiError, setAqiError] = useState<string | null>(null);

  const aqiAbortRef = useRef<AbortController | null>(null);
  const aqiReqIdRef = useRef(0);
  const metrosLoadedRef = useRef(false);
  const initialBootRef = useRef({ coords, profile, locale, hasInitial: Boolean(initialAqi) });

  const loadCityAtmosphere = useCallback(
    async (target: GeoTarget, prof: HouseholdProfile, loc: LocaleCode, announce = true) => {
      aqiAbortRef.current?.abort();
      abortAndClearPlan();
      const controller = new AbortController();
      aqiAbortRef.current = controller;
      const reqId = ++aqiReqIdRef.current;
      activeCityRef.current = target.city;
      activeLocaleRef.current = loc;
      setLoadingAqi(true);
      setAqiError(null);

      try {
        const live = await fetchLiveAqi(target, controller.signal);
        if (controller.signal.aborted || reqId !== aqiReqIdRef.current) return;
        setSnapshot(live);
        setLoadingAqi(false);
        if (announce) {
          const catText = getDomainDictionary(loc).categories[live.category] ?? live.category;
          onAnnounce(STATUS_ANNOUNCER_COPY[loc].cityLoaded(live.cityName, live.naqi, catText));
        }
        if (planRequestedRef.current) void runPlanSynthesis(live, prof, loc, null);
      } catch (err) {
        if (controller.signal.aborted || reqId !== aqiReqIdRef.current) return;
        setAqiError(err instanceof Error ? err.message : getDictionary(loc).errAqiFallback);
        setLoadingAqi(false);
      }
    },
    [
      abortAndClearPlan,
      activeCityRef,
      activeLocaleRef,
      onAnnounce,
      planRequestedRef,
      runPlanSynthesis,
    ]
  );

  const loadIndiaMetros = useCallback(() => {
    if (metrosLoadedRef.current) return;
    metrosLoadedRef.current = true;
    void fetchIndiaMetros()
      .then(setMetros)
      .catch(() => {
        metrosLoadedRef.current = false;
      });
  }, []);

  useEffect(() => {
    const boot = initialBootRef.current;
    if (boot.hasInitial) return;
    const inflight = getInFlightInitialAqi();
    if (inflight) {
      let cancelled = false;
      void inflight.then((live) => {
        if (cancelled) return;
        if (live) {
          setSnapshot(live);
          setLoadingAqi(false);
        } else {
          void loadCityAtmosphere(boot.coords, boot.profile, boot.locale, false);
        }
      });
      return () => {
        cancelled = true;
      };
    }
    void loadCityAtmosphere(boot.coords, boot.profile, boot.locale, false);
    const refs = { aqiAbortRef };
    return () => {
      refs.aqiAbortRef.current?.abort();
    };
  }, [loadCityAtmosphere]);

  return { snapshot, metros, loadingAqi, aqiError, loadCityAtmosphere, loadIndiaMetros };
}
