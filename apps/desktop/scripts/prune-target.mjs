/**
 * Keeps Rust's debug build folder from growing without end: cargo never removes what an
 * older build left (38 GB by 2027-01-01). Runs before `npm run tauri` and before the
 * engine tests, and does nothing while the folder is under the limit.
 *
 * The incremental cache goes first, which costs one slower build of this crate. Only if
 * that is not enough does the whole debug folder go, which rebuilds every dependency
 * once. The release folder, where the installer is, is never touched.
 */
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, rmSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const GB = 1024 ** 3;
export const LIMIT = 10 * GB;

export function sizeOf(dir) {
  let bytes = 0;
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, e.name);
    if (e.isDirectory()) bytes += sizeOf(path);
    // A build in another window may remove a file between the two calls.
    else if (e.isFile()) bytes += statSync(path, { throwIfNoEntry: false })?.size ?? 0;
  }
  return bytes;
}

/** Is any cargo or rustc at work? It may be writing to this very folder. */
function building() {
  if (process.platform !== "win32") return spawnSync("pgrep", ["-x", "cargo|rustc"]).status === 0;
  const list = spawnSync("tasklist", ["/fo", "csv", "/nh"], { encoding: "utf8", windowsHide: true }).stdout ?? "";
  return /^"(cargo|rustc)\.exe"/im.test(list);
}

/** Removes what it must and says so. Never throws: a full folder is not worth a failed build. */
export function prune(target, { limit = LIMIT, busy = building, log = console.log } = {}) {
  const debug = join(target, "debug");
  try {
    if (!existsSync(debug)) return;
    const before = sizeOf(debug);
    if (before <= limit) return;
    if (busy()) return log("Rust's debug folder is over its limit, but a build is running; left alone.");
    rmSync(join(debug, "incremental"), { recursive: true, force: true });
    let left = sizeOf(debug);
    if (left > limit) {
      rmSync(debug, { recursive: true, force: true });
      left = 0;
    }
    log(`Removed ${((before - left) / GB).toFixed(1)} GB of old Rust debug builds; the next one takes longer.`);
  } catch (e) {
    log(`Old Rust builds were not removed: ${e.message}`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  prune(fileURLToPath(new URL("../src-tauri/target", import.meta.url)));
}
