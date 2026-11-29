import type { UiDictionary } from "../../i18n/en";
import type { LocaleCode } from "../../types/household";
import { BrandMark } from "./BrandMark";

interface TopBarProps {
  dict: UiDictionary;
  locale: LocaleCode;
  onLocaleChange: (locale: LocaleCode) => void;
  accentColor: string;
}

const LOCALE_OPTIONS: ReadonlyArray<{
  code: LocaleCode;
  label: string;
  ariaKey: "langEnAria" | "langHiAria" | "langBnAria";
}> = [
  { code: "en", label: "EN", ariaKey: "langEnAria" },
  { code: "hi", label: "\u0939\u093f\u0902", ariaKey: "langHiAria" },
  { code: "bn", label: "\u09ac\u09be\u0982", ariaKey: "langBnAria" },
];

export function TopBar({ dict, locale, onLocaleChange, accentColor }: TopBarProps) {
  return (
    <header className="border-b border-[#E2DFD7] bg-[#F7F5F0]">
      <div className="mx-auto flex w-full max-w-[1440px] 2xl:max-w-[1600px] items-center justify-between gap-4 sm:gap-8 px-3 sm:px-6 lg:px-8 xl:px-10 py-3.5">
        <a
          href="#top"
          className="flex items-center gap-2.5 text-[#141615] no-underline whitespace-nowrap shrink-0"
        >
          <BrandMark accentColor={accentColor} />
          <span className="font-display text-xl font-medium tracking-tight">AirHabit</span>
        </a>

        <nav
          aria-label={dict.navAria}
          className="hidden md:flex items-center gap-6 text-sm font-medium text-[#4F5451]"
        >
          <a
            href="#forecast"
            className="hover:text-[#141615] transition-colors whitespace-nowrap shrink-0"
          >
            {dict.navForecast}
          </a>
          <a
            href="#family"
            className="hover:text-[#141615] transition-colors whitespace-nowrap shrink-0"
          >
            {dict.navFamily}
          </a>
          <a
            href="#routine"
            className="hover:text-[#141615] transition-colors whitespace-nowrap shrink-0"
          >
            {dict.navRoutine}
          </a>
          <a
            href="#indoor"
            className="hover:text-[#141615] transition-colors whitespace-nowrap shrink-0"
          >
            {dict.navIndoor}
          </a>
        </nav>

        <div
          role="group"
          aria-label={dict.langAria}
          className="inline-flex items-center gap-1 rounded-full bg-[#EFECE4] p-1 shrink-0"
        >
          {LOCALE_OPTIONS.map((opt) => {
            const active = locale === opt.code;
            return (
              <button
                key={opt.code}
                type="button"
                aria-label={dict[opt.ariaKey]}
                aria-pressed={active}
                onClick={() => onLocaleChange(opt.code)}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? "bg-[#FFFFFF] text-[#141615] shadow-xs"
                    : "text-[#4F5451] hover:text-[#141615]"
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>
    </header>
  );
}
