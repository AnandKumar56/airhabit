/**
 * @fileoverview Multi-member household Shield Verdict engine producing person-specific
 * exposure classifications (`go`, `modify`, `stay_indoors`) and aggregate impact totals.
 */

import { CPCB_HEALTH_CONSTANTS } from "../../constants/airQuality.js";
import type { LiveAqiSnapshot } from "../../types/aqi.js";
import type { HouseholdMember, HouseholdProfile, MaskType } from "../../types/household.js";
import type {
  DeterministicImpactBundle,
  MemberShieldVerdict,
  ShieldVerdict,
} from "../../types/plan.js";
import { computeCommuteSwap } from "./commuteImpact.js";
import { computeMemberExposure } from "./exposureCalculator.js";
import { computeHepaCadrSizing } from "./hepaCadrCalculator.js";

/**
 * Resolves an individual household member's outdoor activity verdict and mask tier from NAQI.
 */
export function determineMemberVerdict(
  member: HouseholdMember,
  naqi: number
): { verdict: ShieldVerdict; recommendedMask: MaskType } {
  if (member.role === "asthma") {
    if (naqi > 150) return { verdict: "stay_indoors", recommendedMask: "n95" };
    if (naqi > 90) return { verdict: "modify", recommendedMask: "n95" };
    return { verdict: "go", recommendedMask: "none" };
  }

  if (member.role === "child" || member.role === "senior") {
    if (naqi > 200) return { verdict: "stay_indoors", recommendedMask: "n95" };
    if (naqi > 100) return { verdict: "modify", recommendedMask: "surgical" };
    return { verdict: "go", recommendedMask: "none" };
  }

  if (naqi > 400) return { verdict: "stay_indoors", recommendedMask: "n95" };
  if (naqi > 150) return { verdict: "modify", recommendedMask: "n95" };
  if (naqi > 100) return { verdict: "go", recommendedMask: "surgical" };
  return { verdict: "go", recommendedMask: "none" };
}

/**
 * Computes all deterministic exposure, commute CO2, and HEPA sizing metrics for a household.
 */
export function buildDeterministicImpactBundle(
  snapshot: Pick<LiveAqiSnapshot, "naqi" | "category" | "pollutants">,
  profile: HouseholdProfile
): DeterministicImpactBundle {
  const pm25Reading =
    snapshot.pollutants.find((p) => p.key === "pm25")?.value ??
    CPCB_HEALTH_CONSTANTS.pm25DefaultFallback;

  const memberVerdicts: MemberShieldVerdict[] = profile.members.map((member) => {
    const { verdict, recommendedMask } = determineMemberVerdict(member, snapshot.naqi);
    const dose = computeMemberExposure(member, pm25Reading, recommendedMask, profile);
    return {
      memberId: member.id,
      label: member.label,
      role: member.role,
      verdict,
      recommendedMask,
      ...dose,
    };
  });

  const commuteSwap = computeCommuteSwap(profile.commuteMode, profile.roundTripKm, snapshot.naqi);
  const hepaSizing = computeHepaCadrSizing(profile.roomSqFt, snapshot.category, profile.members);

  const totalHouseholdPm25ReducedUgDay = memberVerdicts.reduce(
    (sum, item) => sum + item.pm25ReducedUgDay,
    0
  );
  const totalHouseholdCigarettesAvoidedDay = Number(
    memberVerdicts.reduce((sum, item) => sum + item.cigarettesAvoidedPerDay, 0).toFixed(1)
  );

  return {
    memberVerdicts,
    commuteSwap,
    hepaSizing,
    totalHouseholdPm25ReducedUgDay,
    totalHouseholdCigarettesAvoidedDay,
  };
}
