import Link from '../nav';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { ariaSort, nextSort, type Sort } from './tableRules';

/**
 * A sortable column header (rulebook: components, "Table"). Use it for every
 * column of a `<table className="table">`.
 *
 * - The whole header is the control: a click sorts by the column, a second
 *   click flips it. The active column shows an arrow and turns accent-bright.
 * - Two ways to hold the sort, one per table:
 *   `href`: the sort is in the URL (use this whenever the table is paged on
 *   the server, with sortParam/parseSort in tableRules.ts, and pass the value
 *   on to the Pager's `params`). `onSort`: the sort is client state, for a
 *   short list that is all on the page.
 * - A numeric column is right-aligned like its figures, with the arrow on the
 *   LEFT of the label, so the label's edge stays on the figures' edge.
 * - The arrow's slot always exists, so nothing shifts when the sort moves.
 */
export function SortHeader<K extends string>({
  column, label, sort, numeric = false, fill = false, href, onSort,
}: {
  column: K;
  label: string;
  sort: Sort<K>;
  numeric?: boolean;
  /** The one column that takes the spare width and truncates: the name. */
  fill?: boolean;
  /** Builds the URL for a sort. Give this or `onSort`. */
  href?: (next: Sort<K>) => string;
  onSort?: (next: Sort<K>) => void;
}) {
  const active = sort.key === column;
  const next = nextSort(sort, column, numeric);
  const arrow = (
    <span className="th-arrow" aria-hidden>
      {active && (sort.dir === 'asc' ? <ArrowUp size={14} /> : <ArrowDown size={14} />)}
    </span>
  );
  const body = numeric ? <>{arrow}{label}</> : <>{label}{arrow}</>;
  const title = `Sort by ${label.toLowerCase()}`;

  return (
    <th scope="col" className={[numeric && 'num', fill && 'cell-fill'].filter(Boolean).join(' ') || undefined} aria-sort={ariaSort(sort, column)} data-sorted={active}>
      {href
        ? <Link className="th-sort" href={href(next)} title={title} scroll={false}>{body}</Link>
        : <button type="button" className="th-sort" title={title} onClick={() => onSort?.(next)}>{body}</button>}
    </th>
  );
}
