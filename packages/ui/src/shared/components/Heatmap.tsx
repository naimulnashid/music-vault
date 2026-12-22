import { useEffect, useMemo } from "react";
import { ExpandedHeatmap } from "@musicvault/ui";
import { useStatsStore } from "@app/store/statsStore";
import { ViewHeader } from "./ViewHeader";
import { formatDayLong, formatHours } from "./statsFormat";
import { listeningDays } from "./listeningHeatmap";

/** The expanded page: all listening history, six months per block, one shared colour scale. */
export function HeatmapView() {
  const events = useStatsStore((s) => s.events);
  const load = useStatsStore((s) => s.load);
  useEffect(() => {
    void load();
  }, [load]);

  const days = useMemo(() => listeningDays(events, Date.now()), [events]);

  return (
    <div className="h-full overflow-y-auto">
      <ViewHeader title="Listening history" />
      <div className="px-6 md:px-8 pb-8">
        <div className="mx-auto max-w-(--content-max) rounded-card border border-border bg-surface p-(--pad-card) shadow-(--shadow-card)">
          <ExpandedHeatmap daily={days} format={formatHours} formatDay={formatDayLong} what="listening time" />
        </div>
      </div>
    </div>
  );
}
