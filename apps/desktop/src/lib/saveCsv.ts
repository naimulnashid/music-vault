import { save } from "@tauri-apps/plugin-dialog";
import { exportWriteCsv } from "./ipc";

/**
 * Asks where to save an exported CSV, then writes it there. Resolves false
 * when the save dialog was cancelled. The webview can't start a browser-style
 * download, so this goes through the native dialog and a Rust write.
 */
export async function saveCsv(fileName: string, contents: string): Promise<boolean> {
  const path = await save({ defaultPath: fileName, filters: [{ name: "CSV", extensions: ["csv"] }] });
  if (!path) return false;
  await exportWriteCsv(path.toLowerCase().endsWith(".csv") ? path : `${path}.csv`, contents);
  return true;
}
