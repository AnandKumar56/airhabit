/**
 * @fileoverview Pure template interpolation and routine-block builders powering
 * zero-wait deterministic brief synthesis across English, Hindi, and Bengali.
 */

import type { DomainDictionary } from "../i18n/domainEn.js";
import { getDictionary } from "../i18n/index.js";
import type { BriefTemplateSet } from "../i18n/briefTemplates.js";
import type { InversionStatus, VentilationWindow } from "../types/aqi.js";
import type { LocaleCode, MaskType } from "../types/household.js";
import type { DeterministicImpactBundle, RoutineBlock } from "../types/plan.js";

/**
 * Replaces `{key}` template tokens cleanly with formatted numeric or text values.
 */
export function fillBriefTemplate(template: string, vars: Record<string, string | number>): string {
  let out = template;
  for (const [key, value] of Object.entries(vars)) {
    out = out.replaceAll(`{${key}}`, String(value));
  }
  return out;
}

/**
 * Resolves localized mask label for deterministic household guidance lines.
 */
export function resolveLocalizedMaskLabel(locale: LocaleCode, mask: MaskType): string {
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

/**
 * Formats atmospheric boundary-layer regime explanation in the active locale.
 */
export function buildInversionNarration(inv: InversionStatus, tpl: BriefTemplateSet): string {
  if (inv.regime === "thermal_inversion_lid") {
    return fillBriefTemplate(tpl.invLid, {
      delta: inv.lapseDeltaC,
      blh: inv.boundaryLayerMeters,
    });
  }
  if (inv.regime === "shallow_mixing_layer") {
    return fillBriefTemplate(tpl.invShallow, {
      delta: inv.lapseDeltaC,
      blh: inv.boundaryLayerMeters,
      wind: inv.windSpeedKmh,
    });
  }
  return fillBriefTemplate(tpl.invDispersive, {
    blh: inv.boundaryLayerMeters,
    wind: inv.windSpeedKmh,
  });
}

/**
 * Builds the four structured IST daily schedule blocks from ventilation and impact data.
 */
export function buildDeterministicRoutineBlocks(
  tpl: BriefTemplateSet,
  win: VentilationWindow,
  impact: DeterministicImpactBundle,
  domain: DomainDictionary
): RoutineBlock[] {
  const curMode = domain.commuteShort[impact.commuteSwap.currentMode];
  const recMode = domain.commuteShort[impact.commuteSwap.recommendedMode];

  return [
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
          ? fillBriefTemplate(tpl.slots.middayStepSafe, {
              start: win.startLabelIst,
              end: win.endLabelIst,
              avgPm25: win.avgPm25,
            })
          : fillBriefTemplate(tpl.slots.middayStepFlush, { start: win.startLabelIst }),
      ],
      whyItMatters: fillBriefTemplate(tpl.slots.middayWhy, { blh: win.avgBoundaryLayerMeters }),
    },
    {
      slot: "evening_commute",
      timeRangeIst: "17:30 - 20:30 IST",
      headline: tpl.slots.eveningHead,
      steps: [
        fillBriefTemplate(tpl.slots.eveningStep1, {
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
        fillBriefTemplate(tpl.slots.nightStep1, { cadr: impact.hepaSizing.requiredCadrM3h }),
        fillBriefTemplate(tpl.slots.nightStep2, {
          clearMin: impact.hepaSizing.tadkaClearMinutes,
        }),
      ],
      whyItMatters: tpl.slots.nightWhy,
    },
  ];
}
