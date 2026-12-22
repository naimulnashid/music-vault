package com.musicvault.domain

import com.google.common.truth.Truth.assertThat
import com.musicvault.domain.model.Track
import org.junit.Test

/** The same cases as packages/core/tests/albums.test.ts. */
class AlbumSortTest {
    private fun track(id: String, album: String, artist: String, addedAt: Long, year: Int? = null) =
        Track(id = id, uri = "content://x/$id", fileName = "$id.mp3", fileSize = 1, title = id, artist = artist, album = album, year = year, addedAt = addedAt)

    private val albums = Albums.groupAlbums(
        listOf(
            track("1", "Dusk", "Zed", 10, 2020),
            track("2", "Dusk", "Zed", 90, 2020),
            track("3", "Amber", "Moth", 50),
            track("4", "Coral", "Ada", 40, 2024),
            track("5", "Basin", "Ada", 30, 2020),
            track("6", "Echo", "", 20, 2001),
        ),
    )

    private fun order(sort: AlbumSort) = Albums.sortAlbums(albums, sort).map { it.album }

    @Test
    fun `sorts albums the way the web and desktop do`() {
        assertThat(order(AlbumSort.ALBUM)).containsExactly("Amber", "Basin", "Coral", "Dusk", "Echo").inOrder()
        assertThat(order(AlbumSort.ARTIST)).containsExactly("Basin", "Coral", "Amber", "Dusk", "Echo").inOrder()
        assertThat(order(AlbumSort.YEAR)).containsExactly("Coral", "Basin", "Dusk", "Echo", "Amber").inOrder()
        assertThat(order(AlbumSort.ADDED)).containsExactly("Dusk", "Amber", "Coral", "Basin", "Echo").inOrder()
    }
}
