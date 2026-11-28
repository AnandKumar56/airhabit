import { startTransition, useCallback, useEffect, useRef, useState } from "react";
import { getDictionary, getDomainDictionary, loadLocaleBundle } from "../i18n/index.js";
import {
  fetchIndiaMetros,
  fetchLiveAqi,
  PlanServiceError,
  type GeocodeResult,
  type MetroPinReading,
} from "./apiClient.js";
import type { GeoTarget } from "./gpsResolver.js";
import { notifyToast } from "./notifyToast.js";
import { computeClientProfileHash, getCachedSessionPlan, setCachedSessionPlan } from "./planSessionCache.js";
import { cancelIdleTask, scheduleIdleTask } from "./idleScheduler.js";
import { EVALUATOR_PRESETS } from "./presets/evaluatorPresets.js";
import { ensureRegionalFont } from "./regionalFontLoader.js";
import type { LiveAqiSnapshot } from "../types/aqi.js";
import type { EvaluatorPreset, HouseholdProfile, LocaleCode } from "../types/household.js";
import type { AiActionPlanResponse, DeterministicImpactBundle } from "../types/plan.js";

export function useAirHabitState() {
  const initialPreset = EVALUATOR_PRESETS[0];
  const [locale, setLocale] = useState<LocaleCode>(initialPreset.defaultLocale);
  const [bundle, setBundle] = useState(() => ({
    dict: getDictionary(initialPreset.defaultLocale),
    domain: getDomainDictionary(initialPreset.defaultLocale),
  }));
  const [activePresetId, setActivePresetId] = useState<EvaluatorPreset["id"] | null>(initialPreset.id);
  const [profile, setProfile] = useState<HouseholdProfile>(initialPreset.profile);
  const [coords, setCoords] = useState<GeoTarget>({
    lat: initialPreset.latitude, lon: initialPreset.longitude,
    city: initialPreset.cityName, state: initialPreset.stateName,
  });

  const [snapshot, setSnapshot] = useState<LiveAqiSnapshot | null>(null);
  const [deterministicImpact, setDeterministicImpact] = useState<DeterministicImpactBundle | null>(null);
  const [metros, setMetros] = useState<MetroPinReading[]>([]);
  const [plan, setPlan] = useState<AiActionPlanResponse | null>(null);
  const [loadingAqi, setLoadingAqi] = useState(true);
  const [aqiError, setAqiError] = useState<string | null>(null);
  const [generatingPlan, setGeneratingPlan] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const aqiAbortRef = useRef<AbortController | null>(null);
  const planAbortRef = useRef<AbortController | null>(null);
  const aqiReqIdRef = useRef(0);
  const planReqIdRef = useRef(0);
  const activeLocaleRef = useRef(locale);
  const activeCityRef = useRef(coords.city);
  const metrosLoadedRef = useRef(false);

  activeLocaleRef.current = locale;
  activeCityRef.current = coords.city;

  useEffect(() => {
    document.documentElement.lang = locale;
    ensureRegionalFont(locale);
  }, [locale]);

  useEffect(() => {
    if (!snapshot) return;
    let cancelled = false;
    const handle = scheduleIdleTask(() => {
      void import("./impact/memberVerdictEngine.js").then(({ buildDeterministicImpactBundle }) => {
        if (cancelled) return;
        const nextImpact = buildDeterministicImpactBundle(snapshot, profile);
        startTransition(() => setDeterministicImpact(nextImpact));
      });
    });
    return () => { cancelled = true; cancelIdleTask(handle); };
  }, [snapshot, profile]);

  const runPlanSynthesis = useCallback(
    async (
      snap: LiveAqiSnapshot, prof: HouseholdProfile, loc: LocaleCode,
      translateSource?: AiActionPlanResponse | null
    ) => {
      planAbortRef.current?.abort();
      const controller = new AbortController();
      planAbortRef.current = controller;
      const reqId = ++planReqIdRef.current;

      const profileHash = computeClientProfileHash(prof);
      const cached = getCachedSessionPlan(snap.cityName, snap.latitude, snap.longitude, profileHash, loc);
      if (cached && cached.meta?.locale === loc && cached.meta?.cityName === snap.cityName) {
        startTransition(() => setPlan(cached));
        setAiError(null);
        setGeneratingPlan(false);
        return;
      }

      setGeneratingPlan(true);
      setAiError(null);
      try {
        const [{ buildDeterministicImpactBundle }, { buildInstantDeterministicPlan }, { resolveServerPlan }] =
          await Promise.all([
            import("./impact/memberVerdictEngine.js"),
            import("./instantBrief.js"),
            import("./planSynthHelper.js"),
          ]);
        if (controller.signal.aborted || reqId !== planReqIdRef.current) return;
        const impactNow = buildDeterministicImpactBundle(snap, prof);
        startTransition(() => {
          setDeterministicImpact(impactNow);
          setPlan(buildInstantDeterministicPlan(snap, prof, impactNow, loc, profileHash));
        });

        const nextPlan = await resolveServerPlan(snap, prof, loc, controller.signal, translateSource);
        const stale = controller.signal.aborted || reqId !== planReqIdRef.current ||
          activeLocaleRef.current !== loc || activeCityRef.current !== snap.cityName;
        if (stale) return;
        setCachedSessionPlan(snap.cityName, snap.latitude, snap.longitude, profileHash, loc, nextPlan);
        startTransition(() => setPlan(nextPlan));
      } catch (err) {
        if (controller.signal.aborted || reqId !== planReqIdRef.current) return;
        setAiError(err instanceof PlanServiceError ? err.message : getDictionary(loc).errPlanFallback);
      } finally {
        if (reqId === planReqIdRef.current) setGeneratingPlan(false);
      }
    },
    []
  );

  const loadCityAtmosphere = useCallback(
    async (target: GeoTarget, prof: HouseholdProfile, loc: LocaleCode) => {
      aqiAbortRef.current?.abort();
      planAbortRef.current?.abort();
      const controller = new AbortController();
      aqiAbortRef.current = controller;
      const reqId = ++aqiReqIdRef.current;
      planReqIdRef.current += 1;
      activeCityRef.current = target.city;
      activeLocaleRef.current = loc;
      setLoadingAqi(true);
      setAqiError(null);
      setAiError(null);
      setPlan(null);

      try {
        const live = await fetchLiveAqi(target, controller.signal);
        if (controller.signal.aborted || reqId !== aqiReqIdRef.current) return;
        setSnapshot(live);
        setLoadingAqi(false);
        scheduleIdleTask(() => {
          if (reqId === aqiReqIdRef.current) void runPlanSynthesis(live, prof, loc, null);
        });
      } catch (err) {
        if (controller.signal.aborted || reqId !== aqiReqIdRef.current) return;
        setAqiError(err instanceof Error ? err.message : getDictionary(loc).errAqiFallback);
        setLoadingAqi(false);
      }
    },
    [runPlanSynthesis]
  );

  const loadIndiaMetros = useCallback(() => {
    if (metrosLoadedRef.current) return;
    metrosLoadedRef.current = true;
    void fetchIndiaMetros().then(setMetros).catch(() => { metrosLoadedRef.current = false; });
  }, []);

  useEffect(() => {
    void loadCityAtmosphere(coords, profile, locale);
    return () => { aqiAbortRef.current?.abort(); planAbortRef.current?.abort(); };
    // Initial mount load only
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function applyLocaleState(nextLocale: LocaleCode): Promise<boolean> {
    activeLocaleRef.current = nextLocale;
    await loadLocaleBundle(nextLocale);
    if (activeLocaleRef.current !== nextLocale) return false;
    setBundle({ dict: getDictionary(nextLocale), domain: getDomainDictionary(nextLocale) });
    setLocale(nextLocale);
    return true;
  }

  async function handleSelectPresetById(presetId: EvaluatorPreset["id"]) {
    const preset = EVALUATOR_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setActivePresetId(preset.id);
    if (!(await applyLocaleState(preset.defaultLocale))) return;
    setProfile(preset.profile);
    const nextCoords = { lat: preset.latitude, lon: preset.longitude, city: preset.cityName, state: preset.stateName };
    setCoords(nextCoords);
    notifyToast("success", `${getDomainDictionary(preset.defaultLocale).presetLoadedPrefix}: ${preset.cityName}`);
    void loadCityAtmosphere(nextCoords, preset.profile, preset.defaultLocale);
  }

  function selectCoords(target: GeoTarget) {
    setActivePresetId(null);
    setCoords(target);
    void loadCityAtmosphere(target, profile, locale);
  }

  return {
    locale, dict: bundle.dict, domain: bundle.domain, activePresetId, profile, setProfile,
    coords, snapshot, deterministicImpact, metros, plan, loadingAqi, aqiError,
    generatingPlan, aiError, runPlanSynthesis, loadCityAtmosphere, loadIndiaMetros,
    handleSelectPresetById,
    handleSelectCity: (city: GeocodeResult) =>
      selectCoords({ lat: city.latitude, lon: city.longitude, city: city.name, state: city.state }),
    handleSelectMetro: (metro: MetroPinReading) =>
      selectCoords({ lat: metro.latitude, lon: metro.longitude, city: metro.cityName, state: metro.stateName }),
    handleUseGps: () =>
      void import("./gpsResolver.js").then(({ requestIndiaGpsLocation }) =>
        requestIndiaGpsLocation(bundle.domain, selectCoords)
      ),
    handleLocaleChange: async (nextLocale: LocaleCode) => {
      if (nextLocale !== locale && (await applyLocaleState(nextLocale)) && snapshot) {
        void runPlanSynthesis(snapshot, profile, nextLocale, plan);
      }
    },
  };
}
