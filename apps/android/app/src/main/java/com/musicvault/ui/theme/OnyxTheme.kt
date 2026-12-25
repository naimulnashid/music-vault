// Onyx for Jetpack Compose (Material 3). Generated from tokens/tokens.json by scripts/build.mjs. Do not edit by hand.
// Package line changed to the app's theme package, as the header asks; nothing else differs.
package com.musicvault.ui.theme

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.ColorScheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.ReadOnlyComposable
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.em
import androidx.compose.ui.unit.sp

@Immutable
data class OnyxColors(
    val canvas: Color,
    val surface: Color,
    val surfaceHover: Color,
    val hoverFill: Color,
    val surfaceInset: Color,
    val popover: Color,
    val border: Color,
    val borderStrong: Color,
    val borderInput: Color,
    val text: Color,
    val textDim: Color,
    val textFaint: Color,
    val accentBlue: Color,
    val accentBlueBright: Color,
    val accentBlueFill: Color,
    val onAccentBlue: Color,
    val accentBlueDim: Color,
    val accentBlueGlow: Color,
    val accentGreen: Color,
    val accentGreenBright: Color,
    val accentGreenFill: Color,
    val onAccentGreen: Color,
    val accentGreenDim: Color,
    val accentGreenGlow: Color,
    val accentViolet: Color,
    val accentVioletBright: Color,
    val accentVioletFill: Color,
    val onAccentViolet: Color,
    val accentVioletDim: Color,
    val accentVioletGlow: Color,
    val accentTeal: Color,
    val accentTealBright: Color,
    val accentTealFill: Color,
    val onAccentTeal: Color,
    val accentTealDim: Color,
    val accentTealGlow: Color,
    val accentCrimson: Color,
    val accentCrimsonBright: Color,
    val accentCrimsonFill: Color,
    val onAccentCrimson: Color,
    val accentCrimsonDim: Color,
    val accentCrimsonGlow: Color,
    val accent: Color,
    val accentBright: Color,
    val accentFill: Color,
    val onAccent: Color,
    val accentDim: Color,
    val accentGlow: Color,
    val focusRing: Color,
    val danger: Color,
    val dangerDim: Color,
    val success: Color,
    val successDim: Color,
    val warning: Color,
    val warningDim: Color,
    val series1: Color,
    val series2: Color,
    val series3: Color,
    val series4: Color,
    val series5: Color,
    val series6: Color,
    val series7: Color,
    val seriesOther: Color,
    val chartGrid: Color,
    val chartCursor: Color,
    val hmNone: Color,
    val hmNoneRing: Color,
    val hm0: Color,
    val hm1: Color,
    val hm2: Color,
    val hm3: Color,
    val hm4: Color,
    val hm5: Color,
    val topbarBg: Color,
    val scrim: Color,
    val plate: Color,
)

