import { useEffect, useState } from "react";
import { useStatsStore } from "@app/store/statsStore";

/**
 * Loads the plays for a page that shows them. A page draws nothing under its
 * header until `loaded`: drawn empty first, it grew under the reader when the
 * plays arrived. `className` slides the content in when it came after the page.
 *
 * Once loaded, the store keeps itself current (new plays, pulls, edits), so
 * reopening the page redraws nothing; only a missing device list is asked for again.
 */
export function useStatsLoaded(): { loaded: boolean; className: string } {
  const loaded = useStatsStore((s) => s.loaded);
  const [late] = useState(!loaded);
  useEffect(() => {
    const { load, devices } = useStatsStore.getState();
    if (!loaded || devices.size === 0) void load();
  }, [loaded]);
  return { loaded, className: late ? "animate-page-in" : "" };
}
