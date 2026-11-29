/**
 * @fileoverview Household member roster editor enabling adding/removing role profiles
 * (`child`, `senior`, `asthma`, `commuter`) alongside commute and indoor controls.
 */

import { Plus, Trash } from "@phosphor-icons/react";
import { API_LIMITS } from "../../constants/airQuality.js";
import type { DomainDictionary } from "../../i18n/domainEn.js";
import type { UiDictionary } from "../../i18n/en.js";
import type { HouseholdMember, HouseholdProfile, MemberRole } from "../../types/household.js";
import { CommuteCookingControls } from "./CommuteCookingControls.js";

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

/** Interactive household member chip list plus commute/indoor configuration controls. */
export function FamilyMemberEditor({
  dict,
  domain,
  profile,
  onChangeProfile,
}: FamilyMemberEditorProps) {
  function addMember(role: MemberRole) {
    if (profile.members.length >= API_LIMITS.maxUiMemberCount) return;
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
              disabled={profile.members.length >= API_LIMITS.maxUiMemberCount}
              onClick={() => addMember(role)}
              className="inline-flex items-center gap-1 rounded-full border border-[#E2DFD7] bg-[#FFFFFF] px-2.5 py-1 text-xs font-medium text-[#141615] hover:bg-[#EFECE4] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus size={12} weight="bold" aria-hidden="true" />
              <span>{domain.roleButtons[role]}</span>
            </button>
          ))}
        </div>
      </div>

      <CommuteCookingControls
        dict={dict}
        domain={domain}
        profile={profile}
        onChangeProfile={onChangeProfile}
      />
    </div>
  );
}