val OnyxDarkColors = OnyxColors(
    canvas = Color(0xFF000000),
    surface = Color(0xFF0A0A0B),
    surfaceHover = Color(0xFF111114),
    hoverFill = Color(0x1AFFFFFF),
    surfaceInset = Color(0xFF08080A),
    popover = Color(0xFF131317),
    border = Color(0xFF1E1E22),
    borderStrong = Color(0xFF2C2C33),
    borderInput = Color(0xFF5D5D64),
    text = Color(0xFFF5F5F7),
    textDim = Color(0xFFA1A1AA),
    textFaint = Color(0xFF7D7D89),
    accentBlue = Color(0xFF2F80ED),
    accentBlueBright = Color(0xFF4D97FF),
    accentBlueFill = Color(0xFF1570EB),
    onAccentBlue = Color(0xFFFFFFFF),
    accentBlueDim = Color(0x292F80ED),
    accentBlueGlow = Color(0x472F80ED),
    accentGreen = Color(0xFF00E676),
    accentGreenBright = Color(0xFF00FF84),
    accentGreenFill = Color(0xFF00E676),
    onAccentGreen = Color(0xFF000000),
    accentGreenDim = Color(0x2900E676),
    accentGreenGlow = Color(0x4700E676),
    accentViolet = Color(0xFF8B5CF6),
    accentVioletBright = Color(0xFFA78BFA),
    accentVioletFill = Color(0xFF7C3AED),
    onAccentViolet = Color(0xFFFFFFFF),
    accentVioletDim = Color(0x298B5CF6),
    accentVioletGlow = Color(0x478B5CF6),
    accentTeal = Color(0xFF2DD4BF),
    accentTealBright = Color(0xFF7FE3D6),
    accentTealFill = Color(0xFF2DD4BF),
    onAccentTeal = Color(0xFF04211D),
    accentTealDim = Color(0x292DD4BF),
    accentTealGlow = Color(0x472DD4BF),
    accentCrimson = Color(0xFFE0566A),
    accentCrimsonBright = Color(0xFFEF8090),
    accentCrimsonFill = Color(0xFFA83246),
    onAccentCrimson = Color(0xFFFFFFFF),
    accentCrimsonDim = Color(0x29E0566A),
    accentCrimsonGlow = Color(0x47E0566A),
    accent = Color(0xFF2F80ED),
    accentBright = Color(0xFF4D97FF),
    accentFill = Color(0xFF1570EB),
    onAccent = Color(0xFFFFFFFF),
    accentDim = Color(0x292F80ED),
    accentGlow = Color(0x472F80ED),
    focusRing = Color(0xFF2F80ED),
    danger = Color(0xFFFF4D4F),
    dangerDim = Color(0x24FF4D4F),
    success = Color(0xFF22C55E),
    successDim = Color(0x2422C55E),
    warning = Color(0xFFFFB300),
    warningDim = Color(0x24FFB300),
    series1 = Color(0xFF2E8EFF),
    series2 = Color(0xFFFFB300),
    series3 = Color(0xFF9B5CFF),
    series4 = Color(0xFFFF6BBF),
    series5 = Color(0xFF00D4F5),
    series6 = Color(0xFFFF7A00),
    series7 = Color(0xFF00DDB8),
    seriesOther = Color(0xFF7A8090),
    chartGrid = Color(0xFF1A1A1E),
    chartCursor = Color(0x0AFFFFFF),
    hmNone = Color(0xFF0B0B0D),
    hmNoneRing = Color(0xFF1E1E22),
    hm0 = Color(0xFF131519),
    hm1 = Color(0xFF12325C),
    hm2 = Color(0xFF17488A),
    hm3 = Color(0xFF1F62BD),
    hm4 = Color(0xFF2F80ED),
    hm5 = Color(0xFF6FB0FF),
    topbarBg = Color(0xD1000000),
    scrim = Color(0xB8000000),
    plate = Color(0xFFECECF1),
)

