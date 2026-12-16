/**
 * Slice arithmetic for the donut (rulebook: components, "Donut"). No framework
 * imports. The ring is a summary: the top MAX_SLICES items get a slice each
 * and the tail is summed into one neutral remainder, so shares still add to
 * 100% of the whole total and nothing is dropped.
 */

/** Nine named slices, then "Others". Past that a ring is unreadable slivers. */
export const MAX_SLICES = 9;

export interface DonutItem {
  id: string;
  name: string;
  value: number;
  /** The item's own colour: brand, logo-derived or user-chosen. Never by rank. */
  color: string;
  /** Detail page. Omit for an item that has none. */
  href?: string;
}

export interface DonutSlice extends DonutItem {
  share: number;
  /** True for the remainder, the only slice that is not one item. */
  remainder: boolean;
  /** How many items the slice stands for: 1, or the remainder's count. */
  count: number;
}

export function donutSlices(
  items: DonutItem[],
  options: { max?: number; othersColor?: string; othersName?: string } = {},
): { slices: DonutSlice[]; total: number; itemCount: number } {
  const max = options.max ?? MAX_SLICES;
  const ranked = items.filter((i) => i.value > 0).sort((a, b) => b.value - a.value);
  const total = ranked.reduce((s, i) => s + i.value, 0);
  if (!ranked.length || total <= 0) return { slices: [], total: 0, itemCount: 0 };

  // At exactly max + 1 items a remainder would stand for a single item, hiding
  // its name and saving no room, so that case shows them all.
  const collapse = ranked.length > max + 1;
  const shown = collapse ? ranked.slice(0, max) : ranked;
  const rest = collapse ? ranked.slice(max) : [];

  const slices: DonutSlice[] = shown.map((i) => ({
    ...i, share: (i.value / total) * 100, remainder: false, count: 1,
  }));
  if (rest.length) {
    const value = rest.reduce((s, i) => s + i.value, 0);
    slices.push({
      id: '__others__',
      name: options.othersName ?? 'Others',
      value,
      color: options.othersColor ?? 'var(--series-other)',
      share: (value / total) * 100,
      remainder: true,
      count: rest.length,
    });
  }
  return { slices, total, itemCount: ranked.length };
}
