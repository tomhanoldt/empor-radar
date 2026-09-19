import { test, expect } from "@playwright/test";

// Das Repo ist im Container unter /work gemountet; das Artefakt ist self-contained (file:// genügt).
const APP = "file:///work/index.html";

test.beforeEach(async ({ page }) => {
  await page.goto(APP);
});

test("core views render (header, schedule, map, table)", async ({ page }) => {
  await expect(page).toHaveTitle(/Empor/i);
  await expect(page.locator("#teamTitle")).toContainText("SV Empor Berlin");
  await expect(page.locator("#mlist .mrow").first()).toBeVisible();
  await expect(page.locator("svg.map")).toBeVisible();
  await expect(page.locator("#tab tbody tr").first()).toBeVisible();
  await expect(page.locator("#tab .col-form .tform").first()).toBeVisible(); // Formspalte
});

test("a table row opens the team sheet with Heimspielort + a Google-Maps link", async ({ page }) => {
  await page.locator("#tab tbody tr[data-team]").first().click();
  const sheet = page.locator("#sheet");
  await expect(sheet).toBeVisible();
  await expect(sheet.getByText("Heimspielort")).toBeVisible();
  await expect(sheet.locator("a.venuelink").first()).toHaveAttribute("href", /google\.com\/maps/);
});

test("the league switcher swaps the active team", async ({ page }) => {
  const btns = page.locator(".lseg-btn");
  await expect(btns).toHaveCount(2);
  const inactive = page.locator(".lseg-btn:not(.active)").first();
  const label = (await inactive.innerText()).trim();
  await inactive.click();
  await expect(page.locator(".lseg-btn.active")).toHaveText(label);
  await expect(page.locator("#teamTitle")).toContainText(label);
});

test("clicking a map marker opens the venue popover with a route link", async ({ page }) => {
  await page.locator("svg.map .vmark[data-venue] circle.dot").first().click({ force: true });
  const sheet = page.locator("#sheet");
  await expect(sheet).toBeVisible();
  await expect(sheet.getByRole("link", { name: /Route in Google Maps/i })).toBeVisible();
});
