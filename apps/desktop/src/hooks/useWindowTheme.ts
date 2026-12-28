import { useEffect } from "react";
import { invoke } from "@tauri-apps/api/core";
import { useSettingsStore } from "../store/settingsStore";

/**
 * Keeps the Windows title bar in the app's theme and the top bar's colour.
 * Call it after useTheme, which sets data-theme: the colour is read from there.
 */
export function useWindowTheme() {
  const loaded = useSettingsStore((s) => s.loaded);
  const theme = useSettingsStore((s) => s.theme);
  const followSystemTheme = useSettingsStore((s) => s.followSystemTheme);

  useEffect(() => {
    // Until the settings load the theme here is only the default; Rust has already applied the saved one.
    if (!loaded) return;
    const root = document.documentElement;
    const apply = () => {
      const caption = getComputedStyle(root).getPropertyValue("--caption").trim();
      invoke("window_theme", { theme: followSystemTheme ? null : theme, caption }).catch((err) =>
        console.warn("[theme] title bar:", err),
      );
    };
    apply();
    // Following Windows, data-theme changes without a setting changing.
    const observer = new MutationObserver(apply);
    observer.observe(root, { attributes: true, attributeFilter: ["data-theme"] });
    return () => observer.disconnect();
  }, [loaded, theme, followSystemTheme]);
}
