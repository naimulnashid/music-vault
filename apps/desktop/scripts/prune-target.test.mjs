import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, it } from "node:test";
import { prune } from "./prune-target.mjs";

let target;
afterEach(() => rmSync(target, { recursive: true, force: true }));

/** A target folder of invented files: `{ path: bytes }`. */
function folder(files) {
  target = mkdtempSync(join(tmpdir(), "prune-target-"));
  for (const [path, bytes] of Object.entries(files)) {
    mkdirSync(dirname(join(target, path)), { recursive: true });
    writeFileSync(join(target, path), Buffer.alloc(bytes));
  }
  return (path) => existsSync(join(target, path));
}
const run = (options = {}) => {
  const said = [];
  prune(target, { limit: 100, busy: () => false, log: (line) => said.push(line), ...options });
  return said.join("\n");
};

it("leaves a folder under the limit alone", () => {
  const has = folder({ "debug/incremental/a": 40, "debug/deps/b": 40 });
  assert.equal(run(), "");
  assert.ok(has("debug/incremental/a"));
});

it("removes only the incremental cache when that is enough", () => {
  const has = folder({ "debug/incremental/a": 90, "debug/deps/b": 40, "release/app.exe": 500 });
  run();
  assert.deepEqual([has("debug/incremental"), has("debug/deps/b"), has("release/app.exe")], [false, true, true]);
});

it("removes the whole debug folder when it is not, and never the release", () => {
  const has = folder({ "debug/incremental/a": 10, "debug/deps/b": 200, "release/app.exe": 500 });
  run();
  assert.deepEqual([has("debug"), has("release/app.exe")], [false, true]);
});

it("touches nothing while a build is running", () => {
  const has = folder({ "debug/deps/b": 200 });
  assert.match(run({ busy: () => true }), /build is running/);
  assert.ok(has("debug/deps/b"));
});

it("does nothing without a debug folder", () => {
  folder({ "release/app.exe": 500 });
  assert.equal(run(), "");
});
