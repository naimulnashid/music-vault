package com.musicvault.data.sync

private val STAMP = Regex("""^(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d)(?:\.(\d{1,9}))?(?:Z|\+00:00)$""")

/** A server timestamp in a form that compares as text; null for any format but the one PostgREST sends. */
private fun sortable(stamp: String): String? {
    val m = STAMP.find(stamp) ?: return null
    // Postgres drops trailing zeros.
    return m.groupValues[1] + "." + m.groupValues[2].padEnd(9, '0')
}

/** True when a pull past [cursor] can't return a row stamped [stamp]; false when either can't be read. */
internal fun stampCovers(cursor: String, stamp: String): Boolean {
    val a = sortable(cursor) ?: return false
    val b = sortable(stamp) ?: return false
    return b <= a
}
