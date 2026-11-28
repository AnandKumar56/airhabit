import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { getDictionary, getDomainDictionary } from "../i18n/index.js";
import {
  fetchGroundedActionPlan,
  fetchIndiaMetros,
  fetchLiveAqi,
  PlanServiceError,
  translateActionPlan,
  type GeocodeResult,
  type MetroPinReading,
} from "./apiClient.js";
import { requestIndiaGpsLocation, type GeoTarget } from "./gpsResolver.js";
import { buildDeterministicImpactBundle } from "./impact/memberVerdictEngine.js";
import { buildInstantDeterministicPlan } from "./instantBrief.js";
import { computeClientProfileHash, getCachedSessionPlan, setCachedSessionPlan } from "./planSessionCache.js";
import { EVALUATOR_PRESETS } from "./presets/evaluatorPresets.js";
import { ensureRegionalFont } from "./regionalFontLoader.js";
import type { LiveAqiSnapshot } from "../types/aqi.js";
import type { EvaluatorPreset, HouseholdProfile, LocaleCode } from "../types/household.js";
import type { AiActionPlanResponse } from "../types/plan.js";

export function useAirHabitState() {
  const initialPreset = EVALUATOR_PRESETS[0];
  const [locale, setLocale] = useState<LocaleCode>(initialPreset.defaultLocale);
  const [activePresetId, setActivePresetId] = useState<EvaluatorPreset["id"] | null>(initialPreset.id);
  const [profile, setProfile] = useState<HouseholdProfile>(initialPreset.profile);
  const [coords, setCoords] = useState<GeoTarget>({
    lat: initialPreset.latitude,
    lon: initialPreset.longitude,
    city: initialPreset.cityName,
    state: initialPreset.stateName,
  });

  const [snapshot, setSnapshot] = useState<LiveAqiSnapshot | null>(null);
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

  activeLocaleRef.current = locale;
  activeCityRef.current = coords.city;

  const dict = useMemo(() => getDictionary(locale), [locale]);
  const domain = useMemo(() => getDomainDictionary(locale), [locale]);

  useEffect(() => {
    document.documentElement.lang = locale;
    ensureRegionalFont(locale);
  }, [locale]);

  const deterministicImpact = useMemo(() => {
    const safeSnap = snapshot ?? {
      naqi: 120,
      category: "Moderate" as const,
      pollutants: [{ key: "pm25" as const, label: "PM2.5", value: 65, unit: "ug/m3", subIndex: 120 }],
    };
    return buildDeterministicImpactBundle(safeSnap, profile);
  }, [snapshot, profile]);

  const runPlanSynthesis = useCallback(
    async (
      snap: LiveAqiSnapshot,
      prof: HouseholdProfile,
      loc: LocaleCode,
      translateSource?: AiActionPlanResponse | null
    ) => {
      planAbortRef.current?.abort();
      const controller = new AbortController();
      planAbortRef.current = controller;
      const reqId = ++planReqIdRef.current;

      const profileHash = computeClientProfileHash(prof);
      const cached = getCachedSessionPlan(snap.cityName, snap.latitude, snap.longitude, profileHash, loc);
      if (cached && cached.meta?.locale === loc && cached.meta?.cityName === snap.cityName) {
        setPlan(cached);
        setAiError(null);
        setGeneratingPlan(false);
        return;
      }

      const impactNow = buildDeterministicImpactBundle(snap, prof);
      setPlan(buildInstantDeterministicPlan(snap, prof, impactNow, loc, profileHash));
      setGeneratingPlan(true);
      setAiError(null);

      try {
        const nextPlan =
          translateSource &&
          !translateSource.meta?.isInstantDeterministic &&
          translateSource.meta?.cityName === snap.cityName
            ? await translateActionPlan(translateSource, snap, prof, loc, controller.signal)
            : (await fetchGroundedActionPlan(snap, prof, loc, controller.signal)).plan;

        if (
          controller.signal.aborted ||
          reqId !== planReqIdRef.current ||
          activeLocaleRef.current !== loc ||
          activeCityRef.current !== snap.cityName
        ) {
          return;
        }
        setCachedSessionPlan(snap.cityName, snap.latitude, snap.longitude, profileHash, loc, nextPlan);
        setPlan(nextPlan);
      } catch (err) {
        if (controller.signal.aborted || reqId !== planReqIdRef.current) return;
        const msg = err instanceof PlanServiceError ? err.message : getDictionary(loc).errPlanFallback;
        setAiError(msg);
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
        void runPlanSynthesis(live, prof, loc, null);
      } catch (err) {
        if (controller.signal.aborted || reqId !== aqiReqIdRef.current) return;
        setAqiError(err instanceof Error ? err.message : getDictionary(loc).errAqiFallback);
        setLoadingAqi(false);
      }
    },
    [runPlanSynthesis]
  );

  useEffect(() => {
    void loadCityAtmosphere(coords, profile, locale);
    void fetchIndiaMetros().then(setMetros).catch(() => {});
    return () => {
      aqiAbortRef.current?.abort();
      planAbortRef.current?.abort();
    };
    // Initial mount load only
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handleSelectPreset(preset: EvaluatorPreset) {
    setActivePresetId(preset.id);
    setLocale(preset.defaultLocale);
    setProfile(preset.profile);
    const nextCoords = {
      lat: preset.latitude,
      lon: preset.longitude,
      city: preset.cityName,
      state: preset.stateName,
    };
    setCoords(nextCoords);
    toast.success(`${getDomainDictionary(preset.defaultLocale).presetLoadedPrefix}: ${preset.cityName}`);
    void loadCityAtmosphere(nextCoords, preset.profile, preset.defaultLocale);
  }

  function handleSelectCity(city: GeocodeResult) {
    setActivePresetId(null);
    const nextCoords = { lat: city.latitude, lon: city.longitude, city: city.name, state: city.state };
    setCoords(nextCoords);
    void loadCityAtmosphere(nextCoords, profile, locale);
  }

  function handleSelectMetro(metro: MetroPinReading) {
    setActivePresetId(null);
    const nextCoords = { lat: metro.latitude, lon: metro.longitude, city: metro.cityName, state: metro.stateName };
    setCoords(nextCoords);
    void loadCityAtmosphere(nextCoords, profile, locale);
  }

  function handleUseGps() {
    requestIndiaGpsLocation(domain, (nextCoords) => {
      setActivePresetId(null);
      setCoords(nextCoords);
      void loadCityAtmosphere(nextCoords, profile, locale);
    });
  }

  function handleLocaleChange(nextLocale: LocaleCode) {
    if (nextLocale === locale) return;
    setLocale(nextLocale);
    activeLocaleRef.current = nextLocale;
    if (snapshot) {
      void runPlanSynthesis(snapshot, profile, nextLocale, plan);
    }
  }

  return {
    locale, dict, domain, activePresetId, profile, setProfile, coords, snapshot,
    metros, plan, loadingAqi, aqiError, generatingPlan, aiError, deterministicImpact,
    runPlanSynthesis, loadCityAtmosphere, handleSelectPreset, handleSelectCity,
    handleSelectMetro, handleUseGps, handleLocaleChange,
  };
}
