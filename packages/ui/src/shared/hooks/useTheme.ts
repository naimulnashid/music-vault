import { useEffect } from "react";
import { useSettingsStore } from "@app/store/settingsStore";

/**
 * Applies the theme settings to <html>: light, dark, or follow the OS (live
 * via matchMedia). The accent is fixed: Onyx violet, set on <html> as
 * data-accent so every Onyx token in the accent family follows it.
 */
export function useTheme() {
  const theme = useSettingsStore((s) => s.theme);
  const followSystemTheme = useSettingsStore((s) => s.followSystemTheme);

  useEffect(() => {
    const root = document.documentElement;
    const media = window.matchMedia("(prefers-color-scheme: dark)");

    const apply = () => {
      const effective = followSystemTheme ? (media.matches ? "dark" : "light") : theme;
      root.setAttribute("data-theme", effective);
      root.setAttribute("data-accent", "violet");
      // Older builds wrote these; they no longer mean anything.
      root.removeAttribute("data-amoled");
      root.style.removeProperty("--color-accent");
      root.style.removeProperty("--color-accent-fg");
    };

    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, [theme, followSystemTheme]);
}
