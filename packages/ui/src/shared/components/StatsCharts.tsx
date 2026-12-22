import { useMemo, type ReactNode } from "react";
import { CalendarDays, Clock, Disc3, Flame, Music2, Users } from "lucide-react";
import {
  bucketize,
  computeStreaks,
  dayKeyOf,
  deviceDisplayName,
  formatDurationLong,
  hourHistogram,
  rangeForPreset,
  rankDevices,
  rankGroups,
  summarize,
  systemZone,
  type GroupField,
  type RankedGroup,
  type SmartKey,
  type StatsBucket,
  type StatsEvent,
  type StatsRangePreset,
  type StatsTrackMeta,
} from "@musicvault/core";
import { ColumnChart, Donut, RankChart, TrendChart, type DonutItem, type RankBar } from "@musicvault/ui";
import { CalendarHeatmap, listeningDays } from "./listeningHeatmap";
import { days, formatDayLong, formatDayShort, formatHours, formatMonthLong, formatMonthShort, timeUnit } from "./statsFormat";

/*
 * The Statistics page's cards and charts, drawn from play events alone. No
 * store and nothing from `@app`, because the landing page (apps/site) draws
 * them too, on the demo library.
 */

/** Every ranking on the page starts its bars on one line (Onyx chart rule). */
const RANK_LABEL_WIDTH = 220;

// ---- building blocks ---------------------------------------------------------

function StatCard({
  icon: Icon,
  label,
  value,
  hint,
}: {
  icon: typeof Clock;
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <div className="rounded-card border border-border bg-surface p-4 shadow-(--shadow-card) min-w-0">
      <div className="flex items-center gap-1.5 text-label uppercase text-text-faint mb-2">
        <Icon className="w-4 h-4 shrink-0" aria-hidden />
        <span className="truncate">{label}</span>
      </div>
      <div className="text-h2 font-semibold tabular-nums truncate" title={hint}>
        {value}
      </div>
    </div>
  );
}

/** Listening time per day (a line) or per month (columns), by the range's length. */
function ActivityChart({ buckets, unit }: { buckets: StatsBucket[]; unit: "day" | "month" }) {
  if (buckets.every((b) => b.listenSeconds === 0)) {
    return <p className="text-small text-text-dim px-1">No listening in this range.</p>;
  }
  const t = timeUnit(Math.max(...buckets.map((b) => b.listenSeconds)));
  if (unit === "month") {
    return (
      <ColumnChart
        label="Listening time by month"
        format={t.format}
        formatTick={t.tick}
        data={buckets.map((b) => ({ label: formatMonthShort(b.key), title: formatMonthLong(b.key), value: b.listenSeconds / t.per }))}
      />
    );
  }
  return (
    <TrendChart
      label="Daily listening time"
      format={t.format}
      formatTick={t.tick}
      formatDay={formatDayLong}
      formatAxisDay={formatDayShort}
      data={buckets.map((b) => ({ date: b.key, value: b.listenSeconds / t.per }))}
    />
  );
}

/** 24 columns: when in the day the listening happens. */
function ListeningClock({ hours }: { hours: { plays: number; listenSeconds: number }[] }) {
  const t = timeUnit(Math.max(...hours.map((h) => h.listenSeconds)));
  return (
    <ColumnChart
      label="Listening time by hour of day"
      format={t.format}
      formatTick={t.tick}
      data={hours.map((h, i) => {
        const hh = String(i).padStart(2, "0");
        return { label: hh, title: `${hh}:00 to ${String((i + 1) % 24).padStart(2, "0")}:00`, value: h.listenSeconds / t.per };
      })}
    />
  );
}

/** A device keeps its colour slot over all time, so changing the range never repaints one. */
const DEVICE_COLORS = ["var(--series-1)", "var(--series-2)", "var(--series-3)", "var(--series-4)", "var(--series-5)"];
const OTHER_COLOR = "var(--series-other)";

function rankBarsOf(groups: RankedGroup[], per: number, href?: (name: string) => string, withSecondary = false): RankBar[] {
  return groups.map((g) => ({
    id: `${g.name}\u0000${g.secondary ?? ""}`,
    name: withSecondary && g.secondary ? `${g.name} · ${g.secondary}` : g.name,
    value: g.listenSeconds / per,
    href: href?.(g.name),
  }));
}

/** Fill absent calendar days/months with zero buckets so charts show gaps. */
function fillBuckets(buckets: StatsBucket[], unit: "day" | "month", startMs: number, nowMs: number): StatsBucket[] {
  const zone = systemZone();
  const byKey = new Map(buckets.map((b) => [b.key, b]));
  const out: StatsBucket[] = [];
  const now = zone.parts(nowMs);
  const start = zone.parts(startMs);
  if (unit === "day") {
    const first = Math.floor(Date.UTC(start.year, start.month - 1, start.day) / 86_400_000);
    const last = Math.floor(Date.UTC(now.year, now.month - 1, now.day) / 86_400_000);
    for (let d = first; d <= last; d++) {
      const date = new Date(d * 86_400_000);
      const key = dayKeyOf(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate());
      out.push(byKey.get(key) ?? { key, plays: 0, listenSeconds: 0 });
    }
  } else {
    for (let y = start.year, m = start.month; y < now.year || (y === now.year && m <= now.month); m === 12 ? (y++, (m = 1)) : m++) {
      const key = `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}`;
      out.push(byKey.get(key) ?? { key, plays: 0, listenSeconds: 0 });
    }
  }
  return out;
}

