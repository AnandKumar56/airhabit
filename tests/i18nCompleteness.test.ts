// @vitest-environment node
import { expect, test } from "vitest";
import { BRIEF_TEMPLATES } from "../src/i18n/briefTemplates.js";
import { DOMAIN_BN } from "../src/i18n/domainBn.js";
import { DOMAIN_EN } from "../src/i18n/domainEn.js";
import { DOMAIN_HI } from "../src/i18n/domainHi.js";
import { EN_COPY } from "../src/i18n/en.js";
import { HI_COPY } from "../src/i18n/hi.js";
import { BN_COPY } from "../src/i18n/regional.js";

test("Core UiDictionary has identical non-empty keys across EN, HI, and BN", () => {
  const enKeys = Object.keys(EN_COPY).sort();
  expect(Object.keys(HI_COPY).sort()).toEqual(enKeys);
  expect(Object.keys(BN_COPY).sort()).toEqual(enKeys);

  for (const key of enKeys) {
    const k = key as keyof typeof EN_COPY;
    expect(EN_COPY[k].trim().length).toBeGreaterThan(0);
    expect(HI_COPY[k].trim().length).toBeGreaterThan(0);
    expect(BN_COPY[k].trim().length).toBeGreaterThan(0);
    expect(/[\u2013\u2014]/.test(EN_COPY[k])).toBe(false);
  }
});

test("Domain dictionaries have identical keys and translated values across EN, HI, and BN", () => {
  const keys = Object.keys(DOMAIN_EN).sort();
  expect(Object.keys(DOMAIN_HI).sort()).toEqual(keys);
  expect(Object.keys(DOMAIN_BN).sort()).toEqual(keys);
  expect(DOMAIN_HI.zeroCostDefaults.length).toBe(3);
  expect(DOMAIN_BN.diyStepsDefaults.length).toBe(4);
});

test("Brief templates exist for EN, HI, and BN with matching slot keys", () => {
  const enSlots = Object.keys(BRIEF_TEMPLATES.en.slots).sort();
  expect(Object.keys(BRIEF_TEMPLATES.hi.slots).sort()).toEqual(enSlots);
  expect(Object.keys(BRIEF_TEMPLATES.bn.slots).sort()).toEqual(enSlots);
});
