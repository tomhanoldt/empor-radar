import { defineConfig, devices } from "@playwright/test";

// E2E against the built SvelteKit static site (dist/ from `make app-build`), served over HTTP
// because the app fetches /data.json at runtime. Runs in the Playwright image (Node).
export default defineConfig({
  testDir: "./src/e2e-app",
  timeout: 30_000,
  expect: { timeout: 8_000 },
  fullyParallel: true,
  forbidOnly: true,
  retries: 0,
  reporter: [["list"]],
  use: { baseURL: "http://127.0.0.1:4174" },
  webServer: {
    command: "node src/e2e-app/serve.mjs 4174",
    url: "http://127.0.0.1:4174/data.json",
    reuseExistingServer: false,
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
