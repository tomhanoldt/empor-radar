import { defineConfig, devices } from "@playwright/test";

// E2E gegen das gebaute, in sich geschlossene index.html (per file:// im Container, Repo unter /work).
// Kein Server nötig – das Artefakt lädt alles inline (nur Google-Fonts extern, unkritisch).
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
