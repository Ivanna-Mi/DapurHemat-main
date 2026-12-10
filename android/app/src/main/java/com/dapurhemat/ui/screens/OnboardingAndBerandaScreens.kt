package com.dapurhemat.ui.screens

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.pager.HorizontalPager
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowForward
import androidx.compose.material.icons.filled.ChevronRight
import androidx.compose.material.icons.filled.DocumentScanner
import androidx.compose.material.icons.filled.Eco
import androidx.compose.material.icons.filled.Kitchen
import androidx.compose.material.icons.filled.ReceiptLong
import androidx.compose.material.icons.filled.Restaurant
import androidx.compose.material.icons.filled.RestaurantMenu
import androidx.compose.material.icons.filled.Schedule
import androidx.compose.material.icons.filled.WorkspacePremium
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import kotlinx.coroutines.launch
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.dapurhemat.data.model.PantryStatus
import com.dapurhemat.data.model.formatRupiah
import com.dapurhemat.ui.DapurHematViewModel
import com.dapurhemat.ui.theme.GarisHalus
import com.dapurhemat.ui.theme.HijauContainer
import com.dapurhemat.ui.theme.HijauGelap
import com.dapurhemat.ui.theme.HijauSage
import com.dapurhemat.ui.theme.KremHangat
import com.dapurhemat.ui.theme.KremHigh
import com.dapurhemat.ui.theme.KuningLembut
import com.dapurhemat.ui.theme.OnHijauContainer
import com.dapurhemat.ui.theme.OnKuningLembut
import com.dapurhemat.ui.theme.OnOranyeTomat
import com.dapurhemat.ui.theme.OnSecondaryContainer
import com.dapurhemat.ui.theme.OranyeTomat
import com.dapurhemat.ui.theme.Putih
import com.dapurhemat.ui.theme.SecondaryContainer
import com.dapurhemat.ui.theme.TeksSekunder

