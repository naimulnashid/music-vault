/**
 * README screenshots of the Android app from invented data:
 *   node apps/android/scripts/demo-shots.mjs      (or: npm run android:demo-shots)
 *
 * 1. Builds the `demo` build type (com.musicvault.demo): no Supabase settings,
 *    and on start it loads the made-up library in DemoLibrary.kt, the same one
 *    the web demo shows. Its own application id keeps it apart from a real
 *    install on the same device.
 * 2. Installs it on an emulator (a running one, or the AVD named by
 *    MV_SHOTS_AVD, else Pixel_9, else the first AVD, started and stopped by this script) and
 *    never on a phone: only serials starting with "emulator-" are used.
 * 3. Opens each screen in the dark and the light theme, captures it with
 *    screencap, crops off the status bar and writes android-*.webp to
 *    docs/screenshots/ at the repo root, once every screen has shown the
 *    demo's own content. If one doesn't, the script fails and the pictures
 *    already there stay. Nothing else on the device changes.
 *
 * `--no-build` reuses the last demo build. `--out <folder>` writes PNGs there
 * instead, for the visual check, and leaves the README's pictures alone.
 *
 * Needs the Android SDK (local.properties sdk.dir, ANDROID_HOME or
 * ANDROID_SDK_ROOT) and a JDK (JAVA_HOME, or Android Studio's on Windows).
 */
import { spawnSync } from "node:child_process";
import { mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import sharp from "sharp";
import { ACTIVITY, ADB, adb, ANDROID, APK, build, PKG, runningEmulators, shell, sleep, startEmulator, statusBarHeight } from "./emulator.mjs";

const OUT = resolve(ANDROID, "..", "..", "docs", "screenshots");
const outFlag = process.argv.indexOf("--out");
const SCRATCH = outFlag > 0 ? resolve(process.argv[outFlag + 1]) : null;

// `shows`: text only the loaded demo puts on that screen, all of it needed.
const SHOTS = [
  { name: "library", shows: [/^76 songs/, /^Saltwater Hours$/] },
  { name: "album", shows: [/\b6 songs\b/, /^Blue Room$/] },
  { name: "now-playing", shows: [/^Saltwater Hours$/, /^2:49$/, /^lyrics$/i] },
  { name: "statistics", shows: [/^Listening Time$/i, /^[1-9]\d*h \d+m$/, /^Saltwater Hours$/] },
  { name: "settings", shows: [/^7 songs on this device/, /^Saltwater Hours$/] },
];
const DUMP = "/data/local/tmp/mv-demo-shots.xml";

/** Every text on the screen now; empty while the screen is still moving, when Android gives no dump. */
function screenTexts(serial) {
  const xml = shell(serial, `rm -f ${DUMP}; uiautomator dump ${DUMP} >/dev/null 2>&1; cat ${DUMP} 2>/dev/null; rm -f ${DUMP}`);
  return [...xml.matchAll(/ text="([^"]+)"/g)].map((m) => m[1]);
}

/** Waits until the demo's content for this shot is on the screen; throws if it never is. */
async function demoShown(serial, shot) {
  const until = Date.now() + 20_000;
  let missing;
  do {
    const texts = screenTexts(serial);
    missing = shot.shows.filter((re) => !texts.some((t) => re.test(t)));
    if (missing.length === 0) return;
    await sleep(500);
  } while (Date.now() < until);
  throw new Error(`not on the screen: ${missing.join(", ")}`);
}

/** Every shot as [file name, WebP bytes]; throws if one doesn't show the demo. */
async function capture(serial) {
  const files = [];
  adb(serial, ["install", "-r", APK]);
  shell(serial, `pm clear ${PKG}`);
  shell(serial, `pm grant ${PKG} android.permission.POST_NOTIFICATIONS`);
  let top; // read once the app is up: a phone just started still moves its status bar
  try {
    for (const theme of ["dark", "light"]) {
      for (const shot of SHOTS) {
        const name = theme === "dark" ? `android-${shot.name}.webp` : `android-${shot.name}-light.webp`;
        shell(serial, `am start -W -n ${ACTIVITY} --es demo_theme ${theme} --es demo_screen ${shot.name}`);
        let png;
        try {
          await demoShown(serial, shot);
          await sleep(2500); // animations
          top ??= statusBarHeight(serial);
          png = adb(serial, ["exec-out", "screencap", "-p"]);
          await demoShown(serial, shot); // still there, so it is what the picture shows
        } catch (e) {
          throw new Error(`${name}: the demo is not on the screen, nothing was saved`, { cause: e });
        }
        const { width, height } = await sharp(png).metadata();
        const page = sharp(png).extract({ left: 0, top, width, height: height - top });
        files.push([name, await (SCRATCH ? page.png() : page.webp({ quality: 82 })).toBuffer()]);
        console.log("captured", name);
      }
    }
  } finally {
    shell(serial, `am force-stop ${PKG}`);
  }
  return files;
}

/** Replaces the Android pictures. The web ones come from apps/web/scripts/demo-shots.mjs. */
function save(files) {
  if (SCRATCH) {
    mkdirSync(SCRATCH, { recursive: true });
    for (const [name, bytes] of files) writeFileSync(join(SCRATCH, name.replace(/webp$/, "png")), bytes);
    return;
  }
  mkdirSync(OUT, { recursive: true });
  for (const f of readdirSync(OUT)) if (f.startsWith("android-") && f.endsWith(".webp")) rmSync(join(OUT, f));
  for (const [name, bytes] of files) writeFileSync(join(OUT, name), bytes);
  console.log(`wrote ${files.length} pictures to ${OUT}`);
}

if (!process.argv.includes("--no-build")) build();
let serial = runningEmulators()[0];
const started = !serial;
if (started) serial = await startEmulator();
try {
  save(await capture(serial));
} finally {
  // Only an emulator this script started.
  if (started) spawnSync(ADB, ["-s", serial, "emu", "kill"], { stdio: "ignore" });
}
