import { ShieldCheck, ShieldWarning, WarningOctagon } from "@phosphor-icons/react";
import type { DomainDictionary } from "../../i18n/domainEn";
import type { UiDictionary } from "../../i18n/en";
import type { HouseholdProfile, MaskType } from "../../types/household";
import type { MemberGuidanceItem, MemberShieldVerdict, ShieldVerdict } from "../../types/plan";
import { FamilyMemberEditor } from "./FamilyMemberEditor";

export interface FamilyShieldMatrixProps {
  dict: UiDictionary;
  domain: DomainDictionary;
  profile: HouseholdProfile;
  onChangeProfile: (next: HouseholdProfile) => void;
  verdicts: readonly MemberShieldVerdict[];
  guidance?: readonly MemberGuidanceItem[];
}

function getVerdictPresentation(dict: UiDictionary, verdict: ShieldVerdict) {
  if (verdict === "go") {
    return { label: dict.verdictGo, color: "#1E6B4F", Icon: ShieldCheck };
  }
  if (verdict === "modify") {
    return { label: dict.verdictModify, color: "#9A5708", Icon: ShieldWarning };
  }
  return { label: dict.verdictStay, color: "#991B1B", Icon: WarningOctagon };
}

function getMaskLabel(dict: UiDictionary, mask: MaskType): string {
  switch (mask) {
    case "n95":
      return dict.maskN95;
    case "surgical":
      return dict.maskSurgical;
    case "cloth":
      return dict.maskCloth;
    default:
      return dict.maskNone;
  }
}

export function FamilyShieldMatrix({
  dict,
  domain,
  profile,
  onChangeProfile,
  verdicts,
  guidance,
}: FamilyShieldMatrixProps) {
  return (
    <section
      id="family"
      aria-labelledby="family-heading"
      className="surface-card p-4 sm:p-6 lg:p-8 space-y-6"
    >
      <div>
        <h2 id="family-heading" className="font-display text-2xl text-[#141615]">
          {dict.familyTitle}
        </h2>
        <p className="mt-1 max-w-[68ch] text-sm text-[#4F5451]">{dict.familySubtitle}</p>
      </div>

      <FamilyMemberEditor
        dict={dict}
        domain={domain}
        profile={profile}
        onChangeProfile={onChangeProfile}
      />

      <div className="grid grid-cols-1 gap-4 sm:gap-6 md:grid-cols-2 xl:grid-cols-3">
        {verdicts.map((item) => {
          const { label, color, Icon } = getVerdictPresentation(dict, item.verdict);
          const aiNote = guidance?.find((g) => g.memberId === item.memberId);

          return (
            <article key={item.memberId} className="recessed-panel p-4 sm:p-5 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-base font-semibold text-[#141615]">{item.label}</h3>
                  <p className="text-xs text-[#4F5451]">
                    {getMaskLabel(dict, item.recommendedMask)}
                  </p>
                </div>
                <div
                  className="inline-flex items-center gap-1.5 text-xs font-semibold"
                  style={{ color }}
                >
                  <Icon size={17} weight="duotone" aria-hidden="true" />
                  <span>{label}</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 border-t border-[#E2DFD7] pt-3 text-xs">
                <div>
                  <div className="text-[#4F5451]">{domain.doseCutLabel}</div>
                  <div className="mt-0.5 font-telemetry text-sm font-semibold text-[#141615]">
                    -{item.pm25ReducedUgDay} {domain.ugPerDayUnit}
                  </div>
                </div>
                <div>
                  <div className="text-[#4F5451]">{domain.unprotectedRiskLabel}</div>
                  <div className="mt-0.5 font-telemetry text-sm font-semibold text-[#141615]">
                    {item.cigarettesEquivalentToday} {domain.cigsPerDayUnit}
                  </div>
                </div>
              </div>

              {aiNote && (
                <div className="border-t border-[#E2DFD7] pt-3 space-y-1 text-xs">
                  <p className="font-medium text-[#141615]">{aiNote.tailoredAdvice}</p>
                  <p className="text-[#4F5451]">{aiNote.precautionReason}</p>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}

export default FamilyShieldMatrix;
