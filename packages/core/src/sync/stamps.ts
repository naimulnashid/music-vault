const STAMP = /^(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d)(?:\.(\d{1,9}))?(?:Z|\+00:00)$/;

/** A server timestamp in a form that compares as text; null for any format but the one PostgREST sends. */
function sortable(stamp: string): string | null {
  const m = STAMP.exec(stamp);
  // Postgres drops trailing zeros, and Date would drop the microseconds.
  return m ? `${m[1]}.${(m[2] ?? "").padEnd(9, "0")}` : null;
}

/** True when a pull past `cursor` can't return a row stamped `stamp`; false when either can't be read. */
export function stampCovers(cursor: string, stamp: string): boolean {
  const a = sortable(cursor);
  const b = sortable(stamp);
  return a !== null && b !== null && b <= a;
}
