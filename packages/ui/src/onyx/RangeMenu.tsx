'use client';

/**
 * The date range of one chart (rulebook: ui, "Controls" rule 6). It sits at
 * the top right of the chart's card and changes that chart only. Pages
 * themselves cover all history; there are no range chips in the top bar.
 *
 * A native <select> on purpose: its list cannot be clipped by the card, raise
 * a scrollbar or be painted over by the next card, which every hand-built
 * overlay in these layouts has done at some point. `color-scheme` on the root
 * gives it the dark list in the dark theme.
 */
export interface RangeOption { value: string; label: string }

/** Overviews open on 30 days; detail pages on all days. */
export const DAY_RANGES: RangeOption[] = [
  { value: '30', label: 'Last 30 days' },
  { value: '90', label: 'Last 90 days' },
  { value: 'all', label: 'All days' },
];

export function RangeMenu({
  value, onChange, options = DAY_RANGES, label = 'Date range',
}: {
  value: string;
  onChange: (value: string) => void;
  options?: RangeOption[];
  label?: string;
}) {
  return (
    <select
      className="range-menu"
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.currentTarget.value)}
    >
      {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  );
}

/** The last `count` entries of a series that already has one entry per day. */
export function lastDays<T>(series: T[], range: string): T[] {
  const n = Number(range);
  return Number.isFinite(n) && n > 0 ? series.slice(-n) : series;
}
