import { defineConfig, devices } from "@playwright/test";

const url = "http://localhost:3100";

export default defineConfig({
  testDir: "e2e",
  forbidOnly: !!process.env.CI,
  use: { baseURL: url },
  projects: [
    {
      name: "chromium",
      // The full browser, not the headless shell: it runs sandboxed iframes in a
      // separate process, as the Chrome that learners use does.
      use: { ...devices["Desktop Chrome"], channel: "chromium" },
    },
  ],
  webServer: {
    command: "npm run build && npm run start -- --port 3100",
    url,
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
