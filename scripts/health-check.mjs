#!/usr/bin/env node
// Health check
// npm run health            everything (a few minutes: it builds the web app)
// npm run health -- --quick skip the build
//
// One line per check, then the actions. Exit code 1 means there is at least
// one ACTION; a NOTE is worth reading but needs nothing. Nothing here touches
// the live Supabase project or Vercel: it reads git, the Onyx checkout next
// to this repo, and runs the project's own checks.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const quick = process.argv.includes("--quick");
const onyx = path.resolve(root, "..", "onyx-design-system-private");
const results = [];
const add = (level, text) => results.push({ level, text });

function run(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, { cwd: root, encoding: "utf8", shell: process.platform === "win32", ...opts });
  return { ok: r.status === 0, out: `${r.stdout ?? ""}${r.stderr ?? ""}`.trim() };
}
const git = (args, cwd = root) => run("git", args, { cwd }).out;
const read = (p) => fs.readFileSync(p, "utf8").replace(/\r\n/g, "\n");

// Git
const dirty = git(["status", "--porcelain"]);
if (dirty) add("ACTION", `Uncommitted changes:\n${dirty.split("\n").slice(0, 10).map((l) => `    ${l}`).join("\n")}`);
else add("ok", "Working tree clean");
run("git", ["fetch", "-q", "origin"]);
const branch = git(["rev-parse", "--abbrev-ref", "HEAD"]);
const upstream = run("git", ["rev-parse", "--verify", "-q", `origin/${branch}`]).ok;
const [ahead, behind] = upstream
  ? git(["rev-list", "--left-right", "--count", `${branch}...origin/${branch}`]).split(/\s+/).map(Number)
  : [0, 0];
if (!upstream) add("ACTION", `${branch} is not on origin yet`);
else if (ahead) add("ACTION", `${ahead} commit(s) on ${branch} not pushed${branch === "main" ? " (a push deploys to production)" : ""}`);
if (behind) add("ACTION", `${behind} commit(s) on origin/${branch} not pulled`);
if (upstream && !ahead && !behind) add("ok", `${branch} matches origin/${branch}`);

// Onyx drift (rulebook E6). packages/ui/src/onyx holds verbatim copies; the
// components with links differ from Onyx only in their next/link and
// next/navigation import line (see CLAUDE.md, "Onyx").
const claude = read(path.join(root, "CLAUDE.md"));
const recorded = /Onyx `([0-9a-f]{7,40})`/.exec(claude)?.[1];
const COPIES = [
  ["dist/web/onyx.css", "onyx.css"],
  ["dist/web/onyx-tailwind.css", "onyx-tailwind.css"],
  ["reference/web/components.css", "components.css"],
  ["reference/web/Charts.tsx", "Charts.tsx"],
  ["reference/web/chartRules.ts", "chartRules.ts"],
  ["reference/web/ActivityHeatmap.tsx", "ActivityHeatmap.tsx"],
  ["reference/web/heatmapRules.ts", "heatmapRules.ts"],
  ["reference/web/Donut.tsx", "Donut.tsx"],
  ["reference/web/donutRules.ts", "donutRules.ts"],
  ["reference/web/RangeMenu.tsx", "RangeMenu.tsx"],
  ["reference/web/SortHeader.tsx", "SortHeader.tsx"],
  ["reference/web/tableRules.ts", "tableRules.ts"],
  ["dist/android/OnyxTheme.kt", "../../../../apps/android/app/src/main/java/com/musicvault/ui/theme/OnyxTheme.kt"],
];
const normalise = (s) =>
  s
    .replace(/from '(next\/link|next\/navigation|\.\.\/nav)';/g, "from 'NAV';")
    .replace(/^package [\w.]+$/m, "package X")
    .replace(/^\/\/ (Change the package line|Package line changed).*$/m, "");
if (!fs.existsSync(onyx)) add("NOTE", "Onyx checkout not found next to this repo; drift not checked");
else if (!recorded) add("ACTION", "CLAUDE.md records no Onyx commit");
else {
  const behindOnyx = Number(git(["rev-list", "--count", `${recorded}..HEAD`], onyx)) || 0;
  const changed = git(["diff", "--name-only", recorded, "HEAD", "--", "rulebook", "dist", "reference/web"], onyx);
  if (!behindOnyx) add("ok", `Onyx: checked against its HEAD (${recorded})`);
  else
    add(
      changed ? "NOTE" : "ok",
      `Onyx: ${behindOnyx} commit(s) since ${recorded}${changed ? `; changed since: ${changed.split("\n").join(", ")}` : ", none that this app copies"}`,
    );
  const differ = COPIES.filter(([from, to]) => {
    const ours = path.join(root, "packages", "ui", "src", "onyx", to);
    return !fs.existsSync(ours) || normalise(read(ours)) !== normalise(read(path.join(onyx, from)));
  }).map(([from]) => from);
  add(
    differ.length ? "ACTION" : "ok",
    differ.length ? `Copies differ from Onyx HEAD: ${differ.join(", ")} (copy them again; a fix lands in Onyx first)` : "Onyx copies match Onyx HEAD",
  );
}

// The project's own checks
for (const [name, script] of [
  ["Core typecheck", "core:typecheck"],
  ["UI typecheck", "ui:typecheck"],
  ["Web typecheck", "web:typecheck"],
  ["Desktop typecheck", "desktop:typecheck"],
  ["Web lint", "web:lint"],
  ["Desktop lint", "desktop:lint"],
  ["UI lint", "ui:lint"],
  ["Core tests", "core:test"],
  ["Web tests", "web:test"],
  ["Desktop tests", "desktop:test"],
  ["Vault tests", "vault:test"],
  ...(quick ? [] : [["Web build", "web:build"]]),
]) {
  const r = run("npm", ["run", script, "--silent"]);
  if (r.ok) add("ok", `${name} passes`);
  else add("ACTION", `${name} fails:\n${r.out.split("\n").slice(-8).map((l) => `    ${l}`).join("\n")}`);
}

// Dependencies
const audit = run("npm", ["audit", "--omit=dev", "--json"]);
try {
  const v = JSON.parse(audit.out).metadata?.vulnerabilities ?? {};
  const serious = (v.high ?? 0) + (v.critical ?? 0);
  add(serious ? "ACTION" : "ok", `npm audit: ${v.critical ?? 0} critical, ${v.high ?? 0} high, ${v.moderate ?? 0} moderate`);
} catch {
  add("NOTE", "npm audit gave no readable result");
}

// Hygiene
if (!fs.existsSync(path.join(root, "CHANGELOG.md"))) add("ACTION", "No CHANGELOG.md at the root");
const pub = path.resolve(root, "..", ".public-repos", "music-vault-public");
if (fs.existsSync(pub)) {
  const subject = git(["log", "-1", "--format=%s", "main"]);
  const published = git(["log", "-50", "--format=%s"], pub).split("\n");
  add(published.includes(subject) ? "ok" : "ACTION", published.includes(subject) ? "Public export has the latest main commit" : "Public export is behind main: run node private/publish.mjs");
}

// Report
for (const r of results) console.log(`${r.level === "ok" ? "ok    " : r.level.padEnd(6)} ${r.text}`);
const actions = results.filter((r) => r.level === "ACTION").length;
console.log(actions ? `\n${actions} action(s).` : "\nHealthy.");
process.exit(actions ? 1 : 0);
