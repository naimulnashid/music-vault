import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The screenshot demo builds into its own folder so it never replaces the
  // real build (scripts/demo-shots.mjs).
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // @musicvault/core and @musicvault/ui ship raw TypeScript source (no build step) — Next must
  // compile it alongside the app.
  transpilePackages: ["@musicvault/core", "@musicvault/ui"],
  // The service worker must never be served from an HTTP cache, or an update
  // waits for that cache to expire.
  async headers() {
    return [
      {
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
        ],
      },
    ];
  },
};

export default nextConfig;
