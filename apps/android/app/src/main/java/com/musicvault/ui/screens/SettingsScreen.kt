package com.musicvault.ui.screens

import android.content.Intent
import android.provider.Settings
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Download
import androidx.compose.material.icons.rounded.Info
import androidx.compose.material.icons.rounded.Notifications
import androidx.compose.material.icons.rounded.Palette
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.app.NotificationManagerCompat
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LifecycleEventEffect
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.musicvault.BuildConfig
import com.musicvault.domain.model.ThemeMode
import com.musicvault.ui.MainViewModel
import com.musicvault.ui.components.ChipRow
import com.musicvault.ui.components.PillButton
import com.musicvault.ui.theme.LocalOnyx

/**
 * Settings, opened from the account menu (the desktop app has the same page).
 * The top bar's theme button flips dark and light; System is chosen here.
 */
@Composable
fun SettingsScreen(mainViewModel: MainViewModel, contentPadding: PaddingValues = PaddingValues()) {
    val colors = LocalOnyx.current
    val context = LocalContext.current
    val settings by mainViewModel.settings.collectAsStateWithLifecycle()
    // Re-read on return from the system screen, where the owner may have changed it.
    var notificationsOn by remember { mutableStateOf(NotificationManagerCompat.from(context).areNotificationsEnabled()) }
    LifecycleEventEffect(Lifecycle.Event.ON_RESUME) {
        notificationsOn = NotificationManagerCompat.from(context).areNotificationsEnabled()
    }

    Column(
        verticalArrangement = Arrangement.spacedBy(14.dp),
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(contentPadding)
            .padding(16.dp),
    ) {
        Section(Icons.Rounded.Palette, "Appearance") {
            ChipRow(
                options = listOf(ThemeMode.DARK to "Dark", ThemeMode.LIGHT to "Light", null to "System"),
                selected = settings.theme.takeUnless { settings.followSystemTheme },
                onSelect = { mode -> if (mode == null) mainViewModel.setFollowSystemTheme(true) else mainViewModel.chooseTheme(mode) },
                inset = 0.dp,
                onCard = true,
            )
        }
        Section(Icons.Rounded.Notifications, "Notifications") {
            Text(
                if (notificationsOn) "On: playback controls and download progress show in the notification shade and on the lock screen."
                else "Off: playback controls and download progress won't show outside the app.",
                color = colors.textDim,
                fontSize = 14.sp,
            )
            Spacer(Modifier.height(12.dp))
            PillButton(
                "Open notification settings",
                onClick = {
                    context.startActivity(
                        Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                            .putExtra(Settings.EXTRA_APP_PACKAGE, context.packageName)
                            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
                    )
                },
            )
        }
        Section(Icons.Rounded.Download, "Downloads") { DownloadSettings() }
        Section(Icons.Rounded.Info, "About") {
            Text("Music Vault ${BuildConfig.VERSION_NAME}", color = colors.text, fontSize = 14.sp)
        }
    }
}

@Composable
private fun Section(icon: ImageVector, title: String, content: @Composable () -> Unit) {
    val colors = LocalOnyx.current
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .background(colors.surface, RoundedCornerShape(16.dp))
            .border(1.dp, colors.border, RoundedCornerShape(16.dp))
            .padding(16.dp),
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Icon(icon, null, tint = colors.textDim, modifier = Modifier.size(20.dp))
            Spacer(Modifier.size(8.dp))
            Text(title, color = colors.text, fontSize = 16.sp, fontWeight = FontWeight.Bold)
        }
        Spacer(Modifier.height(10.dp))
        content()
    }
}
