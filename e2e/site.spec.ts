import { test, expect, type Page } from "@playwright/test";

const ORIGIN = "http://127.0.0.1:4174";

// Phone width: below 820px the view tabs (nav.seg) are active and one view shows at a time.
test.use({ viewport: { width: 390, height: 844 } });

// Collects console/page errors and any request leaving the local origin (DSGVO: none allowed).
async function open(page: Page) {
  const external: string[] = [];
  const errors: string[] = [];
  page.on("request", (r) => {
    const u = r.url();
    if (!u.startsWith(ORIGIN) && !u.startsWith("data:") && !u.startsWith("blob:")) external.push(u);
  });
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  page.on("pageerror", (e) => errors.push(String(e)));
  // Hard-block anything external so a leak can never silently succeed.
  await page.route((u) => u.origin !== ORIGIN, (route) => route.abort());
  await page.goto("/");
  await expect(leagueBtn(page, "D II")).toBeVisible();
  return { external, errors };
}

const leagueBtn = (page: Page, name: string) => page.locator(".lseg").getByRole("button", { name, exact: true });
const tab = (page: Page, name: string) => page.locator("nav.seg").getByRole("button", { name, exact: true });

test("loads data.json and renders; D II is the default league", async ({ page }) => {
  const resp = page.waitForResponse((r) => r.url().endsWith("/data.json") && r.ok());
  const { errors } = await open(page);
  await resp;
  await expect(page).toHaveTitle(/D II/);
  await expect(page.locator("h1")).toContainText("SV Empor Berlin");
  await expect(page.locator(".lseg-btn.active")).toHaveText("D II");
  await expect(page.locator("section[data-sec=spiele] .mrow").first()).toBeVisible();
  expect(errors).toEqual([]);
});

test("D I / D II switch changes the content", async ({ page }) => {
  await open(page);
  const before = await page.locator("section[data-sec=spiele] .mlist").innerText();
  const subBefore = await page.locator("h1").innerText();
  await leagueBtn(page, "D I").click();
  await expect(page.locator(".lseg-btn.active")).toHaveText("D I");
  await expect(page).toHaveTitle(/D I(?!I)/);
  await expect(page.locator("section[data-sec=spiele] .mlist")).not.toHaveText(before);
  expect(await page.locator("h1").innerText()).toBe(subBefore); // same shell, new league
  await leagueBtn(page, "D II").click();
  await expect(page.locator(".lseg-btn.active")).toHaveText("D II");
});

test("Spielplan lists matches", async ({ page }) => {
  await open(page);
  await expect(tab(page, "Spiele")).toHaveClass(/on/);
  expect(await page.locator("section[data-sec=spiele] .mrow").count()).toBeGreaterThan(3);
  await expect(page.locator("section[data-sec=spiele] .mrow .mdate").first()).toBeVisible();
});

test("Karte shows the SVG map with venue markers and zoom controls", async ({ page }) => {
  await open(page);
  await tab(page, "Karte").click();
  const map = page.locator("svg.map");
  await expect(map).toBeVisible();
  expect(await map.locator(".dpath").count()).toBeGreaterThan(0);
  expect(await map.locator(".vmark").count()).toBeGreaterThan(0);
  await expect(page.getByLabel("Vergrößern")).toBeVisible();
  await expect(page.getByLabel("Verkleinern")).toBeVisible();
});

test("Tabelle shows standings rows and sorting works", async ({ page }) => {
  await open(page);
  await tab(page, "Tabelle").click();
  const rows = page.locator("section[data-sec=tabelle] table.tab tbody tr");
  expect(await rows.count()).toBeGreaterThan(2);
  await expect(rows.first().locator("td.pts")).toBeVisible();
  const first = await rows.first().innerText();
  const th = page.locator("section[data-sec=tabelle] th.sortable").first();
  await th.click();
  await th.click();
  await expect(rows.first()).not.toHaveText(first);
});

test("Ligaspiele lists games and the search filters them", async ({ page }) => {
  await open(page);
  await tab(page, "Ligaspiele").click();
  const rows = page.locator("section[data-sec=ligaspiele] .lg-row");
  await expect(rows.first()).toBeVisible();
  const total = await rows.count();
  const name = (await rows.first().locator(".lg-nm").first().innerText()).trim();
  await page.getByLabel("Nach Team filtern").fill(name);
  await expect(rows.first()).toBeVisible();
  const filtered = await rows.count();
  expect(filtered).toBeGreaterThan(0);
  expect(filtered).toBeLessThanOrEqual(total);
  await page.getByLabel("Nach Team filtern").fill("zzzz-no-such-team");
  await expect(rows).toHaveCount(0);
  await expect(page.locator("section[data-sec=ligaspiele] .lg-empty")).toBeVisible();
});

test("team sheet opens from the table and closes (button, Escape)", async ({ page }) => {
  await open(page);
  await tab(page, "Tabelle").click();
  await page.locator("section[data-sec=tabelle] table.tab tbody tr").first().click();
  const sheet = page.locator(".ov.on .sheet");
  await expect(sheet).toBeVisible();
  await sheet.getByLabel("Schließen").click();
  await expect(page.locator(".ov.on")).toHaveCount(0);
  await page.locator("section[data-sec=tabelle] table.tab tbody tr").first().click();
  await expect(sheet).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator(".ov.on")).toHaveCount(0);
});

