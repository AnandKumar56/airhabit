import type { CommuteMode, LocaleCode, MaskType, MemberRole } from "./household.js";

export type ShieldVerdict = "go" | "modify" | "stay_indoors";

export interface MemberShieldVerdict {
  memberId: string;
  label: string;
  role: MemberRole;
  verdict: ShieldVerdict;
  recommendedMask: MaskType;
  baselinePm25UgDay: number;
  protectedPm25UgDay: number;
  pm25ReducedUgDay: number;
  cigarettesEquivalentToday: number;
  cigarettesAvoidedPerDay: number;
  vulnerabilityFactor: number;
}

export interface CommuteSwapSummary {
  currentMode: CommuteMode;
  recommendedMode: CommuteMode;
  dailyCo2SavedGrams: number;
  monthlyCo2SavedKg: number;
  currentDailyCo2Grams: number;
  recommendedDailyCo2Grams: number;
  assumptionNote: string;
}

export interface HepaSizingSummary {
  roomSqFt: number;
  ceilingFt: number;
  targetAch: number;
  requiredCadrM3h: number;
  requiredCadrCfm: number;
  recommendedDiyBuild: "single_box_fan_hepa" | "corsi_rosenthal_box";
  tadkaClearMinutes: number;
}

export interface DeterministicImpactBundle {
  memberVerdicts: MemberShieldVerdict[];
  commuteSwap: CommuteSwapSummary;
  hepaSizing: HepaSizingSummary;
  totalHouseholdPm25ReducedUgDay: number;
  totalHouseholdCigarettesAvoidedDay: number;
}

export interface RoutineBlock {
  slot: "morning" | "midday_ventilation" | "evening_commute" | "night_seal";
  timeRangeIst: string;
  headline: string;
  steps: string[];
  whyItMatters: string;
}

export interface MemberGuidanceItem {
  memberId: string;
  tailoredAdvice: string;
  precautionReason: string;
}

export interface ZeroCostHackItem {
  title: string;
  action: string;
  impactWhy: string;
}

export interface PlanMetadata {
  cityName: string;
  latitude: number;
  longitude: number;
  naqi: number;
  locale: LocaleCode;
  profileHash: string;
  isInstantDeterministic?: boolean;
  guardrailAdjusted?: boolean;
}

export interface AiActionPlanResponse {
  locale: LocaleCode;
  modelUsed: string;
  generatedAtIst: string;
  meta: PlanMetadata;
  executiveSummary: string;
  inversionExplanation: string;
  routineBlocks: RoutineBlock[];
  memberGuidance: MemberGuidanceItem[];
  indoorHacks: {
    zeroCost: ZeroCostHackItem[];
    diyHepaSteps: string[];
    purifierScheduleTip: string;
  };
  sustainableSwapJustification: string;
}

export interface PlanApiResponse {
  impact: DeterministicImpactBundle;
  plan: AiActionPlanResponse;
}