val OnyxLightColors = OnyxColors(
    canvas = Color(0xFFE6E6EA),
    surface = Color(0xFFFFFFFF),
    surfaceHover = Color(0xFFECEFF4),
    hoverFill = Color(0x1C16171A),
    surfaceInset = Color(0xFFEEF0F3),
    popover = Color(0xFFFFFFFF),
    border = Color(0xFFE3E5EA),
    borderStrong = Color(0xFFCFD2D9),
    borderInput = Color(0xFF80808B),
    text = Color(0xFF16171A),
    textDim = Color(0xFF52525B),
    textFaint = Color(0xFF64646E),
    accentBlue = Color(0xFF1664D9),
    accentBlueBright = Color(0xFF0F5BC4),
    accentBlueFill = Color(0xFF1664D9),
    onAccentBlue = Color(0xFFFFFFFF),
    accentBlueDim = Color(0x1A1664D9),
    accentBlueGlow = Color(0x3D1664D9),
    accentGreen = Color(0xFF007A3D),
    accentGreenBright = Color(0xFF006633),
    accentGreenFill = Color(0xFF007A3D),
    onAccentGreen = Color(0xFFFFFFFF),
    accentGreenDim = Color(0x1A007A3D),
    accentGreenGlow = Color(0x3D007A3D),
    accentViolet = Color(0xFF7C3AED),
    accentVioletBright = Color(0xFF6D28D9),
    accentVioletFill = Color(0xFF7C3AED),
    onAccentViolet = Color(0xFFFFFFFF),
    accentVioletDim = Color(0x1A7C3AED),
    accentVioletGlow = Color(0x3D7C3AED),
    accentTeal = Color(0xFF00756A),
    accentTealBright = Color(0xFF005F56),
    accentTealFill = Color(0xFF00756A),
    onAccentTeal = Color(0xFFFFFFFF),
    accentTealDim = Color(0x1A00756A),
    accentTealGlow = Color(0x3D00756A),
    accentCrimson = Color(0xFFA83246),
    accentCrimsonBright = Color(0xFF8C2639),
    accentCrimsonFill = Color(0xFFA83246),
    onAccentCrimson = Color(0xFFFFFFFF),
    accentCrimsonDim = Color(0x1AA83246),
    accentCrimsonGlow = Color(0x3DA83246),
    accent = Color(0xFF1664D9),
    accentBright = Color(0xFF0F5BC4),
    accentFill = Color(0xFF1664D9),
    onAccent = Color(0xFFFFFFFF),
    accentDim = Color(0x1A1664D9),
    accentGlow = Color(0x3D1664D9),
    focusRing = Color(0xFF1664D9),
    danger = Color(0xFFB42318),
    dangerDim = Color(0x1AD92D20),
    success = Color(0xFF15803D),
    successDim = Color(0x1A15803D),
    warning = Color(0xFF9A5B00),
    warningDim = Color(0x1A9A5B00),
    series1 = Color(0xFF1C6FD6),
    series2 = Color(0xFFA16207),
    series3 = Color(0xFF7C3AED),
    series4 = Color(0xFFC0267E),
    series5 = Color(0xFF0277BD),
    series6 = Color(0xFFC2410C),
    series7 = Color(0xFF0F766E),
    seriesOther = Color(0xFF6B7280),
    chartGrid = Color(0xFFE3E5EA),
    chartCursor = Color(0x0D101828),
    hmNone = Color(0xFFF6F7F9),
    hmNoneRing = Color(0xFFCDD1D8),
    hm0 = Color(0xFFE1E6ED),
    hm1 = Color(0xFFC7DCF8),
    hm2 = Color(0xFF94BDF2),
    hm3 = Color(0xFF5B99E8),
    hm4 = Color(0xFF2A74DC),
    hm5 = Color(0xFF1252B0),
    topbarBg = Color(0xDBFFFFFF),
    scrim = Color(0x6616171A),
    plate = Color(0x00FFFFFF),
)

enum class OnyxAccent { Blue, Green, Violet, Teal, Crimson }

/** The six accent roles (and the focus ring) pointed at one registry hue. */
fun OnyxColors.withAccent(accent: OnyxAccent): OnyxColors = when (accent) {
    OnyxAccent.Blue -> copy(accent = accentBlue, accentBright = accentBlueBright, accentFill = accentBlueFill, onAccent = onAccentBlue, accentDim = accentBlueDim, accentGlow = accentBlueGlow, focusRing = accentBlue)
    OnyxAccent.Green -> copy(accent = accentGreen, accentBright = accentGreenBright, accentFill = accentGreenFill, onAccent = onAccentGreen, accentDim = accentGreenDim, accentGlow = accentGreenGlow, focusRing = accentGreen)
    OnyxAccent.Violet -> copy(accent = accentViolet, accentBright = accentVioletBright, accentFill = accentVioletFill, onAccent = onAccentViolet, accentDim = accentVioletDim, accentGlow = accentVioletGlow, focusRing = accentViolet)
    OnyxAccent.Teal -> copy(accent = accentTeal, accentBright = accentTealBright, accentFill = accentTealFill, onAccent = onAccentTeal, accentDim = accentTealDim, accentGlow = accentTealGlow, focusRing = accentTeal)
    OnyxAccent.Crimson -> copy(accent = accentCrimson, accentBright = accentCrimsonBright, accentFill = accentCrimsonFill, onAccent = onAccentCrimson, accentDim = accentCrimsonDim, accentGlow = accentCrimsonGlow, focusRing = accentCrimson)
}

