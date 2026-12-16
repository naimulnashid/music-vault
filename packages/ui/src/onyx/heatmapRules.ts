/**
 * Calendar arithmetic for the activity heat map (rulebook: components,
 * "Heat map"). Shared by the 26-week card and the full-history page it expands
 * into, so both place a day identically. No framework imports.
 *
 * The card is one block of WEEKS week columns ending this week. The expanded
 * page is more blocks of the same width stacked oldest first, so the newest
 * block is at the bottom, cells never shrink as history grows, and each block
 * carries a label with its years.
 */

/** Six months per block. The component reads this; CSS never hard-codes it. */
export const WEEKS = 26;

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAY_MS = 86_400_000;

/** 0 = Sunday ... 6 = Saturday. The house default is Saturday. */
export type WeekStart = 0 | 1 | 2 | 3 | 4 | 5 | 6;
export const DEFAULT_WEEK_START: WeekStart = 6;

export interface HeatmapDay { date: string; total: number }

export interface HeatmapCell {
  date: string;
  total: number;
  /** A day the data covers. Unknown days draw as "no data", never as zero. */
  known: boolean;
  /** After today, or before the page's first day: not drawn at all. */
  hidden: boolean;
  column: number;
  row: number;
}

export interface HeatmapBlock {
  cells: HeatmapCell[];
  months: Array<{ label: string; column: number }>;
  first: string;
  last: string;
  peak: number;
  total: number;
  activeDays: number;
}

/** All seven labels, first day of the week first. Show every one of them. */
export function dayLabels(weekStart: WeekStart = DEFAULT_WEEK_START): string[] {
  return Array.from({ length: 7 }, (_, i) => DAY_NAMES[(weekStart + i) % 7]!);
}

export function isoDay(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function parseDay(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y!, m! - 1, d!));
}

function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * DAY_MS);
}

/** Local midnight today in UTC terms, so the arithmetic stays on whole days. */
export function localToday(): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
}

function rowOf(date: Date, weekStart: WeekStart): number {
  return (date.getUTCDay() - weekStart + 7) % 7;
}

function weekStartOf(date: Date, weekStart: WeekStart): Date {
  return addDays(date, -rowOf(date, weekStart));
}

function buildBlock(
  byDate: Map<string, number>, firstWeek: Date, today: Date, from: Date | null,
): HeatmapBlock {
  const cells: HeatmapCell[] = [];
  const months: HeatmapBlock['months'] = [];
  let peak = 0, total = 0, activeDays = 0, lastMonth = -1;

  for (let column = 0; column < WEEKS; column += 1) {
    const weekStart = addDays(firstWeek, column * 7);
    if (weekStart > today) break;

    // Label a column by the first day it draws, so a block clipped to the 1st
    // opens on that month rather than on the days it hides.
    const labelDay = from && weekStart < from ? from : weekStart;
    const month = labelDay.getUTCMonth();
    if (month !== lastMonth) {
      months.push({ label: MONTH_NAMES[month]!, column });
      lastMonth = month;
    }

    for (let row = 0; row < 7; row += 1) {
      const cellDate = addDays(weekStart, row);
      const date = isoDay(cellDate);
      const hidden = cellDate > today || (from !== null && cellDate < from);
      const known = !hidden && byDate.has(date);
      const value = byDate.get(date) ?? 0;
      if (known) {
        peak = Math.max(peak, value);
        total += value;
        if (value > 0) activeDays += 1;
      }
      cells.push({ date, total: value, known, hidden, column, row });
    }
  }

  // A block opening on a month's last week labels that month and the next one
  // side by side, and the two overlap. Drop the stub.
  if (months.length > 1 && months[1]!.column - months[0]!.column < 3) months.shift();

  const start = from && firstWeek < from ? from : firstWeek;
  const end = addDays(firstWeek, WEEKS * 7 - 1);
  return { cells, months, peak, total, activeDays, first: isoDay(start), last: isoDay(end > today ? today : end) };
}

function toMap(daily: HeatmapDay[]): Map<string, number> {
  return new Map(daily.map((d) => [d.date, d.total]));
}

/** The card: the WEEKS weeks ending with the current one. */
export function recentBlock(
  daily: HeatmapDay[], today: Date = localToday(), weekStart: WeekStart = DEFAULT_WEEK_START,
): HeatmapBlock {
  const firstWeek = addDays(weekStartOf(today, weekStart), -(WEEKS - 1) * 7);
  return buildBlock(toMap(daily), firstWeek, today, null);
}

