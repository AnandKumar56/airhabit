/**
 * @fileoverview Root AirHabit application state hook orchestrating live telemetry,
 * localization (`<html lang>`), accessibility announcements, presets, and search.
 */

import { startTransition, useCallback, useEffect, useRef, useState } from "react";
import { useAqiLoader } from "../hooks/useAqiLoader.js";
import { usePlanSynthesis } from "../hooks/usePlanSynthesis.js";
import { getDictionary, getDomainDictionary, loadLocaleBundle } from "../i18n/index.js";
import { STATUS_ANNOUNCER_COPY } from "../i18n/statusAnnouncer.js";
import type { GeoTarget } from "../lib/gpsResolver.js";
import type { GeocodeResult, MetroPinReading } from "./apiClient.js";
import { notifyToast } from "./notifyToast.js";
import { EVALUATOR_PRESETS } from "./presets/evaluatorPresets.js";
import { ensureRegionalFont } from "./regionalFontLoader.js";
import type { LiveAqiSnapshot } from "../types/aqi.js";
import type { EvaluatorPreset, HouseholdProfile, LocaleCode } from "../types/household.js";
import type { DeterministicImpactBundle } from "../types/plan.js";

/** Central state coordinator hook mounted in `<App />`. */
export function useAirHabitState(initialAqi: LiveAqiSnapshot | null = null) {
  const initialPreset = EVALUATOR_PRESETS[0];
  const [locale, setLocale] = useState<LocaleCode>(initialPreset.defaultLocale);
  const [bundle, setBundle] = useState(() => ({
    dict: getDictionary(initialPreset.defaultLocale),
    domain: getDomainDictionary(initialPreset.defaultLocale),
  }));
  const [activePresetId, setActivePresetId] = useState<EvaluatorPreset["id"] | null>(
    initialPreset.id
  );
  const [profile, setProfile] = useState<HouseholdProfile>(initialPreset.profile);
  const [coords, setCoords] = useState<GeoTarget>({
    lat: initialPreset.latitude,
    lon: initialPreset.longitude,
    city: initialPreset.cityName,
    state: initialPreset.stateName,
  });
  const [deterministicImpact, setDeterministicImpact] = useState<DeterministicImpactBundle | null>(
    null
  );
  const [impactEnabled, setImpactEnabled] = useState(false);
  const [statusAnnouncement, setStatusAnnouncement] = useState("");

  const activeLocaleRef = useRef(locale);
  const activeCityRef = useRef(coords.city);
  activeLocaleRef.current = locale;
  activeCityRef.current = coords.city;

  const { plan, generatingPlan, aiError, planRequestedRef, runPlanSynthesis, abortAndClearPlan } =
    usePlanSynthesis({
      activeLocaleRef,
      activeCityRef,
      onImpactComputed: setDeterministicImpact,
      onAnnounce: setStatusAnnouncement,
    });

  const { snapshot, metros, loadingAqi, aqiError, loadCityAtmosphere, loadIndiaMetros } =
    useAqiLoader({
      initialAqi,
      coords,
      profile,
      locale,
      activeCityRef,
      activeLocaleRef,
      planRequestedRef,
      abortAndClearPlan,
      runPlanSynthesis,
      onAnnounce: setStatusAnnouncement,
    });

  useEffect(() => {
    document.documentElement.lang = locale;
    ensureRegionalFont(locale);
  }, [locale]);

  useEffect(() => {
    if (!impactEnabled || !snapshot) return;
    let cancelled = false;
    void import("./impact/memberVerdictEngine.js").then(({ buildDeterministicImpactBundle }) => {
      if (cancelled) return;
      const nextImpact = buildDeterministicImpactBundle(snapshot, profile);
      startTransition(() => setDeterministicImpact(nextImpact));
    });
    return () => {
      cancelled = true;
    };
  }, [impactEnabled, snapshot, profile]);

  async function applyLocaleState(nextLocale: LocaleCode): Promise<boolean> {
    activeLocaleRef.current = nextLocale;
    await loadLocaleBundle(nextLocale);
    if (activeLocaleRef.current !== nextLocale) return false;
    setBundle({ dict: getDictionary(nextLocale), domain: getDomainDictionary(nextLocale) });
    setLocale(nextLocale);
    setStatusAnnouncement(STATUS_ANNOUNCER_COPY[nextLocale].languageSwitched);
    return true;
  }

  async function handleSelectPresetById(presetId: EvaluatorPreset["id"]) {
    const preset = EVALUATOR_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setActivePresetId(preset.id);
    if (!(await applyLocaleState(preset.defaultLocale))) return;
    setProfile(preset.profile);
    const nextCoords = {
      lat: preset.latitude,
      lon: preset.longitude,
      city: preset.cityName,
      state: preset.stateName,
    };
    setCoords(nextCoords);
    notifyToast(
      "success",
      `${getDomainDictionary(preset.defaultLocale).presetLoadedPrefix}: ${preset.cityName}`
    );
    void loadCityAtmosphere(nextCoords, preset.profile, preset.defaultLocale);
  }

  function selectCoords(target: GeoTarget) {
    setActivePresetId(null);
    setCoords(target);
    void loadCityAtmosphere(target, profile, locale);
  }

  return {
    locale,
    dict: bundle.dict,
    domain: bundle.domain,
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
    enableImpactComputation: useCallback(() => setImpactEnabled(true), []),
    handleSelectPresetById,
    handleSelectCity: (c: GeocodeResult) =>
      selectCoords({ lat: c.latitude, lon: c.longitude, city: c.name, state: c.state }),
    handleSelectMetro: (m: MetroPinReading) =>
      selectCoords({ lat: m.latitude, lon: m.longitude, city: m.cityName, state: m.stateName }),
    handleUseGps: () =>
      void import("./gpsResolver.js").then(({ requestIndiaGpsLocation }) =>
        requestIndiaGpsLocation(bundle.domain, selectCoords)
      ),
    handleLocaleChange: async (next: LocaleCode) => {
      if (
        next !== locale &&
        (await applyLocaleState(next)) &&
        snapshot &&
        planRequestedRef.current
      ) {
        void runPlanSynthesis(snapshot, profile, next, plan);
      }
    },
  };
}
