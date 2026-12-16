'use client';

import { useId } from 'react';
import { useRouter } from '../nav';
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis,
  type TooltipContentProps,
} from 'recharts';
import {
  MONTH_MIN, TIME_OF_DAY_MIN_DAYS, WEEKDAY_BAR_MAX, WEEKDAY_HEIGHT, WEEKDAY_MIN_DAYS, aboveTrendThreshold, fitLabel, formatShare,
  isAboveTrend, monthAverages, peakOf, rankBars, rankChartHeight, shareOf, timeOfDayAverages, weekdayAverages, weekdayCount,
  type DayPoint, type HourDay, type StackDay, type StackSeries,
} from './chartRules';

/*
 * The charts (rulebook: components, "Charts"). Recharts 3, and nothing else.
 *
 *   TrendChart   a daily value over time: one continuous line, a soft fill,
 *                a dot on each day well above trend
 *   LevelChart   a level over time (a size, a count held): TrendChart's look,
 *                with a dashed limit line; days are never added up
 *   ColumnChart  a value per hour, per month, per category in a fixed order
 *   RankChart    a ranking of named things: horizontal bars, largest first
 *   StackedChart a daily value split by named thing: one band each, stacked
 *   WeekdayChart the average day for each day of the week: seven columns
 *   TimeOfDayChart the average day in six four-hour blocks, beside WeekdayChart
 *   MonthChart   the average day of each of the last twelve months, beside WeekdayChart
 *   ChartTooltip the one tooltip, used by all eight and by anything else
 *   ChartLegend  the key, centred under the plot, high to low
 *
 * Put each in a .card whose head holds the title on the left and, on the
 * right, the highest value (peakOf in chartRules.ts) or the chart's range
 * menu. A new chart copies these: same card, same axis text, same tooltip.
 *
 * No colour and no font size is written here. Axis text, grid and cursor are
 * styled by `.chart` in components.css; series colours are the accent, or the
 * colour each named thing owns.
 */

const ACCENT = 'var(--accent)';
/** A second measure of the same thing (upload beside download) is a tint of its colour, never a second hue. */
const tintOf = (color: string) => `color-mix(in srgb, ${color} 52%, var(--surface))`;

// ------------------------------------------------------------------ figure

/**
 * Every chart carries a text alternative: a labelled figure whose description
 * states what the chart shows. An SVG of bars says nothing to a screen reader.
 * A div, not a <figure>: the element's default margins would shift the page.
 */
export function ChartFigure({
  label, summary, children,
}: {
  label: string;
  /** One or two sentences: span, total, highest point. */
  summary: string;
  children: React.ReactNode;
}) {
  const id = useId();
  return (
    <div className="chart" role="figure" aria-label={label} aria-describedby={id}>
      <p id={id} className="sr-only">{summary}</p>
      {children}
    </div>
  );
}

// ----------------------------------------------------------------- tooltip

export interface TooltipRow {
  label: string;
  value: string;
  /** "62%", beside the value. */
  share?: string;
  /** A colour swatch before the label. */
  color?: string;
}

/**
 * The one chart tooltip. Opaque, themed with the page, and laid out so it
 * reads at a glance:
 *
 *   [mark] Title                     the thing or the worded date
 *   14.2 GB  above trend             the figure, in the accent, then a tag
 *   ↓  9.1 GB  64%                   one fact per line; labels in one column
 *   ↑  5.1 GB  36%                   and values in another, so they align
 *   Click the bar for details        a note, last
 *
 * Arrows, not the words "downloaded" and "uploaded". No seconds and no
 * decimals that do not matter: that is the caller's formatter's job.
 */
export function ChartTooltip({
  title, mark, figure, tag, rows, note,
}: {
  title: string;
  /** A logo, monogram or swatch before the title. */
  mark?: React.ReactNode;
  figure?: string;
  /** A short qualifier beside the figure: "above trend", "12% of traffic". */
  tag?: string;
  rows?: TooltipRow[];
  note?: string;
}) {
  return (
    <div className="chart-tooltip">
      <div className="chart-tooltip-title">
        {mark}
        {title}
      </div>
      {figure !== undefined && (
        <div className="chart-tooltip-figure tabular">
          {figure}
          {tag && <span className="chart-tooltip-tag">{tag}</span>}
        </div>
      )}
      {rows && rows.length > 0 && (
        <dl className="chart-tooltip-rows tabular">
          {rows.map((r) => (
            <div key={r.label} className="chart-tooltip-row">
              <dt>
                {r.color && <span className="swatch" style={{ background: r.color }} aria-hidden />}
                {r.label}
              </dt>
              <dd>{r.value}</dd>
              <dd className="chart-tooltip-share">{r.share}</dd>
            </div>
          ))}
        </dl>
      )}
      {note && <div className="chart-tooltip-note">{note}</div>}
    </div>
  );
}