@Composable
fun OnboardingScreen(onStart: () -> Unit) {
    var step by remember { mutableStateOf("intro") } // "intro" -> "auth"
    var isRegister by remember { mutableStateOf(false) }
    var name by remember { mutableStateOf("") }
    var email by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var errorMsg by remember { mutableStateOf<String?>(null) }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(KremHangat)
            .verticalScroll(rememberScrollState())
            .padding(20.dp),
        verticalArrangement = Arrangement.spacedBy(18.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Box(
                    modifier = Modifier
                        .size(40.dp)
                        .clip(RoundedCornerShape(12.dp))
                        .background(HijauContainer),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(Icons.Default.Restaurant, contentDescription = null, tint = HijauGelap)
                }
                Text("DapurHemat", style = MaterialTheme.typography.titleMedium, color = HijauGelap)
            }
            Text(
                if (step == "intro") "Pengenalan" else "Akun",
                style = MaterialTheme.typography.bodySmall,
                color = TeksSekunder
            )
        }

        if (step == "intro") {
            val slides = listOf(
                Triple(
                    Icons.Default.DocumentScanner,
                    "01. Scan Struk Otomatis",
                    "Foto struk pasar atau minimarket, daftar belanja dan bahan makanan otomatis masuk pengeluaran & isi dapur."
                ),
                Triple(
                    Icons.Default.Kitchen,
                    "02. Pantau Isi Dapur & Layu",
                    "Bedakan sayur/buah, daging/telur, serta bahan pokok lengkap dengan notifikasi sebelum kedaluwarsa."
                ),
                Triple(
                    Icons.Default.RestaurantMenu,
                    "03. Resep Hemat & Menu 7 Hari",
                    "Cari resep sesuai isi kulkas & budget harian, susun menu 7 hari, lalu ekspor laporan ke Excel."
                ),
                Triple(
                    Icons.Default.WorkspacePremium,
                    "04. Gratis Harian & DapurHemat+",
                    "Gratis 15 scan/bln, stok dapur & 12 resep bawaan. Upgrade DapurHemat+ untuk scan tanpa batas, Excel & AI."
                )
            )
            val pagerState = rememberPagerState(pageCount = { slides.size })
            val scope = rememberCoroutineScope()

            Column(verticalArrangement = Arrangement.spacedBy(14.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        "Geser ke samping untuk melihat fitur",
                        style = MaterialTheme.typography.bodySmall,
                        color = TeksSekunder
                    )
                    Text(
                        "${pagerState.currentPage + 1} / ${slides.size}",
                        style = MaterialTheme.typography.labelMedium,
                        color = HijauGelap
                    )
                }

                HorizontalPager(
                    state = pagerState,
                    modifier = Modifier.fillMaxWidth()
                ) { page ->
                    val (icon, title, desc) = slides[page]
                    Surface(
                        shape = RoundedCornerShape(24.dp),
                        color = Putih,
                        modifier = Modifier
                            .fillMaxWidth()
                            .border(1.dp, GarisHalus, RoundedCornerShape(24.dp))
                    ) {
                        Column(
                            modifier = Modifier.padding(20.dp),
                            verticalArrangement = Arrangement.spacedBy(14.dp)
                        ) {
                            Box(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(140.dp)
                                    .clip(RoundedCornerShape(18.dp))
                                    .background(HijauContainer),
                                contentAlignment = Alignment.Center
                            ) {
                                Icon(
                                    icon,
                                    contentDescription = title,
                                    tint = HijauGelap,
                                    modifier = Modifier.size(56.dp)
                                )
                            }
                            Text(title, style = MaterialTheme.typography.titleLarge, color = HijauGelap)
                            Text(desc, style = MaterialTheme.typography.bodyMedium, color = TeksSekunder)
                        }
                    }
                }

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.Center,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    repeat(slides.size) { idx ->
                        val active = idx == pagerState.currentPage
                        Box(
                            modifier = Modifier
                                .padding(horizontal = 4.dp)
                                .height(8.dp)
                                .size(width = if (active) 24.dp else 8.dp, height = 8.dp)
                                .clip(CircleShape)
                                .background(if (active) HijauGelap else GarisHalus)
                                .clickable { scope.launch { pagerState.animateScrollToPage(idx) } }
                        )
                    }
                }

                Button(
                    onClick = {
                        if (pagerState.currentPage < slides.lastIndex) {
                            scope.launch { pagerState.animateScrollToPage(pagerState.currentPage + 1) }
                        } else {
                            step = "auth"
                        }
                    },
                    shape = CircleShape,
                    colors = ButtonDefaults.buttonColors(containerColor = HijauGelap),
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(52.dp)
                ) {
                    Text(
                        if (pagerState.currentPage < slides.lastIndex) "Slide Berikutnya" else "Lanjut ke Masuk / Daftar",
                        style = MaterialTheme.typography.labelLarge
                    )
                    Spacer(Modifier.size(8.dp))
                    Icon(Icons.AutoMirrored.Filled.ArrowForward, contentDescription = null)
                }

                OutlinedButton(
                    onClick = { step = "auth" },
                    shape = CircleShape,
                    modifier = Modifier.fillMaxWidth().height(48.dp)
                ) {
                    Text("Langsung Masuk / Daftar Akun", color = HijauGelap)
                }
            }
        } else {
            Surface(
                shape = RoundedCornerShape(24.dp),
                color = Putih,
                modifier = Modifier
                    .fillMaxWidth()
                    .border(1.dp, GarisHalus, RoundedCornerShape(24.dp))
            ) {
                Column(
                    modifier = Modifier.padding(18.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    Text(
                        if (isRegister) "Buat Akun DapurHemat" else "Masuk ke DapurHemat",
                        style = MaterialTheme.typography.titleLarge,
                        color = HijauGelap
                    )
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        FilterChip(
                            selected = !isRegister,
                            onClick = { isRegister = false; errorMsg = null },
                            label = { Text("Masuk") }
                        )
                        FilterChip(
                            selected = isRegister,
                            onClick = { isRegister = true; errorMsg = null },
                            label = { Text("Daftar Akun") }
                        )
                    }

                    if (isRegister) {
                        OutlinedTextField(
                            value = name,
                            onValueChange = { name = it },
                            label = { Text("Nama lengkap") },
                            singleLine = true,
                            modifier = Modifier.fillMaxWidth()
                        )
                    }

                    OutlinedTextField(
                        value = email,
                        onValueChange = { email = it },
                        label = { Text("Email") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )

                    OutlinedTextField(
                        value = password,
                        onValueChange = { password = it },
                        label = { Text("Kata sandi (min. 6 karakter)") },
                        singleLine = true,
                        visualTransformation = PasswordVisualTransformation(),
                        modifier = Modifier.fillMaxWidth()
                    )

                    if (errorMsg != null) {
                        Text(errorMsg!!, style = MaterialTheme.typography.bodySmall, color = OranyeTomat)
                    }

                    Button(
                        onClick = {
                            if (!email.contains("@") || password.length < 6 || (isRegister && name.trim().length < 2)) {
                                errorMsg = "Lengkapi email valid dan kata sandi minimal 6 karakter."
                            } else {
                                errorMsg = null
                                onStart()
                            }
                        },
                        shape = CircleShape,
                        colors = ButtonDefaults.buttonColors(containerColor = HijauGelap),
                        modifier = Modifier.fillMaxWidth().height(50.dp)
                    ) {
                        Text(if (isRegister) "Daftar & Masuk" else "Masuk ke Aplikasi")
                    }

                    OutlinedButton(
                        onClick = { step = "intro" },
                        shape = CircleShape,
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Text("Lihat Penjelasan Aplikasi", color = HijauGelap)
                    }
                }
            }
        }
    }
}

