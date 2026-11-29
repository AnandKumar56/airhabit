import path from "node:path";
import {
  readText,
  runSafe,
  scoreCodeQuality,
  scoreEfficiency,
  scoreSecurity,
  walkWorkspace,
} from "./scoreChecks.mjs";
import fs from "node:fs";

const ROOT = process.cwd();
const IGNORE_DIRS = new Set(["node_modules", "dist", ".git", ".playwright-cli", "coverage"]);

function scoreTesting(root) {
  let score = 0;
  const deductions = [];
  const res = runSafe("npm run test:coverage");
  const out = res.output.replace(new RegExp("\\u001b\\[[0-9;?]*[ -/]*[@-~]", "g"), "");
  const tapPass = out.match(/# pass (\d+)/);
  const vitestPass = Array.from(
    out.matchAll(/Tests\s+(?:\d+\s+failed\s*\|\s*)?(\d+)\s+passed/g)
  ).at(-1);
  const tapFail = out.match(/# fail (\d+)/);
  const vitestFail = Array.from(out.matchAll(/Tests\s+(\d+)\s+failed/g)).at(-1);
  const tapCov = out.match(/# all files\s*\|\s*([\d.]+)/);
  const vitestCov = Array.from(
    out.matchAll(/All files\s*\|\s*[\d.]+\s*\|\s*[\d.]+\s*\|\s*[\d.]+\s*\|\s*([\d.]+)/g)
  ).at(-1);

  const passMatch = tapPass ?? vitestPass;
  const covMatch = tapCov ?? vitestCov;
  const passed = passMatch ? Number.parseInt(passMatch[1], 10) : 0;
  const failed = tapFail
    ? Number.parseInt(tapFail[1], 10)
    : vitestFail
    ? Number.parseInt(vitestFail[1], 10)
    : vitestPass
    ? 0
    : 1;
  const lineCov = covMatch ? Number.parseFloat(covMatch[1]) : 0;

  if (res.ok && failed === 0 && passed > 0) score += 30;
  else deductions.push(`Testing (-30): Test suite failed (pass=${passed}, fail=${failed})`);

  if (passed >= 80) score += 25;
  else if (passed >= 65) {
    score += 15;
    deductions.push(`Testing (-10): Only ${passed} passing tests (target >= 80)`);
  } else {
    deductions.push(`Testing (-25): Only ${passed} passing tests`);
  }

  const routeTests = readText(root, "tests/apiRoutes.test.ts");
  if (
    routeTests.includes("400") &&
    routeTests.includes("413") &&
    routeTests.includes("429") &&
    routeTests.includes("503")
  ) {
    score += 20;
  } else {
    deductions.push("Testing (-20): Missing 400/413/429/fallback assertions in tests/apiRoutes.test.ts");
  }

  if (lineCov >= 85) score += 25;
  else if (lineCov >= 75) {
    score += 15;
    deductions.push(`Testing (-10): Measured line coverage ${lineCov}% < 85%`);
  } else {
    deductions.push(`Testing (-25): Measured line coverage ${lineCov}% < 75%`);
  }

  return { score, deductions, passed, failed, lineCov };
}

function scoreAccessibility(root) {
  let score = 0;
  const deductions = [];
  const hook = readText(root, "src/lib/useAirHabitState.ts");
  if (hook.includes("document.documentElement.lang = locale")) score += 15;
  else deductions.push("Accessibility (-15): Missing dynamic document.documentElement.lang sync");

  const topBar = readText(root, "src/components/layout/TopBar.tsx");
  const app = readText(root, "src/App.tsx");
  const hero = readText(root, "src/components/hero/AqiHeroTelemetry.tsx");
  const h1Count = (hero.match(/<h1\b/g) ?? []).length;
  if (
    h1Count === 1 &&
    topBar.includes("<header") &&
    topBar.includes("<nav") &&
    app.includes("<main") &&
    app.includes("<footer") &&
    app.includes("SkipLink")
  ) {
    score += 20;
  } else {
    deductions.push("Accessibility (-20): Landmark, single h1, or SkipLink verification failed");
  }

  const css = readText(root, "src/index.css");
  const presetBar = readText(root, "src/components/hero/LocationPresetBar.tsx");
  if (hero.includes('aria-live="polite"') && presetBar.includes('role="alert"') && css.includes("prefers-reduced-motion")) {
    score += 20;
  } else {
    deductions.push("Accessibility (-20): Missing aria-live, role=alert, or prefers-reduced-motion");
  }

  const chart = readText(root, "src/components/forecast/ForecastChartSection.tsx");
  const chartTbl = readText(root, "src/components/forecast/ForecastDataTable.tsx");
  const map = readText(root, "src/components/routine/IndiaCorridorMap.tsx");
  if (
    chart.includes('role="region"') &&
    chartTbl.includes("<table") &&
    map.includes('role="region"') &&
    map.includes("<table") &&
    !presetBar.includes('role="listbox"')
  ) {
    score += 20;
  } else {
    deductions.push("Accessibility (-20): Chart/map region roles, table fallbacks, or listbox cleanup missing");
  }

  const en = readText(root, "src/i18n/en.ts");
  const hi = readText(root, "src/i18n/hi.ts");
  const bn = readText(root, "src/i18n/regional.ts");
  const keyMatch = (src) => Array.from(src.matchAll(/^\s+([a-zA-Z0-9_]+):/gm)).map((m) => m[1]).sort().join(",");
  if (keyMatch(en) && keyMatch(en) === keyMatch(hi) && keyMatch(en) === keyMatch(bn)) {
    score += 25;
  } else {
    deductions.push("Accessibility (-25): EN/HI/BN dictionary key parity mismatch");
  }

  return { score, deductions };
}

function scoreProblemAlignment(root, files) {
  let score = 0;
  const deductions = [];
  const presets = readText(root, "src/lib/presets/evaluatorPresets.ts");
  const requiredPresets = ["delhi_family", "mumbai_commuter", "kolkata_elderly", "bengaluru_school"];
  if (requiredPresets.every((id) => presets.includes(id))) score += 20;
  else deductions.push("Problem Alignment (-20): Missing one of the 4 India presets");

  const waqi = readText(root, "server/services/waqiClient.ts");
  const aqiR = readText(root, "server/routes/aqiRoute.ts");
  const banned = files.some((f) => {
    const ext = path.extname(f);
    if (![".ts", ".tsx"].includes(ext)) return false;
    return /gemini-2\.5|gemini-2\.0/.test(fs.readFileSync(f, "utf8"));
  });
  if (waqi.includes("MAX_WAQI_STATION_DISTANCE_KM = 35") && aqiR.includes("fetchOpenMeteoAtmosphere") && !banned) {
    score += 25;
  } else {
    deductions.push("Problem Alignment (-25): Missing 35 km WAQI gate, Open-Meteo cascade, or banned Gemini model present");
  }

  const hero = readText(root, "src/components/hero/AqiHeroTelemetry.tsx");
  if (hero.includes("sourceName") && hero.includes("stationOrGrid") && hero.includes("updatedAtIst")) score += 15;
  else deductions.push("Problem Alignment (-15): Provenance fields not rendered in AqiHeroTelemetry.tsx");

  const impactTest = readText(root, "tests/impactAndPersona.test.ts");
  const cpcbTest = readText(root, "tests/cpcbCalculator.test.ts");
  if (impactTest.includes("Persona divergence") && cpcbTest.length > 200) score += 25;
  else deductions.push("Problem Alignment (-25): Missing persona divergence or CPCB physics tests");

  const app = readText(root, "src/App.tsx");
  const rwa = readText(root, "src/components/routine/CommunityBriefCard.tsx");
  if (app.includes("CommunityBriefCard") && rwa.includes("societyCopyBtn")) score += 15;
  else deductions.push("Problem Alignment (-15): Community RWA Brief missing");

  return { score, deductions };
}

const files = walkWorkspace(ROOT, IGNORE_DIRS);
const totalBytes = files.reduce((acc, f) => acc + fs.statSync(f).size, 0);

const code = scoreCodeQuality(ROOT, files);
const sec = scoreSecurity(ROOT, files);
const eff = scoreEfficiency(ROOT, totalBytes);
const tst = scoreTesting(ROOT);
const a11y = scoreAccessibility(ROOT);
const prob = scoreProblemAlignment(ROOT, files);

const axes = [
  { name: "Code Quality", weight: 0.22, score: code.score },
  { name: "Security", weight: 0.18, score: sec.score },
  { name: "Efficiency", weight: 0.15, score: eff.score },
  { name: "Testing", weight: 0.18, score: tst.score },
  { name: "Accessibility", weight: 0.12, score: a11y.score },
  { name: "Problem Alignment", weight: 0.15, score: prob.score },
];

const composite = Number(axes.reduce((acc, a) => acc + a.score * a.weight, 0).toFixed(2));
const allDeductions = [
  ...code.deductions,
  ...sec.deductions,
  ...eff.deductions,
  ...tst.deductions,
  ...a11y.deductions,
  ...prob.deductions,
];

console.log("\nAirHabit Hack2skill Calibrated Preflight Scorecard");
console.log("--------------------------------------------------");
for (const a of axes) {
  console.log(`${a.name.padEnd(20)} | Weight ${String(Math.round(a.weight * 100)).padStart(2)}% | Score ${String(a.score).padStart(3)}/100`);
}
console.log("--------------------------------------------------");
console.log(`Weighted Composite   : ${composite}/100 (Rank-1 Benchmark: 97.8)`);
console.log(`Repo Size (tracked)  : ${eff.totalMb} MB (${files.length} files)`);
console.log(`Tests & Coverage     : ${tst.passed} passed, ${tst.failed} failed, ${tst.lineCov}% lines`);

if (allDeductions.length > 0) {
  console.log("\nDeductions:");
  for (const d of allDeductions) console.log(`- ${d}`);
}

const hardFailure = code.score < 70 || tst.failed > 0 || eff.totalMb >= 10 || eff.score < 50;
if (hardFailure) process.exit(1);
