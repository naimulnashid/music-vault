import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { fileURLToPath } from "node:url";

const dir = (path: string) => fileURLToPath(new URL(path, import.meta.url));

// Tauri expects a fixed dev server port and manages its own console output.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Same as `paths` in tsconfig.app.json.
  resolve: {
    alias: { "@app": dir("./src"), "@shared": dir("../../packages/ui/src/shared") },
  },
  clearScreen: false,
  server: {
    port: 1420,
    strictPort: true,
    watch: {
      // Don't watch the Rust build output — cargo holds locks on it (EBUSY).
      ignored: ["**/src-tauri/**"],
    },
  },
  envPrefix: ["VITE_", "TAURI_"],
  build: {
    target: "chrome120",
  },
});
