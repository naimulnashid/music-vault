import { ActivityHeatmap, type HeatmapDay } from "@musicvault/ui";
import { bucketize, dayKeyOf, systemZone, type StatsEvent } from "@musicvault/core";
import { formatDayLong, formatHours } from "./statsFormat";

/**
 * Listening time per day, from the first recorded play to today. A day with no
 * plays inside that history is a recorded zero, not a gap: every play is
 * recorded, so a quiet day is known to be quiet. Days before the first play
 * are left out, which the heat map draws as "no data" or hides.
 */
export function listeningDays(events: readonly StatsEvent[], nowMs: number): HeatmapDay[] {
  if (events.length === 0) return [];
  const zone = systemZone();
  const byKey = new Map(bucketize([...events], zone, "day").map((b) => [b.key, b.listenSeconds]));
  const first = events.reduce((min, e) => Math.min(min, e.playedAt), Infinity);
  const start = zone.parts(first);
  const now = zone.parts(nowMs);
  const from = Math.floor(Date.UTC(start.year, start.month - 1, start.day) / 86_400_000);
  const to = Math.floor(Date.UTC(now.year, now.month - 1, now.day) / 86_400_000);
  const days: HeatmapDay[] = [];
  for (let d = from; d <= to; d++) {
    const date = new Date(d * 86_400_000);
    const key = dayKeyOf(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate());
    days.push({ date: key, total: byKey.get(key) ?? 0 });
  }
  return days;
}

/** The Statistics card: the last six months, Saturday-first. */
export function CalendarHeatmap({ days, expandHref }: { days: HeatmapDay[]; expandHref?: string }) {
  return (
    <ActivityHeatmap
      daily={days}
      format={formatHours}
      formatDay={formatDayLong}
      what="listening time"
      expandHref={expandHref}
    />
  );
}
