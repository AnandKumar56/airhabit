import type { AqiCategory } from "../../types/aqi.js";
import type { HouseholdMember } from "../../types/household.js";
import type { HepaSizingSummary } from "../../types/plan.js";

const CUBIC_FEET_TO_CUBIC_METERS = 0.0283168;
const SINGLE_BOX_FAN_HEPA_M3H = 238;
const CORSI_ROSENTHAL_M3H = 510;

export function computeHepaCadrSizing(
  roomSqFt: number,
  category: AqiCategory,
  members: readonly HouseholdMember[],
  ceilingFt = 10
): HepaSizingSummary {
  const safeSqFt = Math.max(60, Math.min(800, Number.isFinite(roomSqFt) ? roomSqFt : 150));
  const hasVulnerable = members.some((m) => m.role === "asthma" || m.role === "child" || m.role === "senior");

  let targetAch = 4;
  if (category === "Severe" || category === "Very Poor") {
    targetAch = hasVulnerable ? 7 : 6;
  } else if (category === "Poor" || hasVulnerable) {
    targetAch = 6;
  }

  const volumeFt3 = safeSqFt * ceilingFt;
  const volumeM3 = volumeFt3 * CUBIC_FEET_TO_CUBIC_METERS;
  const requiredCadrCfm = Math.ceil((volumeFt3 * targetAch) / 60);
  const requiredCadrM3h = Math.ceil(volumeM3 * targetAch);

  const recommendedDiyBuild =
    requiredCadrM3h <= 250 ? "single_box_fan_hepa" : "corsi_rosenthal_box";

  const effectiveM3h =
    recommendedDiyBuild === "single_box_fan_hepa" ? SINGLE_BOX_FAN_HEPA_M3H : CORSI_ROSENTHAL_M3H;

  const tadkaClearMinutes = Math.max(4, Math.ceil((volumeM3 / effectiveM3h) * 60 * 2.3));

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