/** Shared by every chart: no easing (an eased tooltip trails the pointer and shakes), drawn above the plot. */
const TOOLTIP_PROPS = { isAnimationActive: false, wrapperStyle: { outline: 'none', zIndex: 2 } } as const;

// ------------------------------------------------------------------ legend

export interface LegendItem {
  id: string;
  name: string;
  color: string;
  /** Sorts the legend, high to low, and is shown when `format` is given. */
  value?: number;
  /** A logo or monogram in place of the swatch. */
  mark?: React.ReactNode;
  /** The remainder ("Others") goes after the named things, whatever its size. */
  last?: boolean;
}

/** The key of a multi-series chart: centred under the plot, sorted high to low. */
export function ChartLegend({ items, format }: { items: LegendItem[]; format?: (value: number) => string }) {
  const ranked = rankBars(items.map((i) => ({ ...i, value: i.value ?? 0 })));
  const sorted = [...ranked.filter((i) => !i.last), ...ranked.filter((i) => i.last)];
  return (
    <ul className="chart-legend">
      {sorted.map((i) => (
        <li key={i.id} className="chart-legend-item">
          {i.mark ?? <span className="swatch" style={{ background: i.color }} aria-hidden />}
          <span>{i.name}</span>
          {format && <span className="chart-legend-value tabular">{format(i.value)}</span>}
        </li>
      ))}
    </ul>
  );
}

// ------------------------------------------------------------------- trend

interface TrendRow extends DayPoint {
  /** What is drawn: a day with no recording sits on the floor so the line stays one line. */
  plot: number;
}

/**
 * A daily value over time.
 *
 * - One continuous line with a soft area fill under it. Pass the series
 *   through fillDays() first: a day with no recording is then drawn at zero
 *   but stays "not recorded" in the tooltip.
 * - A day well above trend gets a dot, in the line's own colour, and the
 *   words "above trend" in its tooltip. Never a second hue on the line.
 * - The value axis fits the data; both axes carry their units through the
 *   formatters.
 */
export function TrendChart({
  data, label, format, formatDay, formatTick = format, formatAxisDay = formatDay,
  factor, color = ACCENT, height = 300,
}: {
  /** One point per calendar day (fillDays). */
  data: DayPoint[];
  /** What the chart shows, for the accessible name: "Daily total". */
  label: string;
  /** The product's formatter for a value, with its unit: "14.2 GB". */
  format: (value: number) => string;
  /** The worded date of the tooltip: "Thursday, 12 November 2026". */
  formatDay: (iso: string) => string;
  /** A narrower formatter for the value axis. Default: `format`. */
  formatTick?: (value: number) => string;
  /** A short date for the time axis: "12 Nov". Default: `formatDay`. */
  formatAxisDay?: (iso: string) => string;
  /** The product's above-trend factor (see aboveTrendThreshold). Omit to mark nothing. */
  factor?: number;
  color?: string;
  height?: number;
}) {
  // useId holds colons, which a url(#...) reference cannot.
  const fill = `trend-${useId().replace(/:/g, '')}`;
  const rows: TrendRow[] = data.map((d) => ({ ...d, plot: d.value ?? 0 }));
  const threshold = factor === undefined ? null : aboveTrendThreshold(data, factor);
  const marked = data.filter((d) => isAboveTrend(d.value, threshold)).length;
  const peak = peakOf(data);
  const recorded = data.filter((d) => d.value !== null);
  const total = recorded.reduce((n, d) => n + d.value!, 0);
  const first = data[0], last = data[data.length - 1];

  const summary = !first || !last || recorded.length === 0
    ? `${label}: nothing recorded in this range.`
    : `${label}, ${formatDay(first.date)} to ${formatDay(last.date)}: ${format(total)} over ${recorded.length} recorded `
      + `${recorded.length === 1 ? 'day' : 'days'}.`
      + (peak ? ` Highest on ${formatDay(peak.date)}, ${format(peak.value)}.` : '')
      + (marked ? ` ${marked} ${marked === 1 ? 'day' : 'days'} well above trend.` : '');

  const tooltip = ({ active, payload }: TooltipContentProps) => {
    const row = payload?.[0]?.payload as TrendRow | undefined;
    if (!active || !row) return null;
    if (row.value === null) return <ChartTooltip title={formatDay(row.date)} note="Not recorded" />;
    return (
      <ChartTooltip
        title={formatDay(row.date)}
        figure={format(row.value)}
        tag={isAboveTrend(row.value, threshold) ? 'above trend' : undefined}
      />
    );
  };

  return (
    <ChartFigure label={label} summary={summary}>
      <ResponsiveContainer width="100%" height={height}>
        {/* The right margin holds half of the last tick label, which is centred on the plot's edge. */}
        <AreaChart data={rows} margin={{ top: 8, right: 28, left: 4, bottom: 4 }}>
          <defs>
            <linearGradient id={fill} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.5} />
              <stop offset="100%" stopColor={color} stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} />
          <XAxis dataKey="date" tickFormatter={formatAxisDay} tickLine={false} axisLine={false} minTickGap={28} />
          <YAxis tickFormatter={formatTick} tickLine={false} axisLine={false} width={72} />
          <Tooltip {...TOOLTIP_PROPS} cursor={{ stroke: color, strokeWidth: 1, strokeDasharray: '4 4' }} content={tooltip} />
          <Area
            type="monotone" dataKey="plot" stroke={color} strokeWidth={2} fill={`url(#${fill})`}
            animationDuration={900} animationEasing="ease-out"
            // The line says where, the dot says "this one".
            dot={(props: { cx?: number; cy?: number; index?: number; payload?: TrendRow }) =>
              isAboveTrend(props.payload?.value ?? null, threshold) && props.cx != null && props.cy != null
                ? <circle key={props.index} cx={props.cx} cy={props.cy} r={4.5} fill={color} stroke="var(--surface)" strokeWidth={2} />
                : <g key={props.index} />}
            activeDot={{ r: 5, fill: color, stroke: 'var(--surface)', strokeWidth: 2 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </ChartFigure>
  );
}

