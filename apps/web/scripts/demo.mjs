/**
 * Serves the web app on invented data for a look in a browser:  npm run demo -w music-vault-web
 *
 * Builds the demo (demo-server.mjs: the made-up library in src/lib/demo.ts,
 * no account) unless --no-build is passed, then serves it on
 * http://127.0.0.1:3300 until stopped with Ctrl+C.
 */
import { BASE, buildDemo, startDemo } from "./demo-server.mjs";

if (!process.argv.includes("--no-build")) buildDemo();
const stop = await startDemo();
console.log(`Demo running at ${BASE}`);
const quit = () => {
  stop();
  process.exit(0);
};
process.on("SIGINT", quit);
process.on("SIGTERM", quit);
setInterval(() => {}, 1 << 30);
