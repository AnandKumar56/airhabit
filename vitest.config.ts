import react from "@vitejs/plugin-react";
import path from "path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "."),
    },
  },
  test: {
    environment: "jsdom",
    testTimeout: 15000,
    setupFiles: ["./tests/setup.ts"],
    include: ["tests/**/*.test.{ts,tsx}"],
    coverage: {
      provider: "v8",
      reporter: ["text", "json-summary"],
      include: [
        "src/constants/**/*.ts",
        "src/lib/aqi/**/*.ts",
        "src/lib/impact/**/*.ts",
        "src/lib/presets/**/*.ts",
        "src/lib/instantBrief.ts",
        "src/lib/instantBriefHelpers.ts",
        "src/lib/planSessionCache.ts",
        "src/components/common/ErrorBoundary.tsx",
        "src/components/family/**/*.tsx",
        "src/components/forecast/**/*.tsx",
        "src/components/hero/**/*.tsx",
        "src/components/indoor/**/*.tsx",
        "src/components/layout/**/*.tsx",
        "src/components/routine/CommunityBriefCard.tsx",
        "src/components/routine/DailyRoutineSection.tsx",
        "src/components/routine/ImpactReceiptRow.tsx",
        "server/routes/**/*.ts",
        "server/schemas/geminiResponseSchema.ts",
        "server/schemas/planRequestSchemas.ts",
        "server/services/aqiSnapshotResolver.ts",
        "server/services/boundedCache.ts",
        "server/services/httpMethodGuard.ts",
        "server/services/openMeteoMapper.ts",
        "server/services/planGuardrail.ts",
        "server/services/planSchema.ts",
        "server/services/rateLimiter.ts",
        "server/services/securityHeaders.ts",
        "server/services/ttlCache.ts",
      ],
      exclude: ["src/**/*.d.ts", "node_modules/**", "dist/**", "coverage/**"],
      thresholds: {
        lines: 85,
        functions: 85,
        branches: 80,
        statements: 85,
      },
    },
  },
});
