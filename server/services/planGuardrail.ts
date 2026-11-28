import type { LiveAqiSnapshot } from "../../src/types/aqi.js";
import type { AiActionPlanResponse, DeterministicImpactBundle } from "../../src/types/plan.js";

const AQI_MENTION_PATTERN = /(?:CPCB\s*)?(?:NAQI|AQI)\s*[:=-]?\s*(\d{1,3})/gi;

function sanitizeDashes(text: string): string {
  return text.replace(/[\u2013\u2014]/g, "-");
}

function hasDriftedAqiNumber(text: string, expectedNaqi: number, allowedMax: number): boolean {
  let match: RegExpExecArray | null;
  AQI_MENTION_PATTERN.lastIndex = 0;
  while ((match = AQI_MENTION_PATTERN.exec(text)) !== null) {
    const mentioned = Number.parseInt(match[1], 10);
    if (
      Number.isFinite(mentioned) &&
      Math.abs(mentioned - expectedNaqi) > 15 &&
      Math.abs(mentioned - allowedMax) > 15 &&
      mentioned > 30
    ) {
      return true;
    }
  }
  return false;
}

export function applyPlanNumericGuardrail(
  plan: AiActionPlanResponse,
  snapshot: Pick<LiveAqiSnapshot, "cityName" | "naqi" | "category" | "safestVentilation">,
  impact: DeterministicImpactBundle
): AiActionPlanResponse {
  const winNaqi = snapshot.safestVentilation.avgOverallNaqi || snapshot.safestVentilation.avgNaqi;
  const drifted = hasDriftedAqiNumber(plan.executiveSummary, snapshot.naqi, winNaqi);

  const verifiedLead = drifted
    ? `[Verified CPCB NAQI ${snapshot.naqi} (${snapshot.category}) for ${snapshot.cityName}] `
    : "";

  const memberIds = new Set(impact.memberVerdicts.map((m) => m.memberId));
  const filteredGuidance = plan.memberGuidance.filter((g) => memberIds.has(g.memberId));

  return {
    ...plan,
    meta: {
      ...plan.meta,
      cityName: snapshot.cityName,
      naqi: snapshot.naqi,
      guardrailAdjusted: drifted || plan.meta.guardrailAdjusted,
    },
    executiveSummary: sanitizeDashes(`${verifiedLead}${plan.executiveSummary}`),
    inversionExplanation: sanitizeDashes(plan.inversionExplanation),
    routineBlocks: plan.routineBlocks.map((block) => ({
      ...block,
      headline: sanitizeDashes(block.headline),
      steps: block.steps.map(sanitizeDashes),
      whyItMatters: sanitizeDashes(block.whyItMatters),
    })),
    memberGuidance: filteredGuidance.map((item) => ({
      ...item,
      tailoredAdvice: sanitizeDashes(item.tailoredAdvice),
      precautionReason: sanitizeDashes(item.precautionReason),
    })),
    indoorHacks: {
      zeroCost: plan.indoorHacks.zeroCost.map((h) => ({
        title: sanitizeDashes(h.title),
        action: sanitizeDashes(h.action),
        impactWhy: sanitizeDashes(h.impactWhy),
      })),
      diyHepaSteps: plan.indoorHacks.diyHepaSteps.map(sanitizeDashes),
      purifierScheduleTip: sanitizeDashes(plan.indoorHacks.purifierScheduleTip),
    },
    sustainableSwapJustification: sanitizeDashes(plan.sustainableSwapJustification),
  };
}
