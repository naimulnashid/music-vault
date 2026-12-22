package com.musicvault.ui.screens

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.selection.toggleable
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.DeleteOutline
import androidx.compose.material.icons.rounded.ErrorOutline
import androidx.compose.material3.Icon
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.hilt.navigation.compose.hiltViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.musicvault.domain.Format
import com.musicvault.ui.DownloadsViewModel
import com.musicvault.ui.components.ChipRow
import com.musicvault.ui.components.Hairline
import com.musicvault.ui.components.PillButton
import com.musicvault.ui.components.ProgressRing
import com.musicvault.ui.theme.LocalOnyx

/**
 * The Downloads section of Settings: what is kept on this device, what is
 * downloading or failed, and the options. Songs themselves are played and
 * removed from the library, where each shows its own state.
 */
@Composable
fun DownloadSettings(viewModel: DownloadsViewModel = hiltViewModel()) {
    val colors = LocalOnyx.current
    val downloads by viewModel.downloads.collectAsStateWithLifecycle()
    val progress by viewModel.progress.collectAsStateWithLifecycle()
    val failures by viewModel.failures.collectAsStateWithLifecycle()
    val wifiOnly by viewModel.wifiOnly.collectAsStateWithLifecycle()
    val chargingOnly by viewModel.chargingOnly.collectAsStateWithLifecycle()
    val autoDownload by viewModel.autoDownload.collectAsStateWithLifecycle()
    val maxCacheBytes by viewModel.maxCacheBytes.collectAsStateWithLifecycle()
    val cacheUsage by viewModel.cacheUsage.collectAsStateWithLifecycle()
    LaunchedEffect(Unit) { viewModel.refreshCacheUsage() }

    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Text(
            downloads?.let { list -> "${songs(list.size)} on this device · ${Format.formatBytes(list.sumOf { it.sizeBytes })}" } ?: "-",
            color = colors.textDim,
            fontSize = 14.sp,
        )

        if (progress.isNotEmpty()) {
            val known = progress.values.filterNotNull()
            val overall = if (known.isEmpty()) null else known.sum() / progress.size
            StatusRow(
                icon = { ProgressRing(overall, size = 24.dp) },
                title = "Downloading ${songs(progress.size)}",
                detail = when {
                    overall != null -> "${(overall * 100).toInt()}% done"
                    wifiOnly && chargingOnly -> "Waiting for Wi-Fi and a charger"
                    wifiOnly -> "Waiting for Wi-Fi"
                    chargingOnly -> "Waiting for a charger"
                    else -> "Starting…"
                },
                action = "Cancel",
                onAction = viewModel::cancelAll,
            )
        }
        if (failures.isNotEmpty()) {
            StatusRow(
                icon = { Icon(Icons.Rounded.ErrorOutline, null, tint = colors.danger, modifier = Modifier.size(24.dp)) },
                title = "Couldn't download ${songs(failures.size)}",
                detail = failures.values.distinct().joinToString(" · "),
                action = "Retry",
                onAction = viewModel::retryFailed,
            )
        }

        Hairline()
        OptionRow(
            "Download all songs automatically",
            "Songs added to your vault download here, and songs deleted from it are removed. No auto-cache is needed while this is on.",
            autoDownload,
        ) { viewModel.setAutoDownload(it) }
        OptionRow("Download on Wi-Fi only", null, wifiOnly) { viewModel.setWifiOnly(it) }
        OptionRow("Only while charging", null, chargingOnly) { viewModel.setChargingOnly(it) }

        if (!autoDownload) {
            Hairline()
            AutoCache(cacheUsage, maxCacheBytes, viewModel::setMaxCacheBytes, viewModel::clearCache)
        }
    }
}

private fun songs(n: Int) = "$n ${if (n == 1) "song" else "songs"}"

@Composable
private fun StatusRow(icon: @Composable () -> Unit, title: String, detail: String, action: String, onAction: () -> Unit) {
    val colors = LocalOnyx.current
    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        icon()
        Column(Modifier.weight(1f)) {
            Text(title, color = colors.text, fontSize = 15.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
            Text(detail, color = colors.textDim, fontSize = 12.sp, maxLines = 2, overflow = TextOverflow.Ellipsis)
        }
        PillButton(action, onClick = onAction)
    }
}

/** 0 turns the auto-cache off; 10 GB is the most it may use. */
private val CACHE_CHOICES_GB = listOf(0L, 1L, 2L, 5L, 10L)

@Composable
private fun AutoCache(usage: Long, max: Long, onMax: (Long) -> Unit, onClear: () -> Unit) {
    val colors = LocalOnyx.current
    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Column(Modifier.weight(1f)) {
                Text("Auto-cache", color = colors.text, fontSize = 15.sp, fontWeight = FontWeight.SemiBold)
                Text(
                    if (max == 0L) "Off" else "${Format.formatBytes(usage)} used of ${Format.formatBytes(max)}",
                    color = colors.textDim,
                    fontSize = 12.sp,
                )
            }
            PillButton("Clear cache", onClick = onClear, icon = Icons.Rounded.DeleteOutline, enabled = usage > 0)
        }
        ChipRow(
            options = CACHE_CHOICES_GB.map { gb -> gb * 1024 * 1024 * 1024 to if (gb == 0L) "Off" else "$gb GB" },
            selected = max,
            onSelect = onMax,
            inset = 0.dp,
            onCard = true,
        )
        Text(
            "Songs you play are kept here so they don't download twice; the least recently played leave first when it's full.",
            color = colors.textDim,
            fontSize = 12.sp,
        )
    }
}

@Composable
private fun OptionRow(label: String, hint: String?, checked: Boolean, onChange: (Boolean) -> Unit) {
    val colors = LocalOnyx.current
    Row(
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(12.dp),
        modifier = Modifier
            .fillMaxWidth()
            .toggleable(value = checked, role = Role.Switch, onValueChange = onChange)
            .padding(vertical = 2.dp),
    ) {
        Column(Modifier.weight(1f)) {
            Text(label, color = colors.text, fontSize = 15.sp)
            if (hint != null) Text(hint, color = colors.textDim, fontSize = 12.sp)
        }
        Switch(
            checked = checked,
            onCheckedChange = null,
            colors = SwitchDefaults.colors(checkedTrackColor = colors.accent, checkedThumbColor = Color.White),
        )
    }
}