// ------------------------------------------------------------------- level

/**
 * Reduced motion (rulebook: tokens, Motion): the system setting, or the
 * stored in-app choice `onyx.motion` = `reduce`. The screenshot run sets the
 * stored one, since growing the window to the whole page restarts a draw-in
 * and would otherwise capture an empty plot.
 */
export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined') return false;
  try { if (localStorage.getItem('onyx.motion') === 'reduce') return true; } catch { /* storage blocked */ }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * A level over time, against its limit: a database's size, storage held, a
 * count of projects. Use it instead of TrendChart wherever adding the days up
 * means nothing: its summary gives the latest level and the highest, never a
 * total. Lifted from Limit Tracker, 2026-11-15.
 *
 * - TrendChart's exact look: margins, grid, axes, area fill, cursor, tooltip.
 *   Pass the series through fillDays() first; a day with no reading draws at
 *   zero and says "Not recorded".
 * - The limit is a dashed line, labelled, drawn only once the line comes
 *   within a quarter of it; below that it would flatten the line against the
 *   floor. The tooltip gives each day's share of the limit.
 */
export function LevelChart({
  data, label, format, formatDay, formatTick = format, formatAxisDay = formatDay,
  limit, whole = false, color = ACCENT, height = 240,
}: {
  /** One point per calendar day (fillDays). */
  data: DayPoint[];
  /** What the chart shows, for the accessible name: "Database size". */
  label: string;
  /** The product's formatter for a value, with its unit: "310 MB". */
  format: (value: number) => string;
  /** The worded date of the tooltip: "Thursday, 12 November 2026". */
  formatDay: (iso: string) => string;
  /** A narrower formatter for the value axis. Default: `format`. */
  formatTick?: (value: number) => string;
  /** A short date for the time axis: "12 Nov". Default: `formatDay`. */
  formatAxisDay?: (iso: string) => string;
  /** The limit, in the same unit. Omit, or 0, for none. */
  limit?: number;
  /** A count (projects, users): no fractions on the value axis. */
  whole?: boolean;
  color?: string;
  height?: number;
}) {
  const fill = `level-${useId().replace(/:/g, '')}`;
  const rows: TrendRow[] = data.map((d) => ({ ...d, plot: d.value ?? 0 }));
  const cap = limit && limit > 0 ? limit : 0;
  const peak = peakOf(data);
  const latest = [...data].reverse().find((d) => d.value !== null);
  const showCap = cap > 0 && (peak?.value ?? 0) >= cap * 0.25;
  const first = data[0], last = data[data.length - 1];

  const summary = !first || !last || !latest
    ? `${label}: nothing recorded in this range.`
    : `${label}, ${formatDay(first.date)} to ${formatDay(last.date)}: ${format(latest.value!)} on ${formatDay(latest.date)}`
      + (cap > 0 ? ` of a ${format(cap)} limit.` : '.')
      + (peak ? ` Highest ${format(peak.value)} on ${formatDay(peak.date)}.` : '');

  const tooltip = ({ active, payload }: TooltipContentProps) => {
    const row = payload?.[0]?.payload as TrendRow | undefined;
    if (!active || !row) return null;
    if (row.value === null) return <ChartTooltip title={formatDay(row.date)} note="Not recorded" />;
    return (
      <ChartTooltip
        title={formatDay(row.date)}
        figure={format(row.value)}
        tag={cap > 0 ? `${formatShare(shareOf(row.value, cap))} of ${format(cap)}` : undefined}
      />
    );
  };

  return (
    <ChartFigure label={label} summary={summary}>
      <ResponsiveContainer width="100%" height={height}>
        <AreaChart data={rows} margin={{ top: 8, right: 28, left: 4, bottom: 4 }}>
          <defs>
            <linearGradient id={fill} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.5} />
              <stop offset="100%" stopColor={color} stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} />
          <XAxis dataKey="date" tickFormatter={formatAxisDay} tickLine={false} axisLine={false} minTickGap={28} />
          <YAxis
            // The limit line's extendDomain lifts the axis to the limit; 'auto' then keeps the ticks round.
            tickFormatter={formatTick} tickLine={false} axisLine={false} width={72} allowDecimals={!whole} domain={[0, 'auto']}
          />
          <Tooltip {...TOOLTIP_PROPS} cursor={{ stroke: color, strokeWidth: 1, strokeDasharray: '4 4' }} content={tooltip} />
          {showCap && (
            <ReferenceLine
              y={cap} className="chart-limit" strokeDasharray="6 4" ifOverflow="extendDomain"
              label={{ value: `Limit ${format(cap)}`, position: 'insideTopRight', className: 'chart-limit-label' }}
            />
          )}
          <Area
            type="monotone" dataKey="plot" stroke={color} strokeWidth={2} fill={`url(#${fill})`}
            isAnimationActive={!prefersReducedMotion()} animationDuration={900} animationEasing="ease-out" dot={false}
            activeDot={{ r: 5, fill: color, stroke: 'var(--surface)', strokeWidth: 2 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </ChartFigure>
  );
}

