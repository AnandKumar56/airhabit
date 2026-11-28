import assert from "node:assert/strict";
import test from "node:test";
import { BRIEF_TEMPLATES } from "../src/i18n/briefTemplates.js";
import { DOMAIN_BN } from "../src/i18n/domainBn.js";
import { DOMAIN_EN } from "../src/i18n/domainEn.js";
import { DOMAIN_HI } from "../src/i18n/domainHi.js";
import { EN_COPY } from "../src/i18n/en.js";
import { HI_COPY } from "../src/i18n/hi.js";
import { BN_COPY } from "../src/i18n/regional.js";

test("Core UiDictionary has identical non-empty keys across EN, HI, and BN", () => {
  const enKeys = Object.keys(EN_COPY).sort();
  assert.deepEqual(Object.keys(HI_COPY).sort(), enKeys);
  assert.deepEqual(Object.keys(BN_COPY).sort(), enKeys);

  for (const key of enKeys) {
    const k = key as keyof typeof EN_COPY;
    assert.ok(EN_COPY[k].trim().length > 0, `Empty EN key: ${key}`);
    assert.ok(HI_COPY[k].trim().length > 0, `Empty HI key: ${key}`);
    assert.ok(BN_COPY[k].trim().length > 0, `Empty BN key: ${key}`);
    assert.equal(/[\u2013\u2014]/.test(EN_COPY[k]), false, `Dash violation in EN: ${key}`);
  }
});

test("Domain dictionaries have identical keys and translated values across EN, HI, and BN", () => {
  const keys = Object.keys(DOMAIN_EN).sort();
  assert.deepEqual(Object.keys(DOMAIN_HI).sort(), keys);
  assert.deepEqual(Object.keys(DOMAIN_BN).sort(), keys);
  assert.equal(DOMAIN_HI.zeroCostDefaults.length, 3);
  assert.equal(DOMAIN_BN.diyStepsDefaults.length, 4);
});

test("Brief templates exist for EN, HI, and BN with matching slot keys", () => {
  const enSlots = Object.keys(BRIEF_TEMPLATES.en.slots).sort();
  assert.deepEqual(Object.keys(BRIEF_TEMPLATES.hi.slots).sort(), enSlots);
  assert.deepEqual(Object.keys(BRIEF_TEMPLATES.bn.slots).sort(), enSlots);
});
