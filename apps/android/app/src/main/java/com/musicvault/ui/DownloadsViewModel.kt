package com.musicvault.ui

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.musicvault.data.db.DownloadEntity
import com.musicvault.data.repo.LibraryRepository
import com.musicvault.data.vault.AudioCache
import com.musicvault.data.vault.DownloadRepository
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch
import javax.inject.Inject

/** Feeds the Downloads section of Settings: what is kept here, what is running, and the options. */
@HiltViewModel
class DownloadsViewModel @Inject constructor(
    private val downloadRepository: DownloadRepository,
    libraryRepository: LibraryRepository,
    private val audioCache: AudioCache,
) : ViewModel() {

    val autoDownload: StateFlow<Boolean> = audioCache.autoDownloadFlow
    val maxCacheBytes: StateFlow<Long> = audioCache.maxCacheBytesFlow

    private val _cacheUsage = MutableStateFlow(0L)
    val cacheUsage: StateFlow<Long> = _cacheUsage.asStateFlow()

    fun refreshCacheUsage() = viewModelScope.launch { _cacheUsage.value = audioCache.cacheUsageBytes() }

    fun setAutoDownload(on: Boolean) = viewModelScope.launch {
        audioCache.setAutoDownload(on)
        refreshCacheUsage()
    }

    fun setMaxCacheBytes(bytes: Long) = viewModelScope.launch {
        audioCache.setMaxCacheBytes(bytes)
        refreshCacheUsage()
    }

    fun clearCache() = viewModelScope.launch {
        audioCache.clearAutoCache()
        refreshCacheUsage()
    }

    /** Null until loaded, so the count never flashes zero. */
    val downloads: StateFlow<List<DownloadEntity>?> = downloadRepository.downloads
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), null)

    val progress: StateFlow<Map<String, Float?>> = downloadRepository.progress
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyMap())

    /** Failed downloads of songs still in the library; one deleted from the vault can't be retried. */
    val failures: StateFlow<Map<String, String>> =
        combine(downloadRepository.failures, libraryRepository.tracks) { failed, tracks ->
            if (failed.isEmpty()) failed else tracks.mapTo(HashSet()) { it.id }.let { ids -> failed.filterKeys { it in ids } }
        }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyMap())

    fun retryFailed() = downloadRepository.enqueueAll(failures.value.keys.toList())

    fun cancelAll() = progress.value.keys.forEach(downloadRepository::cancel)

    private val _wifiOnly = MutableStateFlow(downloadRepository.wifiOnly)
    val wifiOnly: StateFlow<Boolean> = _wifiOnly.asStateFlow()

    private val _chargingOnly = MutableStateFlow(downloadRepository.chargingOnly)
    val chargingOnly: StateFlow<Boolean> = _chargingOnly.asStateFlow()

    fun setWifiOnly(value: Boolean) {
        downloadRepository.wifiOnly = value
        _wifiOnly.value = value
        viewModelScope.launch { downloadRepository.requeueWaiting() }
    }

    fun setChargingOnly(value: Boolean) {
        downloadRepository.chargingOnly = value
        _chargingOnly.value = value
        viewModelScope.launch { downloadRepository.requeueWaiting() }
    }
}
