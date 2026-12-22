/**
 * README screenshots from invented data:  npm run demo:shots -w music-vault-web
 *
 * 1. Builds the demo: the web app with the made-up library in src/lib/demo.ts
 *    instead of an account (demo-server.mjs).
 * 2. Starts that build on port 3300, captures each page in the dark and the
 *    light theme with Playwright, and stops the server it started.
 * 3. Writes WebP files to docs/screenshots/ at the repo root.
 *
 * Nothing here can show a real library: the demo build has no account to
 * reach. Chromium comes from Playwright's own download (`npx playwright
 * install chromium`); set MV_SHOTS_BROWSER to use another Chromium build.
 */
import { mkdirSync, readdirSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { chromium } from "playwright";
import sharp from "sharp";
import { BASE, buildDemo, startDemo, WEB } from "./demo-server.mjs";

const OUT = resolve(WEB, "..", "..", "docs", "screenshots");

const SHOTS = [
  { name: "library", path: "/", wait: "main h1" },
  { name: "album", path: "/albums", click: "main >> text=Saltwater Hours", wait: "main h1" },
  // A smaller window, so the dialog is large enough to read where the image is scaled down.
  { name: "smart-playlist", path: "/", wait: "main h1", open: openSmartPlaylist, close: closeDialog, width: 1120, height: 700 },
  { name: "now-playing", path: "/", openPlayer: true },
  { name: "statistics", path: "/stats", wait: "text=Last 6 months", height: 1240 },
  { name: "downloads", path: "/downloads", wait: "main h1" },
];

/** The New smart playlist dialog with a few rules filled in. Nothing is saved. */
async function openSmartPlaylist(page) {
  await page.click('button[aria-label="New smart playlist"]');
  const dialog = page.getByRole("dialog");
  await dialog.getByPlaceholder("Smart playlist name").fill("English indie and folk");
  const add = (what, i) => dialog.getByRole("button", { name: what, exact: true }).nth(i).click();
  const condition = async (i, field, op, value) => {
    // Every rule row ends in its Remove button; group rows have their own.
    const row = dialog.locator('div:has(> button[title="Remove rule"])').nth(i);
    await row.locator("select").first().selectOption(field);
    await row.locator("select").nth(1).selectOption(op);
    await row.locator("input").first().fill(value);
    await page.keyboard.press("Tab");
  };
  await add("Rule", 0);
  await condition(0, "language", "is", "English");
  await condition(1, "year", "gte", "2019");
  await add("Group", 0);
  // The group's own buttons come first in the page: it sits above the outer ones.
  await add("Rule", 0);
  await add("Rule", 0);
  await condition(2, "genre", "is", "Indie Pop");
  await condition(3, "genre", "is", "Folk");
  await dialog.locator('div:has(> button[title="Remove group"]) > select').selectOption("or");
  const sort = dialog.locator('div:has(> span:text-is("Sort by"))');
  await sort.locator("select").first().selectOption("year");
  await sort.locator("select").nth(1).selectOption("desc");
  await sort.locator("input").fill("25");
  await dialog.locator("h2").click(); // no focus ring in the picture
}

async function closeDialog(page) {
  await page.getByRole("dialog").getByRole("button", { name: "Cancel" }).click();
}

async function capture(browser) {
  mkdirSync(OUT, { recursive: true });
  // The Android shots (android-*.webp) come from apps/android/scripts/demo-shots.mjs.
  for (const f of readdirSync(OUT)) if (f.endsWith(".webp") && !f.startsWith("android-")) rmSync(join(OUT, f));
  // One page for every shot: the demo loads once (the first visit may also run
  // the one-time fresh start and reload), then views change in the app.
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  const page = await context.newPage();
  await page.goto(BASE + "/", { waitUntil: "networkidle" });
  const bar = page.locator("div.backdrop-blur-2xl.border-t").first();
  await bar.locator("text=Saltwater Hours").first().waitFor({ timeout: 120_000 });
  const go = (path) =>
    page.evaluate((p) => {
      window.history.pushState(null, "", p);
      window.dispatchEvent(new PopStateEvent("popstate", { state: { mvIndex: 1 } }));
    }, path);

  // The theme is a setting the app re-applies, so switch it the way a user does:
  // the top bar button flips dark and light, so click it until the page shows the one wanted.
  const setTheme = async (theme) => {
    for (let i = 0; i < 2; i++) {
      const shown = await page.evaluate(() => document.documentElement.getAttribute("data-theme"));
      if (shown === theme) break;
      await page.click('button[aria-label="Switch theme"]');
      await page.waitForTimeout(400);
    }
  };
  const title = bar.locator("text=Saltwater Hours").first();

  for (const theme of ["dark", "light"]) {
    await setTheme(theme);
    for (const shot of SHOTS) {
      await page.setViewportSize({ width: shot.width ?? 1440, height: shot.height ?? 900 });
      await go(shot.path);
      if (shot.click) await page.click(shot.click);
      if (shot.wait) await page.waitForSelector(shot.wait);
      if (shot.open) await shot.open(page);
      // A click on the bar outside its controls opens the full player.
      if (shot.openPlayer) await title.click();
      await page.mouse.move(1, 1);
      await page.waitForTimeout(1500);
      const png = await page.screenshot();
      const file = join(OUT, theme === "dark" ? `${shot.name}.webp` : `${shot.name}-light.webp`);
      await sharp(png).webp({ quality: 82 }).toFile(file);
      console.log("wrote", file);
      if (shot.close) await shot.close(page);
      if (shot.openPlayer) {
        await title.click();
        await page.waitForTimeout(600);
      }
    }
  }
  await context.close();
}

buildDemo();
const stop = await startDemo();
try {
  const browser = await chromium.launch({ executablePath: process.env.MV_SHOTS_BROWSER || undefined });
  try {
    await capture(browser);
  } finally {
    await browser.close();
  }
} finally {
  stop();
}
