import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import { ErrorBoundary } from "../../src/components/common/ErrorBoundary.js";
import { AqiHeroTelemetry } from "../../src/components/hero/AqiHeroTelemetry.js";
import { BelowFoldSections } from "../../src/components/layout/BelowFoldSections.js";
import { LiveStatusAnnouncer } from "../../src/components/layout/LiveStatusAnnouncer.js";
import { TopBar } from "../../src/components/layout/TopBar.js";
import { CommunityBriefCard } from "../../src/components/routine/CommunityBriefCard.js";
import { DailyRoutineSection } from "../../src/components/routine/DailyRoutineSection.js";
import { DOMAIN_EN } from "../../src/i18n/domainEn.js";
import { EN_COPY } from "../../src/i18n/en.js";
import { buildMockImpactAndPlan } from "../fixtures/mockData.js";

test("ErrorBoundary catches child exceptions and recovers when Retry view is clicked", async () => {
  const user = userEvent.setup();
  const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});
  let shouldThrow = true;

  function UnstableWidget() {
    if (shouldThrow) throw new Error("Simulated chart crash");
    return <div>Recovered Panel</div>;
  }

  render(
    <ErrorBoundary fallbackTitle="Recovery Panel">
      <UnstableWidget />
    </ErrorBoundary>
  );

  expect(screen.getByRole("alert")).toHaveTextContent("Recovery Panel");
  shouldThrow = false;
  await user.click(screen.getByRole("button", { name: "Retry view" }));
  expect(screen.getByText("Recovered Panel")).toBeInTheDocument();
  consoleSpy.mockRestore();
});

test("TopBar, AqiHeroTelemetry, LiveStatusAnnouncer, DailyRoutineSection, and CommunityBriefCard render cleanly", async () => {
  const user = userEvent.setup();
  const onLocale = vi.fn();
  const onRefresh = vi.fn();
  const writeTextMock = vi.fn().mockResolvedValue(undefined);
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: { writeText: writeTextMock },
  });
  const { snapshot, impact, plan } = buildMockImpactAndPlan();

  render(
    <>
      <LiveStatusAnnouncer message="Updated New Delhi: Indian CPCB NAQI 342." />
      <TopBar
        dict={EN_COPY}
        locale="en"
        onLocaleChange={onLocale}
        accentColor={snapshot.categoryHex}
      />
      <AqiHeroTelemetry
        dict={EN_COPY}
        domain={DOMAIN_EN}
        snapshot={snapshot}
        executiveSummary={plan.executiveSummary}
        inversionExplanation={plan.inversionExplanation}
        isLoading={false}
        errorMessage={null}
        onRetry={vi.fn()}
      />
      <DailyRoutineSection
        dict={EN_COPY}
        domain={DOMAIN_EN}
        impact={impact}
        plan={plan}
        isGeneratingPlan={false}
        aiError={null}
        onRefreshPlan={onRefresh}
      />
      <CommunityBriefCard
        dict={EN_COPY}
        domain={DOMAIN_EN}
        snapshot={snapshot}
        commuteSwap={impact.commuteSwap}
      />
    </>
  );

  expect(screen.getByRole("status")).toHaveTextContent("Indian CPCB NAQI 342");
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("New Delhi (Anand Vihar)");
  await user.click(screen.getByRole("button", { name: EN_COPY.langHiAria }));
  expect(onLocale).toHaveBeenCalledWith("hi");
  await user.click(screen.getByRole("button", { name: EN_COPY.refreshAiBtn }));
  expect(onRefresh).toHaveBeenCalledOnce();
  await user.click(screen.getByRole("button", { name: EN_COPY.societyCopyBtn }));
  expect(writeTextMock).toHaveBeenCalledOnce();
});

test("Hero error/loading states, DailyRoutineSection loading/degraded states, and BelowFoldSections render cleanly", async () => {
  const user = userEvent.setup();
  const onRetry = vi.fn();
  const { snapshot, profile, impact } = buildMockImpactAndPlan();

  const { rerender } = render(
    <AqiHeroTelemetry
      dict={EN_COPY}
      domain={DOMAIN_EN}
      snapshot={null}
      isLoading={true}
      errorMessage={null}
      onRetry={onRetry}
    />
  );
  expect(document.querySelector("[aria-busy='true']")).toBeInTheDocument();

  rerender(
    <AqiHeroTelemetry
      dict={EN_COPY}
      domain={DOMAIN_EN}
      snapshot={null}
      isLoading={false}
      errorMessage="Station unreachable"
      onRetry={onRetry}
    />
  );
  await user.click(screen.getByRole("button", { name: EN_COPY.retryLoad }));
  expect(onRetry).toHaveBeenCalledOnce();

  rerender(
    <AqiHeroTelemetry
      dict={EN_COPY}
      domain={DOMAIN_EN}
      snapshot={{
        ...snapshot,
        prominentPollutant: "o3",
        inversion: { ...snapshot.inversion, regime: "dispersive_mixing", lapseDeltaC: -1.5 },
        safestVentilation: {
          ...snapshot.safestVentilation,
          windowType: "brief_flush_only",
          leadPollutant: "o3",
          avgPm25Naqi: 60,
          avgOverallNaqi: 135,
        },
      }}
      isLoading={false}
      errorMessage={null}
      onRetry={onRetry}
    />
  );
  expect(screen.getAllByText("O3").length).toBeGreaterThanOrEqual(2);

  render(
    <DailyRoutineSection
      dict={EN_COPY}
      domain={DOMAIN_EN}
      impact={impact}
      plan={null}
      isGeneratingPlan={true}
      aiError="Model throttled"
      onRefreshPlan={vi.fn()}
    />
  );
  expect(screen.getByRole("status")).toHaveTextContent(EN_COPY.aiDegradedNotice);

  const Stub = () => <div>Lazy Section Mock</div>;
  const gate = { ref: vi.fn(), inView: true };
  render(
    <BelowFoldSections
      dict={EN_COPY}
      domain={DOMAIN_EN}
      snapshot={snapshot}
      profile={profile}
      onChangeProfile={vi.fn()}
      deterministicImpact={impact}
      metros={[]}
      plan={null}
      generatingPlan={false}
      aiError={null}
      onRefreshPlan={vi.fn()}
      onSelectMetro={vi.fn()}
      gates={{
        forecastGate: gate,
        familyGate: gate,
        routineGate: gate,
        mapGate: gate,
        communityGate: gate,
        indoorGate: gate,
      }}
      LazyForecastChartSection={Stub}
      LazyFamilyShieldMatrix={Stub}
      LazyDailyRoutineSection={Stub}
      LazyIndiaCorridorMap={Stub}
      LazyCommunityBriefCard={Stub}
      LazyIndoorHacksSection={Stub}
    />
  );
  expect(screen.getAllByText("Lazy Section Mock")).toHaveLength(6);
});
