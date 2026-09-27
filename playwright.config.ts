import { defineConfig, devices } from "@playwright/test";

// E2E against the built, self-contained index.html (via file:// in the container, repo at /work).
// No server needed - the artifact loads everything inline (only Google Fonts external, harmless).
export default defineConfig({
  testDir: "./src/e2e",
  timeout: 30_000,
  expect: { timeout: 8_000 },
  fullyParallel: true,
  forbidOnly: true,
  retries: 0,
  reporter: [["list"]],
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
