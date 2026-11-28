import { getDictionary, getDomainDictionary } from "../i18n/index.js";
import { BRIEF_TEMPLATES } from "../i18n/briefTemplates.js";
import type { LiveAqiSnapshot } from "../types/aqi.js";
import type { HouseholdProfile, LocaleCode, MaskType } from "../types/household.js";
import type { AiActionPlanResponse, DeterministicImpactBundle } from "../types/plan.js";

function fill(template: string, vars: Record<string, string | number>): string {
  let out = template;
  for (const [key, value] of Object.entries(vars)) {
    out = out.replaceAll(`{${key}}`, String(value));
  }
  return out;
}

function maskText(locale: LocaleCode, mask: MaskType): string {
  const dict = getDictionary(locale);
  switch (mask) {
    case "n95":
      return dict.maskN95;
    case "surgical":
      return dict.maskSurgical;
    case "cloth":
      return dict.maskCloth;
    default:
      return dict.maskNone;
  }
}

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
  const leadLabel = snapshot.prominentPollutant === "pm25"
    ? "PM2.5"
    : snapshot.prominentPollutant.toUpperCase();
  const curMode = domain.commuteShort[impact.commuteSwap.currentMode];
  const recMode = domain.commuteShort[impact.commuteSwap.recommendedMode];

  const invText =
    inv.regime === "thermal_inversion_lid"
      ? fill(tpl.invLid, { delta: inv.lapseDeltaC, blh: inv.boundaryLayerMeters })
      : inv.regime === "shallow_mixing_layer"
      ? fill(tpl.invShallow, {
          delta: inv.lapseDeltaC,
          blh: inv.boundaryLayerMeters,
          wind: inv.windSpeedKmh,
        })
      : fill(tpl.invDispersive, {
          blh: inv.boundaryLayerMeters,
          wind: inv.windSpeedKmh,
        });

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
    executiveSummary: fill(tpl.summary, {
      city: snapshot.cityName,
      naqi: snapshot.naqi,
      cat: catLabel,
      lead: leadLabel,
      start: win.startLabelIst,
      end: win.endLabelIst,
    }),
    inversionExplanation: invText,
    routineBlocks: [
      {
        slot: "morning",
        timeRangeIst: "06:30 - 09:30 IST",
        headline: tpl.slots.morningHead,
        steps: [tpl.slots.morningStep1, tpl.slots.morningStep2],
        whyItMatters: tpl.slots.morningWhy,
      },
      {
        slot: "midday_ventilation",
        timeRangeIst: `${win.startLabelIst} - ${win.endLabelIst}`,
        headline: tpl.slots.middayHead,
        steps: [
          win.windowType === "safe_cross_ventilate"
            ? fill(tpl.slots.middayStepSafe, {
                start: win.startLabelIst,
                end: win.endLabelIst,
                avgPm25: win.avgPm25,
              })
            : fill(tpl.slots.middayStepFlush, { start: win.startLabelIst }),
        ],
        whyItMatters: fill(tpl.slots.middayWhy, { blh: win.avgBoundaryLayerMeters }),
      },
      {
        slot: "evening_commute",
        timeRangeIst: "17:30 - 20:30 IST",
        headline: tpl.slots.eveningHead,
        steps: [
          fill(tpl.slots.eveningStep1, {
            curMode,
            recMode,
            co2: impact.commuteSwap.dailyCo2SavedGrams,
          }),
          tpl.slots.eveningStep2,
        ],
        whyItMatters: tpl.slots.eveningWhy,
      },
      {
        slot: "night_seal",
        timeRangeIst: "21:30 - 06:00 IST",
        headline: tpl.slots.nightHead,
        steps: [
          fill(tpl.slots.nightStep1, { cadr: impact.hepaSizing.requiredCadrM3h }),
          fill(tpl.slots.nightStep2, { clearMin: impact.hepaSizing.tadkaClearMinutes }),
        ],
        whyItMatters: tpl.slots.nightWhy,
      },
    ],
    memberGuidance: impact.memberVerdicts.map((v) => {
      const mText = maskText(locale, v.recommendedMask);
      const base =
        v.verdict === "stay_indoors"
          ? tpl.memberStay
          : v.verdict === "modify"
          ? tpl.memberModify
          : tpl.memberGo;
      return {
        memberId: v.memberId,
        tailoredAdvice: fill(base, { label: v.label, mask: mText }),
        precautionReason: fill(tpl.memberReason, { cut: v.pm25ReducedUgDay }),
      };
    }),
    indoorHacks: {
      zeroCost: domain.zeroCostDefaults,
      diyHepaSteps: domain.diyStepsDefaults,
      purifierScheduleTip: fill(domain.purifierTipTemplate, {
        min: impact.hepaSizing.tadkaClearMinutes,
        win: win.startLabelIst,
      }),
    },
    sustainableSwapJustification: fill(tpl.commuteNote, {
      curMode,
      recMode,
      co2: impact.commuteSwap.dailyCo2SavedGrams,
    }),
  };
}
