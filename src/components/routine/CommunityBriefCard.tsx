import { Check, Copy, UsersThree } from "@phosphor-icons/react";
import { useState } from "react";
import { notifyToast } from "../../lib/notifyToast";
import type { DomainDictionary } from "../../i18n/domainEn";
import type { UiDictionary } from "../../i18n/en";
import type { LiveAqiSnapshot } from "../../types/aqi";
import type { CommuteSwapSummary } from "../../types/plan";

export interface CommunityBriefCardProps {
  dict: UiDictionary;
  domain: DomainDictionary;
  snapshot: LiveAqiSnapshot;
  commuteSwap: CommuteSwapSummary;
}

export function CommunityBriefCard({
  dict,
  domain,
  snapshot,
  commuteSwap,
}: CommunityBriefCardProps) {
  const [copied, setCopied] = useState(false);

  const catLabel = domain.categories[snapshot.category] ?? snapshot.category;
  const commuteLabel = domain.commuteShort[commuteSwap.recommendedMode];
  const briefText = domain.societyTemplate
    .replaceAll("{city}", snapshot.cityName)
    .replaceAll("{naqi}", String(snapshot.naqi))
    .replaceAll("{cat}", catLabel)
    .replaceAll("{start}", snapshot.safestVentilation.startLabelIst)
    .replaceAll("{end}", snapshot.safestVentilation.endLabelIst)
    .replaceAll("{commute}", commuteLabel);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(briefText);
      setCopied(true);
      notifyToast("success", domain.copyBriefSuccess);
      setTimeout(() => setCopied(false), 2400);
    } catch {
      notifyToast("error", domain.copyBriefFail);
    }
  }

  return (
    <section aria-labelledby="community-heading" className="surface-card p-4 sm:p-6 space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-2.5">
          <UsersThree
            size={22}
            weight="duotone"
            className="text-[#1E6B4F] mt-0.5 shrink-0"
            aria-hidden="true"
          />
          <div>
            <h2 id="community-heading" className="font-display text-2xl text-[#141615]">
              {dict.societyTitle}
            </h2>
            <p className="mt-1 text-xs text-[#4F5451]">{dict.societySubtitle}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void handleCopy()}
          className="inline-flex items-center gap-1.5 rounded-[12px] bg-[#141615] px-4 py-2 text-xs font-semibold text-[#FFFFFF] hover:bg-[#2A2D2B] whitespace-nowrap shrink-0 cursor-pointer"
        >
          {copied ? (
            <Check size={15} weight="bold" aria-hidden="true" />
          ) : (
            <Copy size={15} weight="regular" aria-hidden="true" />
          )}
          <span>{dict.societyCopyBtn}</span>
        </button>
      </div>

      <p className="recessed-panel p-4 text-xs leading-relaxed text-[#141615] select-all">
        {briefText}
      </p>
    </section>
  );
}

export default CommunityBriefCard;
