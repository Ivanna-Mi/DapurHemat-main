package com.dapurhemat.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp

val HijauGelap = Color(0xFF385943)
val HijauContainer = Color(0xFFE2EFE0)
val OnHijauContainer = Color(0xFF1D3525)
val HijauSage = Color(0xFF7A9B76)
val KremHangat = Color(0xFFF7F3E8)
val Putih = Color(0xFFFFFFFF)
val KremLow = Color(0xFFFEFCF7)
val KremHigh = Color(0xFFEFEAE0)
val OranyeTomat = Color(0xFFE9864A)
val OnOranyeTomat = Color(0xFF2B1103)
val SecondaryContainer = Color(0xFFFFEDE5)
val OnSecondaryContainer = Color(0xFF532200)
val KuningLembut = Color(0xFFF2D98D)
val OnKuningLembut = Color(0xFF382C06)
val MerahError = Color(0xFFB5443A)
val ErrorContainer = Color(0xFFFFEDEA)
val OnErrorContainer = Color(0xFF7A2018)
val TeksUtama = Color(0xFF1C1C15)
val TeksSekunder = Color(0xFF595E58)
val GarisHalus = Color(0xFFDFDBD0)

private val DapurHematColorScheme = lightColorScheme(
    primary = HijauGelap,
    onPrimary = Putih,
    primaryContainer = HijauContainer,
    onPrimaryContainer = OnHijauContainer,
    secondary = OranyeTomat,
    onSecondary = OnOranyeTomat,
    secondaryContainer = SecondaryContainer,
    onSecondaryContainer = OnSecondaryContainer,
    background = KremHangat,
    onBackground = TeksUtama,
    surface = KremHangat,
    onSurface = TeksUtama,
    surfaceVariant = KremHigh,
    onSurfaceVariant = TeksSekunder,
    outlineVariant = GarisHalus,
    error = MerahError,
    onError = Putih,
    errorContainer = ErrorContainer,
    onErrorContainer = OnErrorContainer,
)

private val DapurHematTypography = Typography(
    headlineMedium = TextStyle(fontSize = 24.sp, lineHeight = 30.sp, fontWeight = FontWeight.Bold),
    titleLarge = TextStyle(fontSize = 18.sp, lineHeight = 24.sp, fontWeight = FontWeight.SemiBold),
    titleMedium = TextStyle(fontSize = 16.sp, lineHeight = 22.sp, fontWeight = FontWeight.SemiBold),
    bodyLarge = TextStyle(fontSize = 15.sp, lineHeight = 22.sp, fontWeight = FontWeight.Normal),
    bodyMedium = TextStyle(fontSize = 14.sp, lineHeight = 20.sp, fontWeight = FontWeight.Normal),
    bodySmall = TextStyle(fontSize = 12.sp, lineHeight = 18.sp, fontWeight = FontWeight.Normal),
    labelLarge = TextStyle(fontSize = 15.sp, lineHeight = 20.sp, fontWeight = FontWeight.SemiBold),
    labelMedium = TextStyle(fontSize = 13.sp, lineHeight = 18.sp, fontWeight = FontWeight.Medium),
)

@Composable
fun DapurHematTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = DapurHematColorScheme,
        typography = DapurHematTypography,
        content = content
    )
}