// ------------------------------------------------------------------ column

export interface Column {
  /** The axis label: "21:00", "Aug". */
  label: string;
  value: number;
  /** The tooltip's title when it should say more than the axis: "21:00 to 22:00". */
  title?: string;
}

/**
 * A value per hour, per month, or per category in a fixed order: vertical
 * bars in the accent, in the order given (time is not re-sorted).
 *
 * Every category label is shown (an hour-of-day axis labels all 24), so keep
 * the labels short and give a chart of many columns a full row: 24 labels do
 * not fit half a row. Bars are thick, evenly spaced and never overlap.
 */
export function ColumnChart({
  data, label, format, formatTick = format, color = ACCENT, height = 260,
}: {
  data: Column[];
  label: string;
  format: (value: number) => string;
  formatTick?: (value: number) => string;
  color?: string;
  height?: number;
}) {
  const peak = data.reduce<Column | null>((best, c) => (c.value > 0 && (!best || c.value > best.value) ? c : best), null);
  const total = data.reduce((n, c) => n + c.value, 0);
  const summary = total === 0
    ? `${label}: nothing in this range.`
    : `${label}: ${format(total)} in all.${peak ? ` Highest at ${peak.title ?? peak.label}, ${format(peak.value)}.` : ''}`;

  const tooltip = ({ active, payload }: TooltipContentProps) => {
    const col = payload?.[0]?.payload as Column | undefined;
    if (!active || !col) return null;
    return <ChartTooltip title={col.title ?? col.label} figure={format(col.value)} tag={`${formatShare(shareOf(col.value, total))} of the total`} />;
  };

  return (
    <ChartFigure label={label} summary={summary}>
      <ResponsiveContainer width="100%" height={height}>
        <BarChart data={data} margin={{ top: 8, right: 8, left: 4, bottom: 4 }} barCategoryGap="22%">
          <CartesianGrid vertical={false} />
          <XAxis dataKey="label" tickLine={false} axisLine={false} interval={0} />
          <YAxis tickFormatter={formatTick} tickLine={false} axisLine={false} width={72} />
          <Tooltip {...TOOLTIP_PROPS} cursor={{ fill: 'var(--chart-cursor)' }} content={tooltip} />
          <Bar dataKey="value" fill={color} radius={[5, 5, 0, 0]} animationDuration={800} animationEasing="ease-out" />
        </BarChart>
      </ResponsiveContainer>
    </ChartFigure>
  );
}

// ------------------------------------------------- weekday and time of day

/** One column of an average chart: its label, its tooltip and what it rests on. */
interface AverageColumn {
  label: string;
  title: string;
  average: number | null;
  total: number;
  /** "From 9 Mondays", "From 23 days". */
  from: string;
}

/**
 * The plot both average charts draw: columns in the accent, capped so a few
 * columns stay columns, and the one tooltip (the average, the total, what it
 * rests on). Or, until there are enough recorded days, a line at the chart's
 * height, so nothing moves when it fills.
 */
