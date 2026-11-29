/**
 * @fileoverview Localized screen-reader live status messages for city transitions,
 * language changes, and AI guidance synthesis completion.
 */

import type { LocaleCode } from "../types/household.js";

/** Localized formatting helpers for polite `role="status"` announcements. */
export const STATUS_ANNOUNCER_COPY: Record<
  LocaleCode,
  {
    languageSwitched: string;
    cityLoaded: (city: string, naqi: number, category: string) => string;
    planUpdated: (city: string) => string;
  }
> = {
  en: {
    languageSwitched: "Interface language switched to English.",
    cityLoaded: (city, naqi, category) => `Updated ${city}: Indian CPCB NAQI ${naqi}, ${category}.`,
    planUpdated: (city) => `Personalized clean-air daily routine updated for ${city}.`,
  },
  hi: {
    languageSwitched:
      "\u092d\u093e\u0937\u093e \u0939\u093f\u0902\u0926\u0940 \u092e\u0947\u0902 \u092c\u0926\u0932 \u0917\u0908 \u0939\u0948\u0964",
    cityLoaded: (city, naqi, category) =>
      `${city}: \u0938\u0940\u092a\u0940\u0938\u0940\u092c\u0940 \u090f\u0928\u090f\u0915\u094d\u092f\u0942\u0906\u0908 ${naqi}, ${category}\u0964`,
    planUpdated: (city) =>
      `${city} \u0915\u0947 \u0932\u093f\u090f \u0926\u0948\u0928\u093f\u0915 \u092f\u094b\u091c\u0928\u093e \u0905\u092a\u0921\u0947\u091f \u0939\u094b \u0917\u0908 \u0939\u0948\u0964`,
  },
  bn: {
    languageSwitched:
      "\u09ad\u09be\u09b7\u09be \u09ac\u09be\u0982\u09b2\u09be\u09af\u09bc \u09aa\u09b0\u09bf\u09ac\u09b0\u09cd\u09a4\u09bf\u09a4 \u09b9\u09af\u09bc\u09c7\u099b\u09c7\u0964",
    cityLoaded: (city, naqi, category) =>
      `${city}: \u09b8\u09bf\u09aa\u09bf\u09b8\u09bf\u09ac\u09bf \u098f\u09a8\u098f\u0995\u09bf\u0989\u0986\u0987 ${naqi}, ${category}\u0964`,
    planUpdated: (city) =>
      `${city} \u098f\u09b0 \u09a6\u09c8\u09a8\u09bf\u0995 \u09aa\u09b0\u09bf\u0995\u09b2\u09cd\u09aa\u09a8\u09be \u0986\u09aa\u09a1\u09c7\u099f \u09b9\u09af\u09bc\u09c7\u099b\u09c7\u0964`,
  },
};
