import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

export function runSafe(cmd) {
  try {
    const stdout = execSync(cmd, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
    return { ok: true, output: stdout };
  } catch (err) {
    const out = `${err?.stdout ?? ""}\n${err?.stderr ?? ""}`;
    return { ok: false, output: out };
  }
}

export function walkWorkspace(root, ignoreDirs) {
  const files = [];
  function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (ignoreDirs.has(entry.name)) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else files.push(full);
    }
  }
  walk(root);
  return files;
}

export function readText(root, rel) {
  const full = path.join(root, rel);
  return fs.existsSync(full) ? fs.readFileSync(full, "utf8") : "";
}

export function scoreCodeQuality(root, files) {
  let score = 0;
  const deductions = [];
  const tsc = runSafe("npx tsc --noEmit");
  if (tsc.ok) score += 25;
  else deductions.push("Code Quality (-25): npx tsc --noEmit failed");

  const eslint = runSafe("npx eslint src server api server.ts");
  if (eslint.ok) score += 25;
  else deductions.push("Code Quality (-25): ESLint reported errors or warnings");

  const over220 = [];
  const i18nOver150 = [];
  const anyMatches = [];
  const dashOrNonAscii = [];

  for (const full of files) {
    const rel = path.relative(root, full);
    const ext = path.extname(full);
    if (![".ts", ".tsx", ".css"].includes(ext)) continue;
    const text = fs.readFileSync(full, "utf8");
    const lines = text.split(/\r?\n/).length;
    if (lines > 220) over220.push(`${rel} (${lines})`);
    if (rel.startsWith(`src${path.sep}i18n${path.sep}`) && lines > 150) i18nOver150.push(`${rel} (${lines})`);
    if ((rel.startsWith("src" + path.sep) || rel.startsWith("server" + path.sep)) && /:\s*any\b|\bas\s+any\b/.test(text)) {
      anyMatches.push(rel);
    }
    if (!rel.startsWith(`src${path.sep}i18n${path.sep}`) && (/[\u2013\u2014]/.test(text) || /[^\x00-\x7F]/.test(text))) {
      dashOrNonAscii.push(rel);
    }
  }

  if (over220.length === 0 && i18nOver150.length === 0) score += 15;
  else deductions.push(`Code Quality (-15): Line budget exceeded in ${[...over220, ...i18nOver150].join(", ")}`);

  if (anyMatches.length === 0) score += 10;
  else deductions.push(`Code Quality (-10): Explicit any found in ${anyMatches.join(", ")}`);

  if (dashOrNonAscii.length === 0) score += 10;
  else deductions.push(`Code Quality (-10): Em/en-dash or non-ASCII found in ${dashOrNonAscii.join(", ")}`);

  const docsOk = ["README.md", "docs/ARCHITECTURE.md", "docs/API_CONTRACT.md"].every(
    (d) => readText(root, d).trim().length > 300
  );
  const requiredDeployFiles = [
    ".github/workflows/ci.yml",
    "LICENSE",
    "vercel.json",
    "api/index.ts",
    "server/createApp.ts",
  ];
  const deployOk =
    requiredDeployFiles.every((f) => fs.existsSync(path.join(root, f))) &&
    !readText(root, "server/createApp.ts").includes("vite") &&
    readText(root, "api/index.ts").includes("createApiApp");
  if (docsOk && deployOk) score += 15;
  else {
    deductions.push(
      "Code Quality (-15): Missing docs, CI/license/Vercel files, or invalid server/createApp split"
    );
  }

  return { score, deductions };
}

