import { configDefaults, defineConfig } from "vitest/config";

const dbTests = ["src/server/db/*.test.ts"];

export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: "features",
          include: ["src/features/**/*.test.ts"],
          exclude: [...configDefaults.exclude],
          environment: "node",
        },
      },
      {
        test: {
          name: "server",
          include: ["src/server/**/*.test.ts"],
          exclude: [...configDefaults.exclude, ...dbTests],
          environment: "node",
        },
      },
      {
        test: {
          name: "server-db",
          include: dbTests,
          environment: "node",
          testTimeout: 30_000,
          hookTimeout: 30_000,
        },
      },
      {
        test: {
          name: "gates",
          include: ["tools/**/*.test.ts"],
          environment: "node",
        },
      },
    ],
    coverage: {
      provider: "v8",
      include: ["src/server/**/*.ts"],
      exclude: ["**/*.test.ts"],
      reporter: ["text", "json-summary"],
      reportsDirectory: "reports/coverage",
      thresholds: {
        "src/server/**/*.ts": {
          branches: 100,
          functions: 100,
          lines: 100,
          statements: 100,
        },
      },
    },
  },
});
