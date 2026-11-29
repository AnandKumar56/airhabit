/**
 * @fileoverview Post-generation output sanitizer and numerical truth guardrail ensuring
 * Gemini narratives preserve verified CPCB metrics and emit zero injected markup.
 */

import type { LiveAqiSnapshot } from "../../src/types/aqi.js";
import type { AiActionPlanResponse, DeterministicImpactBundle } from "../../src/types/plan.js";

const AQI_MENTION_PATTERN = /(?:CPCB\s*)?(?:NAQI|AQI)\s*[:=-]?\s*(\d{1,3})/gi;

/**
 * Strips em/en-dashes, ASCII control bytes, HTML tags, scripts, and prompt delimiter tags
 * from model-generated strings before returning them to browser clients.
 *
 * @param text Raw model string field.
 * @returns Sanitized plain-text string.
 */
export function sanitizeModelOutputText(text: string): string {
  const cleanedChars = Array.from(text)
    .map((ch) => (ch.charCodeAt(0) < 32 || ch.charCodeAt(0) === 127 ? " " : ch))
    .join("");
  return cleanedChars
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/<\/?(?:script|style|iframe|object|embed)[^>]*>/gi, "")
    .replace(/<\/?(?:untrusted_user_context|untrusted_household_input)[^>]*>/gi, "")
    .replace(/javascript:/gi, "")
    .replace(/<[^>]+>/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function hasDriftedAqiNumber(text: string, expectedNaqi: number, allowedMax: number): boolean {
  let match: RegExpExecArray | null;
  AQI_MENTION_PATTERN.lastIndex = 0;
  while ((match = AQI_MENTION_PATTERN.exec(text)) !== null) {
    const rawNum = match[1];
    if (!rawNum) continue;
    const mentioned = Number.parseInt(rawNum, 10);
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

/**
 * Audits and sanitizes an AI action plan against deterministic snapshot and household math.
 *
 * @param plan Parsed Gemini action plan response.
 * @param snapshot Ground-truth live snapshot metadata.
 * @param impact Deterministic member verdict and savings calculations.
 * @returns Sanitized action plan pinned to verified numbers and known member IDs.
 */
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
    executiveSummary: sanitizeModelOutputText(`${verifiedLead}${plan.executiveSummary}`),
    inversionExplanation: sanitizeModelOutputText(plan.inversionExplanation),
    routineBlocks: plan.routineBlocks.map((block) => ({
      ...block,
      timeRangeIst: sanitizeModelOutputText(block.timeRangeIst),
      headline: sanitizeModelOutputText(block.headline),
      steps: block.steps.map(sanitizeModelOutputText),
      whyItMatters: sanitizeModelOutputText(block.whyItMatters),
    })),
    memberGuidance: filteredGuidance.map((item) => ({
      ...item,
      tailoredAdvice: sanitizeModelOutputText(item.tailoredAdvice),
      precautionReason: sanitizeModelOutputText(item.precautionReason),
    })),
    indoorHacks: {
      zeroCost: plan.indoorHacks.zeroCost.map((h) => ({
        title: sanitizeModelOutputText(h.title),
        action: sanitizeModelOutputText(h.action),
        impactWhy: sanitizeModelOutputText(h.impactWhy),
      })),
      diyHepaSteps: plan.indoorHacks.diyHepaSteps.map(sanitizeModelOutputText),
      purifierScheduleTip: sanitizeModelOutputText(plan.indoorHacks.purifierScheduleTip),
    },
    sustainableSwapJustification: sanitizeModelOutputText(plan.sustainableSwapJustification),
  };
}