export function scoreSecurity(root, files) {
  let score = 0;
  const deductions = [];
  const gitignore = readText(root, ".gitignore");
  const giReq = ["node_modules/", "dist/", ".env", ".env.*", "coverage/", ".aistudio/", "bun.lock"];
  const purgedOk = !fs.existsSync(path.join(root, ".aistudio")) && !fs.existsSync(path.join(root, "bun.lock"));
  if (giReq.every((item) => gitignore.includes(item)) && purgedOk) score += 15;
  else deductions.push("Security (-15): .gitignore missing required entries or .aistudio/bun.lock still present");

  const envEx = readText(root, ".env.example");
  const hasSecretPattern = /(AIza[0-9A-Za-z_-]{20,}|sk-[A-Za-z0-9]{20,}|ghp_[A-Za-z0-9]{20,})/;
  if (envEx.includes("GEMINI_API_KEY") && !hasSecretPattern.test(envEx)) score += 15;
  else deductions.push("Security (-15): .env.example missing safe placeholders or contains secret pattern");

  const leaks = [];
  for (const full of files) {
    const rel = path.relative(root, full);
    if (rel === ".env" || rel.startsWith(".env.")) continue;
    const ext = path.extname(full);
    if (![".ts", ".tsx", ".mjs", ".js", ".json", ".html"].includes(ext)) continue;
    const text = fs.readFileSync(full, "utf8");
    if (hasSecretPattern.test(text)) leaks.push(rel);
    if (rel.startsWith("src" + path.sep) && /(GEMINI_API_KEY|WAQI_TOKEN)/.test(text)) leaks.push(rel);
  }
  if (leaks.length === 0) score += 20;
  else deductions.push(`Security (-20): Potential secret or client key reference in ${leaks.join(", ")}`);

  const audit = runSafe("npm audit --omit=dev --json");
  let auditParsed = null;
  const jsonStart = audit.output.indexOf("{");
  if (jsonStart >= 0) {
    try { auditParsed = JSON.parse(audit.output.slice(jsonStart)); } catch { auditParsed = null; }
  }
  if (auditParsed?.error?.code === "ENOLOCK") {
    score += 10;
    deductions.push("Security (-10): Missing package-lock.json; run npm i --package-lock-only to enable npm audit");
  } else if (auditParsed?.metadata?.vulnerabilities) {
    const v = auditParsed.metadata.vulnerabilities;
    if ((v.high ?? 0) === 0 && (v.critical ?? 0) === 0) score += 20;
    else deductions.push(`Security (-20): npm audit found high=${v.high ?? 0}, critical=${v.critical ?? 0}`);
  } else {
    score += 10;
    deductions.push("Security (-10): npm audit could not complete in offline sandbox");
  }

  const srv = readText(root, "server/createApp.ts");
  const sec = readText(root, "server/services/securityHeaders.ts");
  const pSchema = readText(root, "server/services/planSchema.ts");
  const routesOk = ["aqiRoute.ts", "geocodeRoute.ts", "planRoute.ts"].every((f) =>
    readText(root, `server/routes/${f}`).includes("zod")
  );
  if (
    srv.includes('app.disable("x-powered-by")') &&
    srv.includes('limit: "32kb"') &&
    sec.includes("X-Content-Type-Options") &&
    sec.includes("Strict-Transport-Security") &&
    pSchema.includes("untrusted_user_context") &&
    routesOk
  ) {
    score += 30;
  } else {
    deductions.push("Security (-30): Missing Express hardening, strict headers, XML delimiter, or Zod validation");
  }

  return { score, deductions };
}

export function scoreEfficiency(root, totalBytes) {
  let score = 0;
  const deductions = [];
  const build = runSafe("npm run build");
  if (build.ok) score += 25;
  else deductions.push("Efficiency (-25): npm run build failed");

  const viteCfg = readText(root, "vite.config.ts");
  const appTsx = readText(root, "src/App.tsx");
  if (viteCfg.includes("vendor-leaflet") && viteCfg.includes("vendor-recharts") && appTsx.includes("lazy(")) {
    score += 20;
  } else {
    deductions.push("Efficiency (-20): Missing manualChunks or lazy map code splitting");
  }

  const srv = readText(root, "server/createApp.ts");
  const aqiR = readText(root, "server/routes/aqiRoute.ts");
  const om = readText(root, "server/services/openMeteoClient.ts");
  if (
    srv.includes("compression()") &&
    aqiR.includes("BoundedLruCache") &&
    aqiR.includes("Cache-Control") &&
    om.includes("AbortSignal.timeout")
  ) {
    score += 25;
  } else {
    deductions.push("Efficiency (-25): Missing compression, BoundedLruCache, Cache-Control, or AbortSignal.timeout");
  }

  const totalMb = Number((totalBytes / (1024 * 1024)).toFixed(2));
  if (totalMb < 2) score += 30;
  else if (totalMb < 10) {
    score += 18;
    deductions.push(`Efficiency (-12): Repo size ${totalMb} MB is >= 2 MB (limit 10 MB)`);
  } else {
    deductions.push(`Efficiency (-30): Repo size ${totalMb} MB exceeds 10 MB limit`);
  }

  return { score, deductions, totalMb };
}
