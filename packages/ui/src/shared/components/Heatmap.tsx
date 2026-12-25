import { useMemo } from "react";
import { ExpandedHeatmap } from "@musicvault/ui";
import { useStatsStore } from "@app/store/statsStore";
import { useStatsLoaded } from "../hooks/useStatsLoaded";
import { ViewHeader } from "./ViewHeader";
import { formatDayLong, formatHours } from "./statsFormat";
import { listeningDays } from "./listeningHeatmap";

/** The expanded page: all listening history, six months per block, one shared colour scale. */
export function HeatmapView() {
  const events = useStatsStore((s) => s.events);
  const { loaded, className } = useStatsLoaded();

  const days = useMemo(() => listeningDays(events, Date.now()), [events]);

  return (
    <div className="h-full overflow-y-auto">
      <ViewHeader title="Listening history" />
      {loaded && (
        <div className={`px-6 md:px-8 pb-8 ${className}`}>
          <div className="mx-auto max-w-(--content-max) rounded-card border border-border bg-surface p-(--pad-card) shadow-(--shadow-card)">
            <ExpandedHeatmap daily={days} format={formatHours} formatDay={formatDayLong} what="listening time" />
          </div>
        </div>
      )}
    </div>
  );
}