/** Material 3 scheme. primary is the FILL, so text on it (onPrimary) clears 4.5:1. */
fun OnyxColors.toColorScheme(dark: Boolean): ColorScheme =
    if (dark) darkColorScheme(
        primary = accentFill,
        onPrimary = onAccent,
        background = canvas,
        onBackground = text,
        surface = surface,
        onSurface = text,
        surfaceVariant = surfaceHover,
        onSurfaceVariant = textDim,
        outline = borderInput,
        outlineVariant = border,
        error = danger,
        onError = Color(0xFF000000),
    )
    else lightColorScheme(
        primary = accentFill,
        onPrimary = onAccent,
        background = canvas,
        onBackground = text,
        surface = surface,
        onSurface = text,
        surfaceVariant = surfaceHover,
        onSurfaceVariant = textDim,
        outline = borderInput,
        outlineVariant = border,
        error = danger,
        onError = Color(0xFFFFFFFF),
    )

object OnyxType {
    val hero = TextStyle(fontSize = 86.4.sp, lineHeight = 1.0.em, fontWeight = FontWeight(680), letterSpacing = (-0.045).em)
    val stat = TextStyle(fontSize = 48.0.sp, lineHeight = 1.1.em, fontWeight = FontWeight(650), letterSpacing = (-0.035).em)
    val h1 = TextStyle(fontSize = 35.2.sp, lineHeight = 1.2.em, fontWeight = FontWeight(600), letterSpacing = (-0.02).em)
    val h2 = TextStyle(fontSize = 20.8.sp, lineHeight = 1.3.em, fontWeight = FontWeight(600), letterSpacing = (-0.01).em)
    val body = TextStyle(fontSize = 17.0.sp, lineHeight = 1.6.em, fontWeight = FontWeight(400))
    val small = TextStyle(fontSize = 15.0.sp, lineHeight = 1.5.em, fontWeight = FontWeight(400))
    val label = TextStyle(fontSize = 13.0.sp, lineHeight = 1.4.em, fontWeight = FontWeight(600), letterSpacing = (0.09).em)
    val caption = TextStyle(fontSize = 13.0.sp, lineHeight = 1.4.em, fontWeight = FontWeight(400))
    val mono = TextStyle(fontSize = 15.0.sp, lineHeight = 1.5.em, fontWeight = FontWeight(400))
}

fun onyxTypography(fontFamily: FontFamily = FontFamily.Default): Typography = Typography(
    displayLarge = OnyxType.hero.copy(fontFamily = fontFamily),
    displayMedium = OnyxType.stat.copy(fontFamily = fontFamily),
    headlineMedium = OnyxType.h1.copy(fontFamily = fontFamily),
    titleLarge = OnyxType.h2.copy(fontFamily = fontFamily),
    bodyLarge = OnyxType.body.copy(fontFamily = fontFamily),
    bodyMedium = OnyxType.small.copy(fontFamily = fontFamily),
    labelMedium = OnyxType.label.copy(fontFamily = fontFamily),
)

val OnyxShapes = Shapes(
    extraSmall = RoundedCornerShape(4.dp),
    small = RoundedCornerShape(9.dp),
    medium = RoundedCornerShape(14.dp),
    large = RoundedCornerShape(14.dp),
)

val LocalOnyx = staticCompositionLocalOf { OnyxDarkColors }

/** Onyx tokens Material has no slot for: Onyx.colors.textFaint, Onyx.colors.series1, ... */
object Onyx {
    val colors: OnyxColors
        @Composable @ReadOnlyComposable get() = LocalOnyx.current
}

/** Dynamic colour stays off: the product accent is the identity. Pass Geist as fontFamily. */
@Composable
fun OnyxTheme(
    dark: Boolean = isSystemInDarkTheme(),
    accent: OnyxAccent = OnyxAccent.Blue,
    fontFamily: FontFamily = FontFamily.Default,
    content: @Composable () -> Unit,
) {
    val colors = (if (dark) OnyxDarkColors else OnyxLightColors).withAccent(accent)
    CompositionLocalProvider(LocalOnyx provides colors) {
        MaterialTheme(
            colorScheme = colors.toColorScheme(dark),
            typography = onyxTypography(fontFamily),
            shapes = OnyxShapes,
            content = content,
        )
    }
}
