import type { HouseholdMember, HouseholdProfile, MaskType, MemberRole } from "../../types/household.js";

export const MASK_REAL_WORLD_FFE: Record<MaskType, number> = {
  none: 0.0,
  cloth: 0.35,
  surgical: 0.50,
  n95: 0.90,
};

export const ROLE_DAILY_INHALATION_M3: Record<MemberRole, number> = {
  child: 10.5,
  senior: 13.5,
  asthma: 15.0,
  commuter: 19.2,
};

export const ROLE_VULNERABILITY_FACTOR: Record<MemberRole, number> = {
  child: 2.4,
  senior: 1.8,
  asthma: 2.2,
  commuter: 1.3,
};

export function getIndoorInfiltrationFactor(
  profile: HouseholdProfile,
  protectedMode: boolean
): number {
  let factor = protectedMode
    ? profile.hasAirPurifier
      ? 0.22
      : 0.45
    : 0.70;

  if (!protectedMode && profile.usesIncenseOrCoil) {
    factor += 0.12;
  } else if (protectedMode && profile.usesIncenseOrCoil && !profile.hasAirPurifier) {
    factor += 0.04;
  }

  if (profile.cookingFuel === "biomass") {
    factor += protectedMode ? 0.10 : 0.25;
  } else if (profile.cookingFuel === "gas_tadka") {
    factor += protectedMode ? 0.02 : 0.06;
  }

  return Math.min(1.05, Number(factor.toFixed(2)));
}

export function computeMemberExposure(
  member: HouseholdMember,
  ambientPm25: number,
  recommendedMask: MaskType,
  profile: HouseholdProfile
) {
  const safePm25 = Math.max(0, Number.isFinite(ambientPm25) ? ambientPm25 : 0);
  const outdoorHrs = Math.max(0.2, Math.min(14, member.outdoorHoursPerDay));
  const indoorHrs = 24 - outdoorHrs;
  const rate = ROLE_DAILY_INHALATION_M3[member.role];

  const baselineOutdoorFfe = MASK_REAL_WORLD_FFE[member.currentMask];
  const protectedOutdoorFfe = MASK_REAL_WORLD_FFE[recommendedMask];

  const baselineIndoorFactor = getIndoorInfiltrationFactor(profile, false);
  const protectedIndoorFactor = getIndoorInfiltrationFactor(profile, true);

  const baselinePm25UgDay = Math.round(
    safePm25 * (1 - baselineOutdoorFfe) * (outdoorHrs / 24) * rate +
      safePm25 * baselineIndoorFactor * (indoorHrs / 24) * rate
  );

  const protectedPm25UgDay = Math.round(
    safePm25 * (1 - protectedOutdoorFfe) * (outdoorHrs / 24) * rate +
      safePm25 * protectedIndoorFactor * (indoorHrs / 24) * rate
  );

  const pm25ReducedUgDay = Math.max(0, baselinePm25UgDay - protectedPm25UgDay);
  const cigarettesEquivalentToday = Number((baselinePm25UgDay / rate / 22).toFixed(1));
  const cigarettesAvoidedPerDay = Number((pm25ReducedUgDay / rate / 22).toFixed(1));

  return {
    baselinePm25UgDay,
    protectedPm25UgDay,
    pm25ReducedUgDay,
    cigarettesEquivalentToday,
    cigarettesAvoidedPerDay,
    vulnerabilityFactor: ROLE_VULNERABILITY_FACTOR[member.role],
  };
}