/** An Onyx card: sentence-case title on the left, the callout on the right. */
export function Panel({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-card border border-border bg-surface p-(--pad-card) shadow-(--shadow-card) min-w-0">
      <div className="flex items-baseline justify-between gap-3 mb-4">
        <h2 className="text-h2 text-text truncate">{title}</h2>
        {aside && <span className="shrink-0 text-small text-text-dim text-right tabular-nums">{aside}</span>}
      </div>
      {children}
    </section>
  );
}

/** "Most played Rock · 4h 10m": the card's callout. */
function topOf(groups: RankedGroup[]): string | undefined {
  const first = groups[0];
  return first ? `Most played ${first.name} · ${formatHours(first.listenSeconds)}` : undefined;
}

// ---- the charts ----------------------------------------------------------------

const TOP = 5;

/** Where a bar or the heat map's Expand leads; without one it is not a link. */
export interface StatsLinks {
  heatmap?: string;
  artist?: (name: string) => string;
  group?: (key: SmartKey, name: string) => string;
}

export function StatsCharts({
  events,
  ranged,
  metaById,
  devices,
  thisDevice,
  preset,
  nowMs,
  links = {},
  rankings: shown,
}: {
  /** Every play, for streaks, the heat map and the devices' colours. */
  events: StatsEvent[];
  /** The plays inside `preset`. */
  ranged: StatsEvent[];
  metaById: Map<string, StatsTrackMeta>;
  devices: Map<string, { name: string; platform: string }>;
  thisDevice?: string | null;
  preset: StatsRangePreset;
  nowMs: number;
  links?: StatsLinks;
  /** Only these rankings ("Top albums"); all six when left out. */
  rankings?: string[];
}) {
  const zone = useMemo(() => systemZone(), []);

  const summary = useMemo(() => summarize(ranged, metaById), [ranged, metaById]);
  const streaks = useMemo(() => computeStreaks(events, zone, nowMs), [events, zone, nowMs]);
  const top = useMemo(() => {
    const rank = (field: GroupField) => rankGroups(ranged, metaById, field, "time", TOP);
    return {
      albums: rank("album"),
      artists: rank("artist"),
      genres: rank("genre"),
      years: rank("year"),
      countries: rank("country"),
      languages: rank("language"),
    };
  }, [ranged, metaById]);
  const hours = useMemo(() => hourHistogram(ranged, zone), [ranged, zone]);

  // One slice per device name: a reinstall used to register the same machine
  // again, and its rows share a name. Colors follow the name, not its rank in
  // the range: slots go to the most-played names over all events, so the main
  // devices get their own slice and changing the range never repaints one.
  const deviceItems = useMemo((): DonutItem[] => {
    const nameOf = (id: string | null) => {
      const known = id ? devices.get(id) : undefined;
      return known ? deviceDisplayName(known.name, known.platform) : id && id === thisDevice ? "This device" : "Unknown device";
    };
    const thisName = thisDevice ? nameOf(thisDevice) : null;
    const allTime = new Map<string, number>();
    for (const e of events) {
      const name = nameOf(e.deviceId ?? null);
      allTime.set(name, (allTime.get(name) ?? 0) + e.durationPlayed);
    }
    const order = [...allTime.keys()].sort((a, b) =>
      a === "Unknown device" ? 1 : b === "Unknown device" ? -1 : allTime.get(b)! - allTime.get(a)! || a.localeCompare(b),
    );
    const slot = new Map(order.map((name, i) => [name, i]));
    const byName = new Map<string, number>();
    for (const d of rankDevices(ranged, "time")) {
      const name = nameOf(d.deviceId);
      byName.set(name, (byName.get(name) ?? 0) + d.listenSeconds);
    }
    const items: DonutItem[] = [];
    let other = 0;
    for (const [name, seconds] of [...byName].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))) {
      if (seconds <= 0) continue;
      const i = slot.get(name) ?? DEVICE_COLORS.length;
      if (i >= DEVICE_COLORS.length) {
        other += seconds;
        continue;
      }
      items.push({ id: name, name: name === thisName ? `${name} (this device)` : name, value: seconds, color: DEVICE_COLORS[i]! });
    }
    if (other > 0) items.push({ id: "other", name: "Other devices", value: other, color: OTHER_COLOR });
    return items;
  }, [events, ranged, devices, thisDevice]);

  const chart = useMemo(() => {
    const { start } = rangeForPreset(preset, nowMs, zone);
    const unit: "day" | "month" = preset === "thisYear" || preset === "allTime" ? "month" : "day";
    const raw = bucketize(ranged, zone, unit);
    const startMs = start ?? (ranged.length > 0 ? ranged[0].playedAt : nowMs);
    return { buckets: fillBuckets(raw, unit, startMs, nowMs), unit };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ranged, preset]);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const heatmapDays = useMemo(() => listeningDays(events, nowMs), [events]);

  const busiestHour = useMemo(() => {
    let best = -1;
    hours.forEach((h, i) => {
      if (h.listenSeconds > 0 && (best < 0 || h.listenSeconds > hours[best]!.listenSeconds)) best = i;
    });
    return best < 0 ? undefined : `Busiest hour ${String(best).padStart(2, "0")}:00 · ${formatHours(hours[best]!.listenSeconds)}`;
  }, [hours]);

  const busiest = useMemo(() => {
    const peak = chart.buckets.reduce<StatsBucket | null>(
      (b, x) => (x.listenSeconds > 0 && (!b || x.listenSeconds > b.listenSeconds) ? x : b),
      null,
    );
    if (!peak) return undefined;
    return chart.unit === "day"
      ? `Busiest day ${formatHours(peak.listenSeconds)} · ${formatDayShort(peak.key)}`
      : `Busiest month ${formatMonthShort(peak.key)} · ${formatHours(peak.listenSeconds)}`;
  }, [chart]);

  const cards = [
    { icon: Clock, label: "Listening time", value: formatDurationLong(summary.listenSeconds) },
    { icon: Music2, label: "Plays", value: summary.plays.toLocaleString("en-US") },
    { icon: Flame, label: "Tracks", value: summary.uniqueTracks.toLocaleString("en-US") },
    { icon: Users, label: "Artists", value: summary.uniqueArtists.toLocaleString("en-US") },
    { icon: Disc3, label: "Albums", value: summary.uniqueAlbums.toLocaleString("en-US") },
    { icon: CalendarDays, label: "Streak", value: days(streaks.current), hint: `Longest: ${days(streaks.longest)}` },
  ];

  // Group bars open the matching smart group; rankGroups names them the same way.
  const group = (key: SmartKey) => links.group && ((name: string) => links.group!(key, name));

  const rankUnit = timeUnit(Math.max(0, ...Object.values(top).flat().map((g) => g.listenSeconds)));
  const rankings: { title: string; bars: RankBar[]; groups: RankedGroup[] }[] = [
    { title: "Top albums", bars: rankBarsOf(top.albums, rankUnit.per, undefined, true), groups: top.albums },
    { title: "Top artists", bars: rankBarsOf(top.artists, rankUnit.per, links.artist), groups: top.artists },
    { title: "Top genres", bars: rankBarsOf(top.genres, rankUnit.per, group("genre")), groups: top.genres },
    { title: "Top years", bars: rankBarsOf(top.years, rankUnit.per, group("year")), groups: top.years },
    { title: "Top countries", bars: rankBarsOf(top.countries, rankUnit.per, group("country")), groups: top.countries },
    { title: "Top languages", bars: rankBarsOf(top.languages, rankUnit.per, group("language")), groups: top.languages },
  ];

  return (
    <>
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        {cards.map((c) => (
          <StatCard key={c.label} icon={c.icon} label={c.label} value={c.value} hint={c.hint} />
        ))}
      </div>

      <Panel title="Listening activity" aside={busiest}>
        <ActivityChart buckets={chart.buckets} unit={chart.unit} />
      </Panel>

      <Panel title="Listening clock" aside={busiestHour}>
        <ListeningClock hours={hours} />
      </Panel>

      <Panel title="Last 6 months" aside={`Current streak ${days(streaks.current)} · longest ${days(streaks.longest)}`}>
        <CalendarHeatmap days={heatmapDays} expandHref={links.heatmap} />
      </Panel>

      <div className="grid md:grid-cols-2 gap-6">
        {rankings.filter((r) => !shown || shown.includes(r.title)).map((r) => (
          <Panel key={r.title} title={r.title} aside={topOf(r.groups)}>
            {r.bars.length === 0 ? (
              <p className="text-small text-text-dim px-1">Nothing played in this range.</p>
            ) : (
              <RankChart label={r.title} bars={r.bars} format={rankUnit.format} formatTick={rankUnit.tick} labelWidth={RANK_LABEL_WIDTH} whole="listening time" />
            )}
          </Panel>
        ))}
      </div>

      <Panel title="Play time by device">
        {deviceItems.length === 0 ? (
          <p className="text-small text-text-dim px-1">No listening in this range.</p>
        ) : (
          <Donut
            items={deviceItems}
            label="Share of listening time by device"
            format={formatHours}
            centerLabel={(n) => `across ${n} ${n === 1 ? "device" : "devices"}`}
          />
        )}
      </Panel>
    </>
  );
}
