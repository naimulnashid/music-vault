package com.musicvault.ui

import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class LibraryLoadingTest {
    @Test
    fun `waits for the session, the first sync and the sorted list`() {
        assertTrue(isLibraryLoading(shown = 0, inVault = 0, restoring = true, signedIn = false, settled = false))
        assertTrue(isLibraryLoading(shown = 0, inVault = 0, restoring = false, signedIn = true, settled = false))
        assertTrue(isLibraryLoading(shown = 0, inVault = 5, restoring = false, signedIn = true, settled = true))
    }

    @Test
    fun `an empty vault, a signed-out phone and any songs are not loading`() {
        assertFalse(isLibraryLoading(shown = 0, inVault = 0, restoring = false, signedIn = true, settled = true))
        assertFalse(isLibraryLoading(shown = 0, inVault = 0, restoring = false, signedIn = false, settled = false))
        assertFalse(isLibraryLoading(shown = 5, inVault = 5, restoring = false, signedIn = true, settled = false))
    }
}
