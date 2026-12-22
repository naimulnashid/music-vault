/**
 * Sorting rules for tables (rulebook: components, "Table"). No framework
 * imports. Every column header sorts on click; this decides which way, how
 * the choice is written to the URL, and how rows are ordered.
 */

export type SortDir = 'asc' | 'desc';

export interface Sort<K extends string = string> {
  key: K;
  dir: SortDir;
}

/**
 * The sort after a click on `key`'s header. The active column flips. A new
 * column starts the way it reads best: names A to Z, magnitudes largest first.
 */
export function nextSort<K extends string>(current: Sort<K>, key: K, numeric: boolean): Sort<K> {
  if (current.key === key) return { key, dir: current.dir === 'asc' ? 'desc' : 'asc' };
  return { key, dir: numeric ? 'desc' : 'asc' };
}

/** The query value: "name" ascending, "-total" descending. */
export function sortParam(sort: Sort): string {
  return sort.dir === 'desc' ? `-${sort.key}` : sort.key;
}

/**
 * Reads the query value back. Anything that is not one of `keys` falls back
 * to the stated default, the same way a page number is clamped: a wrong URL
 * shows the default table, never an error and never an unsorted one.
 */
export function parseSort<K extends string>(
  value: string | null | undefined,
  keys: readonly K[],
  fallback: Sort<K>,
): Sort<K> {
  if (!value) return fallback;
  const desc = value.startsWith('-');
  const key = (desc ? value.slice(1) : value) as K;
  return keys.includes(key) ? { key, dir: desc ? 'desc' : 'asc' } : fallback;
}

/** For the header cell's `aria-sort`. */
export function ariaSort(sort: Sort, key: string): 'ascending' | 'descending' | 'none' {
  if (sort.key !== key) return 'none';
  return sort.dir === 'asc' ? 'ascending' : 'descending';
}

const collator = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });

/**
 * A sorted copy. Text compares as a person reads it ("App 2" before "App 10",
 * case ignored). Rows with no value go last in BOTH directions: an empty cell
 * is never the largest or the first. Equal rows keep their incoming order.
 */
export function sortRows<T>(
  rows: readonly T[],
  value: (row: T) => string | number | null | undefined,
  dir: SortDir,
): T[] {
  const sign = dir === 'asc' ? 1 : -1;
  const empty = (v: unknown) => v === null || v === undefined || v === '';
  return rows
    .map((row, index) => ({ row, index, v: value(row) }))
    .sort((a, b) => {
      const ea = empty(a.v), eb = empty(b.v);
      if (ea || eb) return ea === eb ? a.index - b.index : ea ? 1 : -1;
      const r = typeof a.v === 'number' && typeof b.v === 'number'
        ? a.v - b.v
        : collator.compare(String(a.v), String(b.v));
      return r === 0 ? a.index - b.index : r * sign;
    })
    .map((entry) => entry.row);
}
