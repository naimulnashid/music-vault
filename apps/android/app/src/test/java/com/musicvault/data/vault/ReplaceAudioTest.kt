package com.musicvault.data.vault

import com.google.common.truth.Truth.assertThat
import org.junit.Test

/** The Kotlin side of core's replacementProblem and describeAudioFormat (packages/core/tests/upload.test.ts). */
class ReplaceAudioTest {
    private val old = "a".repeat(64)
    private val new = "b".repeat(64)

    @Test
    fun `says why a file can't replace a song's audio`() {
        assertThat(replacementProblem(old, "users/u/audio/a.opus", new, takenByLiveSong = false)).isNull()
        assertThat(replacementProblem(old, "users/u/audio/a.opus", old, takenByLiveSong = false)).contains("already has")
        assertThat(replacementProblem(old, null, new, takenByLiveSong = false)).contains("in your vault")
        assertThat(replacementProblem(old, "users/u/audio/a.opus", new, takenByLiveSong = true)).contains("another song")
    }

    @Test
    fun `describes a file's format briefly`() {
        assertThat(describeAudioFormat("FLAC", 24, 96000)).isEqualTo("FLAC · 24-bit · 96 kHz")
        assertThat(describeAudioFormat("Opus", null, 48000)).isEqualTo("Opus · 48 kHz")
        assertThat(describeAudioFormat(null, null, 44100, "mp3")).isEqualTo("MP3 · 44.1 kHz")
        assertThat(describeAudioFormat(null, 0, 0)).isEqualTo("Audio")
    }
}
