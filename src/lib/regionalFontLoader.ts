import type { LocaleCode } from "../types/household.js";

const FONT_URLS: Partial<Record<LocaleCode, string>> = {
  hi: "https://fonts.googleapis.com/css2?family=Noto+Sans+Devanagari:wght@400;500;600&display=swap",
  bn: "https://fonts.googleapis.com/css2?family=Noto+Sans+Bengali:wght@400;500;600&display=swap",
};

/**
 * Lazily injects Devanagari or Bengali Google Fonts only when the user selects Hindi or Bengali.
 */
export function ensureRegionalFont(locale: LocaleCode): void {
  const href = FONT_URLS[locale];
  if (!href || typeof document === "undefined") return;
  const id = `airhabit-font-${locale}`;
  if (document.getElementById(id)) return;
  const link = document.createElement("link");
  link.id = id;
  link.rel = "stylesheet";
  link.href = href;
  document.head.appendChild(link);
}
