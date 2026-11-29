/**
 * @fileoverview Deterministic instant brief synthesizer displaying grounded multilingual
 * guidance immediately while asynchronous Gemini personalization completes.
 */

import { BRIEF_TEMPLATES } from "../i18n/briefTemplates.js";
import { getDomainDictionary } from "../i18n/index.js";
import type { LiveAqiSnapshot } from "../types/aqi.js";
import type { HouseholdProfile, LocaleCode } from "../types/household.js";
import type { AiActionPlanResponse, DeterministicImpactBundle } from "../types/plan.js";
import {
  buildDeterministicRoutineBlocks,
  buildInversionNarration,
  fillBriefTemplate,
  resolveLocalizedMaskLabel,
} from "./instantBriefHelpers.js";

/**
 * Generates an instant offline-capable action plan backed 100% by deterministic AQI and
 * household impact physics for any supported Indian locale.
 *
 * @param snapshot Live city CPCB snapshot.
 * @param _profile Validated household profile (metrics pre-computed in `impact`).
 * @param impact Deterministic exposure, commute, and HEPA impact bundle.
 * @param locale Target display language (`en`, `hi`, or `bn`).
 * @param profileHash Stable household hash used for cache alignment.
 * @returns Instant deterministic action plan matching `AiActionPlanResponse`.
 */
export function buildInstantDeterministicPlan(
  snapshot: LiveAqiSnapshot,
  _profile: HouseholdProfile,
  impact: DeterministicImpactBundle,
  locale: LocaleCode,
  profileHash: string
): AiActionPlanResponse {
  const domain = getDomainDictionary(locale);
  const tpl = BRIEF_TEMPLATES[locale] ?? BRIEF_TEMPLATES.en;
  const win = snapshot.safestVentilation;
  const inv = snapshot.inversion;

  const catLabel = domain.categories[snapshot.category] ?? snapshot.category;
  const leadLabel =
    snapshot.prominentPollutant === "pm25" ? "PM2.5" : snapshot.prominentPollutant.toUpperCase();
  const curMode = domain.commuteShort[impact.commuteSwap.currentMode];
  const recMode = domain.commuteShort[impact.commuteSwap.recommendedMode];

  return {
    locale,
    modelUsed: domain.instantLabel,
    generatedAtIst: snapshot.provenance.updatedAtIst,
    meta: {
      cityName: snapshot.cityName,
      latitude: snapshot.latitude,
      longitude: snapshot.longitude,
      naqi: snapshot.naqi,
      locale,
      profileHash,
      isInstantDeterministic: true,
    },
    executiveSummary: fillBriefTemplate(tpl.summary, {
      city: snapshot.cityName,
      naqi: snapshot.naqi,
      cat: catLabel,
      lead: leadLabel,
      start: win.startLabelIst,
      end: win.endLabelIst,
    }),
    inversionExplanation: buildInversionNarration(inv, tpl),
    routineBlocks: buildDeterministicRoutineBlocks(tpl, win, impact, domain),
    memberGuidance: impact.memberVerdicts.map((v) => {
      const mText = resolveLocalizedMaskLabel(locale, v.recommendedMask);
      const base =
        v.verdict === "stay_indoors"
          ? tpl.memberStay
          : v.verdict === "modify"
            ? tpl.memberModify
            : tpl.memberGo;
      return {
        memberId: v.memberId,
        tailoredAdvice: fillBriefTemplate(base, { label: v.label, mask: mText }),
        precautionReason: fillBriefTemplate(tpl.memberReason, { cut: v.pm25ReducedUgDay }),
      };
    }),
    indoorHacks: {
      zeroCost: domain.zeroCostDefaults,
      diyHepaSteps: domain.diyStepsDefaults,
      purifierScheduleTip: fillBriefTemplate(domain.purifierTipTemplate, {
        min: impact.hepaSizing.tadkaClearMinutes,
        win: win.startLabelIst,
      }),
    },
    sustainableSwapJustification: fillBriefTemplate(tpl.commuteNote, {
      curMode,
      recMode,
      co2: impact.commuteSwap.dailyCo2SavedGrams,
    }),
  };
}
