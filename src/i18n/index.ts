import type { LocaleCode } from "../types/household.js";
import { DOMAIN_BN } from "./domainBn.js";
import { DOMAIN_EN, type DomainDictionary } from "./domainEn.js";
import { DOMAIN_HI } from "./domainHi.js";
import { EN_COPY, type UiDictionary } from "./en.js";
import { HI_COPY } from "./hi.js";
import { BN_COPY } from "./regional.js";

const DICTIONARIES: Record<LocaleCode, UiDictionary> = {
  en: EN_COPY,
  hi: HI_COPY,
  bn: BN_COPY,
};

const DOMAIN_DICTIONARIES: Record<LocaleCode, DomainDictionary> = {
  en: DOMAIN_EN,
  hi: DOMAIN_HI,
  bn: DOMAIN_BN,
};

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
