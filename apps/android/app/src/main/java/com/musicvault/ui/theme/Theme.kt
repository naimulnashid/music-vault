package com.musicvault.ui.theme

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.ExperimentalTextApi
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontVariation
import androidx.compose.ui.text.font.FontWeight
import com.musicvault.R
import com.musicvault.domain.model.ThemeMode

/*
 * Music Vault on Onyx: the colours are OnyxTheme.kt's (copied from the Onyx
 * repo's dist/android), under Onyx's names, with the violet accent. Read them
 * through LocalOnyx.current. Only the player's charcoal ground is the app's own.
 */

/** True on the dark palette. Onyx's colour set carries no flag, and the two canvases differ. */
val OnyxColors.isDark: Boolean get() = canvas == OnyxDarkColors.canvas

/** The full player keeps a charcoal ground in dark (owner, 2026-11-13); in light it is the page. */
val OnyxColors.playerGround: Color get() = if (isDark) Color(0xFF0D0D10) else canvas

/*
 * The bars, as on the web and Windows (theme.css). In dark the bottom bar is on
 * surface and the top bar on topbarBg, each with a border line on the page's
 * side: the shades are close to black, so the line is what separates them. In
 * light both are a white frame around the grey page.
 */
val OnyxColors.frame: Color get() = surface
val OnyxColors.topBar: Color get() = if (isDark) topbarBg else surface
val OnyxColors.frameEdge: Color get() = if (isDark) border else borderStrong

/*
 * What sits straight on the light page is white with an edge, because
 * surfaceHover is 1.08:1 against it. In dark these change nothing.
 */
val OnyxColors.controlEdge: Color get() = if (isDark) Color.Transparent else borderStrong
val OnyxColors.control: Color get() = if (isDark) surfaceHover else surface

fun vaultColors(theme: ThemeMode): OnyxColors =
    (if (theme == ThemeMode.DARK) OnyxDarkColors else OnyxLightColors).withAccent(OnyxAccent.Violet)

@OptIn(ExperimentalTextApi::class)
private fun geist(weight: FontWeight) = Font(
    R.font.geist,
    weight = weight,
    variationSettings = FontVariation.Settings(FontVariation.weight(weight.weight)),
)

/** Geist (variable, bundled so nothing is fetched), with the platform font filling in other scripts. */
val Geist = FontFamily(
    geist(FontWeight.Normal),
    geist(FontWeight.Medium),
    geist(FontWeight.SemiBold),
    geist(FontWeight.Bold),
    geist(FontWeight.ExtraBold),
)

/**
 * Material's own sizes in Geist. The screens still set their own sizes (sp)
 * in places; moving them onto OnyxType is a later pass (Onyx B2/B3).
 */
private fun typography(): Typography {
    val base = Typography()
    fun TextStyle.f() = copy(fontFamily = Geist, fontFeatureSettings = "tnum")
    return base.copy(
        displayLarge = base.displayLarge.f(),
        displayMedium = base.displayMedium.f(),
        displaySmall = base.displaySmall.f(),
        headlineLarge = base.headlineLarge.f(),
        headlineMedium = base.headlineMedium.f(),
        headlineSmall = base.headlineSmall.f(),
        titleLarge = base.titleLarge.f(),
        titleMedium = base.titleMedium.f(),
        titleSmall = base.titleSmall.f(),
        bodyLarge = base.bodyLarge.f(),
        bodyMedium = base.bodyMedium.f(),
        bodySmall = base.bodySmall.f(),
        labelLarge = base.labelLarge.f(),
        labelMedium = base.labelMedium.f(),
        labelSmall = base.labelSmall.f(),
    )
}

@Composable
fun MusicVaultTheme(
    theme: ThemeMode? = null,
    content: @Composable () -> Unit,
) {
    val mode = theme ?: if (isSystemInDarkTheme()) ThemeMode.DARK else ThemeMode.LIGHT
    val colors = vaultColors(mode)

    CompositionLocalProvider(LocalOnyx provides colors) {
        MaterialTheme(
            colorScheme = colors.toColorScheme(colors.isDark),
            typography = typography(),
            shapes = OnyxShapes,
            content = content,
        )
    }
}
