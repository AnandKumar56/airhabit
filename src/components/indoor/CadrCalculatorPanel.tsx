import { Fan } from "@phosphor-icons/react";
import type { DomainDictionary } from "../../i18n/domainEn";
import type { UiDictionary } from "../../i18n/en";
import type { HepaSizingSummary } from "../../types/plan";
import { AnimatedMetricValue } from "../common/AnimatedMetricValue";

interface CadrCalculatorPanelProps {
  dict: UiDictionary;
  domain: DomainDictionary;
  roomSqFt: number;
  onChangeRoomSqFt: (sqFt: number) => void;
  sizing: HepaSizingSummary;
}

export function CadrCalculatorPanel({
  dict,
  domain,
  roomSqFt,
  onChangeRoomSqFt,
  sizing,
}: CadrCalculatorPanelProps) {
  const buildLabel =
    sizing.recommendedDiyBuild === "single_box_fan_hepa"
      ? domain.buildSingleBox
      : domain.buildCorsiBox;

  return (
    <div className="recessed-panel p-5 space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <label htmlFor="room-sqft-range" className="text-xs font-semibold text-[#141615]">
            {dict.roomSizeLabel}:{" "}
            <span className="font-telemetry text-sm">
              {roomSqFt} {domain.sqFtUnit}
            </span>
          </label>
          <input
            id="room-sqft-range"
            type="range"
            min={60}
            max={450}
            step={10}
            value={roomSqFt}
            onChange={(e) => onChangeRoomSqFt(Number(e.target.value))}
            className="mt-2 block w-full sm:w-64 accent-[#141615] cursor-pointer"
          />
        </div>

        <div className="flex items-center gap-2 text-xs font-semibold text-[#141615]">
          <Fan size={18} weight="duotone" aria-hidden="true" />
          <span>{buildLabel}</span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 border-t border-[#E2DFD7] pt-4 sm:grid-cols-3 text-xs">
        <div>
          <div className="text-[#4F5451]">{dict.cadrRequiredLabel}</div>
          <div className="mt-1 font-telemetry text-xl font-semibold text-[#141615]">
            <AnimatedMetricValue value={sizing.requiredCadrM3h} /> m{"\u00b3"}/h
          </div>
          <div className="font-telemetry text-[#4F5451]">
            {sizing.requiredCadrCfm} CFM / {sizing.targetAch} ACH
          </div>
        </div>

        <div>
          <div className="text-[#4F5451]">{dict.tadkaClearLabel}</div>
          <div className="mt-1 font-telemetry text-xl font-semibold text-[#1E6B4F]">
            <AnimatedMetricValue value={sizing.tadkaClearMinutes} /> {domain.minutesUnit}
          </div>
          <div className="text-[#4F5451]">{domain.decayRuleNote}</div>
        </div>

        <div>
          <div className="text-[#4F5451]">{domain.roomVolLabel}</div>
          <div className="mt-1 font-telemetry text-xl font-semibold text-[#141615]">
            {Math.round(sizing.roomSqFt * sizing.ceilingFt * 0.0283168)} m{"\u00b3"}
          </div>
          <div className="text-[#4F5451]">{domain.deratedLossNote}</div>
        </div>
      </div>
    </div>
  );
}
