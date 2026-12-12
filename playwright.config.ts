import { defineConfig, devices } from "@playwright/test";

const port = 4321;
const baseURL = `http://127.0.0.1:${String(port)}`;

export default defineConfig({
  testMatch: "**/*.e2e.ts",
  testIgnore: ["**/node_modules/**", "**/dist/**"],
  forbidOnly: true,
  workers: 1,
  reporter: [["list"], ["json", { outputFile: "reports/e2e.json" }]],
  use: { baseURL },
  projects: [
    {
      name: "light",
      use: { ...devices["Desktop Chrome"], colorScheme: "light" },
    },
  ],
  webServer: {
    command: `python3 -m http.server ${String(port)} --bind 127.0.0.1 --directory dist/client`,
    url: baseURL,
    reuseExistingServer: false,
  },
});
