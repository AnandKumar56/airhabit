import { Plus, Trash } from "@phosphor-icons/react";
import * as Switch from "@radix-ui/react-switch";
import type { DomainDictionary } from "../../i18n/domainEn";
import type { UiDictionary } from "../../i18n/en";
import type { CommuteMode, CookingFuel, HouseholdMember, HouseholdProfile, MemberRole } from "../../types/household";

interface FamilyMemberEditorProps {
  dict: UiDictionary;
  domain: DomainDictionary;
  profile: HouseholdProfile;
  onChangeProfile: (next: HouseholdProfile) => void;
}

const ROLE_DEFAULTS: Record<MemberRole, { ageYears: number; outdoorHours: number }> = {
  child: { ageYears: 8, outdoorHours: 2.0 },
  senior: { ageYears: 68, outdoorHours: 1.5 },
  asthma: { ageYears: 40, outdoorHours: 1.5 },
  commuter: { ageYears: 32, outdoorHours: 3.0 },
};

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

export function FamilyMemberEditor({ dict, domain, profile, onChangeProfile }: FamilyMemberEditorProps) {
  function addMember(role: MemberRole) {
    if (profile.members.length >= 6) return;
    const tpl = ROLE_DEFAULTS[role];
    const nextMember: HouseholdMember = {
      id: `m_${role}_${Date.now().toString(36).slice(-4)}`,
      role,
      label: domain.roles[role],
      ageYears: tpl.ageYears,
      outdoorHoursPerDay: tpl.outdoorHours,
      currentMask: "none",
    };
    onChangeProfile({ ...profile, members: [...profile.members, nextMember] });
  }

  function removeMember(id: string) {
    if (profile.members.length <= 1) return;
    onChangeProfile({
      ...profile,
      members: profile.members.filter((m) => m.id !== id),
    });
  }

  return (
    <div className="space-y-5 border-b border-[#E2DFD7] pb-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {profile.members.map((m) => (
            <span
              key={m.id}
              className="inline-flex items-center gap-2 rounded-[12px] bg-[#EFECE4] px-3 py-1.5 text-xs font-medium text-[#141615]"
            >
              <span>{m.label}</span>
              {profile.members.length > 1 && (
                <button
                  type="button"
                  onClick={() => removeMember(m.id)}
                  aria-label={`${domain.removeMemberPrefix} ${m.label}`}
                  className="text-[#4F5451] hover:text-[#991B1B] cursor-pointer"
                >
                  <Trash size={14} weight="regular" aria-hidden="true" />
                </button>
              )}
            </span>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs text-[#4F5451] mr-1">{dict.addMemberLabel}:</span>
          {(["child", "senior", "asthma", "commuter"] as const).map((role) => (
            <button
              key={role}
              type="button"
              disabled={profile.members.length >= 6}
              onClick={() => addMember(role)}
              className="inline-flex items-center gap-1 rounded-full border border-[#E2DFD7] bg-[#FFFFFF] px-2.5 py-1 text-xs font-medium text-[#141615] hover:bg-[#EFECE4] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus size={12} weight="bold" aria-hidden="true" />
              <span>{domain.roleButtons[role]}</span>
            </button>
          ))}
        </div>
      </div>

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
            max={120}
            value={profile.roundTripKm}
            onChange={(e) =>
              onChangeProfile({
                ...profile,
                roundTripKm: Math.max(0, Math.min(120, Number(e.target.value) || 0)),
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
              onCheckedChange={(checked) =>
                onChangeProfile({ ...profile, hasAirPurifier: checked })
              }
              className="relative h-5 w-9 shrink-0 rounded-full bg-[#E2DFD7] data-[state=checked]:bg-[#141615] transition-colors cursor-pointer"
            >
              <Switch.Thumb className="block h-4 w-4 translate-x-0.5 rounded-full bg-[#FFFFFF] transition-transform data-[state=checked]:translate-x-4" />
            </Switch.Root>
          </div>
        </div>
      </div>
    </div>
  );
}