function AverageColumns({
  columns, enough, emptyText, label, summary, format, formatTick, height, thin = false,
}: {
  columns: AverageColumn[];
  enough: boolean;
  emptyText: string;
  label: string;
  summary: string;
  format: (value: number) => string;
  formatTick: (value: number) => string;
  height: number;
  /** Drop labels that would touch, keeping the last: twelve months do not fit half a row. Weekdays and hours show every one. */
  thin?: boolean;
}) {
  if (!enough) {
    return (
      <ChartFigure label={label} summary={summary}>
        <p className="chart-empty" style={{ height }}>{emptyText}</p>
      </ChartFigure>
    );
  }
  const rows = columns.map((c) => ({ ...c, plot: c.average ?? 0 }));
  const tooltip = ({ active, payload }: TooltipContentProps) => {
    const col = payload?.[0]?.payload as AverageColumn | undefined;
    if (!active || !col || col.average === null) return null;
    return (
      <ChartTooltip title={col.title} figure={format(col.average)} tag="average"
        rows={[{ label: 'Total', value: format(col.total) }]} note={col.from} />
    );
  };
  return (
    <ChartFigure label={label} summary={summary}>
      <ResponsiveContainer width="100%" height={height}>
        <BarChart data={rows} margin={{ top: 8, right: 8, left: 4, bottom: 4 }} barCategoryGap="22%">
          <CartesianGrid vertical={false} />
          <XAxis dataKey="label" tickLine={false} axisLine={false} interval={thin ? 'preserveEnd' : 0} minTickGap={thin ? 12 : 5} />
          <YAxis tickFormatter={formatTick} tickLine={false} axisLine={false} width={72} />
          <Tooltip {...TOOLTIP_PROPS} cursor={{ fill: 'var(--chart-cursor)' }} content={tooltip} />
          <Bar dataKey="plot" fill={ACCENT} maxBarSize={WEEKDAY_BAR_MAX} radius={[5, 5, 0, 0]} animationDuration={800} animationEasing="ease-out" />
        </BarChart>
      </ResponsiveContainer>
    </ChartFigure>
  );
}

/**
 * The average day for each day of the week: seven columns in the accent, the
 * first day of the week first (Saturday unless the product has a setting).
 *
 * - Each column is the mean of that weekday's RECORDED days in the range
 *   (weekdayAverages in chartRules.ts): an average, never a total, because a
 *   range holds five of some weekdays and four of others.
 * - The tooltip gives the average, the total and how many days it rests on
 *   ("From 9 Mondays").
 * - Until every weekday has WEEKDAY_MIN_DAYS recorded days the plot is not
 *   drawn: the card says so at the chart's height.
 * - Half width beside TimeOfDayChart, each with its own range menu in its
 *   head. A card without a range menu shows the busiest day there instead
 *   ("Busiest day Monday · 3h 12m", from weekdayAverages().busiest).
 *
 * Give it the range the card's range menu picked, through fillDays().
 */
export function WeekdayChart({
  data, label, format, formatTick = format, weekStart = 6, height = WEEKDAY_HEIGHT,
}: {
  data: readonly DayPoint[];
  label: string;
  format: (value: number) => string;
  formatTick?: (value: number) => string;
  /** 0 = Sunday ... 6 = Saturday. */
  weekStart?: number;
  height?: number;
}) {
  const week = weekdayAverages(data, weekStart);
  const summary = !week.enough
    ? `${label}: not enough recorded days to compare weekdays.`
    : `${label}: busiest ${week.busiest?.name ?? 'none'}${week.busiest ? `, ${format(week.busiest.average!)} a day on average` : ''}; `
      + `quietest ${week.quietest!.name}, ${format(week.quietest!.average!)}. From ${week.recordedDays} recorded days.`;
  return (
    <AverageColumns label={label} summary={summary} format={format} formatTick={formatTick} height={height}
      enough={week.enough}
      emptyText={`Each day of the week needs ${WEEKDAY_MIN_DAYS === 1 ? 'a recorded day' : `${WEEKDAY_MIN_DAYS} recorded days`} to compare; this range has ${week.recordedDays} recorded ${week.recordedDays === 1 ? 'day' : 'days'}.`}
      columns={week.columns.map((c) => ({ label: c.label, title: c.name, average: c.average, total: c.total, from: `From ${weekdayCount(c)}` }))} />
  );
}

/**
 * The average day split into six blocks of four hours: which part of the day
 * carries the most. The weekday chart's partner, half width beside it, the
 * same height, bars and tooltip.
 *
 * - Every block is divided by the RECORDED days in the range
 *   (timeOfDayAverages in chartRules.ts), so the six add up to the average day.
 * - The tooltip gives the block ("08:00 to 12:00"), its average, its total
 *   and how many days it rests on.
 * - Until TIME_OF_DAY_MIN_DAYS days are recorded the plot is not drawn.
 * - A card without a range menu shows the busiest block in its head
 *   ("Busiest 20:00 · 1h 5m": the block's first hour, as on its axis).
 *
 * Give it one entry per calendar day of the range, each with its 24 hours,
 * or null hours for a day nothing was recorded.
 */
