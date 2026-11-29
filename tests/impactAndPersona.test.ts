// @vitest-environment node
import { expect, test } from "vitest";
import { computeCommuteSwap } from "../src/lib/impact/commuteImpact.js";
import { computeMemberExposure } from "../src/lib/impact/exposureCalculator.js";
import { computeHepaCadrSizing } from "../src/lib/impact/hepaCadrCalculator.js";
import { determineMemberVerdict } from "../src/lib/impact/memberVerdictEngine.js";
import { EVALUATOR_PRESETS } from "../src/lib/presets/evaluatorPresets.js";
import type { HouseholdMember } from "../src/types/household.js";

test("Petrol car 24 km swap to metro saves 2688 g CO2/day and 59.1 kg/month", () => {
  const swap = computeCommuteSwap("petrol_car", 24, 320, "metro_rail");
  expect(swap.dailyCo2SavedGrams).toBe(2688);
  expect(swap.monthlyCo2SavedKg).toBe(59.1);
});

test("Already zero-emission commute never produces negative CO2 savings", () => {
  const swap = computeCommuteSwap("cycle_or_walk", 4, 90);
  expect(swap.dailyCo2SavedGrams).toBe(0);
});

test("Mask FFE hierarchy yields strictly greater PM2.5 reduction for N95 > surgical > cloth", () => {
  const preset = EVALUATOR_PRESETS[0];
  const commuter = preset.profile.members[2]!;
  const n95 = computeMemberExposure(
    { ...commuter, currentMask: "none" },
    200,
    "n95",
    preset.profile
  );
  const surg = computeMemberExposure(
    { ...commuter, currentMask: "none" },
    200,
    "surgical",
    preset.profile
  );
  const cloth = computeMemberExposure(
    { ...commuter, currentMask: "none" },
    200,
    "cloth",
    preset.profile
  );

  expect(n95.pm25ReducedUgDay).toBeGreaterThan(surg.pm25ReducedUgDay);
  expect(surg.pm25ReducedUgDay).toBeGreaterThan(cloth.pm25ReducedUgDay);
});

test("Berkeley Earth 22 ug/m3 cigarette rule matches 220 ug/m3 unprotected exposure", () => {
  const preset = EVALUATOR_PRESETS[0];
  const member: HouseholdMember = {
    id: "m1",
    role: "commuter",
    label: "Test",
    ageYears: 30,
    outdoorHoursPerDay: 24,
    currentMask: "none",
  };
  const exp = computeMemberExposure(member, 220, "n95", preset.profile);
  expect(exp.cigarettesEquivalentToday).toBeGreaterThanOrEqual(7);
  expect(exp.cigarettesEquivalentToday).toBeLessThanOrEqual(10.5);
});

test("180 sq ft room at Poor AQI calculates 180 CFM / 306 m3h Corsi-Rosenthal build", () => {
  const sizing = computeHepaCadrSizing(180, "Poor", []);
  expect(sizing.requiredCadrCfm).toBe(180);
  expect(sizing.requiredCadrM3h).toBe(306);
  expect(sizing.recommendedDiyBuild).toBe("corsi_rosenthal_box");
});

test("110 sq ft room at Moderate AQI fits single Rs 1500 box-fan HEPA build", () => {
  const sizing = computeHepaCadrSizing(110, "Moderate", []);
  expect(sizing.recommendedDiyBuild).toBe("single_box_fan_hepa");
});

test("Persona divergence: same Poor AQI 245 gives child stay_indoors and commuter modify", () => {
  const child: HouseholdMember = {
    id: "c1",
    role: "child",
    label: "Child",
    ageYears: 7,
    outdoorHoursPerDay: 2,
    currentMask: "none",
  };
  const commuter: HouseholdMember = {
    id: "a1",
    role: "commuter",
    label: "Commuter",
    ageYears: 32,
    outdoorHoursPerDay: 3,
    currentMask: "none",
  };
  const cVerdict = determineMemberVerdict(child, 245);
  const aVerdict = determineMemberVerdict(commuter, 245);

  expect(cVerdict.verdict).toBe("stay_indoors");
  expect(aVerdict.verdict).toBe("modify");
  expect(aVerdict.recommendedMask).toBe("n95");
});

test("Persona divergence: Moderate AQI 140 gives asthma modify and commuter go", () => {
  const asthma: HouseholdMember = {
    id: "as1",
    role: "asthma",
    label: "Asthma",
    ageYears: 42,
    outdoorHoursPerDay: 2,
    currentMask: "none",
  };
  const commuter: HouseholdMember = {
    id: "cm1",
    role: "commuter",
    label: "Commuter",
    ageYears: 32,
    outdoorHoursPerDay: 3,
    currentMask: "none",
  };
  expect(determineMemberVerdict(asthma, 140).verdict).toBe("modify");
  expect(determineMemberVerdict(commuter, 140).verdict).toBe("go");
});

test("Kitchen fuel choice changes household PM2.5 exposure (biomass > gas_tadka > induction)", () => {
  const baseProfile = EVALUATOR_PRESETS[0].profile;
  const member = baseProfile.members[0]!;
  const induction = computeMemberExposure(member, 180, "n95", {
    ...baseProfile,
    cookingFuel: "induction",
  });
  const gas = computeMemberExposure(member, 180, "n95", {
    ...baseProfile,
    cookingFuel: "gas_tadka",
  });
  const biomass = computeMemberExposure(member, 180, "n95", {
    ...baseProfile,
    cookingFuel: "biomass",
  });
  expect(biomass.baselinePm25UgDay).toBeGreaterThan(gas.baselinePm25UgDay);
  expect(gas.baselinePm25UgDay).toBeGreaterThan(induction.baselinePm25UgDay);
});

test("Severe NAQI > 400 escalates even healthy daily commuter to stay_indoors", () => {
  const commuter: HouseholdMember = {
    id: "cm_sev",
    role: "commuter",
    label: "Commuter",
    ageYears: 32,
    outdoorHoursPerDay: 3,
    currentMask: "none",
  };
  expect(determineMemberVerdict(commuter, 425).verdict).toBe("stay_indoors");
  expect(determineMemberVerdict(commuter, 425).recommendedMask).toBe("n95");
});
