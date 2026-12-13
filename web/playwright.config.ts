import { defineConfig, devices } from "@playwright/test";

const PORT = 4402;
const BASE = process.env.BASE_PATH ?? "";

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "phone", use: { ...devices["Pixel 7"] } },
  ],
  webServer: {
    command: `node scripts/serve-pages.mjs ${PORT}`,
    url: `http://127.0.0.1:${PORT}${BASE}/en/`,
    reuseExistingServer: false,
  },
});
