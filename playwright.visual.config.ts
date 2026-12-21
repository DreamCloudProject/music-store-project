import { defineConfig } from "@playwright/test";

const port = process.env.VISUAL_SERVER_PORT ?? "4175";
const baseURL = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: "src/app/tests/e2e/visual",
  snapshotDir: "src/app/tests/e2e/visual/__snapshots__",
  snapshotPathTemplate: "{snapshotDir}/{arg}-{platform}{ext}",
  outputDir: "test-results/visual",
  updateSnapshots: "none",
  timeout: 30_000,
  retries: 0,
  fullyParallel: false,
  workers: 1,
  reporter: [
    ["list"],
    ["html", { outputFolder: "playwright-report/visual", open: "never" }],
    ["json", { outputFile: "test-results/visual-summary.json" }],
  ],
  use: {
    baseURL,
    browserName: "chromium",
    viewport: { width: 1280, height: 720 },
    deviceScaleFactor: 1,
    reducedMotion: "reduce",
  },
  webServer: {
    command: "node scripts/visual/serve-static.mjs",
    url: `${baseURL}/index.json`,
    reuseExistingServer: false,
    timeout: 30_000,
  },
  expect: {
    toHaveScreenshot: {
      animations: "disabled",
      caret: "hide",
      maxDiffPixelRatio: 0,
    },
  },
});
