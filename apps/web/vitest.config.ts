import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const dir = (path: string) => fileURLToPath(new URL(path, import.meta.url));

// The web app also runs the shared screens' tests. The aliases are the same as
// `paths` in tsconfig.json.
export default defineConfig({
  resolve: {
    alias: { "@app": dir("./src"), "@shared": dir("../../packages/ui/src/shared") },
  },
  test: {
    include: ["src/**/*.test.ts", "../../packages/ui/src/shared/**/*.test.ts"],
  },
});
