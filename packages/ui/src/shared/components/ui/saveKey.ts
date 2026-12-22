import type { KeyboardEvent } from "react";

/** Alt+S saves the open form or dialog (Onyx keyboard rule). Ctrl+S is the browser's own Save. */
export function isSaveKey(e: KeyboardEvent | globalThis.KeyboardEvent): boolean {
  return e.altKey && !e.ctrlKey && !e.metaKey && e.key.toLowerCase() === "s";
}
