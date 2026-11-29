import type { DomainDictionary } from "../../i18n/domainEn";
import type { PollutantKey, PollutantReading } from "../../types/aqi";

interface PollutantStripProps {
  domain: DomainDictionary;
  pollutants: readonly PollutantReading[];
  prominentPollutant: PollutantKey;
}

export function PollutantStrip({ domain, pollutants, prominentPollutant }: PollutantStripProps) {
  return (
    <div className="grid grid-cols-3 gap-x-4 gap-y-3 border-t border-[#E2DFD7] pt-4 sm:grid-cols-6 lg:grid-cols-3">
      {pollutants.map((item) => {
        const isProminent = item.key === prominentPollutant;
        return (
          <div key={item.key} className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs text-[#4F5451]">
              <span className={isProminent ? "font-semibold text-[#141615]" : ""}>
                {item.label}
              </span>
              {isProminent && (
                <span className="text-[11px] font-medium text-[#141615]">{domain.leadBadge}</span>
              )}
            </div>
            <div className="mt-0.5 flex items-baseline gap-1">
              <span className="font-telemetry text-base font-semibold text-[#141615]">
                {item.value}
              </span>
              <span className="font-telemetry text-[11px] text-[#4F5451]">{item.unit}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
