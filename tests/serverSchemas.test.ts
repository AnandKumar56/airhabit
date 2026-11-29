// @vitest-environment node
import { expect, test } from "vitest";
import { AiPlanPayloadSchema } from "../server/services/planSchema.js";
import { computeCommuteSwap, recommendLowerEmissionMode } from "../src/lib/impact/commuteImpact.js";
import { computeHepaCadrSizing } from "../src/lib/impact/hepaCadrCalculator.js";

test("recommendLowerEmissionMode switches cycle_or_walk to metro_rail under Severe smog > 250", () => {
  expect(recommendLowerEmissionMode("cycle_or_walk", 4, 310)).toBe("metro_rail");
  expect(recommendLowerEmissionMode("cycle_or_walk", 4, 90)).toBe("cycle_or_walk");
});

test("recommendLowerEmissionMode switches short <= 4 km trip under Moderate air to cycle_or_walk", () => {
  expect(recommendLowerEmissionMode("petrol_car", 3, 120)).toBe("cycle_or_walk");
});

test("computeCommuteSwap clamps extreme km > 120 and handles NaN safely", () => {
  const clamped = computeCommuteSwap("petrol_car", 500, 180, "metro_rail");
  expect(clamped.currentDailyCo2Grams).toBe(150 * 120);
  const nanKm = computeCommuteSwap("petrol_car", Number.NaN, 180);
  expect(nanKm.dailyCo2SavedGrams).toBe(0);
});

test("computeHepaCadrSizing scales up target ACH for asthma household members", () => {
  const baseline = computeHepaCadrSizing(140, "Moderate", []);
  const asthma = computeHepaCadrSizing(140, "Moderate", [
    {
      id: "a1",
      role: "asthma",
      label: "Asthma",
      ageYears: 40,
      outdoorHoursPerDay: 1.5,
      currentMask: "n95",
    },
  ]);
  expect(asthma.requiredCadrCfm).toBeGreaterThanOrEqual(baseline.requiredCadrCfm);
});

test("computeHepaCadrSizing clamps roomSqFt below 60 and above 800 safely", () => {
  const small = computeHepaCadrSizing(10, "Good", []);
  const large = computeHepaCadrSizing(2000, "Severe", []);
  expect(small.roomSqFt).toBe(60);
  expect(large.roomSqFt).toBe(800);
});

test("AiPlanPayloadSchema rejects malformed routineBlocks with < 4 slots", () => {
  const invalid = AiPlanPayloadSchema.safeParse({
    executiveSummary: "Short test summary text",
    inversionExplanation: "Short inversion text",
    routineBlocks: [
      {
        slot: "morning",
        timeRangeIst: "07:00 IST",
        headline: "Morning",
        steps: ["Step one"],
        whyItMatters: "Matters a lot",
      },
    ],
    memberGuidance: [
      { memberId: "m1", tailoredAdvice: "Wear N95", precautionReason: "High PM2.5" },
    ],
    indoorHacks: {
      zeroCost: [
        { title: "Hack 1", action: "Wet mop daily", impactWhy: "Stops dust" },
        { title: "Hack 2", action: "Use exhaust", impactWhy: "Clears tadka" },
      ],
      diyHepaSteps: ["Step 1 text", "Step 2 text", "Step 3 text"],
      purifierScheduleTip: "Run 30 minutes after tadka.",
    },
    sustainableSwapJustification: "Metro lowers emissions.",
  });
  expect(invalid.success).toBe(false);
});

test("AiPlanPayloadSchema accepts complete valid 4-slot payload", () => {
  const valid = AiPlanPayloadSchema.safeParse({
    executiveSummary: "New Delhi NAQI 340 requires N95 protection.",
    inversionExplanation: "Thermal inversion traps particulate emissions near ground.",
    routineBlocks: [
      {
        slot: "morning",
        timeRangeIst: "07:00 IST",
        headline: "Morning",
        steps: ["Step 1"],
        whyItMatters: "Protects lungs",
      },
      {
        slot: "midday_ventilation",
        timeRangeIst: "14:00 IST",
        headline: "Ventilate",
        steps: ["Step 2"],
        whyItMatters: "Best mixing",
      },
      {
        slot: "evening_commute",
        timeRangeIst: "18:00 IST",
        headline: "Commute",
        steps: ["Step 3"],
        whyItMatters: "Lowers CO2",
      },
      {
        slot: "night_seal",
        timeRangeIst: "22:00 IST",
        headline: "Night",
        steps: ["Step 4"],
        whyItMatters: "Clean sleep",
      },
    ],
    memberGuidance: [
      { memberId: "m1", tailoredAdvice: "Stay indoors", precautionReason: "High risk" },
    ],
    indoorHacks: {
      zeroCost: [
        { title: "Hack 1", action: "Wet mop daily", impactWhy: "Stops dust" },
        { title: "Hack 2", action: "Use exhaust", impactWhy: "Clears tadka" },
      ],
      diyHepaSteps: ["Step 1 text", "Step 2 text", "Step 3 text"],
      purifierScheduleTip: "Run 30 minutes after tadka.",
    },
    sustainableSwapJustification: "Metro reduces tailpipe emissions substantially.",
  });
  expect(valid.success).toBe(true);
});

test("India metro pins include East, West, North, and South coverage", async () => {
  const { INDIA_METRO_PINS } = await import("../src/lib/presets/indiaCities.js");
  const ids = new Set(INDIA_METRO_PINS.map((p) => p.id));
  expect(ids.has("delhi") && ids.has("mumbai") && ids.has("kolkata") && ids.has("chennai")).toBe(
    true
  );
});
