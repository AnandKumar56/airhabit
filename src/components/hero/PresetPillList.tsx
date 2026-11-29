/**
 * @fileoverview Quick-select Indian household evaluator preset pills.
 */

import { getPresetLabel } from "../../i18n/index.js";
import type { UiDictionary } from "../../i18n/en.js";
import type { EvaluatorPreset } from "../../types/household.js";

const PRESET_IDS: readonly EvaluatorPreset["id"][] = [
  "delhi_family",
  "mumbai_commuter",
  "kolkata_elderly",
  "bengaluru_school",
];

interface PresetPillListProps {
  dict: UiDictionary;
  activePresetId: EvaluatorPreset["id"] | null;
  isLoading: boolean;
  onSelectPresetById: (id: EvaluatorPreset["id"]) => void;
}

/** Renders accessible toggle buttons for the four curated India evaluator presets. */
export function PresetPillList({
  dict,
  activePresetId,
  isLoading,
  onSelectPresetById,
}: PresetPillListProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-xs font-medium text-[#4F5451] mr-1">{dict.presetsHeading}:</span>
      {PRESET_IDS.map((presetId) => {
        const isActive = activePresetId === presetId;
        return (
          <button
            key={presetId}
            type="button"
            aria-pressed={isActive}
            disabled={isLoading}
            onClick={() => onSelectPresetById(presetId)}
            className={`relative rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isActive ? "text-[#FFFFFF]" : "bg-[#EFECE4] text-[#4F5451] hover:text-[#141615]"
            }`}
          >
            {isActive && (
              <span className="absolute inset-0 rounded-full bg-[#141615] transition-opacity duration-150" />
            )}
            <span className="relative z-10">{getPresetLabel(dict, presetId)}</span>
          </button>
        );
      })}
    </div>
  );
}
