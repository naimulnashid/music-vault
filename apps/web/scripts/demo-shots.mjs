/**
 * README screenshots from invented data:  npm run demo:shots -w music-vault-web
 *
 * 1. Builds the demo: the web app with the made-up library in src/lib/demo.ts
 *    instead of an account (demo-server.mjs).
 * 2. Starts that build on port 3300, captures each page in the dark and the
 *    light theme with Playwright, and stops the server it started.
 * 3. Writes WebP files to docs/screenshots/ at the repo root, once every shot
 *    has shown the demo's own content. If one doesn't, the script fails and
 *    the pictures already there stay.
 *
 * `-- --no-build` reuses the last demo build (.next-demo).
 *
 * Nothing here can show a real library: the demo build has no account to
 * reach. Chromium comes from Playwright's own download (`npx playwright
 * install chromium`); set MV_SHOTS_BROWSER to use another Chromium build.
 */
import { mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { chromium } from "playwright";
import sharp from "sharp";
import { BASE, buildDemo, startDemo, WEB } from "./demo-server.mjs";

const OUT = resolve(WEB, "..", "..", "docs", "screenshots");

// `shows`: text only the loaded demo puts on that page. A heading is not enough:
// an empty library has the same one.
const SHOTS = [
  { name: "library", path: "/", shows: (page) => page.locator("main").getByText(/^76 songs/) },
  { name: "album", path: "/albums", click: "main >> text=Saltwater Hours", shows: (page) => page.locator("main").getByText("Static Bloom", { exact: true }) },
  // A smaller window, so the dialog is large enough to read where the image is scaled down.
  { name: "smart-playlist", path: "/", open: openSmartPlaylist, width: 1120, height: 700, shows: (page) => page.getByRole("dialog").getByText(/^[1-9]\d* songs match/) },
  { name: "now-playing", path: "/", openPlayer: true, shows: (page) => page.getByText(/^[1-9]\d* up next/) },
  { name: "statistics", path: "/stats", height: 1240, shows: (page) => page.locator("main").getByText(/^Busiest day [1-9]/) },
  { name: "downloads", path: "/downloads", shows: (page) => page.locator("main").getByText(/^7 songs in this browser/) },
];

/** The New smart playlist dialog with a few rules filled in. Nothing is saved. */
async function openSmartPlaylist(page) {
  await page.getByRole("button", { name: "New smart playlist" }).click();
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

/** Every shot as [file name, WebP bytes]; throws if one doesn't show the demo. */
async function capture(browser) {
  const files = [];
  // One browser profile for every shot, so the theme stays set. Each shot opens
  // its own address, as a visitor would; the demo loads again each time, and
  // until it has, the page shows an empty library with the usual heading.
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  const page = await context.newPage();
  await page.goto(BASE + "/", { waitUntil: "networkidle" });
  const bar = page.locator("div.backdrop-blur-2xl.border-t").first();
  await bar.locator("text=Saltwater Hours").first().waitFor({ timeout: 120_000 });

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

  /** Waits for the demo on this page: its own content, the loaded song, every cover and the theme in place. */
  const demoShown = async (shot, theme) => {
    await shot.shows(page).first().waitFor({ timeout: 15_000 });
    await title.waitFor({ timeout: 15_000 });
    await page.waitForFunction(
      (t) =>
        document.documentElement.getAttribute("data-theme") === t &&
        [...document.images].every((i) => i.loading === "lazy" || (i.complete && i.naturalWidth > 0)),
      theme,
      { timeout: 15_000 },
    );
  };

  for (const theme of ["dark", "light"]) {
    await setTheme(theme);
    for (const shot of SHOTS) {
      await page.setViewportSize({ width: shot.width ?? 1440, height: shot.height ?? 900 });
      const name = theme === "dark" ? `${shot.name}.webp` : `${shot.name}-light.webp`;
      let png;
      try {
        await page.goto(BASE + shot.path);
        await title.waitFor({ timeout: 15_000 });
        if (shot.click) await page.click(shot.click);
        if (shot.open) await shot.open(page);
        // A click on the bar outside its controls opens the full player.
        if (shot.openPlayer) await title.click();
        await page.mouse.move(1, 1);
        await demoShown(shot, theme);
        await page.waitForTimeout(1500); // animations
        png = await page.screenshot();
        await demoShown(shot, theme); // still there, so it is what the picture shows
      } catch (e) {
        throw new Error(`${name}: the demo is not on the page, nothing was saved`, { cause: e });
      }
      files.push([name, await sharp(png).webp({ quality: 82 }).toBuffer()]);
      console.log("captured", name);
    }
  }
  await context.close();
  return files;
}

/** Replaces the web pictures. The Android ones (android-*.webp) come from apps/android/scripts/demo-shots.mjs. */
function save(files) {
  mkdirSync(OUT, { recursive: true });
  for (const f of readdirSync(OUT)) if (f.endsWith(".webp") && !f.startsWith("android-")) rmSync(join(OUT, f));
  for (const [name, bytes] of files) writeFileSync(join(OUT, name), bytes);
  console.log(`wrote ${files.length} pictures to ${OUT}`);
}

if (!process.argv.includes("--no-build")) buildDemo();
const stop = await startDemo();
try {
  const browser = await chromium.launch({ executablePath: process.env.MV_SHOTS_BROWSER || undefined });
  try {
    save(await capture(browser));
  } finally {
    await browser.close();
  }
} finally {
  stop();
}
