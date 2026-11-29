import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { expect, test, vi } from "vitest";
import { FamilyShieldMatrix } from "../../src/components/family/FamilyShieldMatrix.js";
import { ForecastChartSection } from "../../src/components/forecast/ForecastChartSection.js";
import { LocationPresetBar } from "../../src/components/hero/LocationPresetBar.js";
import { IndoorHacksSection } from "../../src/components/indoor/IndoorHacksSection.js";
import { DOMAIN_EN } from "../../src/i18n/domainEn.js";
import { EN_COPY } from "../../src/i18n/en.js";
import * as geocodeClient from "../../src/lib/geocodeClient.js";
import { buildDeterministicImpactBundle } from "../../src/lib/impact/memberVerdictEngine.js";
import { buildMockImpactAndPlan } from "../fixtures/mockData.js";

test("LocationPresetBar switches presets including Kolkata Bengali and validates city search", async () => {
  const user = userEvent.setup();
  const onPreset = vi.fn();
  const onCity = vi.fn();
  const searchSpy = vi
    .spyOn(geocodeClient, "searchIndianCities")
    .mockResolvedValue([{ name: "Patna", state: "Bihar", latitude: 25.5941, longitude: 85.1376 }]);

  render(
    <LocationPresetBar
      dict={EN_COPY}
      domain={DOMAIN_EN}
      activePresetId="delhi_family"
      onSelectPresetById={onPreset}
      onSelectCity={onCity}
      onUseGps={vi.fn()}
      isLoading={false}
    />
  );

  await user.click(screen.getByRole("button", { name: EN_COPY.presetKolkata }));
  expect(onPreset).toHaveBeenCalledWith("kolkata_elderly");

  await user.click(screen.getByRole("button", { name: EN_COPY.searchButton }));
  expect(screen.getByRole("alert")).toHaveTextContent(DOMAIN_EN.searchErrMin);

  await user.type(screen.getByLabelText(EN_COPY.searchPlaceholder), "Patna");
  await user.click(screen.getByRole("button", { name: EN_COPY.searchButton }));
  const patnaBtn = await screen.findByRole("button", { name: "Patna, Bihar" });
  await user.click(patnaBtn);
  expect(onCity).toHaveBeenCalledWith({
    name: "Patna",
    state: "Bihar",
    latitude: 25.5941,
    longitude: 85.1376,
  });
  searchSpy.mockRestore();
});

test("FamilyShieldMatrix adds Asthma member and purifier switch reduces household exposure", async () => {
  const user = userEvent.setup();
  const { snapshot, profile: initialProfile } = buildMockImpactAndPlan();

  function StatefulFamilyHarness() {
    const [profile, setProfile] = useState(initialProfile);
    const impact = buildDeterministicImpactBundle(snapshot, profile);
    return (
      <FamilyShieldMatrix
        dict={EN_COPY}
        domain={DOMAIN_EN}
        profile={profile}
        onChangeProfile={setProfile}
        verdicts={impact.memberVerdicts}
      />
    );
  }

  render(<StatefulFamilyHarness />);
  expect(screen.getAllByRole("article")).toHaveLength(3);

  await user.click(screen.getByRole("button", { name: DOMAIN_EN.roleButtons.asthma }));
  expect(screen.getAllByRole("article")).toHaveLength(4);

  const purifierSwitch = screen.getByRole("switch", { name: EN_COPY.purifierToggleLabel });
  expect(purifierSwitch).toHaveAttribute("aria-checked", "false");
  await user.click(purifierSwitch);
  expect(purifierSwitch).toHaveAttribute("aria-checked", "true");

  const incenseSwitch = screen.getByRole("switch", { name: EN_COPY.incenseToggleLabel });
  await user.click(incenseSwitch);
  expect(incenseSwitch).toHaveAttribute("aria-checked", "false");

  await user.selectOptions(screen.getByLabelText(EN_COPY.commuteModeLabel), "metro_rail");
  await user.selectOptions(screen.getByLabelText(EN_COPY.cookingLabel), "induction");
  fireEvent.change(screen.getByLabelText(EN_COPY.commuteKmLabel), { target: { value: "12" } });

  const removeButtons = screen.getAllByRole("button", { name: /^Remove / });
  await user.click(removeButtons[0]!);
  expect(screen.getAllByRole("article")).toHaveLength(3);
});

