import { Crosshair, MagnifyingGlass } from "@phosphor-icons/react";
import { useState, type FormEvent } from "react";
import { getPresetLabel } from "../../i18n";
import type { DomainDictionary } from "../../i18n/domainEn";
import type { UiDictionary } from "../../i18n/en";
import type { GeocodeResult } from "../../lib/apiClient";
import type { EvaluatorPreset } from "../../types/household";

const PRESET_IDS: readonly EvaluatorPreset["id"][] = [
  "delhi_family",
  "mumbai_commuter",
  "kolkata_elderly",
  "bengaluru_school",
];

interface LocationPresetBarProps {
  dict: UiDictionary;
  domain: DomainDictionary;
  activePresetId: EvaluatorPreset["id"] | null;
  onSelectPresetById: (id: EvaluatorPreset["id"]) => void;
  onSelectCity: (city: GeocodeResult) => void;
  onUseGps: () => void;
  isLoading: boolean;
}

export function LocationPresetBar({
  dict,
  domain,
  activePresetId,
  onSelectPresetById,
  onSelectCity,
  onUseGps,
  isLoading,
}: LocationPresetBarProps) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<GeocodeResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  async function handleSearch(e: FormEvent) {
    e.preventDefault();
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setSearchError(domain.searchErrMin);
      return;
    }
    setSearching(true);
    setSearchError(null);
    try {
      const { searchIndianCities } = await import("../../lib/geocodeClient");
      const found = await searchIndianCities(trimmed);
      setResults(found);
      if (found.length === 0) {
        setSearchError(domain.searchErrNone);
      }
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : domain.searchErrFail);
    } finally {
      setSearching(false);
    }
  }

  return (
    <section aria-label={dict.presetRegionAria} className="space-y-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <form onSubmit={handleSearch} className="relative flex flex-1 flex-col gap-2 sm:flex-row sm:items-center">
          <label htmlFor="city-search-input" className="sr-only">
            {dict.searchPlaceholder}
          </label>
          <div className="relative flex-1">
            <MagnifyingGlass
              size={16}
              weight="regular"
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#4F5451]"
              aria-hidden="true"
            />
            <input
              id="city-search-input"
              type="text"
              value={query}
              onFocus={() => void import("../../lib/geocodeClient")}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={dict.searchPlaceholder}
              className="w-full rounded-[12px] border border-[#E2DFD7] bg-[#FFFFFF] py-2.5 pl-10 pr-4 text-sm text-[#141615] placeholder:text-[#4F5451]"
            />
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="submit"
              disabled={searching || isLoading}
              className="flex-1 sm:flex-none rounded-[12px] bg-[#141615] px-4 py-2.5 text-sm font-medium text-[#FFFFFF] hover:bg-[#2A2D2B] disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {dict.searchButton}
            </button>
            <button
              type="button"
              onClick={onUseGps}
              disabled={isLoading}
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 rounded-[12px] border border-[#E2DFD7] bg-[#FFFFFF] px-3.5 py-2.5 text-sm font-medium text-[#141615] hover:bg-[#EFECE4] disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Crosshair size={16} weight="regular" aria-hidden="true" />
              <span>{dict.useGps}</span>
            </button>
          </div>
        </form>
      </div>

      {searchError && (
        <p role="alert" className="text-xs font-medium text-[#991B1B]">
          {searchError}
        </p>
      )}

      {results.length > 0 && (
        <div role="region" aria-label={dict.cityListAria} className="surface-card p-3">
          <ul className="flex flex-wrap gap-2">
            {results.map((city) => (
              <li key={`${city.name}-${city.latitude}-${city.longitude}`}>
                <button
                  type="button"
                  onClick={() => {
                    onSelectCity(city);
                    setResults([]);
                    setQuery(`${city.name}, ${city.state}`);
                  }}
                  className="rounded-full border border-[#E2DFD7] bg-[#F7F5F0] px-3.5 py-1.5 text-xs font-medium text-[#141615] hover:bg-[#EFECE4] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {city.name}, {city.state}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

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
    </section>
  );
}
