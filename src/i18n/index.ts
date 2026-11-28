import type { LocaleCode } from "../types/household.js";
import { DOMAIN_EN, type DomainDictionary } from "./domainEn.js";
import { EN_COPY, type UiDictionary } from "./en.js";

const DICTIONARIES: Partial<Record<LocaleCode, UiDictionary>> = {
  en: EN_COPY,
};

const DOMAIN_DICTIONARIES: Partial<Record<LocaleCode, DomainDictionary>> = {
  en: DOMAIN_EN,
};

export async function loadLocaleBundle(locale: LocaleCode): Promise<void> {
  if (locale === "en") return;
  if (locale === "hi" && (!DICTIONARIES.hi || !DOMAIN_DICTIONARIES.hi)) {
    const [{ HI_COPY }, { DOMAIN_HI }] = await Promise.all([
      import("./hi.js"),
      import("./domainHi.js"),
    ]);
    DICTIONARIES.hi = HI_COPY;
    DOMAIN_DICTIONARIES.hi = DOMAIN_HI;
    return;
  }
  if (locale === "bn" && (!DICTIONARIES.bn || !DOMAIN_DICTIONARIES.bn)) {
    const [{ BN_COPY }, { DOMAIN_BN }] = await Promise.all([
      import("./regional.js"),
      import("./domainBn.js"),
    ]);
    DICTIONARIES.bn = BN_COPY;
    DOMAIN_DICTIONARIES.bn = DOMAIN_BN;
  }
}

export function getDictionary(locale: LocaleCode): UiDictionary {
  return DICTIONARIES[locale] ?? EN_COPY;
}

export function getDomainDictionary(locale: LocaleCode): DomainDictionary {
  return DOMAIN_DICTIONARIES[locale] ?? DOMAIN_EN;
}

export function getPresetLabel(
  dict: UiDictionary,
  id: "delhi_family" | "mumbai_commuter" | "kolkata_elderly" | "bengaluru_school"
): string {
  switch (id) {
    case "delhi_family":
      return dict.presetDelhi;
    case "mumbai_commuter":
      return dict.presetMumbai;
    case "kolkata_elderly":
      return dict.presetKolkata;
    case "bengaluru_school":
      return dict.presetBengaluru;
  }
}