export function TimeOfDayChart({
  data, label, format, formatTick = format, height = WEEKDAY_HEIGHT,
}: {
  data: readonly HourDay[];
  label: string;
  format: (value: number) => string;
  formatTick?: (value: number) => string;
  height?: number;
}) {
  const day = timeOfDayAverages(data);
  const summary = !day.enough
    ? `${label}: not enough recorded days to compare times of day.`
    : `${label}: busiest ${day.busiest?.title ?? 'none'}${day.busiest ? `, ${format(day.busiest.average!)} a day on average` : ''}; `
      + `quietest ${day.quietest!.title}, ${format(day.quietest!.average!)}. From ${day.recordedDays} recorded days.`;
  const from = `From ${day.recordedDays} ${day.recordedDays === 1 ? 'day' : 'days'}`;
  return (
    <AverageColumns label={label} summary={summary} format={format} formatTick={formatTick} height={height}
      enough={day.enough}
      emptyText={`The time of day needs ${TIME_OF_DAY_MIN_DAYS} recorded days to compare; this range has ${day.recordedDays} recorded ${day.recordedDays === 1 ? 'day' : 'days'}.`}
      columns={day.blocks.map((b) => ({ label: b.label, title: b.title, average: b.average, total: b.total, from }))} />
  );
}

/**
 * The average day of each of the last twelve months: whether usage is
 * drifting over the year. WeekdayChart's partner where a page already has an
 * hour-of-day chart (which TimeOfDayChart would repeat), half width beside it
 * with the same height, bars and tooltip.
 *
 * - Each column is the mean of the month's RECORDED days (monthAverages in
 *   chartRules.ts), never its total: the current month is partial, and a
 *   total would draw it as a collapse. The tooltip still gives the total,
 *   and how many days it rests on, so a monthly bill can be read off it.
 * - A month with no recorded day draws no bar. Two months with data are
 *   needed before the chart is drawn.
 * - Month labels that would touch are dropped, the last kept; the tooltip
 *   names every month.
 * - No range menu: it is always the last twelve months. Its card head shows
 *   the busiest month ("Busiest November · 2.4 GB").
 *
 * Give it every recorded day (all history, through fillDays()), not a range.
 */
export function MonthChart({
  data, label, format, formatTick = format, height = WEEKDAY_HEIGHT,
}: {
  data: readonly DayPoint[];
  label: string;
  format: (value: number) => string;
  formatTick?: (value: number) => string;
  height?: number;
}) {
  const year = monthAverages(data);
  const summary = !year.enough
    ? `${label}: not enough months recorded to compare.`
    : `${label}: busiest ${year.busiest?.title ?? 'none'}${year.busiest ? `, ${format(year.busiest.average!)} a day on average` : ''}; `
      + `quietest ${year.quietest!.title}, ${format(year.quietest!.average!)}.`;
  const recorded = year.columns.filter((c) => c.days > 0).length;
  return (
    <AverageColumns label={label} summary={summary} format={format} formatTick={formatTick} height={height} thin
      enough={year.enough}
      emptyText={`Months need ${MONTH_MIN} with recorded days to compare; there ${recorded === 1 ? 'is' : 'are'} ${recorded} so far.`}
      columns={year.columns.map((c) => ({
        label: c.label, title: c.title, average: c.average, total: c.total,
        from: `From ${c.days} ${c.days === 1 ? 'day' : 'days'}`,
      }))} />
  );
}

// -------------------------------------------------------------------- rank

export interface RankBar {
  id: string;
  name: string;
  value: number;
  /** The thing's own colour, the one it has in every other chart. Default: the accent. */
  color?: string;
  /** Its detail page. A bar that has one is a link to it. */
  href?: string;
  /** The two halves of the value, when it has them (received and sent). They must add up to `value`. */
  split?: [number, number];
}

interface TickProps { x?: number | string; y?: number | string; payload?: { value?: unknown } }

/**
 * A ranking of named things: horizontal bars, largest first.
 *
 * - The chart grows taller with its bars, so a bar is the same thickness for
 *   four items or fourteen.
 * - `labelWidth` is the name column. Every horizontal chart on a page passes
 *   the same value, so their bars start on one line. A name that does not
 *   fit is cut with an ellipsis and keeps its full text on hover.
 * - With `splitLabels`, each bar is its two halves stacked: the first in the
 *   thing's colour, the second in a tint of it. One row per item, and the
 *   whole bar is still the total, so the ranking reads as before.
 * - A bar is a link to its item. The bars are SVG and cannot take keyboard
 *   focus: the same links must also exist as text on the page (the table or
 *   the legend).
 */
