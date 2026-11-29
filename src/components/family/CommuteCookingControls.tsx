/**
 * @fileoverview Household commute mode, daily travel distance, cooking fuel, and
 * indoor pollution toggle controls for Family Shield Matrix recalculation.
 */

import * as Switch from "@radix-ui/react-switch";
import { API_LIMITS } from "../../constants/airQuality.js";
import type { DomainDictionary } from "../../i18n/domainEn.js";
import type { UiDictionary } from "../../i18n/en.js";
import type { CommuteMode, CookingFuel, HouseholdProfile } from "../../types/household.js";

const COMMUTE_MODES: readonly CommuteMode[] = [
  "petrol_car",
  "diesel_car",
  "auto_rickshaw",
  "two_wheeler",
  "metro_rail",
  "city_bus",
  "cycle_or_walk",
];

const COOKING_FUELS: readonly CookingFuel[] = ["gas_tadka", "induction", "biomass"];

interface CommuteCookingControlsProps {
  dict: UiDictionary;
  domain: DomainDictionary;
  profile: HouseholdProfile;
  onChangeProfile: (next: HouseholdProfile) => void;
}

/** Accessible form grid updating household commute, kitchen fuel, and filtration flags. */
export function CommuteCookingControls({
  dict,
  domain,
  profile,
  onChangeProfile,
}: CommuteCookingControlsProps) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <div>
        <label htmlFor="commute-mode-select" className="block text-xs font-medium text-[#4F5451]">
          {dict.commuteModeLabel}
        </label>
        <select
          id="commute-mode-select"
          value={profile.commuteMode}
          onChange={(e) =>
            onChangeProfile({ ...profile, commuteMode: e.target.value as CommuteMode })
          }
          className="mt-1 w-full rounded-[12px] border border-[#E2DFD7] bg-[#FFFFFF] px-3 py-2 text-xs font-medium text-[#141615]"
        >
          {COMMUTE_MODES.map((mode) => (
            <option key={mode} value={mode}>
              {domain.commutes[mode]}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="commute-km-input" className="block text-xs font-medium text-[#4F5451]">
          {dict.commuteKmLabel}
        </label>
        <input
          id="commute-km-input"
          type="number"
          min={0}
          max={API_LIMITS.maxRoundTripKm}
          value={profile.roundTripKm}
          onChange={(e) =>
            onChangeProfile({
              ...profile,
              roundTripKm: Math.max(
                0,
                Math.min(API_LIMITS.maxRoundTripKm, Number(e.target.value) || 0)
              ),
            })
          }
          className="mt-1 w-full rounded-[12px] border border-[#E2DFD7] bg-[#FFFFFF] px-3 py-2 font-telemetry text-xs font-semibold text-[#141615]"
        />
      </div>

      <div>
        <label htmlFor="cooking-fuel-select" className="block text-xs font-medium text-[#4F5451]">
          {dict.cookingLabel}
        </label>
        <select
          id="cooking-fuel-select"
          value={profile.cookingFuel}
          onChange={(e) =>
            onChangeProfile({ ...profile, cookingFuel: e.target.value as CookingFuel })
          }
          className="mt-1 w-full rounded-[12px] border border-[#E2DFD7] bg-[#FFFFFF] px-3 py-2 text-xs font-medium text-[#141615]"
        >
          {COOKING_FUELS.map((fuel) => (
            <option key={fuel} value={fuel}>
              {domain.cooking[fuel]}
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-col justify-center gap-2.5 pt-1">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="incense-switch" className="text-xs text-[#4F5451] cursor-pointer">
            {dict.incenseToggleLabel}
          </label>
          <Switch.Root
            id="incense-switch"
            checked={profile.usesIncenseOrCoil}
            onCheckedChange={(checked) =>
              onChangeProfile({ ...profile, usesIncenseOrCoil: checked })
            }
            className="relative h-5 w-9 shrink-0 rounded-full bg-[#E2DFD7] data-[state=checked]:bg-[#141615] transition-colors cursor-pointer"
          >
            <Switch.Thumb className="block h-4 w-4 translate-x-0.5 rounded-full bg-[#FFFFFF] transition-transform data-[state=checked]:translate-x-4" />
          </Switch.Root>
        </div>

        <div className="flex items-center justify-between gap-2">
          <label htmlFor="purifier-switch" className="text-xs text-[#4F5451] cursor-pointer">
            {dict.purifierToggleLabel}
          </label>
          <Switch.Root
            id="purifier-switch"
            checked={profile.hasAirPurifier}
            onCheckedChange={(checked) => onChangeProfile({ ...profile, hasAirPurifier: checked })}
            className="relative h-5 w-9 shrink-0 rounded-full bg-[#E2DFD7] data-[state=checked]:bg-[#141615] transition-colors cursor-pointer"
          >
            <Switch.Thumb className="block h-4 w-4 translate-x-0.5 rounded-full bg-[#FFFFFF] transition-transform data-[state=checked]:translate-x-4" />
          </Switch.Root>
        </div>
      </div>
    </div>
  );
}