@Composable
fun BerandaScreen(
    vm: DapurHematViewModel,
    onOpenScan: () -> Unit,
    onOpenDapur: () -> Unit,
    onOpenRiwayat: () -> Unit,
    onOpenResep: () -> Unit,
    onSelectRecipe: (String) -> Unit
) {
    val firstName = vm.profile.name.substringBefore(" ")
    val monthlySpent = vm.transactions.sumOf { it.total }
    val budget = vm.profile.monthlyBudget.coerceAtLeast(1)
    val ratio = (monthlySpent.toFloat() / budget.toFloat()).coerceIn(0f, 1f)
    val percent = (ratio * 100).toInt()
    val remaining = budget - monthlySpent

    val soonItems = vm.pantry.filter { it.status == PantryStatus.SOON }.take(2)
    val featuredRecipe = vm.recipes.firstOrNull()

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(20.dp),
        verticalArrangement = Arrangement.spacedBy(20.dp)
    ) {
        Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
            Text("Halo, $firstName", style = MaterialTheme.typography.headlineMedium, color = HijauGelap)
            Text("Dapurmu hari ini siap dimasak dengan hemat.", style = MaterialTheme.typography.bodyMedium, color = TeksSekunder)
        }

        Button(
            onClick = onOpenResep,
            shape = CircleShape,
            colors = ButtonDefaults.buttonColors(containerColor = OranyeTomat, contentColor = OnOranyeTomat),
            modifier = Modifier
                .fillMaxWidth()
                .height(52.dp)
        ) {
            Icon(Icons.Default.RestaurantMenu, contentDescription = null)
            Spacer(Modifier.size(8.dp))
            Text("Cari resep & menu 7 hari", style = MaterialTheme.typography.labelLarge)
        }

        // Dapurmu hari ini
        Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text("Dapurmu hari ini", style = MaterialTheme.typography.titleLarge)
                Row(
                    modifier = Modifier.clickable(onClick = onOpenRiwayat),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text("Detail", color = HijauGelap, style = MaterialTheme.typography.labelMedium)
                    Icon(Icons.Default.ChevronRight, contentDescription = null, tint = HijauGelap)
                }
            }

            Surface(
                shape = RoundedCornerShape(20.dp),
                color = Putih,
                modifier = Modifier
                    .fillMaxWidth()
                    .border(1.dp, GarisHalus, RoundedCornerShape(20.dp))
            ) {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.Top
                    ) {
                        Column {
                            Text("Pengeluaran bulan ini", style = MaterialTheme.typography.bodySmall, color = TeksSekunder)
                            Text(formatRupiah(monthlySpent), style = MaterialTheme.typography.headlineMedium, color = HijauGelap)
                        }
                        Surface(shape = CircleShape, color = HijauContainer) {
                            Text(
                                "$percent% terpakai",
                                color = OnHijauContainer,
                                style = MaterialTheme.typography.bodySmall,
                                fontWeight = FontWeight.Medium,
                                modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp)
                            )
                        }
                    }

                    LinearProgressIndicator(
                        progress = { ratio },
                        color = HijauSage,
                        trackColor = KremHigh,
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(10.dp)
                            .clip(CircleShape)
                    )

                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                        Text("${formatRupiah(monthlySpent)} dari ${formatRupiah(budget)}", style = MaterialTheme.typography.bodySmall, color = TeksSekunder)
                        Text("Sisa ${formatRupiah(remaining)}", style = MaterialTheme.typography.bodySmall, color = HijauGelap, fontWeight = FontWeight.SemiBold)
                    }
                }
            }
        }

        // Tren pengeluaran mingguan
        val weeklyTotals = (1..4).map { week ->
            week to vm.transactions.filter { it.weekBucket == week }.sumOf { it.total }
        }
        val weeklyTarget = budget / 4
        val maxWeek = weeklyTotals.maxOfOrNull { it.second }?.coerceAtLeast(weeklyTarget)?.coerceAtLeast(1) ?: 1
        Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text("Tren pengeluaran mingguan", style = MaterialTheme.typography.titleLarge)
                Text("Target ${formatRupiah(weeklyTarget)}", style = MaterialTheme.typography.bodySmall, color = TeksSekunder)
            }
            Surface(
                shape = RoundedCornerShape(20.dp),
                color = Putih,
                modifier = Modifier
                    .fillMaxWidth()
                    .border(1.dp, GarisHalus, RoundedCornerShape(20.dp))
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(16.dp),
                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                    verticalAlignment = Alignment.Bottom
                ) {
                    weeklyTotals.forEach { (week, total) ->
                        val barFraction = (total.toFloat() / maxWeek.toFloat()).coerceIn(0.08f, 1f)
                        val overTarget = total > weeklyTarget
                        Column(
                            modifier = Modifier.weight(1f),
                            horizontalAlignment = Alignment.CenterHorizontally,
                            verticalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            Text(
                                "${total / 1000}rb",
                                style = MaterialTheme.typography.labelSmall,
                                color = if (overTarget) OranyeTomat else HijauGelap
                            )
                            Box(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(92.dp),
                                contentAlignment = Alignment.BottomCenter
                            ) {
                                Box(
                                    modifier = Modifier
                                        .fillMaxWidth(0.55f)
                                        .height((92f * barFraction).dp)
                                        .clip(RoundedCornerShape(topStart = 8.dp, topEnd = 8.dp))
                                        .background(if (overTarget) OranyeTomat else HijauSage)
                                )
                            }
                            Text("Mg $week", style = MaterialTheme.typography.bodySmall, color = TeksSekunder)
                        }
                    }
                }
            }
        }

        // Segera digunakan
        Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text("Segera digunakan", style = MaterialTheme.typography.titleLarge)
                Row(
                    modifier = Modifier.clickable(onClick = onOpenDapur),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text("Lihat dapur", color = HijauGelap, style = MaterialTheme.typography.labelMedium)
                    Icon(Icons.Default.ChevronRight, contentDescription = null, tint = HijauGelap)
                }
            }

            soonItems.forEach { item ->
                Surface(
                    shape = RoundedCornerShape(20.dp),
                    color = Putih,
                    modifier = Modifier
                        .fillMaxWidth()
                        .border(1.dp, GarisHalus, RoundedCornerShape(20.dp))
                        .clickable(onClick = onOpenDapur)
                ) {
                    Row(
                        modifier = Modifier.padding(14.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                            Box(
                                modifier = Modifier
                                    .size(44.dp)
                                    .clip(RoundedCornerShape(14.dp))
                                    .background(KuningLembut.copy(alpha = 0.45f)),
                                contentAlignment = Alignment.Center
                            ) {
                                Icon(Icons.Default.Eco, contentDescription = null, tint = OnKuningLembut)
                            }
                            Column {
                                Text(item.name, style = MaterialTheme.typography.titleMedium)
                                Text("${item.quantity.toInt()} ${item.unit} · ${item.estimateText}", style = MaterialTheme.typography.bodySmall, color = TeksSekunder)
                            }
                        }
                        Surface(shape = CircleShape, color = KuningLembut) {
                            Row(
                                modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(4.dp)
                            ) {
                                Icon(Icons.Default.Schedule, contentDescription = null, tint = OnKuningLembut, modifier = Modifier.size(14.dp))
                                Text(if (item.daysLeft == 0) "Hari ini" else "${item.daysLeft} hari", style = MaterialTheme.typography.bodySmall, color = OnKuningLembut)
                            }
                        }
                    }
                }
            }
        }

        // Masak apa hari ini?
        if (featuredRecipe != null) {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text("Masak apa hari ini?", style = MaterialTheme.typography.titleLarge)
                    Row(
                        modifier = Modifier.clickable(onClick = onOpenResep),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text("Semua resep", color = HijauGelap, style = MaterialTheme.typography.labelMedium)
                        Icon(Icons.Default.ChevronRight, contentDescription = null, tint = HijauGelap)
                    }
                }

                Surface(
                    shape = RoundedCornerShape(20.dp),
                    color = Putih,
                    modifier = Modifier
                        .fillMaxWidth()
                        .border(1.dp, GarisHalus, RoundedCornerShape(20.dp))
                ) {
                    Column {
                        Image(
                            painter = painterResource(id = resolveRecipeDrawableRes(featuredRecipe.title)),
                            contentDescription = featuredRecipe.title,
                            contentScale = ContentScale.Crop,
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(150.dp)
                                .clip(RoundedCornerShape(topStart = 20.dp, topEnd = 20.dp))
                        )
                        Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                            Text(featuredRecipe.title, style = MaterialTheme.typography.titleMedium)
                            Text("${featuredRecipe.durationMinutes} menit · ${featuredRecipe.difficulty}", style = MaterialTheme.typography.bodySmall, color = TeksSekunder)
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text(featuredRecipe.tipNote, style = MaterialTheme.typography.bodySmall, color = TeksSekunder, modifier = Modifier.weight(1f))
                                Spacer(Modifier.size(8.dp))
                                Button(
                                    onClick = { onSelectRecipe(featuredRecipe.id) },
                                    shape = CircleShape,
                                    colors = ButtonDefaults.buttonColors(containerColor = OranyeTomat, contentColor = OnOranyeTomat)
                                ) {
                                    Text("Lihat resep", style = MaterialTheme.typography.labelMedium)
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}