export function RankChart({
  bars, label, format, formatTick = format, labelWidth = 140, splitLabels, whole = 'the total',
}: {
  bars: RankBar[];
  label: string;
  format: (value: number) => string;
  formatTick?: (value: number) => string;
  labelWidth?: number;
  /** Names of the two halves for the tooltip, in order: ['↓', '↑']. */
  splitLabels?: [string, string];
  /** What the share is of, for the tooltip: "traffic", "screen time". */
  whole?: string;
}) {
  const router = useRouter();
  const ranked = rankBars(bars);
  const total = ranked.reduce((n, b) => n + b.value, 0);
  const rows = ranked.map((b) => ({ ...b, first: b.split?.[0] ?? b.value, second: b.split?.[1] ?? 0 }));
  const stacked = !!splitLabels;

  const summary = ranked.length === 0
    ? `${label}: nothing in this range.`
    : `${label}: ${ranked.slice(0, 5).map((b) => `${b.name} ${format(b.value)}`).join(', ')}`
      + `${ranked.length > 5 ? `, and ${ranked.length - 5} more` : ''}.`;

  const open = (entry: unknown) => {
    const href = (entry as { payload?: RankBar } | undefined)?.payload?.href;
    if (href) router.push(href);
  };

  const tooltip = ({ active, payload }: TooltipContentProps) => {
    const bar = payload?.[0]?.payload as (typeof rows)[number] | undefined;
    if (!active || !bar) return null;
    const color = bar.color ?? ACCENT;
    return (
      <ChartTooltip
        title={bar.name}
        mark={<span className="swatch" style={{ background: color }} aria-hidden />}
        figure={format(bar.value)}
        tag={`${formatShare(shareOf(bar.value, total))} of ${whole}`}
        rows={splitLabels && bar.split ? [
          { label: splitLabels[0], value: format(bar.first), share: formatShare(shareOf(bar.first, bar.value)), color },
          { label: splitLabels[1], value: format(bar.second), share: formatShare(shareOf(bar.second, bar.value)), color: tintOf(color) },
        ] : undefined}
        note={bar.href ? 'Click the bar for details' : undefined}
      />
    );
  };

  const tick = ({ x = 0, y = 0, payload }: TickProps) => {
    const name = String(payload?.value ?? '');
    return (
      <text x={x} y={y} dy="0.32em" textAnchor="end" className="recharts-cartesian-axis-tick-value">
        <title>{name}</title>
        {fitLabel(name, labelWidth - 12)}
      </text>
    );
  };

  return (
    <ChartFigure label={label} summary={summary}>
      <ResponsiveContainer width="100%" height={rankChartHeight(rows.length)}>
        <BarChart data={rows} layout="vertical" margin={{ top: 4, right: 44, left: 4, bottom: 4 }} barCategoryGap="26%">
          <CartesianGrid horizontal={false} />
          <XAxis type="number" tickFormatter={formatTick} tickLine={false} axisLine={false} />
          <YAxis type="category" dataKey="name" tickLine={false} axisLine={false} width={labelWidth} interval={0} tick={tick} />
          <Tooltip {...TOOLTIP_PROPS} cursor={{ fill: 'var(--chart-cursor)' }} content={tooltip} />
          <Bar dataKey="first" stackId="rank" radius={stacked ? 0 : [0, 6, 6, 0]} animationDuration={800} animationEasing="ease-out" onClick={open}>
            {rows.map((b) => <Cell key={b.id} fill={b.color ?? ACCENT} cursor={b.href ? 'pointer' : 'default'} />)}
          </Bar>
          {stacked && (
            // The radius goes on the second half alone: it is the one that ends the bar.
            <Bar dataKey="second" stackId="rank" radius={[0, 6, 6, 0]} animationDuration={800} animationEasing="ease-out" onClick={open}>
              {rows.map((b) => <Cell key={b.id} fill={tintOf(b.color ?? ACCENT)} cursor={b.href ? 'pointer' : 'default'} />)}
            </Bar>
          )}
        </BarChart>
      </ResponsiveContainer>
    </ChartFigure>
  );
}

// ----------------------------------------------------------------- stacked

/** The neutral of "many things": the remainder wears no thing's colour. */
const OTHERS = 'var(--series-other)';

/**
 * A colour for each band. The thing's own colour first, as on every other
 * chart. Things without one cannot all take the accent: two of them in one
 * stack would be two bands of one colour with a seam between. So the first
 * takes the accent and each later one turns the accent's hue a step further
 * round, keeping its lightness and chroma. Derived in CSS: no literal here.
 */