test("match sheet opens from the Spielplan and closes", async ({ page }) => {
  await open(page);
  // A plain row click only selects (highlights the venue); the forecast bar (.mwin) opens the match
  // sheet. It renders only for upcoming games that are NOT the "next" game, so a league late in the
  // season may have none — switch to the other league until a forecast bar is present.
  const bars = page.locator("section[data-sec=spiele] .mrow .mwin");
  if ((await bars.count()) === 0) {
    await leagueBtn(page, "D I").click(); // D II is the default
    await expect(page.locator(".lseg-btn.active")).toHaveText("D I"); // wait for the switch to render
  }
  test.skip((await bars.count()) === 0, "no upcoming forecast game in either league right now");
  await bars.first().click();
  const sheet = page.locator(".ov.on .sheet");
  await expect(sheet).toBeVisible();
  await expect(sheet.locator(".sh")).toBeVisible();
  await sheet.getByLabel("Schließen").click();
  await expect(page.locator(".ov.on")).toHaveCount(0);
});

test("Heimspiele lists the club's matches at the home ground, without external requests", async ({ page }) => {
  // Fixed clock + injected matches: the live data may have none (winter break).
  await page.clock.setFixedTime(new Date("2027-03-13T13:30:00Z")); // Saturday, 14:30 in Berlin
  await page.route("**/data.json", async (route) => {
    const res = await route.fetch();
    const game = { date: "2027-03-13", time: "14:00", ageClass: "Herren", comp: "Verbandsliga", home: "SV Empor Berlin", away: "Spandauer Kickers", pitch: "Kunstrasen 1", url: "https://www.fussball.de/spiel/-/spiel/1" };
    await route.fulfill({
      response: res,
      json: {
        ...(await res.json()),
        homeGames: {
          updated: "2027-03-13T06:00:00Z",
          venue: { name: "Friedrich-Ludwig-Jahn-Sportpark", address: "Cantianstr. 24, 10437 Berlin" },
          games: [
            { ...game, date: "2027-03-07", away: "BFC Preussen", score: [3, 1] },
            game,
            { ...game, date: "2027-03-20", ageClass: "Frauen", away: "FFC Berlin 2004" },
          ],
        },
      },
    });
  });
  const { external, errors } = await open(page);
  await leagueBtn(page, "Heimspiele").click();
  await expect(page).toHaveTitle(/^Heimspiele/);
  const rows = page.locator(".hg-row");
  await expect(rows).toHaveCount(3);
  await expect(rows.nth(1)).toContainText("Live");
  await expect(rows.nth(1)).toContainText("Spandauer Kickers");
  // the next match is at the top of the box; last week's result only shows after scrolling up
  const played = rows.first();
  await expect(played).toContainText("BFC Preussen");
  await expect(played.locator(".score")).toHaveText("3:1");
  await expect(played).not.toBeInViewport();
  await expect(rows.nth(1)).toBeInViewport({ ratio: 1 });
  await page.locator(".hg-box").evaluate((box) => box.scrollTo(0, 0));
  await expect(played).toBeInViewport({ ratio: 1 });
  await expect(page.locator("nav.seg")).toHaveCount(0);
  expect(await page.evaluate(() => document.body.innerText)).not.toMatch(/fussball\.de|fupa/i);
  // the third button must not make the phone layout scroll sideways
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  expect(external).toEqual([]);
  expect(errors).toEqual([]);
});

test("theme toggle flips data-theme", async ({ page }) => {
  await open(page);
  const html = page.locator("html");
  const before = await html.getAttribute("data-theme");
  await page.getByLabel("Hell/Dunkel").click();
  await expect.poll(() => html.getAttribute("data-theme")).not.toBe(before);
  const after = await html.getAttribute("data-theme");
  expect(["light", "dark"]).toContain(after);
  await page.getByLabel("Hell/Dunkel").click();
  await expect.poll(() => html.getAttribute("data-theme")).not.toBe(after);
});

test("DSGVO: no request leaves the local origin; fonts come from the bundle", async ({ page }) => {
  const fonts: string[] = [];
  page.on("response", (r) => {
    if (/\.woff2?$/.test(new URL(r.url()).pathname)) fonts.push(r.url());
  });
  const { external } = await open(page);
  for (const v of ["Karte", "Tabelle", "Ligaspiele", "Spiele"]) await tab(page, v).click();
  await page.waitForLoadState("networkidle");
  expect(external).toEqual([]);
  expect(fonts.length).toBeGreaterThan(0);
  for (const f of fonts) expect(f.startsWith(`${ORIGIN}/_app/`)).toBe(true);
  expect(await page.evaluate(() => document.fonts.check("16px Inter"))).toBe(true);
});

test("scrub: no visible fussball.de / fupa text in any view", async ({ page }) => {
  await open(page);
  for (const v of ["Spiele", "Karte", "Tabelle", "Ligaspiele"]) {
    await tab(page, v).click();
    const text = await page.evaluate(() => document.body.innerText);
    expect(text, v).not.toMatch(/fussball\.de|fupa/i);
  }
  await tab(page, "Tabelle").click();
  await page.locator("section[data-sec=tabelle] table.tab tbody tr").first().click();
  const sheetText = await page.locator(".ov.on .sheet").innerText();
  expect(sheetText).not.toMatch(/fussball\.de|fupa/i);
});

test.describe("desktop layout", () => {
  test.use({ viewport: { width: 1280, height: 900 } });
  test("all four views are visible at once, no view tabs", async ({ page }) => {
    await open(page);
    await expect(page.locator("nav.seg")).toBeHidden();
    for (const s of ["spiele", "karte", "tabelle", "ligaspiele"])
      await expect(page.locator(`section[data-sec=${s}]`)).toBeVisible();
    await expect(page.locator("svg.map")).toBeVisible();
  });
});
