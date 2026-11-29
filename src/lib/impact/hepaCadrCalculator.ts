/**
 * @fileoverview Indoor HEPA CADR sizing and Indian kitchen tadka smoke clearance estimator.
 */

import { API_LIMITS, CADR_CONSTANTS } from "../../constants/airQuality.js";
import type { AqiCategory } from "../../types/aqi.js";
import type { HouseholdMember } from "../../types/household.js";
import type { HepaSizingSummary } from "../../types/plan.js";

/**
 * Calculates required CADR (m3/h & CFM), recommended DIY HEPA build tier,
 * and estimated post-tadka clearance duration based on room size and vulnerability.
 *
 * @param roomSqFt Enclosed living or bedroom floor area (clamped to 60..800 sq ft).
 * @param category Current outdoor CPCB NAQI category.
 * @param members Household member roster driving higher ACH targets when vulnerable.
 * @param ceilingFt Ceiling height in feet (defaults to 10 ft).
 * @returns Room filtration sizing summary.
 */
export function computeHepaCadrSizing(
  roomSqFt: number,
  category: AqiCategory,
  members: readonly HouseholdMember[],
  ceilingFt = CADR_CONSTANTS.defaultCeilingFt
): HepaSizingSummary {
  const safeSqFt = Math.max(
    API_LIMITS.minRoomSqFt,
    Math.min(
      API_LIMITS.maxRoomSqFt,
      Number.isFinite(roomSqFt) ? roomSqFt : CADR_CONSTANTS.fallbackRoomSqFt
    )
  );
  const hasVulnerable = members.some(
    (m) => m.role === "asthma" || m.role === "child" || m.role === "senior"
  );

  let targetAch = 4;
  if (category === "Severe" || category === "Very Poor") {
    targetAch = hasVulnerable ? 7 : 6;
  } else if (category === "Poor" || hasVulnerable) {
    targetAch = 6;
  }

  const volumeFt3 = safeSqFt * ceilingFt;
  const volumeM3 = volumeFt3 * CADR_CONSTANTS.cubicFeetToCubicMeters;
  const requiredCadrCfm = Math.ceil((volumeFt3 * targetAch) / 60);
  const requiredCadrM3h = Math.ceil(volumeM3 * targetAch);

  const recommendedDiyBuild =
    requiredCadrM3h <= CADR_CONSTANTS.singleBoxFanMaxCadrM3h
      ? "single_box_fan_hepa"
      : "corsi_rosenthal_box";

  const effectiveM3h =
    recommendedDiyBuild === "single_box_fan_hepa"
      ? CADR_CONSTANTS.singleBoxFanHepaM3h
      : CADR_CONSTANTS.corsiRosenthalM3h;

  const tadkaClearMinutes = Math.max(
    CADR_CONSTANTS.minTadkaClearMinutes,
    Math.ceil((volumeM3 / effectiveM3h) * 60 * CADR_CONSTANTS.tadkaClearDecayMultiplier)
  );

  return {
    roomSqFt: safeSqFt,
    ceilingFt,
    targetAch,
    requiredCadrM3h,
    requiredCadrCfm,
    recommendedDiyBuild,
    tadkaClearMinutes,
  };
}
