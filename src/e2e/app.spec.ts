import { test, expect } from "@playwright/test";

// Das Repo ist im Container unter /work gemountet; das Artefakt ist self-contained (file:// genügt).
const APP = "file:///work/dist/index.html";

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

test("sorting the table by goals reorders rows (rank column stays the standings rank)", async ({ page }) => {
  const tore = page.locator("#tab thead th[data-sort='gf']");
  await tore.click();
  await expect(page.locator("#tab thead th.sorted")).toHaveAttribute("data-sort", "gf");
  const topDesc = await page.locator("#tab tbody tr").first().locator("td.mono-num").last().innerText();
  await tore.click(); // toggle to ascending
  const topAsc = await page.locator("#tab tbody tr").first().locator("td.mono-num").last().innerText();
  expect(topDesc).not.toBe(topAsc); // most vs fewest goals on top
  // the # cell still shows a real rank, not the sorted row index
  await expect(page.locator("#tab tbody tr").first().locator("td.pos")).not.toHaveText("1");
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

test("D1 schedule shows non-league games + tournaments; the Liga filter hides them", async ({ page }) => {
  await page.getByRole("button", { name: "D I", exact: true }).click(); // D1 has the extras
  const filter = page.locator("#spFilter");
  await expect(filter).toBeVisible(); // only shown when the league has non-league games
  await expect(page.locator("#mlist .mrow.extra").first()).toBeVisible();
  await expect(page.locator("#mlist .comp-tag", { hasText: "Turnier" }).first()).toBeVisible();
  // "Nur Liga" hides all non-league rows; league rows stay
  await filter.getByRole("button", { name: "Nur Liga" }).click();
  await expect(page.locator("#mlist .mrow.extra")).toHaveCount(0);
  await expect(page.locator("#mlist .mrow:not(.extra)").first()).toBeVisible();
  // back to "Alle" brings them back
  await filter.getByRole("button", { name: "Alle" }).click();
  await expect(page.locator("#mlist .mrow.extra").first()).toBeVisible();
});

test("clicking a tournament row opens its detail (Art: Turnier, no forecast)", async ({ page }) => {
  await page.getByRole("button", { name: "D I", exact: true }).click();
  const tournament = page.locator("#mlist .mrow.extra", { hasText: "Turnier" }).first();
  await tournament.click();
  const sheet = page.locator("#sheet");
  await expect(sheet).toBeVisible();
  await expect(sheet.getByText("Art")).toBeVisible();
  await expect(sheet.getByText("Gewinnchance")).toHaveCount(0); // non-league: no forecast
});