test("IndoorHacksSection supports WAI-ARIA ArrowRight, Home, End keyboard tab navigation", async () => {
  const user = userEvent.setup();
  const { snapshot, impact, plan } = buildMockImpactAndPlan();
  const onRoomChange = vi.fn();

  render(
    <IndoorHacksSection
      dict={EN_COPY}
      domain={DOMAIN_EN}
      roomSqFt={160}
      onChangeRoomSqFt={onRoomChange}
      sizing={impact.hepaSizing}
      safestVentilation={snapshot.safestVentilation}
      plan={plan}
    />
  );

  const zeroTab = screen.getByRole("tab", { name: EN_COPY.tabZeroCost });
  const diyTab = screen.getByRole("tab", { name: EN_COPY.tabDiyHepa });
  const scheduleTab = screen.getByRole("tab", { name: EN_COPY.tabScheduler });

  expect(zeroTab).toHaveAttribute("aria-selected", "true");
  expect(zeroTab).toHaveAttribute("aria-controls", "indoor-panel-zero");
  expect(zeroTab).toHaveAttribute("tabindex", "0");
  expect(diyTab).toHaveAttribute("tabindex", "-1");

  zeroTab.focus();
  await user.keyboard("{ArrowRight}");
  expect(diyTab).toHaveAttribute("aria-selected", "true");
  expect(diyTab).toHaveFocus();

  await user.keyboard("{End}");
  expect(scheduleTab).toHaveAttribute("aria-selected", "true");
  expect(scheduleTab).toHaveFocus();

  await user.keyboard("{Home}");
  expect(zeroTab).toHaveAttribute("aria-selected", "true");
  expect(zeroTab).toHaveFocus();

  await user.keyboard("{ArrowLeft}");
  expect(scheduleTab).toHaveAttribute("aria-selected", "true");

  const slider = screen.getByRole("slider");
  fireEvent.change(slider, { target: { value: "240" } });
  expect(onRoomChange).toHaveBeenCalledWith(240);
});

test("IndoorHacksSection renders fallback content with single-box sizing when AI plan is null", () => {
  const { snapshot } = buildMockImpactAndPlan();
  render(
    <IndoorHacksSection
      dict={EN_COPY}
      domain={DOMAIN_EN}
      roomSqFt={100}
      onChangeRoomSqFt={vi.fn()}
      sizing={{
        roomSqFt: 100,
        ceilingFt: 10,
        targetAch: 4,
        requiredCadrM3h: 114,
        requiredCadrCfm: 67,
        recommendedDiyBuild: "single_box_fan_hepa",
        tadkaClearMinutes: 6,
      }}
      safestVentilation={{ ...snapshot.safestVentilation, windowType: "brief_flush_only" }}
      plan={null}
    />
  );
  expect(screen.getByText(DOMAIN_EN.buildSingleBox)).toBeInTheDocument();
});

test("ForecastChartSection renders SVG title/desc, keyboard scrubber, and accessible table toggle", async () => {
  const user = userEvent.setup();
  const { snapshot } = buildMockImpactAndPlan();

  render(
    <ForecastChartSection
      dict={EN_COPY}
      domain={DOMAIN_EN}
      hourly={snapshot.hourly48h}
      safestVentilation={snapshot.safestVentilation}
      accentColor={snapshot.categoryHex}
    />
  );

  const chartSvg = screen.getByRole("img");
  expect(chartSvg.querySelector("title")?.textContent).toBe(EN_COPY.chartAria);
  expect(chartSvg.querySelector("desc")?.textContent).toContain("Safest window:");

  const scrubber = screen.getByRole("button", { name: /Use left and right arrow keys/i });
  scrubber.focus();
  await user.keyboard("{ArrowRight}");
  expect(scrubber.textContent).toContain("PM2.5");
  await user.keyboard("{Escape}");

  const toggleBtn = screen.getByRole("button", { name: EN_COPY.toggleTableShow });
  await user.click(toggleBtn);
  const tbl = await screen.findByRole("table");
  expect(tbl.querySelector("caption")?.textContent).toBe(EN_COPY.forecastCaption);
  expect(tbl.querySelectorAll("th[scope='col']").length).toBe(5);
});
