import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./src/app/tests/e2e",
  testIgnore: "**/visual/**",
  fullyParallel: true,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  retries: process.env.CI ? 2 : 0,
  reporter: "html",
  use: {
    baseURL: "http://127.0.0.1:4173",
    extraHTTPHeaders: { "x-e2e": "1" },
    trace: "on-first-retry",
  },
  webServer: {
    command: "npm run dev -- --host 127.0.0.1 --port 4173",
    url: "http://127.0.0.1:4173",
    reuseExistingServer: !process.env.CI,
    timeout: 120000,
    env: {
      ...process.env,
      VITE_ENABLE_MSW: "true",
      VITE_API_BASE_URL: "/api/v1",
      VITE_APP_BASE_URL: "/",
    },
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
});