/**
 * The expanded page: every block from the earliest recorded day to today,
 * oldest first. Never a date fixed in code: each data set starts where its
 * own history starts, and the days before it in that first week are hidden.
 */
export function expandedBlocks(
  daily: HeatmapDay[], today: Date = localToday(), weekStart: WeekStart = DEFAULT_WEEK_START,
): HeatmapBlock[] {
  const byDate = toMap(daily);
  const dates = [...byDate.keys()].sort();
  const from = dates[0] ? parseDay(dates[0]) : today;

  const blocks: HeatmapBlock[] = [];
  for (let week = weekStartOf(from, weekStart); week <= today; week = addDays(week, WEEKS * 7)) {
    blocks.push(buildBlock(byDate, week, today, from));
  }
  return blocks;
}

/** "1 Jan - 26 Jun 2026", or both years when a block crosses New Year. */
export function blockLabel(block: HeatmapBlock): string {
  const short = (iso: string) => {
    const d = parseDay(iso);
    return `${d.getUTCDate()} ${MONTH_NAMES[d.getUTCMonth()]}`;
  };
  const y1 = block.first.slice(0, 4);
  const y2 = block.last.slice(0, 4);
  return y1 === y2
    ? `${short(block.first)} - ${short(block.last)} ${y2}`
    : `${short(block.first)} ${y1} - ${short(block.last)} ${y2}`;
}

/**
 * Which of the six ramp steps a value takes. 0 is a recorded zero; 1 to 5
 * split the range in fifths of the block's (or page's) peak.
 */
export function heatLevel(value: number, max: number): 0 | 1 | 2 | 3 | 4 | 5 {
  if (value <= 0 || max <= 0) return 0;
  return Math.min(5, Math.max(1, Math.ceil((value / max) * 5))) as 1 | 2 | 3 | 4 | 5;
}

// -------------------------------------------------------------- hour grid

/** One named thing and its value in each of the 24 hours of a day. Null is an hour with no data. */
export interface HourRow {
  id: string;
  name: string;
  /** 24 values, index 0 is 00:00 to 01:00. */
  hours: readonly (number | null)[];
  /** The thing's detail page. A row that has one is a link to it. */
  href?: string;
}

export interface HourGridData<T extends HourRow> {
  /** Largest total first; a row with nothing in it is not listed. */
  rows: Array<T & { total: number }>;
  /** The highest single cell: the top of the colour scale, never a fixed cap. */
  peak: number;
  total: number;
  /** The cell that holds the peak, for the card's callout. */
  busiest: { id: string; name: string; hour: number; value: number } | null;
}

export function hourGrid<T extends HourRow>(rows: readonly T[]): HourGridData<T> {
  const ranked = rows
    .map((row, index) => ({ row: { ...row, total: row.hours.reduce<number>((n, v) => n + (v ?? 0), 0) }, index }))
    .filter((e) => e.row.total > 0)
    .sort((a, b) => b.row.total - a.row.total || a.index - b.index)
    .map((e) => e.row);
  const cells = ranked.flatMap((row) => row.hours.map((value, hour) => ({ id: row.id, name: row.name, hour, value: value ?? 0 })));
  const busiest = cells.reduce<HourGridData<T>['busiest']>((best, c) => (c.value > 0 && (!best || c.value > best.value) ? c : best), null);
  return { rows: ranked, peak: busiest?.value ?? 0, total: ranked.reduce((n, r) => n + r.total, 0), busiest };
}

/** "00" to "23": the label of an hour column. Every one is shown. */
export function hourLabel(hour: number): string {
  return String(hour).padStart(2, '0');
}

/** "21:00 to 22:00", and "23:00 to 00:00" for the last hour. 24-hour, never AM/PM. */
export function hourSpan(hour: number): string {
  return `${hourLabel(hour)}:00 to ${hourLabel((hour + 1) % 24)}:00`;
}

/**
 * The options of the grid's date menu: newest first, with today and
 * yesterday worded and every other day formatted by the caller ("12 Nov").
 */
export function dayOptions(
  dates: readonly string[], formatDay: (iso: string) => string, today: Date = localToday(),
): Array<{ value: string; label: string }> {
  const t = isoDay(today), y = isoDay(addDays(today, -1));
  return [...new Set(dates)].sort().reverse().map((date) => ({
    value: date, label: date === t ? 'Today' : date === y ? 'Yesterday' : formatDay(date),
  }));
}
