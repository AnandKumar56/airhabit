import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axe from "axe-core";
import { expect, test, vi } from "vitest";
import { ErrorBoundary } from "../../src/components/common/ErrorBoundary.js";
import { FamilyShieldMatrix } from "../../src/components/family/FamilyShieldMatrix.js";
import { ForecastChartSection } from "../../src/components/forecast/ForecastChartSection.js";
import { AqiHeroTelemetry } from "../../src/components/hero/AqiHeroTelemetry.js";
import { LocationPresetBar } from "../../src/components/hero/LocationPresetBar.js";
import { IndoorHacksSection } from "../../src/components/indoor/IndoorHacksSection.js";
import { LiveStatusAnnouncer } from "../../src/components/layout/LiveStatusAnnouncer.js";
import { SkipLink } from "../../src/components/layout/SkipLink.js";
import { TopBar } from "../../src/components/layout/TopBar.js";
import { CommunityBriefCard } from "../../src/components/routine/CommunityBriefCard.js";
import { DailyRoutineSection } from "../../src/components/routine/DailyRoutineSection.js";
import { DOMAIN_BN } from "../../src/i18n/domainBn.js";
import { DOMAIN_EN } from "../../src/i18n/domainEn.js";
import { DOMAIN_HI } from "../../src/i18n/domainHi.js";
import { EN_COPY } from "../../src/i18n/en.js";
import { HI_COPY } from "../../src/i18n/hi.js";
import { BN_COPY } from "../../src/i18n/regional.js";
import { buildMockImpactAndPlan } from "../fixtures/mockData.js";

async function expectNoAxeViolations(container: HTMLElement) {
  const results = await axe.run(container, {
    rules: {
      "color-contrast": { enabled: false },
    },
  });
  expect(results.violations).toEqual([]);
}

const LOCALE_BUNDLES = [
  { code: "en" as const, dict: EN_COPY, domain: DOMAIN_EN },
  { code: "hi" as const, dict: HI_COPY, domain: DOMAIN_HI },
  { code: "bn" as const, dict: BN_COPY, domain: DOMAIN_BN },
];

test.each(LOCALE_BUNDLES)(
  "Hero shell, TopBar, LocationPresetBar, and LiveStatusAnnouncer pass axe-core in $code",
  async (loc) => {
    const { snapshot, plan } = buildMockImpactAndPlan();
    document.documentElement.lang = loc.code;
    const { container } = render(
      <div>
        <SkipLink label={loc.dict.skipToContent} />
        <LiveStatusAnnouncer message="Updated status." />
        <TopBar
          dict={loc.dict}
          locale={loc.code}
          onLocaleChange={vi.fn()}
          accentColor={snapshot.categoryHex}
        />
        <main id="main-content" tabIndex={-1}>
          <LocationPresetBar
            dict={loc.dict}
            domain={loc.domain}
            activePresetId="delhi_family"
            onSelectPresetById={vi.fn()}
            onSelectCity={vi.fn()}
            onUseGps={vi.fn()}
            isLoading={false}
          />
          <AqiHeroTelemetry
            dict={loc.dict}
            domain={loc.domain}
            snapshot={snapshot}
            executiveSummary={plan.executiveSummary}
            inversionExplanation={plan.inversionExplanation}
            isLoading={false}
            errorMessage={null}
            onRetry={vi.fn()}
          />
        </main>
      </div>
    );
    await expectNoAxeViolations(container);
  },
  30000
);

test("FamilyShieldMatrix, IndoorHacksSection, ForecastChartSection, Routine, and Community pass axe-core", async () => {
  const user = userEvent.setup();
  const { snapshot, profile, impact, plan } = buildMockImpactAndPlan();

  const { container } = render(
    <main id="main-content" tabIndex={-1}>
      <h1>{snapshot.cityName}</h1>
      <ForecastChartSection
        dict={EN_COPY}
        domain={DOMAIN_EN}
        hourly={snapshot.hourly48h}
        safestVentilation={snapshot.safestVentilation}
        accentColor={snapshot.categoryHex}
      />
      <FamilyShieldMatrix
        dict={EN_COPY}
        domain={DOMAIN_EN}
        profile={profile}
        onChangeProfile={vi.fn()}
        verdicts={impact.memberVerdicts}
        guidance={plan.memberGuidance}
      />
      <DailyRoutineSection
        dict={EN_COPY}
        domain={DOMAIN_EN}
        impact={impact}
        plan={plan}
        isGeneratingPlan={false}
        aiError={null}
        onRefreshPlan={vi.fn()}
      />
      <CommunityBriefCard
        dict={EN_COPY}
        domain={DOMAIN_EN}
        snapshot={snapshot}
        commuteSwap={impact.commuteSwap}
      />
      <IndoorHacksSection
        dict={EN_COPY}
        domain={DOMAIN_EN}
        roomSqFt={profile.roomSqFt}
        onChangeRoomSqFt={vi.fn()}
        sizing={impact.hepaSizing}
        safestVentilation={snapshot.safestVentilation}
        plan={plan}
      />
    </main>
  );

  await user.click(screen.getByRole("button", { name: EN_COPY.toggleTableShow }));
  await screen.findByRole("table");
  await expectNoAxeViolations(container);
}, 30000);

test("ErrorBoundary fallback recovery view passes axe-core", async () => {
  const spy = vi.spyOn(console, "error").mockImplementation(() => {});
  function Boom(): null {
    throw new Error("boom");
  }
  const { container } = render(
    <main>
      <h1>AirHabit</h1>
      <ErrorBoundary fallbackTitle="Fallback active">
        <Boom />
      </ErrorBoundary>
    </main>
  );
  await expectNoAxeViolations(container);
  spy.mockRestore();
});
