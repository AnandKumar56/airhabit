export type LocaleCode = "en" | "hi" | "bn";

export type MemberRole = "child" | "senior" | "asthma" | "commuter";

export type CommuteMode =
  | "petrol_car"
  | "diesel_car"
  | "two_wheeler"
  | "auto_rickshaw"
  | "metro_rail"
  | "city_bus"
  | "cycle_or_walk";

export type MaskType = "none" | "cloth" | "surgical" | "n95";

export type CookingFuel = "gas_tadka" | "induction" | "biomass";

export interface HouseholdMember {
  id: string;
  role: MemberRole;
  label: string;
  ageYears: number;
  outdoorHoursPerDay: number;
  currentMask: MaskType;
}

export interface HouseholdProfile {
  members: HouseholdMember[];
  commuteMode: CommuteMode;
  roundTripKm: number;
  cookingFuel: CookingFuel;
  usesIncenseOrCoil: boolean;
  hasAirPurifier: boolean;
  roomSqFt: number;
}

export interface EvaluatorPreset {
  id: "delhi_family" | "mumbai_commuter" | "kolkata_elderly" | "bengaluru_school";
  cityName: string;
  stateName: string;
  latitude: number;
  longitude: number;
  defaultLocale: LocaleCode;
  profile: HouseholdProfile;
}

export interface IndiaCityPin {
  id: string;
  cityName: string;
  stateName: string;
  latitude: number;
  longitude: number;
}