export function bandColors(series: readonly StackSeries[]): string[] {
  let unowned = 0;
  return series.map((band) => {
    if (band.remainder) return OTHERS;
    if (band.color) return band.color;
    const turn = 72 * unowned++;
    return turn === 0 ? ACCENT : `oklch(from var(--accent) l c calc(h + ${turn}))`;
  });
}

/**
 * A daily value split by named thing: one band per thing, stacked, so the
 * outline is the daily total and each band is one thing's part of it.
 *
 * - `series` and `days` come from stackDays() in chartRules.ts, which has
 *   ranked the things, folded everything past the top eight into "Others"
 *   and put every calendar day in.
 * - The largest band is at the bottom. A day with no recording is drawn at
 *   zero, like the line chart, and its tooltip says "Not recorded".
 * - The tooltip gives the day's total, then the things that were active that
 *   day, largest first and "Others" last. A thing at zero is left out: nine
 *   rows of "0" bury the two that matter.
 * - The legend is under the plot, high to low, "Others" last. `renderMark`
 *   puts a logo in place of the swatch: brand colours cluster, so the logo is
 *   often what tells two neighbouring bands apart.
 */
export function StackedChart({
  series, days, label, format, formatDay, formatTick = format, formatAxisDay = formatDay,
  renderMark, height = 340,
}: {
  series: StackSeries[];
  days: StackDay[];
  /** What the chart shows, for the accessible name: "Daily usage by app". */
  label: string;
  format: (value: number) => string;
  /** The worded date of the tooltip: "Thursday, 12 November 2026". */
  formatDay: (iso: string) => string;
  formatTick?: (value: number) => string;
  /** A short date for the time axis: "12 Nov". Default: `formatDay`. */
  formatAxisDay?: (iso: string) => string;
  renderMark?: (band: StackSeries) => React.ReactNode;
  height?: number;
}) {
  const colors = bandColors(series);
  const recorded = days.filter((d) => d.recorded);
  const total = recorded.reduce((n, d) => n + d.total, 0);
  const first = days[0], last = days[days.length - 1];
  const named = series.filter((band) => !band.remainder);

  const summary = !first || !last || series.length === 0
    ? `${label}: nothing recorded in this range.`
    : `${label}, ${formatDay(first.date)} to ${formatDay(last.date)}: ${format(total)} over ${recorded.length} recorded `
      + `${recorded.length === 1 ? 'day' : 'days'}. Largest: `
      + `${named.slice(0, 5).map((band) => `${band.name} ${format(band.total)}`).join(', ')}`
      + `${named.length > 5 ? `, and ${series.length - 5} more` : ''}.`;

  const tooltip = ({ active, payload }: TooltipContentProps) => {
    const day = payload?.[0]?.payload as StackDay | undefined;
    if (!active || !day) return null;
    if (!day.recorded) return <ChartTooltip title={formatDay(day.date)} note="Not recorded" />;
    const present = rankBars(series
      .map((band, i) => ({ band, color: colors[i]!, value: day.values[band.key] ?? 0 }))
      .filter((r) => r.value > 0));
    // "Others" after the named things, as in the legend and the donut.
    const rows = [...present.filter((r) => !r.band.remainder), ...present.filter((r) => r.band.remainder)];
    return (
      <ChartTooltip
        title={formatDay(day.date)}
        figure={format(day.total)}
        rows={rows.map((r) => ({
          label: r.band.name, value: format(r.value), share: formatShare(shareOf(r.value, day.total)), color: r.color,
        }))}
      />
    );
  };

  return (
    <ChartFigure label={label} summary={summary}>
      <ResponsiveContainer width="100%" height={height}>
        <AreaChart data={days} margin={{ top: 8, right: 28, left: 4, bottom: 4 }}>
          <CartesianGrid vertical={false} />
          <XAxis dataKey="date" tickFormatter={formatAxisDay} tickLine={false} axisLine={false} minTickGap={28} />
          <YAxis tickFormatter={formatTick} tickLine={false} axisLine={false} width={72} />
          <Tooltip {...TOOLTIP_PROPS} cursor={{ stroke: ACCENT, strokeWidth: 1, strokeDasharray: '4 4' }} content={tooltip} />
          {series.map((band, i) => (
            <Area
              key={band.key} type="monotone" dataKey={`values.${band.key}`} name={band.name} stackId="stack"
              stroke={colors[i]} strokeWidth={1} fill={colors[i]} fillOpacity={0.72}
              animationDuration={700} animationBegin={i * 45} animationEasing="ease-out"
              dot={false} activeDot={false}
            />
          ))}
        </AreaChart>
      </ResponsiveContainer>
      <ChartLegend format={format} items={series.map((band, i) => ({
        id: band.key, name: band.name, color: colors[i]!, value: band.total, last: band.remainder,
        mark: band.remainder ? undefined : renderMark?.(band),
      }))} />
    </ChartFigure>
  );
}
