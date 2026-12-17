"use client";

import { Moon, Sun } from "lucide-react";
import { useSettingsStore } from "../store/settingsStore";

/**
 * The theme button in the top bar, from Onyx `reference/web/ThemeToggle.tsx`:
 * one click switches between dark and light, with no menu. It flips what is
 * on screen, so from "follow the system" it keeps the opposite of what the
 * system shows.
 *
 * Onyx's copy stores the choice in localStorage; here it goes through the
 * settings store, because the theme syncs between devices.
 *
 * The icon is chosen by CSS from `data-theme` (`.theme-icon` in Onyx's
 * components.css), so it is right on first paint: moon in dark, sun in light.
 */
export function ThemeToggle() {
  const setTheme = useSettingsStore((s) => s.setTheme);
  const setFollowSystemTheme = useSettingsStore((s) => s.setFollowSystemTheme);

  const flip = () => {
    const shown = document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark";
    setFollowSystemTheme(false);
    setTheme(shown === "light" ? "dark" : "light");
  };

  return (
    <button
      type="button"
      // Onyx's bordered icon button, round and at the Upload button's height like its neighbours.
      className="icon-btn icon-btn--bordered w-9 h-9 rounded-full"
      aria-label="Switch theme"
      title="Switch between dark and light"
      onClick={flip}
    >
      <Sun className="theme-icon theme-icon--sun w-[18px] h-[18px]" aria-hidden />
      <Moon className="theme-icon theme-icon--moon w-[18px] h-[18px]" aria-hidden />
    </button>
  );
}
