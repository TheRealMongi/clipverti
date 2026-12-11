import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: [
      "apps/*/src/**/*.test.{ts,tsx}",
      "services/*/src/**/*.test.{ts,tsx}",
      "packages/*/src/**/*.test.{ts,tsx}",
    ],
    environment: "node",
    maxWorkers: 1,
    passWithNoTests: true,
    clearMocks: true,
    restoreMocks: true,
  },
});
